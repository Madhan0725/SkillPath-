import time
import requests
from .firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter


def now():
    return int(time.time())


# ======================================================
# CREATE NOTIFICATION
# ======================================================

def create_notification(email, message, notif_type="GENERAL"):

    doc_ref = db.collection("notifications").add({
        "email": email,
        "message": message,
        "type": notif_type,
        "read": False,
        "timestamp": now()
    })
    
    return {
        "message": "Notification created",
        "id": doc_ref[1].id
    }


# ======================================================
# GET USER NOTIFICATIONS
# ======================================================

def get_user_notifications(email):

    docs = db.collection("notifications") \
        .where(filter=FieldFilter("email", "==", email)) \
        .stream()

    results = []

    for doc in docs:
        data = doc.to_dict()
        data["id"] = doc.id
        results.append(data)
        
    # Sort in python to bypass Firestore composite index requirement
    results.sort(key=lambda x: x.get("timestamp", 0), reverse=True)

    return results


# ======================================================
# GET UNREAD COUNT
# ======================================================

def get_unread_count(email):

    docs = db.collection("notifications") \
        .where(filter=FieldFilter("email", "==", email)) \
        .where(filter=FieldFilter("read", "==", False)) \
        .stream()

    return {
        "unreadCount": len(list(docs))
    }


# ======================================================
# MARK ONE NOTIFICATION READ
# ======================================================

def mark_notification_read(notification_id):

    doc_ref = db.collection("notifications").document(notification_id)

    doc = doc_ref.get()

    if not doc.exists:
        return {"error": "Notification not found"}

    doc_ref.update({
        "read": True
    })

    return {"message": "Notification marked as read"}


# ======================================================
# MARK ALL NOTIFICATIONS READ
# ======================================================

def mark_all_as_read(email):

    docs = db.collection("notifications") \
        .where(filter=FieldFilter("email", "==", email)) \
        .where(filter=FieldFilter("read", "==", False)) \
        .stream()

    count = 0

    for doc in docs:
        db.collection("notifications").document(doc.id).update({
            "read": True
        })
        count += 1

    return {
        "message": f"{count} notifications marked as read"
    }


# ======================================================
# DELETE SINGLE NOTIFICATION
# ======================================================

def delete_notification(notification_id):

    doc_ref = db.collection("notifications").document(notification_id)

    doc = doc_ref.get()

    if not doc.exists:
        return {"error": "Notification not found"}

    doc_ref.delete()

    return {"message": "Notification deleted"}


# ======================================================
# DELETE ALL USER NOTIFICATIONS
# ======================================================

def delete_user_notifications(email):

    docs = db.collection("notifications") \
        .where(filter=FieldFilter("email", "==", email)) \
        .stream()

    count = 0

    for doc in docs:
        db.collection("notifications").document(doc.id).delete()
        count += 1

    return {
        "message": f"{count} notifications deleted"
    }


# ======================================================
# AUTO DELETE OLD NOTIFICATIONS
# ======================================================

def delete_old_notifications(days=30):

    cutoff_time = now() - (days * 86400)

    docs = db.collection("notifications") \
        .where(filter=FieldFilter("timestamp", "<", cutoff_time)) \
        .stream()

    count = 0

    for doc in docs:
        db.collection("notifications").document(doc.id).delete()
        count += 1

    return {
        "deleted": count
    }


# ======================================================
# RISK ALERT NOTIFICATION
# ======================================================

def send_risk_alert_notification(email, risk_level):

    return create_notification(
        email,
        f"Your account is marked as {risk_level} risk. Please improve your performance.",
        "RISK_ALERT"
    )