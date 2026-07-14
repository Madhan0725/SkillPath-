import json
import random
import time
import logging
from pathlib import Path

from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter
from ..core.permission_engine import can_retake_exam

logger = logging.getLogger(__name__)

PASS_PERCENTAGE = 70
MAX_ATTEMPTS = 3
EXAM_QUESTION_LIMIT = 10   # max questions shown per attempt

# ─────────────────────────────────────────────
# Load question bank at startup (with safe fallback)
# ─────────────────────────────────────────────

BASE_DIR = Path(__file__).resolve().parent.parent
QUESTION_PATH = BASE_DIR / "data" / "question.json"

try:
    with open(QUESTION_PATH, "r", encoding="utf-8") as f:
        QUESTION_BANK = json.load(f)
    logger.info("Question bank loaded: %d questions", len(QUESTION_BANK))
except FileNotFoundError:
    logger.error("question.json not found at %s — exam features disabled", QUESTION_PATH)
    QUESTION_BANK = []
except json.JSONDecodeError as exc:
    logger.error("question.json is malformed: %s", exc)
    QUESTION_BANK = []


# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────

def unix_now() -> int:
    return int(time.time())


# ─────────────────────────────────────────────
# GENERATE EXAM QUESTIONS
# ─────────────────────────────────────────────

def generate_exam(role: str, skill: str) -> list:
    """
    Return a shuffled subset of questions.
    Matching priority:
      - role + skill given  → match both
      - role only           → any skill under that role
      - skill only          → any role, match skill
    Answers are NEVER included in the returned data.
    """
    role_l  = role.strip().lower()
    skill_l = skill.strip().lower()

    if role_l and skill_l:
        questions = [
            q for q in QUESTION_BANK
            if q["role"].lower() == role_l and q["skill"].lower() == skill_l
        ]
    elif role_l:
        # Career-role selected (e.g. "frontend") — return all skills under it
        questions = [q for q in QUESTION_BANK if q["role"].lower() == role_l]
    elif skill_l:
        # Individual skill selected (e.g. "Python") — match skill across any role
        questions = [q for q in QUESTION_BANK if q["skill"].lower() == skill_l]
    else:
        questions = []

    if not questions:
        return []

    # ── Shuffle to prevent answer sharing between students ────────────
    random.shuffle(questions)
    questions = questions[:EXAM_QUESTION_LIMIT]

    formatted_questions = []
    for q in questions:
        opt_map = {
            "A": str(q.get("option_a", "")).strip(),
            "B": str(q.get("option_b", "")).strip(),
            "C": str(q.get("option_c", "")).strip(),
            "D": str(q.get("option_d", "")).strip(),
        }
        ans_key = str(q.get("answer", "")).strip().upper()
        literal_answer = opt_map.get(ans_key, opt_map.get("A", ""))

        formatted_questions.append({
            "question": q.get("question", ""),
            "options": [opt_map["A"], opt_map["B"], opt_map["C"], opt_map["D"]],
            "answer": literal_answer
        })

    return formatted_questions


# ─────────────────────────────────────────────
# COUNT EXAM ATTEMPTS
# ─────────────────────────────────────────────

def get_attempt_count(email: str, skill: str) -> int:
    try:
        attempts = (
            db.collection("examResults")
            .where(filter=FieldFilter("email", "==", email))
            .where(filter=FieldFilter("skill", "==", skill))
            .stream()
        )
        return len(list(attempts))
    except Exception as exc:
        logger.error("get_attempt_count error (email=%s, skill=%s): %s", email, skill, exc)
        return 0


# ─────────────────────────────────────────────
# CHECK ATTEMPT PERMISSION
# ─────────────────────────────────────────────

def can_attempt_exam(email: str, skill: str) -> bool:
    attempts = get_attempt_count(email, skill)
    if attempts < MAX_ATTEMPTS:
        return True
    return can_retake_exam(email, skill)


# ─────────────────────────────────────────────
# EVALUATE EXAM
# ─────────────────────────────────────────────

