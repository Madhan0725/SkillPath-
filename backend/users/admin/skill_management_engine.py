import time
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter
from ..notification_engine import create_notification
from ..core.audit_engine import log_action


def now():
    return int(time.time())


# ======================================
# GET SKILLS OF A ROLE
# ======================================

def get_role_skills(role):

    doc = db.collection("roles").document(role).get()

    if not doc.exists:
        return {"error": "Role not found"}

    data = doc.to_dict()

    return {
        "role": role,
        "skills": data.get("skills", [])
    }


# ======================================
# ADD SKILL TO ROLE
# ======================================

def add_skill(role, skill, admin_email):

    doc = db.collection("roles").document(role).get()

    if not doc.exists:
        return {"error": "Role not found"}

    data = doc.to_dict()
    skills = data.get("skills", [])

    if skill in skills:
        return {"error": "Skill already exists"}

    skills.append(skill)

    db.collection("roles").document(role).update({
        "skills": skills,
        "updatedAt": now()
    })

    log_action(admin_email, "SKILL_ADDED", f"{role}:{skill}")

    return {"message": "Skill added successfully"}


# ======================================
# REMOVE SKILL FROM ROLE
# ======================================

def remove_skill(role, skill, admin_email):

    doc = db.collection("roles").document(role).get()

    if not doc.exists:
        return {"error": "Role not found"}

    data = doc.to_dict()
    skills = data.get("skills", [])

    if skill not in skills:
        return {"error": "Skill not found"}

    skills.remove(skill)

    db.collection("roles").document(role).update({
        "skills": skills,
        "updatedAt": now()
    })

    log_action(admin_email, "SKILL_REMOVED", f"{role}:{skill}")

    notify_users_skill_removed(role, skill)

    return {"message": "Skill removed successfully"}


# ======================================
# UPDATE SKILL NAME
# ======================================

def update_skill(role, old_skill, new_skill, admin_email):

    doc = db.collection("roles").document(role).get()

    if not doc.exists:
        return {"error": "Role not found"}

    data = doc.to_dict()
    skills = data.get("skills", [])

    if old_skill not in skills:
        return {"error": "Skill not found"}

    skills.remove(old_skill)
    skills.append(new_skill)

    db.collection("roles").document(role).update({
        "skills": skills,
        "updatedAt": now()
    })

    log_action(admin_email, "SKILL_UPDATED", f"{role}:{old_skill}->{new_skill}")

    return {"message": "Skill updated successfully"}


# ======================================
# NOTIFY USERS WHEN SKILL REMOVED
# ======================================

def notify_users_skill_removed(role, skill):

    users = db.collection("users") \
        .where(filter=FieldFilter("target_role", "==", role)) \
        .stream()

    for user in users:

        email = user.to_dict().get("email")

        create_notification(
            email,
            f"The skill '{skill}' has been removed from role '{role}'.",
            "SKILL_REMOVED"
        )


# ======================================
# GET ALL ROLE SKILLS
# ======================================

def get_all_role_skills():

    roles = db.collection("roles").stream()

    data = []

    for role in roles:

        role_data = role.to_dict()

        data.append({
            "role": role.id,
            "skills": role_data.get("skills", [])
        })

    return data