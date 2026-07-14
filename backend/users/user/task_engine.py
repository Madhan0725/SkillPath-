import time
from ..firestore import db
from .roadmap_engine import get_next_skill, complete_skill


def now():
    return int(time.time())


# =========================================================
# UPDATE USER ACTIVITY
# =========================================================

def update_activity(email):

    db.collection("activity").document(email).set({
        "lastActive": now()
    }, merge=True)


# =========================================================
# BUILD TASKS FOR A SKILL
# =========================================================

def build_tasks_for_skill(skill):

    return [
        f"Learn fundamentals of {skill}",
        f"Practice exercises in {skill}",
        f"Build mini project using {skill}",
        f"Take MCQ exam for {skill}"
    ]


# =========================================================
# GET TODAY TASKS
# =========================================================

def get_today_tasks(email):
    # 1. Which skill is currently active?
    next_skill_data = get_next_skill(email)
    if "nextSkill" not in next_skill_data:
        return {"completed": True, "message": "All skills completed"}

    current_skill = next_skill_data["nextSkill"]
    doc_key = f"{email}_{current_skill}"
    
    # 2. Fetch the corresponding task document from the GROQ generation
    task_doc = db.collection("tasks").document(doc_key).get()
    
    if not task_doc.exists:
        # Fallback if somehow missing
        tasks = build_tasks_for_skill(current_skill)
        task_data = {"skill": current_skill, "tasks": tasks, "completed": [], "status": "PENDING", "updatedAt": now()}
        db.collection("tasks").document(doc_key).set(task_data)
        update_activity(email)
        return task_data
        
    update_activity(email)
    return task_doc.to_dict()


# =========================================================
# MARK TASK COMPLETE
# =========================================================

def mark_task_complete(email, skill, task_name=None):
    doc_key = f"{email}_{skill}"
    task_ref = db.collection("tasks").document(doc_key)
    task_doc = task_ref.get()

    if not task_doc.exists:
        return {"error": "Task document not found"}

    data = task_doc.to_dict()
    completed_list = data.get("completed", [])
    tasks_list = data.get("tasks", [])

    # If granular task specified and not already completed
    if task_name and task_name not in completed_list:
        completed_list.append(task_name)
    elif not task_name:
        # Legacy/fallback behavior: complete everything
        completed_list = tasks_list.copy()

    task_ref.update({"completed": completed_list, "updatedAt": now()})
    update_activity(email)

    # Check if ALL tasks are now completed
    if len(completed_list) >= len(tasks_list) and len(tasks_list) > 0:
        complete_skill(email, skill)
        return {"message": f"Task marked complete", "all_completed": True, "skill": skill}

    return {"message": "Task marked complete", "all_completed": False}


# =========================================================
# GET TASK STATUS
# =========================================================

def get_task_status(email):
    next_skill_data = get_next_skill(email)
    if "nextSkill" not in next_skill_data:
        return {"message": "No active task", "completed": 0, "total": 0, "pending": 0}

    skill = next_skill_data["nextSkill"]
    doc_key = f"{email}_{skill}"
    doc = db.collection("tasks").document(doc_key).get()

    if not doc.exists:
        return {"message": "No active task", "completed": 0, "total": 0, "pending": 0}
        
    data = doc.to_dict()
    total = len(data.get("tasks", []))
    completed = len(data.get("completed", []))
    
    return {
        "skill": skill,
        "completed": completed,
        "total": total,
        "pending": total - completed
    }