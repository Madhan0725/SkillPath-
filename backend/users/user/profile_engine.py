import time
import logging
from ..firestore import db
from .roadmap_engine import create_roadmap

logger = logging.getLogger(__name__)


def now():
    return int(time.time())


# ==============================
# SAVE USER PROFILE
# ==============================

def save_user_profile(data):

    email = data.get("email")

    profile = {
        "email":          email,
        "name":           data.get("name"),
        "age":            data.get("age"),
        "college":        data.get("college"),
        "targetRole":     data.get("targetRole"),
        "currentLevel":   data.get("currentLevel"),
        "experience":     data.get("experience"),
        "dailyStudyHours": data.get("dailyStudyHours"),
        "updatedAt":      now()
    }

    db.collection("profiles").document(email).set(profile, merge=True)

    return {"message": "User profile saved successfully"}


# ==============================
# SAVE MENTOR PROFILE
# ==============================

def save_mentor_profile(data):

    email = data.get("email")

    profile = {
        "email":          email,
        "name":           data.get("name"),
        "age":            data.get("age"),
        "university":     data.get("university"),
        "experience":     data.get("experience"),
        "specialization": data.get("specialization"),
        "updatedAt":      now()
    }

    db.collection("mentorProfiles").document(email).set(profile, merge=True)

    return {"message": "Mentor profile saved successfully"}


# ==============================
# GET USER PROFILE
# ==============================

def get_user_profile(email):

    doc = db.collection("profiles").document(email).get()

    if not doc.exists:
        return {"error": "Profile not found"}

    data = doc.to_dict()

    return {
        "email":          data.get("email"),
        "name":           data.get("name"),
        "age":            data.get("age"),
        "college":        data.get("college"),
        "targetRole":     data.get("targetRole"),
        "currentLevel":   data.get("currentLevel"),
        "experience":     data.get("experience"),
        "dailyStudyHours": data.get("dailyStudyHours")
    }


# ==============================
# GET MENTOR PROFILE
# ==============================

def get_mentor_profile(email):

    doc = db.collection("mentorProfiles").document(email).get()

    if not doc.exists:
        return {"error": "Mentor profile not found"}

    return doc.to_dict()


# ==============================
# UPDATE USER PROFILE
# ==============================

def update_user_profile(email, updates):

    updates["updatedAt"] = now()

    db.collection("profiles").document(email).set(updates, merge=True)

    return {"message": "Profile updated successfully"}


# ==============================
# UPDATE MENTOR PROFILE
# ==============================

def update_mentor_profile(email, updates):

    updates["updatedAt"] = now()

    db.collection("mentorProfiles").document(email).set(updates, merge=True)

    return {"message": "Mentor profile updated successfully"}


# ==============================
# PROFILE COMPLETION STATUS
# ==============================

def get_profile_completion(email):

    doc = db.collection("profiles").document(email).get()

    if not doc.exists:
        return {"completion": 0}

    profile = doc.to_dict()

    fields = [
        "name",
        "age",
        "college",
        "targetRole",
        "currentLevel",
        "experience",
        "dailyStudyHours"
    ]

    completed = sum(1 for f in fields if profile.get(f))

    percentage = int((completed / len(fields)) * 100)

    return {"completion": percentage}


# ==============================
# INTERNAL: TRIGGER AI GENERATION
# ==============================

def _trigger_ai_generation(email: str, target_role: str):
    """
    Call GROQ to generate roadmap + tasks + exams.
    Falls back to legacy create_roadmap() if GROQ fails so profile save
    always completes without error.
    """
    try:
        from ..core.groq_engine import generate_full_learning_plan
        result = generate_full_learning_plan(email, target_role, db)
        if "error" in result:
            raise ValueError(result["error"])
        logger.info("AI plan generated for %s (%s)", email, target_role)
    except Exception as exc:
        logger.error(
            "_trigger_ai_generation failed for %s: %s — using legacy fallback",
            email, exc
        )
        # Legacy fallback: hardcoded skill map
        create_roadmap(email, target_role)
        db.collection("tasks").document(email).delete()