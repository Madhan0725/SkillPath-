import time
import logging
from ..firestore import db
from ..constants import ROLE_SKILLS

logger = logging.getLogger(__name__)


def now():
    return int(time.time())


# =========================================================
# LEVEL HELPER
# =========================================================

def calculate_user_level(pct: float) -> str:
    """Map completion percentage to a readable level label."""
    if pct >= 70:
        return "Advanced"
    if pct >= 30:
        return "Intermediate"
    return "Beginner"


# =========================================================
# CREATE ROADMAP  (legacy — still works as fallback)
# =========================================================

def create_roadmap(email, role):

    role = (role or "").strip().lower()

    # Try Firestore-managed roles first
    role_doc = db.collection("roles").document(role).get()
    if role_doc.exists:
        skills = role_doc.to_dict().get("skills", [])
    else:
        skills = ROLE_SKILLS.get(role)

    if not skills:
        return {"error": f"Invalid target role: {role}"}

    roadmap = {
        "email":     email,
        "role":      role,
        "skills":    skills,
        "createdAt": now()
    }

    db.collection("roadmaps").document(email).set(roadmap)

    return {
        "message":    "Roadmap created successfully",
        "role":       role,
        "totalSkills": len(skills)
    }


# =========================================================
# GET USER ROADMAP  (enriched — matches frontend shape)
# =========================================================

def get_user_roadmap(email):
    """
    Returns an enriched roadmap dict that the React Native frontend expects.

    Shape:
    {
      email, role,
      skill         – current active skill (first non-completed)
      progress      – 0-100 float
      days_remaining
      totalSkills, completedSkills, level,
      skills: [ { skill, completed } ]
      nodes:  [ { skill, status, order } ]   ← for timeline UI
    }
    """
    doc = db.collection("roadmaps").document(email).get()

    if not doc.exists:
        return {"error": "Roadmap not found"}

    roadmap = doc.to_dict()
    completed_doc = db.collection("completedSkills").document(email).get()
    completed = completed_doc.to_dict() if completed_doc.exists else {}

    skills = roadmap.get("skills", [])
    total  = len(skills)
    done   = sum(1 for s in skills if completed.get(s, False))
    pct    = round((done / total) * 100, 1) if total else 0
    level  = calculate_user_level(pct)

    # Current skill = first non-completed
    current_skill = ""
    for s in skills:
        if not completed.get(s, False):
            current_skill = s
            break

    # Build timeline nodes
    found_in_progress = False
    skill_status = []
    nodes        = []
    for idx, s in enumerate(skills):
        is_done = completed.get(s, False)
        if is_done:
            status = "completed"
        elif not found_in_progress:
            status = "in_progress"
            found_in_progress = True
        else:
            status = "pending"

        skill_status.append({"skill": s, "completed": is_done})
        nodes.append({"skill": s, "status": status, "order": idx})

    return {
        "email": email,
        "role":  roadmap.get("role"),
        # ── Dashboard / roadmap screen fields ──────────────────────
        "skill":          current_skill or roadmap.get("role", ""),
        "progress":       pct,
        "days_remaining": max(0, (total - done) * 7),
        "totalSkills":    total,
        "completedSkills": done,
        "level":          level,
        # ── Detail lists ───────────────────────────────────────────
        "skills": skill_status,
        "nodes":  nodes,
    }


# =========================================================
# DELETE ROADMAP (ADMIN)
# =========================================================

def delete_roadmap(email):

    doc = db.collection("roadmaps").document(email).get()

    if not doc.exists:
        return {"error": "Roadmap not found"}

    db.collection("roadmaps").document(email).delete()

    return {"message": "Roadmap deleted successfully"}


# =========================================================
# CHECK NEXT SKILL
# =========================================================

def get_next_skill(email):

    roadmap_doc = db.collection("roadmaps").document(email).get()

    if not roadmap_doc.exists:
        return {"error": "Roadmap not found"}

    skills = roadmap_doc.to_dict().get("skills", [])

    completed_doc = db.collection("completedSkills").document(email).get()
    completed = completed_doc.to_dict() if completed_doc.exists else {}

    for skill in skills:
        if not completed.get(skill):
            return {"nextSkill": skill}

    return {"message": "All skills completed"}


