import time
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter
from ..notification_engine import create_notification
from ..core.audit_engine import log_action


def now():
    return int(time.time())


# ======================================
# GET ALL MENTORS
# ======================================

def get_all_mentors():

    mentors = []
    docs = db.collection("mentors").stream()

    for doc in docs:
        data = doc.to_dict()
        data["id"] = doc.id
        data["name"] = data.get("name") or data.get("email", "?").split("@")[0]
        
        email = data.get("email")
        count = 0
        if email:
            assignments = db.collection("mentorAssignments") \
                .where(filter=FieldFilter("mentor", "==", email)) \
                .stream()
            count = len(list(assignments))
            
        data["total_students"] = count
        mentors.append(data)

    return mentors


# ======================================
# APPROVE MENTOR
# ======================================

def approve_mentor(email, admin_email):

    docs = db.collection("mentors").where(filter=FieldFilter("email", "==", email)).stream()

    for doc in docs:
        db.collection("mentors").document(doc.id).update({
            "approved": True,
            "status": "ACTIVE",
            "updatedAt": now()
        })

        create_notification(
            email,
            "Your mentor account has been approved.",
            "MENTOR_APPROVED"
        )

        log_action(admin_email, "MENTOR_APPROVED", email)

        return {"message": "Mentor approved successfully"}

    return {"error": "Mentor not found"}


# ======================================
# BLOCK MENTOR
# ======================================

def block_mentor(email, admin_email):

    docs = db.collection("mentors").where(filter=FieldFilter("email", "==", email)).stream()

    for doc in docs:
        db.collection("mentors").document(doc.id).update({
            "status": "BLOCKED",
            "updatedAt": now()
        })

        create_notification(
            email,
            "Your mentor account has been blocked.",
            "MENTOR_BLOCKED"
        )

        log_action(admin_email, "MENTOR_BLOCKED", email)

        return {"message": "Mentor blocked successfully"}

    return {"error": "Mentor not found"}


# ======================================
# UNBLOCK MENTOR
# ======================================

def unblock_mentor(email, admin_email):

    docs = db.collection("mentors").where(filter=FieldFilter("email", "==", email)).stream()

    for doc in docs:
        db.collection("mentors").document(doc.id).update({
            "status": "ACTIVE",
            "updatedAt": now()
        })

        create_notification(
            email,
            "Your mentor account has been unblocked.",
            "MENTOR_UNBLOCKED"
        )

        log_action(admin_email, "MENTOR_UNBLOCKED", email)

        return {"message": "Mentor unblocked successfully"}

    return {"error": "Mentor not found"}


# ======================================
# DELETE MENTOR
# ======================================

def delete_mentor(email, admin_email):

    docs = db.collection("mentors").where(filter=FieldFilter("email", "==", email)).stream()

    for doc in docs:
        db.collection("mentors").document(doc.id).delete()

        # Cascade Deletions
        for coll in ["mentorProfiles", "activity", "otp"]:
            db.collection(coll).document(email).delete()

        for r in db.collection("notifications").where(filter=FieldFilter("email", "==", email)).stream():
            db.collection("notifications").document(r.id).delete()

        for r in db.collection("mentorAssignments").where(filter=FieldFilter("mentor", "==", email)).stream():
            db.collection("mentorAssignments").document(r.id).delete()

        for c in db.collection("chats").where(filter=FieldFilter("mentor", "==", email)).stream():
            for m in db.collection("messages").where(filter=FieldFilter("chatId", "==", c.id)).stream():
                db.collection("messages").document(m.id).delete()
            db.collection("chats").document(c.id).delete()

        # Try to notify them (might fail if email is bad, but that's fine)
        create_notification(
            email,
            "Your mentor account has been removed by admin.",
            "MENTOR_DELETED"
        )

        log_action(admin_email, "MENTOR_DELETED", email)

        return {"message": "Mentor and all associated data deleted successfully"}

    return {"error": "Mentor not found"}


# ======================================
# RESET MENTOR PASSWORD
# ======================================

def reset_mentor_password(email, new_password, admin_email):

    docs = db.collection("mentors").where(filter=FieldFilter("email", "==", email)).stream()

    for doc in docs:
        db.collection("mentors").document(doc.id).update({
            "password": new_password,
            "updatedAt": now()
        })

        create_notification(
            email,
            "Your password has been reset by admin.",
            "MENTOR_PASSWORD_RESET"
        )

        log_action(admin_email, "MENTOR_PASSWORD_RESET", email)

        return {"message": "Password reset successfully"}

    return {"error": "Mentor not found"}


# ======================================
# ASSIGN MENTOR TO USER
# ======================================

def assign_mentor_to_user(mentor_email, user_email, admin_email):

    db.collection("mentorAssignments").document(user_email).set({
        "mentor": mentor_email,
        "assignedAt": now()
    })

    create_notification(
        user_email,
        f"You have been assigned a mentor: {mentor_email}",
        "MENTOR_ASSIGNED"
    )

    log_action(admin_email, "MENTOR_ASSIGNED", f"{mentor_email} -> {user_email}")

    return {"message": "Mentor assigned successfully"}


# ======================================
# REMOVE MENTOR FROM USER
# ======================================

def remove_mentor_from_user(user_email, admin_email):

    doc = db.collection("mentorAssignments").document(user_email).get()

    if not doc.exists:
        return {"error": "No mentor assigned"}

    mentor_email = doc.to_dict().get("mentor")

    db.collection("mentorAssignments").document(user_email).delete()

    create_notification(
        user_email,
        "Your mentor has been removed by admin.",
        "MENTOR_REMOVED"
    )

    log_action(admin_email, "MENTOR_REMOVED", f"{mentor_email} -> {user_email}")

    return {"message": "Mentor removed successfully"}


# ======================================
# GET MENTOR STUDENTS
# ======================================

def get_mentor_students(mentor_email):

    students = []

    docs = db.collection("mentorAssignments") \
        .where(filter=FieldFilter("mentor", "==", mentor_email)) \
        .stream()

    for doc in docs:
        students.append(doc.id)

    return {
        "mentor": mentor_email,
        "students": students
    }