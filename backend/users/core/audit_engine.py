import time
from ..firestore import db


def now():
    return int(time.time())


# ======================================
# CREATE AUDIT LOG
# ======================================

def create_audit_log(action, performed_by, target=None, role=None, metadata=None):

    db.collection("auditLogs").add({
        "action": action,
        "performedBy": performed_by,
        "target": target,
        "role": role,
        "metadata": metadata or {},
        "timestamp": now()
    })


# ======================================
# GENERIC ACTION LOGGER
# ======================================

def log_action(email, action, metadata=None):

    create_audit_log(
        action=action,
        performed_by=email,
        target=email,
        role="system",
        metadata=metadata or {}
    )


# ======================================
# LOGIN EVENTS
# ======================================

def log_login_success(email, role):

    create_audit_log(
        action="LOGIN_SUCCESS",
        performed_by=email,
        target=email,
        role=role
    )


def log_login_failed(email):

    create_audit_log(
        action="LOGIN_FAILED",
        performed_by=email,
        target=email,
        role="unknown"
    )


# ======================================
# PROFILE EVENTS
# ======================================

def log_profile_updated(email, role):

    create_audit_log(
        action="PROFILE_UPDATED",
        performed_by=email,
        target=email,
        role=role
    )


# ======================================
# ROADMAP EVENTS
# ======================================

def log_roadmap_generated(email, role):

    create_audit_log(
        action="ROADMAP_GENERATED",
        performed_by=email,
        target=email,
        role=role
    )


# ======================================
# EXAM EVENTS
# ======================================

def log_exam_submitted(email, skill, score, passed):

    create_audit_log(
        action="EXAM_SUBMITTED",
        performed_by=email,
        target=email,
        role="user",
        metadata={
            "skill": skill,
            "score": score,
            "passed": passed
        }
    )


# ======================================
# USER MANAGEMENT EVENTS
# ======================================

def log_user_blocked(admin_email, user_email):

    create_audit_log(
        action="USER_BLOCKED",
        performed_by=admin_email,
        target=user_email,
        role="admin"
    )


def log_user_unblocked(admin_email, user_email):

    create_audit_log(
        action="USER_UNBLOCKED",
        performed_by=admin_email,
        target=user_email,
        role="admin"
    )


# ======================================
# ROLE EVENTS
# ======================================

def log_role_changed(email, new_role):

    create_audit_log(
        action="ROLE_CHANGED",
        performed_by=email,
        target=email,
        role="user",
        metadata={"newRole": new_role}
    )


# ======================================
# RE-EXAM EVENTS
# ======================================

def log_reexam_granted(admin_email, user_email, skill):

    create_audit_log(
        action="REEXAM_GRANTED",
        performed_by=admin_email,
        target=user_email,
        role="admin",
        metadata={"skill": skill}
    )


# ======================================
# GET LATEST LOGS
# ======================================

def get_latest_logs(limit=50):

    logs = db.collection("auditLogs") \
        .order_by("timestamp", direction="DESCENDING") \
        .limit(limit) \
        .stream()

    return [
        {"id": log.id, **log.to_dict()}
        for log in logs
    ]


# ======================================
# GET USER LOGS
# ======================================

def get_user_logs(email, limit=20):

    logs = db.collection("auditLogs") \
        .where("target", "==", email) \
        .order_by("timestamp", direction="DESCENDING") \
        .limit(limit) \
        .stream()

    return [
        {"id": log.id, **log.to_dict()}
        for log in logs
    ]


# ======================================
# GET LOGS BY DATE RANGE
# ======================================

def get_logs_by_date(start_timestamp, end_timestamp, limit=100):

    logs = db.collection("auditLogs") \
        .where("timestamp", ">=", start_timestamp) \
        .where("timestamp", "<=", end_timestamp) \
        .order_by("timestamp", direction="DESCENDING") \
        .limit(limit) \
        .stream()

    return [
        {"id": log.id, **log.to_dict()}
        for log in logs
    ]


# ======================================
# DELETE OLD LOGS (90 DAYS)
# ======================================

def cleanup_old_logs():

    threshold = now() - (90 * 86400)

    old_logs = db.collection("auditLogs") \
        .where("timestamp", "<", threshold) \
        .stream()

    deleted = 0

    for log in old_logs:
        db.collection("auditLogs").document(log.id).delete()
        deleted += 1

    return {
        "message": "Old logs deleted",
        "deletedCount": deleted
    }