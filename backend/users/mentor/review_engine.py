import time
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter


def now():
    return int(time.time())


# ======================================
# SCHEDULE REVIEW SESSION
# ======================================

def schedule_review(mentor_email, student_email, review_timestamp):

    review_data = {
        "mentor": mentor_email,
        "student": student_email,
        "reviewTime": review_timestamp,
        "status": "SCHEDULED",
        "createdAt": now(),
        "notes": ""
    }

    doc_ref = db.collection("reviewSessions").add(review_data)

    return {
        "message": "Review session scheduled",
        "reviewId": doc_ref[1].id
    }


# ======================================
# UPDATE REVIEW STATUS
# ======================================

def update_review_status(review_id, status):

    doc = db.collection("reviewSessions").document(review_id).get()

    if not doc.exists:
        return {"error": "Review session not found"}

    db.collection("reviewSessions").document(review_id).update({
        "status": status
    })

    return {"message": "Review status updated"}


# ======================================
# CANCEL REVIEW
# ======================================

def cancel_review(review_id):

    doc = db.collection("reviewSessions").document(review_id).get()

    if not doc.exists:
        return {"error": "Review session not found"}

    db.collection("reviewSessions").document(review_id).update({
        "status": "CANCELLED"
    })

    return {"message": "Review cancelled"}


# ======================================
# COMPLETE REVIEW
# ======================================

def complete_review(review_id, notes):

    doc = db.collection("reviewSessions").document(review_id).get()

    if not doc.exists:
        return {"error": "Review session not found"}

    db.collection("reviewSessions").document(review_id).update({
        "status": "COMPLETED",
        "notes": notes,
        "completedAt": now()
    })

    return {"message": "Review completed"}


# ======================================
# GET MENTOR REVIEWS
# ======================================

def get_mentor_reviews(mentor_email):

    sessions = list(db.collection("reviewSessions") \
        .where(filter=FieldFilter("mentor", "==", mentor_email)) \
        .stream())

    # Sort in memory
    sessions.sort(key=lambda s: s.to_dict().get("reviewTime", ""))

    return [
        {"id": s.id, **s.to_dict()}
        for s in sessions
    ]


# ======================================
# GET STUDENT REVIEWS
# ======================================

def get_student_reviews(student_email):

    sessions = list(db.collection("reviewSessions") \
        .where(filter=FieldFilter("student", "==", student_email)) \
        .stream())
        
    sessions.sort(key=lambda x: x.to_dict().get("reviewTime", ""))

    return [
        {"id": s.id, **s.to_dict()}
        for s in sessions
    ]


# ======================================
# AUTO MARK EXPIRED REVIEWS
# ======================================

def expire_past_reviews():

    current_time = now()

    sessions = db.collection("reviewSessions") \
        .where(filter=FieldFilter("status", "==", "SCHEDULED")) \
        .stream()

    expired_count = 0

    for session in sessions:

        data = session.to_dict()

        if data.get("reviewTime", 0) < current_time:

            db.collection("reviewSessions").document(session.id).update({
                "status": "MISSED"
            })

            expired_count += 1

    return {
        "message": "Expired reviews updated",
        "expiredCount": expired_count
    }


# ======================================
# REVIEW HISTORY FOR ANALYTICS
# ======================================

def get_review_history(student_email):

    sessions = list(db.collection("reviewSessions") \
        .where(filter=FieldFilter("student", "==", student_email)) \
        .stream())
        
    sessions.sort(key=lambda x: x.to_dict().get("reviewTime", ""))

    history = []

    for s in sessions:

        data = s.to_dict()

        history.append({
            "reviewTime": data.get("reviewTime"),
            "status": data.get("status"),
            "notes": data.get("notes")
        })

    return history