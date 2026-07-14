import time
import random
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter


def now():
    return int(time.time())


# ======================================
# ASSIGN STUDENT TO MENTOR
# ======================================

def assign_student(mentor_email, student_email):

    db.collection("mentorAssignments").document(student_email).set({
        "mentor": mentor_email,
        "assignedAt": now()
    })

    db.collection("users").document(student_email).update({
        "mentor": mentor_email
    })

    return {"message": "Student assigned successfully"}


# ======================================
# REMOVE STUDENT FROM MENTOR
# ======================================

def remove_student(mentor_email, student_email):

    assignment = db.collection("mentorAssignments").document(student_email).get()

    if not assignment.exists:
        return {"error": "Student not assigned"}

    if assignment.to_dict().get("mentor") != mentor_email:
        return {"error": "Not assigned to this mentor"}

    db.collection("mentorAssignments").document(student_email).delete()

    db.collection("users").document(student_email).update({
        "mentor": None
    })

    return {"message": "Student removed successfully"}


# ======================================
# GET ASSIGNED STUDENTS
# ======================================

def get_students(mentor_email):

    assignments = db.collection("mentorAssignments") \
        .where(filter=FieldFilter("mentor", "==", mentor_email)) \
        .stream()

    students = []

    for a in assignments:

        user_doc = db.collection("users").document(a.id).get()

        if user_doc.exists:
            students.append(user_doc.to_dict())

    return students


# ======================================
# GET STUDENT DETAILS
# ======================================

def get_student_details(student_email):

    user_doc = db.collection("users").document(student_email).get()

    if not user_doc.exists:
        return {"error": "Student not found"}

    profile_doc = db.collection("profiles").document(student_email).get()
    roadmap_doc = db.collection("roadmaps").document(student_email).get()

    return {
        "basic": user_doc.to_dict(),
        "profile": profile_doc.to_dict() if profile_doc.exists else {},
        "roadmap": roadmap_doc.to_dict() if roadmap_doc.exists else {}
    }


# ======================================
# SEND FEEDBACK
# ======================================

def send_feedback(mentor_email, student_email, message):

    db.collection("feedback").add({
        "mentor": mentor_email,
        "student": student_email,
        "message": message,
        "timestamp": now()
    })

    return {"message": "Feedback sent"}


# ======================================
# GET STUDENT FEEDBACK
# ======================================

def get_student_feedback(student_email):

    feedbacks = db.collection("feedback") \
        .where(filter=FieldFilter("student", "==", student_email)) \
        .order_by("timestamp", direction="DESCENDING") \
        .stream()

    return [
        {"id": f.id, **f.to_dict()}
        for f in feedbacks
    ]


# ======================================
# SCHEDULE REVIEW SESSION
# ======================================

def schedule_review(mentor_email, student_email, review_time):

    db.collection("reviewSessions").add({
        "mentor": mentor_email,
        "student": student_email,
        "reviewTime": review_time,
        "createdAt": now(),
        "status": "SCHEDULED"
    })

    return {"message": "Review session scheduled"}


# ======================================
# GET REVIEW SESSIONS
# ======================================

def get_review_sessions(mentor_email):

    sessions = db.collection("reviewSessions") \
        .where(filter=FieldFilter("mentor", "==", mentor_email)) \
        .stream()

    return [
        {"id": s.id, **s.to_dict()}
        for s in sessions
    ]


# ======================================
# APPROVE CERTIFICATE
# ======================================

def approve_certificate(mentor_email, student_email, skill):

    db.collection("certificateApprovals").add({
        "mentor": mentor_email,
        "student": student_email,
        "skill": skill,
        "approvedAt": now()
    })

    return {"message": "Certificate approved"}


# ======================================
# GET RISK ALERTS
# ======================================

def get_risk_alerts(mentor_email):

    students = get_students(mentor_email)

    alerts = []

    for student in students:

        email = student.get("email")

        risk_doc = db.collection("riskResults").document(email).get()

        if risk_doc.exists:

            data = risk_doc.to_dict()

            if data.get("risk") in ["HIGH", "MEDIUM"]:
                alerts.append({
                    "student": email,
                    "risk": data.get("risk"),
                    "reason": data.get("reason")
                })

    return alerts


# ======================================
# MENTOR DASHBOARD
# ======================================

def mentor_dashboard(mentor_email):

    students = get_students(mentor_email)

    total = len(students)
    high_risk = 0

    for student in students:

        email = student.get("email")

        risk_doc = db.collection("riskResults").document(email).get()

        if risk_doc.exists:

            if risk_doc.to_dict().get("risk") == "HIGH":
                high_risk += 1

    return {
        "totalStudents": total,
        "highRiskStudents": high_risk
    }


# ======================================
# AUTO ASSIGN MENTOR
# ======================================

def auto_assign_mentor(user_email):

    mentors = list(db.collection("mentors").stream())

    if not mentors:
        return None

    selected = random.choice(mentors)

    mentor_email = selected.to_dict().get("email")

    db.collection("mentorAssignments").document(user_email).set({
        "mentor": mentor_email,
        "assignedAt": now()
    })

    db.collection("users").document(user_email).update({
        "mentor": mentor_email
    })

    return mentor_email


# ============================================================
# ROLE PERMISSION GUARDS
# Called by views.py to enforce role-based access control.
# Return None  → caller is allowed.
# Return dict  → caller is denied (pass as response with 403).
# ============================================================

def admin_only(email: str) -> dict | None:
    """Allow only verified admins."""
    if not email:
        return {"error": "Admin email required"}

    try:
        docs = list(
            db.collection("admins")
            .where(filter=FieldFilter("email", "==", email))
            .stream()
        )
    except Exception:
        return {"error": "Server error during permission check"}

    if not docs:
        return {"error": "Access denied: admin only"}

    data = docs[0].to_dict()

    from ..constants import ACCOUNT_BLOCKED
    if data.get("status") == ACCOUNT_BLOCKED:
        return {"error": "Admin account is blocked"}

    return None


def mentor_only(email: str) -> dict | None:
    """Allow only verified, active mentors."""
    if not email:
        return {"error": "Mentor email required"}

    try:
        docs = list(
            db.collection("mentors")
            .where(filter=FieldFilter("email", "==", email))
            .stream()
        )
    except Exception:
        return {"error": "Server error during permission check"}

    if not docs:
        return {"error": "Access denied: mentor only"}

    data = docs[0].to_dict()

    from ..constants import ACCOUNT_BLOCKED
    if data.get("status") == ACCOUNT_BLOCKED:
        return {"error": "Mentor account is blocked"}

    return None


def user_only(email: str) -> dict | None:
    """Allow only verified, active users."""
    if not email:
        return {"error": "User email required"}

    try:
        docs = list(
            db.collection("users")
            .where(filter=FieldFilter("email", "==", email))
            .stream()
        )
    except Exception:
        return {"error": "Server error during permission check"}

    if not docs:
        return {"error": "Access denied: user only"}

    data = docs[0].to_dict()

    from ..constants import ACCOUNT_BLOCKED
    if data.get("status") == ACCOUNT_BLOCKED:
        return {"error": "User account is blocked"}

    return None


def can_retake_exam(email: str, skill: str) -> bool:
    """
    Check if admin has granted re-exam permission for this user + skill.
    Used by exam_engine.py when attempt count >= MAX_ATTEMPTS.
    """
    try:
        doc = db.collection("reExamPermissions").document(email).get()
        if not doc.exists:
            return False
        skills = doc.to_dict().get("skills", [])
        return skill in skills
    except Exception:
        return False