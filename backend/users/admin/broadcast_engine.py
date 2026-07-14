import time
from ..firestore import db
from ..notification_engine import create_notification
from ..core.audit_engine import log_action


def now():
    return int(time.time())


# ======================================
# SAVE BROADCAST MESSAGE
# ======================================

def save_broadcast(admin_email, title, message, target):

    db.collection("broadcasts").add({
        "title": title,
        "message": message,
        "target": target,
        "createdBy": admin_email,
        "createdAt": now()
    })


# ======================================
# SEND NOTIFICATION TO COLLECTION
# ======================================

def send_to_collection(collection_name, title, message):

    docs = db.collection(collection_name).stream()

    count = 0

    for doc in docs:

        data = doc.to_dict()
        email = data.get("email")

        if email:
            create_notification(
                email,
                f"{title} - {message}",
                "BROADCAST"
            )
            count += 1

    return count


# ======================================
# BROADCAST TO USERS
# ======================================

def broadcast_to_users(admin_email, title, message):

    count = send_to_collection("users", title, message)

    save_broadcast(admin_email, title, message, "USERS")

    log_action(admin_email, "BROADCAST_USERS", f"{count} users notified")

    return {
        "message": f"Broadcast sent to {count} users"
    }


# ======================================
# BROADCAST TO MENTORS
# ======================================

def broadcast_to_mentors(admin_email, title, message):

    count = send_to_collection("mentors", title, message)

    save_broadcast(admin_email, title, message, "MENTORS")

    log_action(admin_email, "BROADCAST_MENTORS", f"{count} mentors notified")

    return {
        "message": f"Broadcast sent to {count} mentors"
    }


# ======================================
# BROADCAST TO ALL USERS AND MENTORS
# ======================================

def broadcast_to_all(admin_email, title, message):

    user_count = send_to_collection("users", title, message)
    mentor_count = send_to_collection("mentors", title, message)

    save_broadcast(admin_email, title, message, "ALL")

    log_action(
        admin_email,
        "BROADCAST_ALL",
        f"{user_count} users and {mentor_count} mentors notified"
    )

    return {
        "message": f"Broadcast sent to {user_count} users and {mentor_count} mentors"
    }


# ======================================
# BROADCAST BY TARGET ROLE
# ======================================

def broadcast_by_role(admin_email, role, title, message):

    docs = db.collection("users") \
        .where("target_role", "==", role) \
        .stream()

    count = 0

    for doc in docs:

        email = doc.to_dict().get("email")

        if email:
            create_notification(
                email,
                f"{title} - {message}",
                "ROLE_BROADCAST"
            )
            count += 1

    save_broadcast(admin_email, title, message, f"ROLE_{role}")

    log_action(admin_email, "BROADCAST_ROLE", f"{role} - {count} users")

    return {
        "message": f"Broadcast sent to {count} users with role {role}"
    }


# ======================================
# EMERGENCY ALERT
# ======================================

def emergency_alert(admin_email, message):

    user_count = send_to_collection("users", "Emergency Alert", message)
    mentor_count = send_to_collection("mentors", "Emergency Alert", message)

    save_broadcast(admin_email, "Emergency Alert", message, "EMERGENCY")

    log_action(
        admin_email,
        "EMERGENCY_ALERT",
        f"{user_count} users and {mentor_count} mentors notified"
    )

    return {
        "message": "Emergency alert sent successfully"
    }


# ======================================
# GET BROADCAST HISTORY
# ======================================

def get_broadcast_history():

    docs = db.collection("broadcasts") \
        .order_by("createdAt", direction="DESCENDING") \
        .stream()

    broadcasts = []

    for doc in docs:
        data = doc.to_dict()
        data["id"] = doc.id
        broadcasts.append(data)

    return broadcasts