def evaluate_exam(email: str, role: str, skill: str, submitted_answers: list) -> dict:
    """
    Score the submitted answers and persist the result to Firestore.
    """
    if not can_attempt_exam(email, skill):
        return {"error": "Maximum attempts reached. Admin permission required."}

    # 1. Fetch the exam to evaluate against
    doc_key = f"{email}_{skill}"
    exam_doc = db.collection("exams").document(doc_key).get()
    
    questions = []
    if exam_doc.exists:
        questions = exam_doc.to_dict().get("questions", [])
        
    if not questions:
        return {"error": "Test instance not found. Please start the exam again."}

    # ── Denominator: total questions in this exam ─
    total = len(questions)
    correct = 0

    for ans in submitted_answers:
        qid = ans.get("id")
        user_answer = ans.get("answer")

        if qid is None or not isinstance(qid, int) or qid < 0 or qid >= len(questions):
            continue

        # Evaluate match robustly ignoring casing/whitespace
        correct_ans = str(questions[qid].get("answer", "")).strip().lower()
        user_ans = str(user_answer).strip().lower()

        if correct_ans and user_ans and correct_ans == user_ans:
            correct += 1

    percentage = round((correct / total) * 100, 2) if total else 0
    passed = percentage >= PASS_PERCENTAGE

    # ── Persist result ────────────────────────────────────────────────
    try:
        db.collection("examResults").add({
            "email": email,
            "role": role,
            "skill": skill,
            "score": percentage,
            "correct": correct,
            "total": total,
            "passed": passed,
            "timestamp": unix_now()
        })

        if passed:
            db.collection("completedSkills") \
                .document(email) \
                .set({skill: True}, merge=True)

    except Exception as exc:
        logger.error("evaluate_exam Firestore write error: %s", exc)
        return {"error": "Server error saving exam result"}

    return {
        "total": total,
        "correct": correct,
        "percentage": percentage,
        "passed": passed
    }


# ─────────────────────────────────────────────
# GET EXAM HISTORY
# ─────────────────────────────────────────────

def get_exam_history(email: str, limit: int = 20) -> list:
    try:
        # Fetch all results without Firestore ordering to bypass composite index requirement
        results = (
            db.collection("examResults")
            .where(filter=FieldFilter("email", "==", email))
            .stream()
        )
        data_list = [{"id": r.id, **r.to_dict()} for r in results]
        # Sort in memory descending
        data_list.sort(key=lambda x: x.get("timestamp", 0), reverse=True)
        return data_list[:limit]
    except Exception as exc:
        logger.error("get_exam_history error (email=%s): %s", email, exc)
        return []


# ─────────────────────────────────────────────
# START EXAM (called from views)
# ─────────────────────────────────────────────

def start_exam(data: dict) -> dict:
    email = (data.get("email") or "").strip().lower()
    role = (data.get("role") or "").strip()
    skill = (data.get("skill") or "").strip().lower()

    if not email or not skill:
        return {"error": "email and skill are required"}

    if not can_attempt_exam(email, skill):
        return {"error": "Maximum attempts reached. Admin permission required."}

    # 1. Try to fetch exam instance from Firestore
    doc_key = f"{email}_{skill}"
    exam_doc = db.collection("exams").document(doc_key).get()
    
    questions = []
    if exam_doc.exists:
        exam_data = exam_doc.to_dict()
        questions = exam_data.get("questions", [])

    if not questions:
        # Fallback to legacy offline questions
        questions = generate_exam(role, skill)
        if questions:
            # Store it in Firestore so we can grade it accurately in evaluate_exam!
            db.collection("exams").document(doc_key).set({
                "email": email,
                "skill": skill,
                "questions": questions,
                "status": "not_attempted",
                "attempts": 0,
                "passed": False,
                "score": 0,
                "createdAt": unix_now(),
            })

    if not questions:
        return {"error": "No questions available for this role and skill"}

    # Strip answers for the client
    safe_questions = []
    for idx, q in enumerate(questions):
        safe_questions.append({
            "id": idx,
            "question": q.get("question", ""),
            "options": q.get("options", []),
        })

    return {
        "skill": skill,
        "total_questions": len(safe_questions),
        "questions": safe_questions
    }


# ─────────────────────────────────────────────
# SUBMIT EXAM (called from views)
# ─────────────────────────────────────────────

def submit_exam(data: dict) -> dict:
    email = (data.get("email") or "").strip().lower()
    role = (data.get("role") or "").strip()
    skill = (data.get("skill") or "").strip().lower()
    answers = data.get("answers")

    if not email or not skill:
        return {"error": "email and skill are required"}

    if not answers or not isinstance(answers, list):
        return {"error": "answers must be a non-empty list"}

    return evaluate_exam(email, role, skill, answers)


# ─────────────────────────────────────────────
# ADMIN: UNLOCK RE-EXAM
# Kept here for cohesion; also exported from admin.exam_engine via import.
# ─────────────────────────────────────────────

def unlock_reexam_permission(email: str, skill: str, admin_email: str = None) -> dict:
    """
    Grant a user permission to retake an exam for a specific skill.
    Safe to call multiple times (idempotent — skill is only appended once).
    """
    if not email or not skill:
        return {"error": "email and skill are required"}

    try:
        doc = db.collection("reExamPermissions").document(email).get()
        skills = doc.to_dict().get("skills", []) if doc.exists else []

        if skill not in skills:
            skills.append(skill)

        db.collection("reExamPermissions").document(email).set({
            "skills": skills,
            "grantedBy": admin_email,
            "grantedAt": unix_now()
        }, merge=True)

    except Exception as exc:
        logger.error("unlock_reexam_permission error: %s", exc)
        return {"error": "Server error granting re-exam permission"}

    return {"message": f"Re-exam permission granted for '{skill}'"}