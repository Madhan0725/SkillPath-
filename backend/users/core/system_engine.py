import time
import threading
from ..firestore import db


def now():
    return int(time.time())


DEFAULT_SETTINGS = {
    "passPercentage": 70,
    "maxExamAttempts": 3,
    "readinessWeights": {
        "task": 0.4,
        "exam": 0.4,
        "consistency": 0.2
    },
    "riskThresholds": {
        "high": 40,
        "medium": 65
    }
}


# ======================================
# INITIALIZE SYSTEM SETTINGS
# ======================================

def initialize_system():

    doc = db.collection("system").document("config").get()

    if not doc.exists:
        db.collection("system").document("config").set(DEFAULT_SETTINGS)
        return {"message": "System initialized"}

    return {"message": "System already initialized"}


# ======================================
# GET SYSTEM CONFIG
# ======================================

def get_system_config():

    doc = db.collection("system").document("config").get()

    if not doc.exists:
        return DEFAULT_SETTINGS

    return doc.to_dict()


# ======================================
# UPDATE SYSTEM CONFIG
# ======================================

def update_system_config(data):

    db.collection("system").document("config").set(data, merge=True)

    return {"message": "System configuration updated"}


# ======================================
# PASS PERCENTAGE
# ======================================

def get_pass_percentage():

    config = get_system_config()
    return config.get("passPercentage", 70)


# ======================================
# MAX EXAM ATTEMPTS
# ======================================

def get_max_exam_attempts():

    config = get_system_config()
    return config.get("maxExamAttempts", 3)


# ======================================
# READINESS WEIGHTS
# ======================================

def get_readiness_weights():

    config = get_system_config()
    return config.get("readinessWeights", {})


# ======================================
# RISK THRESHOLDS
# ======================================

def get_risk_thresholds():

    config = get_system_config()
    return config.get("riskThresholds", {})


# ======================================
# SYSTEM ANNOUNCEMENT
# ======================================

def broadcast_system_message(message, admin_email=None):

    db.collection("systemAnnouncements").add({
        "message": message,
        "createdBy": admin_email,
        "timestamp": now()
    })

    return {"message": "System announcement sent"}


# ======================================
# CLEANUP SCHEDULER
# ======================================

def start_cleanup_scheduler(cleanup_function, interval_seconds=86400):

    def run():

        while True:
            try:
                cleanup_function()
            except Exception as e:
                print("Cleanup error:", e)

            time.sleep(interval_seconds)

    thread = threading.Thread(
        target=run,
        daemon=True,
        name="system_cleanup_scheduler"
    )

    thread.start()

    return {"message": "Cleanup scheduler started"}