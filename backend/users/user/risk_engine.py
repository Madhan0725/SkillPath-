import time
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter
from ..notification_engine import send_risk_alert_notification
from ..mentor.mentor_engine import auto_assign_mentor


def now():
    return int(time.time())


# =========================================================
# SYSTEM CONFIG – GET RISK THRESHOLD
# =========================================================

def get_risk_threshold():

    doc = db.collection("systemConfig").document("risk").get()

    if doc.exists:
        return doc.to_dict()

    default = {
        "failLimit": 3,
        "inactiveLimit": 5,
        "lowScore": 40,
        "mediumScore": 70
    }

    db.collection("systemConfig").document("risk").set(default)

    return default


# =========================================================
# ADMIN – UPDATE RISK THRESHOLD
# =========================================================

def update_risk_threshold(low=None, medium=None, fail=None, inactive=None):

    config = {}

    if low is not None:
        config["lowScore"] = low

    if medium is not None:
        config["mediumScore"] = medium

    if fail is not None:
        config["failLimit"] = fail

    if inactive is not None:
        config["inactiveLimit"] = inactive

    db.collection("systemConfig").document("risk").set(config, merge=True)

    return {"message": "Risk configuration updated successfully"}


# =========================================================
# EXAM FAILURE COUNT
# =========================================================

def get_failed_exams(email):

    results = db.collection("examResults") \
        .where(filter=FieldFilter("email", "==", email)) \
        .where(filter=FieldFilter("passed", "==", False)) \
        .stream()

    return len(list(results))


# =========================================================
# LAST EXAM SCORE
# =========================================================

def get_last_exam_score(email):

    results = db.collection("examResults") \
        .where(filter=FieldFilter("email", "==", email)) \
        .stream()

    docs = [r.to_dict() for r in results]

    if not docs:
        return 0

    # Sort in Python — avoids composite index requirement
    docs.sort(key=lambda d: d.get("timestamp", 0), reverse=True)

    return docs[0].get("score", 0)


# =========================================================
# INACTIVE DAYS
# =========================================================

def get_inactive_days(email):

    doc = db.collection("activity").document(email).get()

    if not doc.exists:
        return 999

    last_active = doc.to_dict().get("lastActive", 0)

    return (now() - last_active) / 86400


# =========================================================
# SAVE RISK HISTORY
# =========================================================

def save_risk_history(email, risk_level, score):

    db.collection("riskHistory").add({
        "email": email,
        "risk": risk_level,
        "score": score,
        "timestamp": now()
    })


# =========================================================
# MAIN RISK CALCULATION
# =========================================================

def calculate_risk(email):

    config = get_risk_threshold()

    fail_limit = config.get("failLimit", 3)
    inactive_limit = config.get("inactiveLimit", 5)
    low_score_limit = config.get("lowScore", 40)
    medium_score_limit = config.get("mediumScore", 70)

    failed_exams = get_failed_exams(email)
    last_score = get_last_exam_score(email)
    inactive_days = get_inactive_days(email)

    risk = "LOW"
    reasons = []

    # Score based risk
    if last_score < low_score_limit:
        risk = "HIGH"
        reasons.append("Very low exam performance")

    elif last_score < medium_score_limit:
        risk = "MEDIUM"
        reasons.append("Average performance")

    # Fail rule
    if failed_exams >= fail_limit:
        risk = "HIGH"
        reasons.append("Multiple failed exams")

    # Inactivity rule
    if inactive_days > inactive_limit:
        risk = "HIGH"
        reasons.append("Inactive for many days")

    # Save history
    save_risk_history(email, risk, last_score)

    # Save latest result
    db.collection("riskResults").document(email).set({
        "risk": risk,
        "score": last_score,
        "failedExams": failed_exams,
        "inactiveDays": inactive_days,
        "updatedAt": now()
    })

    # High risk actions
    if risk == "HIGH":
        auto_assign_mentor(email)
        send_risk_alert_notification(email, risk)

    return {
        "risk": risk,
        "lastScore": last_score,
        "failedExams": failed_exams,
        "inactiveDays": round(inactive_days, 1),
        "reasons": reasons if reasons else ["Stable performance"],
        "mentorAlert": risk == "HIGH"
    }


# =========================================================
# RISK HISTORY FOR GRAPH
# =========================================================

def get_risk_history(email):

    history = db.collection("riskHistory") \
        .where(filter=FieldFilter("email", "==", email)) \
        .stream()

    docs = [h.to_dict() | {"id": h.id} for h in history]

    # Sort in Python — avoids composite index requirement
    docs.sort(key=lambda d: d.get("timestamp", 0))

    return [
        {
            "id": d["id"],
            "risk": d.get("risk"),
            "score": d.get("score"),
            "timestamp": d.get("timestamp")
        }
        for d in docs
    ]


# =========================================================
# ADMIN – GET HIGH RISK USERS
# =========================================================

def get_high_risk_users():

    docs = db.collection("riskResults") \
        .where(filter=FieldFilter("risk", "==", "HIGH")) \
        .stream()

    users = []

    for d in docs:
        data = d.to_dict()

        users.append({
            "email": d.id,
            "risk": data.get("risk"),
            "score": data.get("score"),
            "failedExams": data.get("failedExams"),
            "inactiveDays": data.get("inactiveDays")
        })

    return users