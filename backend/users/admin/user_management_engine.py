import time
import logging
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter
from ..core.audit_engine import create_audit_log

logger = logging.getLogger(__name__)


def now():
    return int(time.time())


# ==============================
# GET ALL USERS
# ==============================

def get_all_users():

    users = db.collection("users").stream()

    data = []

    for user in users:
        u = user.to_dict()
        u["id"] = user.id
        data.append(u)

    return data


# ==============================
# GET USER DETAILS
# ==============================

def get_user_details(email):

    docs = db.collection("users").where(filter=FieldFilter("email", "==", email)).stream()

    for doc in docs:
        return doc.to_dict()

    return {"error": "User not found"}


# ==============================
# BLOCK USER
# ==============================

def block_user(admin_email, email):

    docs = db.collection("users").where(filter=FieldFilter("email", "==", email)).stream()

    for doc in docs:

        db.collection("users").document(doc.id).update({
            "status": "BLOCKED",
            "updatedAt": now()
        })

        create_audit_log(
            action="USER_BLOCKED",
            performed_by=admin_email,
            target=email,
            role="admin"
        )

        return {"message": "User blocked successfully"}

    return {"error": "User not found"}


# ==============================
# UNBLOCK USER
# ==============================

def unblock_user(admin_email, email):

    docs = db.collection("users").where(filter=FieldFilter("email", "==", email)).stream()

    for doc in docs:

        db.collection("users").document(doc.id).update({
            "status": "ACTIVE",
            "updatedAt": now()
        })

        create_audit_log(
            action="USER_UNBLOCKED",
            performed_by=admin_email,
            target=email,
            role="admin"
        )

        return {"message": "User unblocked successfully"}

    return {"error": "User not found"}


# ==============================
# DELETE USER
# ==============================

def delete_user(admin_email, email):

    docs = list(db.collection("users").where(filter=FieldFilter("email", "==", email)).stream())

    if not docs:
        return {"error": "User not found"}

    # Delete the user document first
    try:
        db.collection("users").document(docs[0].id).delete()
    except Exception as exc:
        logger.error("delete_user: failed to delete user doc for %s: %s", email, exc)
        return {"error": "Failed to delete user"}

    # ── Cascade: email-keyed documents ────────────────────────────────────
    email_keyed_collections = [
        "profiles",
        "roadmaps",
        "tasks",
        "activity",
        "mentorAssignments",
        "riskResults",
        "otp",
        "reExamPermissions",   # exam re-attempt permissions (was missing)
        "completedSkills",     # skill completion tracking (was missing)
    ]
    for coll in email_keyed_collections:
        try:
            db.collection(coll).document(email).delete()
        except Exception as exc:
            logger.warning("delete_user: could not delete %s/%s: %s", coll, email, exc)

    # ── Cascade: query-based collections ──────────────────────────────────
    query_based_collections = [
        ("examResults",       "email"),
        ("riskHistory",       "email"),
        ("userCertificates",  "email"),
        ("notifications",     "email"),
    ]
    for coll, field in query_based_collections:
        try:
            for r in db.collection(coll).where(filter=FieldFilter(field, "==", email)).stream():
                db.collection(coll).document(r.id).delete()
        except Exception as exc:
            logger.warning("delete_user: could not delete from %s for %s: %s", coll, email, exc)

    # ── Cascade: chats + messages ──────────────────────────────────────────
    try:
        for c in db.collection("chats").where(filter=FieldFilter("user", "==", email)).stream():
            try:
                for m in db.collection("messages").where(filter=FieldFilter("chatId", "==", c.id)).stream():
                    db.collection("messages").document(m.id).delete()
                db.collection("chats").document(c.id).delete()
            except Exception as exc:
                logger.warning("delete_user: could not delete chat %s for %s: %s", c.id, email, exc)
    except Exception as exc:
        logger.warning("delete_user: could not query chats for %s: %s", email, exc)

    # ── Audit log ──────────────────────────────────────────────────────────
    try:
        create_audit_log(
            action="USER_DELETED",
            performed_by=admin_email,
            target=email,
            role="admin"
        )
    except Exception as exc:
        logger.warning("delete_user: audit log failed for %s: %s", email, exc)

    return {"message": "User and all associated data deleted successfully"}


# ==============================
# RESET USER PASSWORD
# ==============================

def admin_reset_password(admin_email, email, new_password):

    for collection in ["users", "mentors"]:
        docs = list(db.collection(collection).where(filter=FieldFilter("email", "==", email)).stream())

        if docs:
            doc = docs[0]
            db.collection(collection).document(doc.id).update({
                "password": new_password,
                "updatedAt": now()
            })

            create_audit_log(
                action=f"{collection.upper()}_PASSWORD_RESET",
                performed_by=admin_email,
                target=email,
                role="admin"
            )

            role_type = "User" if collection == "users" else "Mentor"
            return {"message": f"{role_type} password reset successfully"}

    return {"error": "User/Mentor not found"}


# ==============================
# CHANGE USER ROLE
# ==============================

def change_user_role(admin_email, email, new_role):

    docs = db.collection("users").where(filter=FieldFilter("email", "==", email)).stream()

    for doc in docs:

        db.collection("users").document(doc.id).update({
            "role": new_role,
            "updatedAt": now()
        })

        create_audit_log(
            action="ROLE_CHANGED",
            performed_by=admin_email,
            target=email,
            role="admin",
            metadata={"newRole": new_role}
        )

        return {"message": "User role updated"}

    return {"error": "User not found"}