import time
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter


def now():
    return int(time.time())


# ══════════════════════════════════════════════════════
# CREATE OR GET CHAT
# ══════════════════════════════════════════════════════

def get_or_create_chat(user_email, mentor_email):
    existing = list(db.collection("chats")
        .where(filter=FieldFilter("user", "==", user_email))
        .where(filter=FieldFilter("mentor", "==", mentor_email))
        .stream())

    if existing:
        return {"chatId": existing[0].id}

    chat_id = f"{user_email}_{mentor_email}"
    chat_ref = db.collection("chats").document(chat_id)
    chat = chat_ref.get()

    if not chat.exists:
        chat_ref.set({
            "user": user_email,
            "mentor": mentor_email,
            "createdAt": now(),
            "clearedAt": {}
        })

    return {"chatId": chat_id}


# ══════════════════════════════════════════════════════
# SEND MESSAGE
# ══════════════════════════════════════════════════════

def send_message(chat_id, sender, receiver, message):
    db.collection("messages").add({
        "chatId": chat_id,
        "sender": sender,
        "receiver": receiver,
        "message": message,
        "createdAt": now(),
        "timestamp": now(),           # keep legacy compat
        "deletedFor": [],
        "deletedForEveryone": False,
    })
    return {"message": "Message sent successfully"}


# ══════════════════════════════════════════════════════
# ADMIN REPLY
# ══════════════════════════════════════════════════════

def admin_reply(chat_id, admin_email, message):
    db.collection("messages").add({
        "chatId": chat_id,
        "sender": admin_email,
        "receiver": "CHAT_PARTICIPANTS",
        "message": message,
        "role": "ADMIN",
        "createdAt": now(),
        "timestamp": now(),
        "deletedFor": [],
        "deletedForEveryone": False,
    })
    return {"message": "Admin reply sent"}


# ══════════════════════════════════════════════════════
# GET MESSAGES (with WhatsApp filtering)
# ══════════════════════════════════════════════════════

def get_messages(chat_id, requester_email=None):
    seven_days_ago = now() - (7 * 86400)

    # Get clearedAt for this user from the chat doc
    cleared_at = 0
    if requester_email:
        chat_doc = db.collection("chats").document(chat_id).get()
        if chat_doc.exists:
            cleared_map = chat_doc.to_dict().get("clearedAt", {})
            # normalise key: replace dots (Firestore key restriction workaround)
            safe_key = requester_email.replace(".", "_")
            cleared_at = cleared_map.get(safe_key, 0)

    raw = list(db.collection("messages")
        .where(filter=FieldFilter("chatId", "==", chat_id))
        .stream())

    raw.sort(key=lambda x: x.to_dict().get("createdAt", x.to_dict().get("timestamp", 0)))

    results = []
    for m in raw:
        data = m.to_dict()
        created = data.get("createdAt", data.get("timestamp", 0))

        # Auto-delete: skip messages older than 7 days
        if created < seven_days_ago:
            continue

        # Skip messages before the user's clearedAt
        if requester_email and created <= cleared_at:
            continue

        # Skip if deleted for this specific user
        deleted_for = data.get("deletedFor", [])
        if requester_email and requester_email in deleted_for:
            continue

        # If deleted for everyone, show tombstone
        if data.get("deletedForEveryone", False):
            results.append({
                "id": m.id,
                "chatId": data.get("chatId"),
                "sender": data.get("sender"),
                "message": "🚫 This message was deleted",
                "deletedForEveryone": True,
                "createdAt": created,
                "timestamp": created,
                "role": data.get("role"),
            })
        else:
            results.append({"id": m.id, **data})

    return results


# ══════════════════════════════════════════════════════
# DELETE MESSAGE
# ══════════════════════════════════════════════════════

