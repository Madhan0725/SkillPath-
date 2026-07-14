import time
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter
from ..notification_engine import create_notification
from ..core.audit_engine import log_action


def now():
    return int(time.time())


# ======================================
# CREATE TARGET ROLE
# ======================================

def create_target_role(role_name, admin_email):

    role_name = role_name.lower()

    doc = db.collection("roles").document(role_name).get()

    if doc.exists:
        return {"error": "Role already exists"}

    db.collection("roles").document(role_name).set({
        "role": role_name,
        "createdAt": now(),
        "createdBy": admin_email
    })

    log_action(admin_email, "ROLE_CREATED", role_name)

    return {"message": "Target role created successfully"}


# ======================================
# GET ALL TARGET ROLES
# ======================================

def get_all_target_roles():

    roles = []

    docs = db.collection("roles").stream()

    for doc in docs:
        data = doc.to_dict()
        roles.append(data)

    return roles


# ======================================
# UPDATE TARGET ROLE NAME
# ======================================

def update_target_role(old_role, new_role, admin_email):

    old_role = old_role.lower()
    new_role = new_role.lower()

    doc = db.collection("roles").document(old_role).get()

    if not doc.exists:
        return {"error": "Role not found"}

    db.collection("roles").document(old_role).delete()

    db.collection("roles").document(new_role).set({
        "role": new_role,
        "updatedAt": now(),
        "updatedBy": admin_email
    })

    log_action(admin_email, "ROLE_UPDATED", f"{old_role} -> {new_role}")

    return {"message": "Role updated successfully"}


# ======================================
# DELETE TARGET ROLE
# ======================================

def delete_target_role(role_name, admin_email):

    role_name = role_name.lower()

    doc = db.collection("roles").document(role_name).get()

    if not doc.exists:
        return {"error": "Role not found"}

    db.collection("roles").document(role_name).delete()

    notify_users_role_removed(role_name)

    log_action(admin_email, "ROLE_DELETED", role_name)

    return {"message": "Role deleted successfully"}


# ======================================
# NOTIFY USERS WHEN ROLE REMOVED
# ======================================

def notify_users_role_removed(role_name):

    users = db.collection("users") \
        .where(filter=FieldFilter("target_role", "==", role_name)) \
        .stream()

    for user in users:

        email = user.to_dict().get("email")

        create_notification(
            email,
            f"Your selected role '{role_name}' has been removed. Please choose a new role.",
            "ROLE_REMOVED"
        )

        db.collection("users").document(user.id).update({
            "target_role": None
        })


# ======================================
# GET ROLE DETAILS
# ======================================

def get_role(role_name):

    doc = db.collection("roles").document(role_name).get()

    if not doc.exists:
        return {"error": "Role not found"}

    return doc.to_dict()