# =========================================================
# MARK SKILL COMPLETED
# =========================================================

def complete_skill(email, skill):

    db.collection("completedSkills") \
        .document(email) \
        .set({skill: True}, merge=True)

    return {"message": f"{skill} marked as completed"}


# =========================================================
# GET COMPLETED SKILLS
# =========================================================

def get_completed_skills(email):

    doc = db.collection("completedSkills").document(email).get()

    if not doc.exists:
        return []

    data = doc.to_dict()
    return [skill for skill, status in data.items() if status]


# =========================================================
# ADMIN: AGGREGATE ALL USERS' PROGRESS
# =========================================================

def get_all_users_progress():
    """
    Scan roadmaps collection and return progress for every user.
    Uses cached riskResults for risk level.
    Returns a list sorted by readiness descending.
    """
    try:
        roadmap_docs = list(db.collection("roadmaps").stream())
    except Exception as exc:
        logger.error("get_all_users_progress: Firestore error: %s", exc)
        return []

    results = []
    for rdoc in roadmap_docs:
        email = rdoc.id
        try:
            data = get_user_roadmap(email)
            if "error" in data:
                continue

            risk_doc = db.collection("riskResults").document(email).get()
            risk = risk_doc.to_dict().get("risk", "LOW") if risk_doc.exists else "LOW"

            results.append({
                "email":           email,
                "role":            data.get("role", ""),
                "completedSkills": data.get("completedSkills", 0),
                "totalSkills":     data.get("totalSkills", 0),
                "readiness":       data.get("progress", 0),
                "level":           data.get("level", "Beginner"),
                "risk":            risk,
            })
        except Exception as exc:
            logger.warning("get_all_users_progress: skipped %s — %s", email, exc)

    results.sort(key=lambda x: x["readiness"], reverse=True)
    return results


# =========================================================
# MENTOR: STUDENTS' PROGRESS
# =========================================================

def get_mentor_students_progress(mentor_email):
    """
    Return enriched progress for all students assigned to this mentor,
    including exam average score.
    """
    from google.cloud.firestore_v1.base_query import FieldFilter

    try:
        assignments = list(
            db.collection("mentorAssignments")
            .where(filter=FieldFilter("mentor", "==", mentor_email))
            .stream()
        )
    except Exception as exc:
        logger.error("get_mentor_students_progress error: %s", exc)
        return []

    results = []
    for asgn in assignments:
        email = asgn.id
        try:
            data = get_user_roadmap(email)
            if "error" in data:
                continue

            # User display name
            user_docs = list(
                db.collection("users")
                .where(filter=FieldFilter("email", "==", email))
                .stream()
            )
            name = email.split("@")[0]
            if user_docs:
                name = user_docs[0].to_dict().get("name", name)

            # Risk
            risk_doc = db.collection("riskResults").document(email).get()
            risk = risk_doc.to_dict().get("risk", "LOW") if risk_doc.exists else "LOW"

            # Exam average
            exam_docs = list(
                db.collection("examResults")
                .where(filter=FieldFilter("email", "==", email))
                .stream()
            )
            exam_avg = 0
            if exam_docs:
                exam_docs.sort(key=lambda x: x.to_dict().get("timestamp", 0), reverse=True)
                recent_docs = exam_docs[:10]
                scores = [e.to_dict().get("score", 0) for e in recent_docs]
                exam_avg = round(sum(scores) / len(scores), 1)

            results.append({
                "email":           email,
                "name":            name,
                "role":            data.get("role", ""),
                "completedSkills": data.get("completedSkills", 0),
                "totalSkills":     data.get("totalSkills", 0),
                "readiness":       data.get("progress", 0),
                "level":           data.get("level", "Beginner"),
                "risk":            risk,
                "examAvgScore":    exam_avg,
            })
        except Exception as exc:
            logger.warning("get_mentor_students_progress: skipped %s — %s", email, exc)

    return results