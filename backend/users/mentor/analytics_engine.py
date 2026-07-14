import time
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter


def now():
    return int(time.time())


# ======================================
# GET STUDENTS ASSIGNED TO MENTOR
# ======================================

def get_assigned_students(mentor_email):

    assignments = db.collection("mentorAssignments") \
        .where(filter=FieldFilter("mentor", "==", mentor_email)) \
        .stream()

    students = []

    for a in assignments:

        user_doc = db.collection("users").document(a.id).get()

        if user_doc.exists:
            students.append(user_doc.to_dict())

    return students


# ======================================
# SKILL PROGRESS
# ======================================

def get_skill_progress(email):

    roadmap_doc = db.collection("roadmaps").document(email).get()
    completed_doc = db.collection("completedSkills").document(email).get()

    if not roadmap_doc.exists:
        return {
            "totalSkills": 0,
            "completedSkills": 0,
            "completionPercentage": 0
        }

    skills = roadmap_doc.to_dict().get("skills", [])
    completed = completed_doc.to_dict() if completed_doc.exists else {}

    total = len(skills)
    done = sum(1 for skill in skills if completed.get(skill))

    percentage = round((done / total) * 100, 2) if total else 0

    return {
        "totalSkills": total,
        "completedSkills": done,
        "completionPercentage": percentage
    }


# ======================================
# EXAM PERFORMANCE SUMMARY
# ======================================

def get_exam_summary(email):

    exams = db.collection("examResults") \
        .where(filter=FieldFilter("email", "==", email)) \
        .stream()

    total = 0
    passed = 0
    failed = 0
    scores = []

    for exam in exams:

        data = exam.to_dict()

        total += 1
        score = data.get("score", 0)
        scores.append(score)

        if data.get("passed"):
            passed += 1
        else:
            failed += 1

    avg_score = round(sum(scores) / len(scores), 2) if scores else 0

    return {
        "totalExams": total,
        "passed": passed,
        "failed": failed,
        "averageScore": avg_score
    }


# ======================================
# READINESS TREND
# ======================================

def get_readiness_trend(email):

    records = list(db.collection("readinessHistory") \
        .where(filter=FieldFilter("email", "==", email)) \
        .stream())

    trend = []
    
    records.sort(key=lambda x: x.to_dict().get("timestamp", 0))

    for record in records:

        data = record.to_dict()

        trend.append({
            "score": data.get("score"),
            "timestamp": data.get("timestamp")
        })

    return trend


# ======================================
# RISK DISTRIBUTION
# ======================================

def get_risk_distribution(mentor_email):

    students = get_assigned_students(mentor_email)

    low = 0
    medium = 0
    high = 0

    for student in students:

        email = student.get("email")

        risk_doc = db.collection("riskResults").document(email).get()

        if risk_doc.exists:

            risk = risk_doc.to_dict().get("risk")

            if risk == "LOW":
                low += 1
            elif risk == "MEDIUM":
                medium += 1
            elif risk == "HIGH":
                high += 1

    return {
        "LOW": low,
        "MEDIUM": medium,
        "HIGH": high
    }


# ======================================
# RE-EXAM IMPROVEMENT
# ======================================

def get_reexam_improvement(email, skill):

    exams = list(db.collection("examResults") \
        .where(filter=FieldFilter("email", "==", email)) \
        .where(filter=FieldFilter("skill", "==", skill)) \
        .stream())
        
    exams.sort(key=lambda x: x.to_dict().get("timestamp", 0))

    attempts = []

    for exam in exams:

        data = exam.to_dict()

        attempts.append({
            "score": data.get("score"),
            "passed": data.get("passed"),
            "timestamp": data.get("timestamp")
        })

    return attempts


# ======================================
# RISK TREND
# ======================================

def get_risk_trend(email):

    history = list(db.collection("riskHistory") \
        .where(filter=FieldFilter("email", "==", email)) \
        .stream())
        
    history.sort(key=lambda x: x.to_dict().get("timestamp", 0))

    trend = []

    for h in history:

        data = h.to_dict()

        trend.append({
            "risk": data.get("risk"),
            "score": data.get("score"),
            "timestamp": data.get("timestamp")
        })

    return trend


# ======================================
# MENTOR DASHBOARD STATS
# ======================================

def get_mentor_dashboard_stats(mentor_email):

    assignments = db.collection("mentorAssignments") \
        .where(filter=FieldFilter("mentor", "==", mentor_email)) \
        .stream()

    total_students = 0
    active_students = 0
    total_progress = 0

    for a in assignments:
        total_students += 1
        email = a.id

        user_doc = db.collection("users").document(email).get()
        if user_doc.exists and user_doc.to_dict().get("status", "ACTIVE") != "BLOCKED":
            active_students += 1

        prog = get_skill_progress(email)
        total_progress += prog.get("completionPercentage", 0)

    avg_progress = round(total_progress / total_students, 1) if total_students > 0 else 0

    # Count pending reviews
    reviews = db.collection("reviews") \
        .where(filter=FieldFilter("mentor", "==", mentor_email)) \
        .where(filter=FieldFilter("status", "==", "PENDING")) \
        .stream()
    
    pending_reviews = len(list(reviews))

    return {
        "total_students": total_students,
        "active_students": active_students,
        "avg_progress": avg_progress,
        "pending_reviews": pending_reviews
    }


# ======================================
# FULL MENTOR ANALYTICS
# ======================================

def mentor_performance_analytics(mentor_email):

    students = get_assigned_students(mentor_email)

    analytics = []

    for student in students:

        email = student.get("email")

        skill_progress = get_skill_progress(email)
        exam_summary = get_exam_summary(email)
        risk_trend = get_risk_trend(email)

        analytics.append({
            "student": email,
            "skillProgress": skill_progress,
            "examSummary": exam_summary,
            "riskTrend": risk_trend
        })

    risk_distribution = get_risk_distribution(mentor_email)
    dashboard_stats = get_mentor_dashboard_stats(mentor_email)

    return {
        "dashboardStats": dashboard_stats,
        "riskDistribution": risk_distribution,
        "studentsAnalytics": analytics
    }