def delete_message(message_id, requester_email, delete_type):
    """
    delete_type: "me" | "everyone"
    - "me"       → add requester to deletedFor[]
    - "everyone" → only sender allowed → set deletedForEveryone=True
    """
    msg_ref = db.collection("messages").document(message_id)
    msg_doc = msg_ref.get()

    if not msg_doc.exists:
        return {"error": "Message not found"}, 404

    data = msg_doc.to_dict()

    if delete_type == "me":
        deleted_for = data.get("deletedFor", [])
        if requester_email not in deleted_for:
            deleted_for.append(requester_email)
        msg_ref.update({"deletedFor": deleted_for})
        return {"message": "Message hidden for you"}, 200

    elif delete_type == "everyone":
        if data.get("sender") != requester_email:
            return {"error": "Only the sender can delete for everyone"}, 403
        msg_ref.update({"deletedForEveryone": True})
        return {"message": "Message deleted for everyone"}, 200

    return {"error": "Invalid delete type. Use 'me' or 'everyone'"}, 400


# ══════════════════════════════════════════════════════
# ADMIN FORCE DELETE MESSAGE (ignores sender restriction)
# ══════════════════════════════════════════════════════

def admin_delete_message(message_id):
    msg_ref = db.collection("messages").document(message_id)
    if not msg_ref.get().exists:
        return {"error": "Message not found"}, 404
    msg_ref.update({"deletedForEveryone": True})
    return {"message": "Message force-deleted by admin"}, 200


# ══════════════════════════════════════════════════════
# CLEAR CHAT for a specific user (WhatsApp-style)
# Does NOT delete messages — stores a clearedAt timestamp
# ══════════════════════════════════════════════════════

def clear_chat_for_user(chat_id, user_email):
    safe_key = user_email.replace(".", "_")
    db.collection("chats").document(chat_id).set(
        {f"clearedAt.{safe_key}": now()},
        merge=True
    )
    return {"message": "Chat cleared for you"}


# ══════════════════════════════════════════════════════
# ADMIN: HARD CLEAR (physically wipes all messages from DB)
# ══════════════════════════════════════════════════════

def clear_chat(chat_id):
    messages = db.collection("messages") \
        .where(filter=FieldFilter("chatId", "==", chat_id)) \
        .stream()

    deleted = 0
    for m in messages:
        db.collection("messages").document(m.id).delete()
        deleted += 1

    return {"message": f"Chat cleared successfully ({deleted} messages removed)"}


# ══════════════════════════════════════════════════════
# DELETE ENTIRE CHAT (admin)
# ══════════════════════════════════════════════════════

def delete_chat(chat_id):
    messages = db.collection("messages") \
        .where(filter=FieldFilter("chatId", "==", chat_id)) \
        .stream()

    for m in messages:
        db.collection("messages").document(m.id).delete()

    db.collection("chats").document(chat_id).delete()
    return {"message": "Chat deleted successfully"}


# ══════════════════════════════════════════════════════
# GET USER CHATS
# ══════════════════════════════════════════════════════

