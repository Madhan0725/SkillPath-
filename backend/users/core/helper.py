import time
import random
import re


# TIME UTILITIES

def now():
    return int(time.time())


def seconds_in_days(days):
    return days * 86400


def is_expired(timestamp, expiry_seconds):
    return now() - timestamp > expiry_seconds


# OTP GENERATION

def generate_otp(length=6):
    return ''.join(str(random.randint(0, 9)) for _ in range(length))


# EMAIL VALIDATION

def is_valid_email(email):
    if not email:
        return False

    pattern = r'^[\w\.-]+@[\w\.-]+\.\w+$'
    return re.fullmatch(pattern, email) is not None


# ROLE VALIDATION

def validate_role(role, allowed_roles):
    return role in allowed_roles


# USER PROFILE COMPLETION CHECK

def is_user_profile_complete(profile_data):

    required_fields = [
        "name",
        "age",
        "college",
        "currentLevel",
        "experience",
        "dailyStudyHours"
    ]

    for field in required_fields:
        if not profile_data.get(field):
            return False

    return True


# MENTOR PROFILE COMPLETION CHECK

def is_mentor_profile_complete(profile_data):

    required_fields = [
        "name",
        "age",
        "university",
        "experience",
        "specialization"
    ]

    for field in required_fields:
        if not profile_data.get(field):
            return False

    return True


# READINESS LEVEL DETECTOR

def get_readiness_level(score):

    if score >= 85:
        return "Advanced"

    if score >= 60:
        return "Intermediate"

    return "Beginner"


# RISK LEVEL DETECTOR

def get_risk_level(readiness, failures, inactive_days):

    if readiness < 40 or failures >= 3 or inactive_days > 5:
        return "HIGH"

    if readiness < 70:
        return "MEDIUM"

    return "LOW"


# STANDARD RESPONSE FORMAT

def success_response(message=None, data=None):

    return {
        "success": True,
        "message": message,
        "data": data
    }


def error_response(message):

    return {
        "success": False,
        "error": message
    }


# SAFE REQUEST VALUE

def get_request_value(request, key, default=None):

    if not request:
        return default

    return request.data.get(key, default)


# EXAM ATTEMPT LIMIT CHECK

def has_remaining_attempts(current_attempts, max_attempts):

    return current_attempts < max_attempts


# CHAT AUTO DELETE CHECK (7 DAYS)

def is_chat_expired(timestamp):

    return now() - timestamp > seconds_in_days(7)


# INPUT SANITIZER

def sanitize_input(text):

    if text is None:
        return None

    return str(text).strip()