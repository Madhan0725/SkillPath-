import time
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter
from ..notification_engine import create_notification


def now():
    return int(time.time())


# ======================================================
# AUTO ASSIGN MENTOR (USED BY RISK ENGINE)
# ======================================================

def auto_assign_mentor(user_email):

    # check if mentor already assigned
    doc = db.collection("mentorAssignments").document(user_email).get()

    if doc.exists:
        return {"message": "Mentor already assigned"}

    mentors = db.collection("mentors") \
        .where(filter=FieldFilter("status", "==", "ACTIVE")) \
        .stream()

    mentor_list = [m.to_dict().get("email") for m in mentors]

    if not mentor_list:
        return {"error": "No mentors available"}

    mentor_email = mentor_list[0]

    db.collection("mentorAssignments").document(user_email).set({
        "mentor": mentor_email,
        "assignedAt": now()
    })

    create_notification(
        user_email,
        f"A mentor has been assigned to help you: {mentor_email}",
        "MENTOR_ASSIGNED"
    )

    create_notification(
        mentor_email,
        f"You have been assigned a new student: {user_email}",
        "NEW_STUDENT"
    )

    return {
        "mentor": mentor_email
    }


# ======================================================
# GET STUDENTS ASSIGNED TO MENTOR
# ======================================================

def get_mentor_students(mentor_email):

    docs = db.collection("mentorAssignments") \
        .where(filter=FieldFilter("mentor", "==", mentor_email)) \
        .stream()

    students = []
    
    from .analytics_engine import get_skill_progress
    from ..user.risk_engine import calculate_risk

    for doc in docs:
        email = doc.id
        
        user_docs = list(db.collection("users").where(filter=FieldFilter("email", "==", email)).stream())
        if not user_docs:
            continue
            
        data = user_docs[0].to_dict()
        prog = get_skill_progress(email)
        risk_data = calculate_risk(email)
        
        students.append({
            "id": email,
            "name": data.get("name", email.split('@')[0]),
            "email": email,
            "skill": data.get("targetRole", "No Role"),
            "progress": prog.get("completionPercentage", 0),
            "risk": risk_data.get("risk", "LOW"),
            "tasks_done": prog.get("completedSkills", 0),
            "tasks_total": prog.get("totalSkills", 0)
        })

    return {
        "mentor": mentor_email,
        "students": students
    }


# ======================================================
# MANUAL ASSIGN MENTOR (ADMIN)
# ======================================================

def assign_mentor(user_email, mentor_email):

    db.collection("mentorAssignments").document(user_email).set({
        "mentor": mentor_email,
        "assignedAt": now()
    })

    create_notification(
        user_email,
        f"You have been assigned a mentor: {mentor_email}",
        "MENTOR_ASSIGNED"
    )

    return {
        "message": "Mentor assigned successfully"
    }


# ======================================================
# REMOVE MENTOR
# ======================================================

def remove_mentor(user_email):

    doc = db.collection("mentorAssignments").document(user_email).get()

    if not doc.exists:
        return {"error": "No mentor assigned"}

    mentor_email = doc.to_dict().get("mentor")

    db.collection("mentorAssignments").document(user_email).delete()

    create_notification(
        user_email,
        "Your mentor has been removed",
        "MENTOR_REMOVED"
    )

    create_notification(
        mentor_email,
        f"Student {user_email} has been removed from your mentorship",
        "MENTOR_REMOVED"
    )

    return {"message": "Mentor removed successfully"}


# ======================================================
# GET USER MENTOR
# ======================================================

def get_user_mentor(email):

    doc = db.collection("mentorAssignments").document(email).get()

    if not doc.exists:
        return {"mentor": None}

    return {
        "mentor": doc.to_dict().get("mentor")
    }


# ======================================================
# GET HIGH RISK STUDENTS FOR MENTOR
# ======================================================

def get_high_risk_students(mentor_email):

    assignments = db.collection("mentorAssignments") \
        .where(filter=FieldFilter("mentor", "==", mentor_email)) \
        .stream()

    students = []

    for a in assignments:

        email = a.id

        risk_doc = db.collection("riskResults").document(email).get()

        if risk_doc.exists:

            data = risk_doc.to_dict()

            if data.get("risk") == "HIGH":

                students.append({
                    "email": email,
                    "risk": data.get("risk"),
                    "score": data.get("score")
                })

    return students