def get_user_chats(email):
    auto_cleanup_messages(7)

    my_students = list(db.collection("mentorAssignments").where(filter=FieldFilter("mentor", "==", email)).stream())
    my_assignment = db.collection("mentorAssignments").document(email).get()

    if my_assignment.exists:
        mentor_email = my_assignment.to_dict().get("mentor")
        if mentor_email:
            get_or_create_chat(email, mentor_email)

    for s in my_students:
        get_or_create_chat(s.id, email)

    user_chats = list(db.collection("chats").where(filter=FieldFilter("user", "==", email)).stream())
    mentor_chats = list(db.collection("chats").where(filter=FieldFilter("mentor", "==", email)).stream())
    raw_chats = user_chats + mentor_chats

    chats = []
    for c in raw_chats:
        data = c.to_dict()
        chat_id = c.id

        user_email = data.get("user", "")
        mentor_email = data.get("mentor", "")

        other_email = mentor_email if user_email == email else user_email
        other_name = other_email.split('@')[0]

        profile_docs = list(db.collection("users").where(filter=FieldFilter("email", "==", other_email)).stream())
        if profile_docs:
            other_name = profile_docs[0].to_dict().get("name", other_name)
        else:
            u_doc = db.collection("users").document(other_email).get()
            if u_doc.exists:
                other_name = u_doc.to_dict().get("name", other_name)
            else:
                mentors = list(db.collection("mentors").where(filter=FieldFilter("email", "==", other_email)).stream())
                if mentors:
                    other_name = mentors[0].to_dict().get("name", other_name)
                else:
                    m_doc = db.collection("mentors").document(other_email).get()
                    if m_doc.exists:
                        other_name = m_doc.to_dict().get("name", other_name)

        # Last message respects clearedAt
        safe_key = email.replace(".", "_")
        cleared_at = data.get("clearedAt", {}).get(safe_key, 0)
        seven_days_ago = now() - (7 * 86400)

        msgs = [m for m in list(db.collection("messages").where(filter=FieldFilter("chatId", "==", chat_id)).stream())
                if m.to_dict().get("createdAt", m.to_dict().get("timestamp", 0)) > max(cleared_at, seven_days_ago)
                and email not in m.to_dict().get("deletedFor", [])]

        if msgs:
            msgs.sort(key=lambda x: x.to_dict().get("createdAt", x.to_dict().get("timestamp", 0)), reverse=True)
            top = msgs[0].to_dict()
            last_msg = "🚫 This message was deleted" if top.get("deletedForEveryone") else top.get("message", "No messages yet")
        else:
            last_msg = "No messages yet"

        chats.append({
            "id": chat_id,
            "user": user_email,
            "mentor": mentor_email,
            "other_name": other_name,
            "other_email": other_email,
            "last_message": last_msg,
            "unread": 0,
            "createdAt": data.get("createdAt"),
        })

    return chats


# ══════════════════════════════════════════════════════
# ADMIN VIEW ALL CHATS
# ══════════════════════════════════════════════════════

def get_all_chats():
    auto_cleanup_messages(7)

    chats_stream = db.collection("chats").stream()
    chats = []

    for c in chats_stream:
        data = c.to_dict()
        chat_id = c.id

        user_email = data.get("user", "")
        mentor_email = data.get("mentor", "")

        user_name = user_email.split('@')[0]
        mentor_name = mentor_email.split('@')[0]

        if user_email:
            u_docs = list(db.collection("users").where(filter=FieldFilter("email", "==", user_email)).stream())
            if u_docs:
                user_name = u_docs[0].to_dict().get("name", user_name)
            else:
                u_doc = db.collection("users").document(user_email).get()
                if u_doc.exists:
                    user_name = u_doc.to_dict().get("name", user_name)

        if mentor_email:
            m_docs = list(db.collection("mentors").where(filter=FieldFilter("email", "==", mentor_email)).stream())
            if m_docs:
                mentor_name = m_docs[0].to_dict().get("name", mentor_name)
            else:
                m_doc = db.collection("mentors").document(mentor_email).get()
                if m_doc.exists:
                    mentor_name = m_doc.to_dict().get("name", mentor_name)

        msgs = list(db.collection("messages").where(filter=FieldFilter("chatId", "==", chat_id)).stream())
        if msgs:
            msgs.sort(key=lambda x: x.to_dict().get("createdAt", x.to_dict().get("timestamp", 0)), reverse=True)
            top = msgs[0].to_dict()
            last_msg = "🚫 This message was deleted" if top.get("deletedForEveryone") else top.get("message", "No messages yet")
        else:
            last_msg = "No messages yet"

        chats.append({
            "id": chat_id,
            "user": user_email,
            "mentor": mentor_email,
            "user_name": user_name,
            "mentor_name": mentor_name,
            "last_message": last_msg,
            "createdAt": data.get("createdAt"),
        })

    return chats


# ══════════════════════════════════════════════════════
# AUTO CLEANUP — delete messages older than N days from DB
# ══════════════════════════════════════════════════════

def auto_cleanup_messages(days=7):
    cutoff = now() - (days * 86400)

    messages = db.collection("messages") \
        .where(filter=FieldFilter("createdAt", "<", cutoff)) \
        .stream()

    deleted = 0
    for m in messages:
        db.collection("messages").document(m.id).delete()
        deleted += 1

    return {"message": "Old messages cleaned", "deletedCount": deleted}