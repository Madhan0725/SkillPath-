import random
from ..constants import ROLE_SKILLS


# ======================================
# GENERATE ROADMAP
# ======================================

def generate_roadmap(role, level="beginner"):

    skills = ROLE_SKILLS.get(role, [])

    if not skills:
        return []

    roadmap = []
    week = 1

    for skill in skills:

        if level == "beginner":
            topics = [
                f"{skill} fundamentals",
                f"{skill} hands-on practice",
                f"{skill} mini project"
            ]

        elif level == "intermediate":
            topics = [
                f"{skill} deep concepts",
                f"{skill} real-world project",
                f"{skill} optimization techniques"
            ]

        else:
            topics = [
                f"{skill} architecture design",
                f"{skill} production implementation",
                f"{skill} industry-level case study"
            ]

        roadmap.append({
            "week": week,
            "skill": skill,
            "topics": topics
        })

        week += 1

    return roadmap


# ======================================
# DAILY TASK SUGGESTION
# ======================================

def suggest_daily_task(roadmap, completed_skills):

    for item in roadmap:

        skill = item.get("skill")

        if skill not in completed_skills:

            return {
                "skill": skill,
                "task": random.choice(item.get("topics", [])),
                "estimatedHours": random.choice([1, 2, 3])
            }

    return {"message": "Roadmap completed"}


# ======================================
# PERFORMANCE COMMENT
# ======================================

def performance_comment(readiness):

    if readiness >= 85:
        return "Excellent progress. You are industry ready."

    if readiness >= 60:
        return "Good progress. Focus on advanced concepts."

    if readiness >= 40:
        return "Average performance. Increase practice time."

    return "High improvement needed. Revise fundamentals."


# ======================================
# MENTOR ADVICE
# ======================================

def mentor_advice(risk_level):

    if risk_level == "HIGH":
        return "Schedule review session and assign revision tasks."

    if risk_level == "MEDIUM":
        return "Monitor weekly progress and give practice assignments."

    return "Encourage project-based learning."


# ======================================
# DETECT WEAK SKILLS
# ======================================

def detect_weak_skills(exam_results):

    weak_skills = set()

    for result in exam_results:

        score = result.get("score", 0)
        skill = result.get("skill")

        if score < 50 and skill:
            weak_skills.add(skill)

    return list(weak_skills)


# ======================================
# RECOMMEND NEXT SKILL
# ======================================

def recommend_next_skill(role, completed_skills):

    skills = ROLE_SKILLS.get(role, [])

    for skill in skills:

        if skill not in completed_skills:
            return skill

    return None


# ======================================
# CERTIFICATE LEVEL SUGGESTION
# ======================================

def suggest_certificate_level(readiness):

    if readiness < 40:
        return "Foundation"

    if readiness < 70:
        return "Associate"

    if readiness < 90:
        return "Professional"

    return "Expert"