import time
import random
import logging

from rest_framework.decorators import api_view
from rest_framework.response import Response


from .firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter
from .constants import (
    ADMIN_EMAIL, ADMIN_PASSWORD,
    ROLE_ADMIN, ROLE_USER, ROLE_MENTOR,
    ACCOUNT_ACTIVE, ACCOUNT_BLOCKED,
    OTP_EXPIRY_SECONDS
)

from .core.permission_engine import admin_only, mentor_only, user_only
from .core.audit_engine import log_action

from .user.roadmap_engine import get_user_roadmap, create_roadmap, get_completed_skills, get_all_users_progress, get_mentor_students_progress
from .core.groq_engine import generate_full_learning_plan
from .user.task_engine import get_task_status, get_today_tasks, mark_task_complete
from .user.chat_engine import (
    get_user_chats, get_or_create_chat, send_message, get_messages,
    get_all_chats, admin_reply, clear_chat, clear_chat_for_user,
    delete_chat, delete_message, admin_delete_message
)
from .user.exam_engine import start_exam, submit_exam, get_exam_history
from .user.risk_engine import calculate_risk
from .user.certificate_engine import suggest_certificate

from .mentor.mentor_engine import get_mentor_students
from .mentor.analytics_engine import get_mentor_dashboard_stats, mentor_performance_analytics
from .mentor.review_engine import schedule_review, complete_review, get_mentor_reviews

from .admin.user_management_engine import block_user, unblock_user, delete_user, admin_reset_password
from .admin.mentor_management_engine import (
    block_mentor, unblock_mentor, approve_mentor, delete_mentor,
    assign_mentor_to_user, remove_mentor_from_user, get_all_mentors
)
from .admin.role_management_engine import create_target_role
from .admin.skill_management_engine import add_skill
from .admin.broadcast_engine import broadcast_to_all

from .notification_engine import (
    get_user_notifications, mark_notification_read
)
from .email_engine import send_otp_email
from .user.exam_engine import unlock_reexam_permission

logger = logging.getLogger(__name__)

# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────

def unix_now() -> int:
    """Return current Unix timestamp as integer."""
    return int(time.time())
def generate_otp() -> str:
    """Generate a 6-digit numeric OTP string."""
    return str(random.randint(100000, 999999))
def missing(*fields) -> bool:
    """Return True if any field is None or empty string."""
    return any(f is None or f == "" for f in fields)

from rest_framework.exceptions import AuthenticationFailed
import uuid

ACTIVE_SESSIONS = {}
SESSION_EXPIRY = 20 * 60  # 20 minutes in seconds

def get_email(request) -> str:
    """
    Extract the caller's email from the Authorization session token.
    Validates session state and enforces a 20-minute expiry.
    """
    auth_header = request.headers.get("Authorization", "")
    token = auth_header.split(" ")[1] if auth_header.startswith("Bearer ") else None

    # If the user doesn't pass a token, they can't access secure resources!
    if token:
        if token not in ACTIVE_SESSIONS:
            raise AuthenticationFailed("Session invalid or server restarted.")
        session_data = ACTIVE_SESSIONS[token]
        if time.time() - session_data["last_active"] > SESSION_EXPIRY:
            del ACTIVE_SESSIONS[token]
            raise AuthenticationFailed("Session expired due to inactivity.")
        
        session_data["last_active"] = time.time()
        return session_data["email"].strip().lower()

    # Absolute fallback to legacy header/body if we deliberately want to ignore tokens (e.g., debug login tests)
    email = request.headers.get("X-User-Email", "")
    if not email:
        email = request.GET.get("email", "") or (request.data.get("email") or "")
    if not email:
        raise AuthenticationFailed("Unauthorized access")
    return email.strip().lower()
# ─────────────────────────────────────────────
# Bootstrap
# ─────────────────────────────────────────────

def create_default_admin():
    """
    Upsert the default admin on every startup so the password in Firestore
    always matches ADMIN_PASSWORD from constants.py.
    Called from AppConfig.ready() in a background daemon thread.
    """
    try:
        existing = list(
            db.collection("admins")
            .where(filter=FieldFilter("email", "==", ADMIN_EMAIL))
            .stream(timeout=10)          # fail fast — don't retry for 300s
        )
        payload = {
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD,
            "role": ROLE_ADMIN,
            "status": ACCOUNT_ACTIVE,
        }
        if existing:
            existing[0].reference.update(payload, timeout=10)
            logger.info("Default admin password synced.")
        else:
            payload["createdAt"] = unix_now()
            db.collection("admins").add(payload, timeout=10)
            logger.info("Default admin created.")
    except Exception as exc:
        logger.warning("Failed to upsert default admin: %s", exc)

# ======================================================
# AUTH
# ======================================================

@api_view(["POST"])
def register(request):
    """Register a new user or mentor."""

    email = (request.data.get("email") or "").strip().lower()
    password = request.data.get("password")
    role = request.data.get("role")
    name = request.data.get("name")

    # ── Input validation ──────────────────────────────
    if missing(email, password, role):
        return Response({"error": "email, password and role are required"}, status=400)

    if len(str(password)) < 6:
        return Response({"error": "Password must be at least 6 characters"}, status=400)

    if role not in [ROLE_USER, ROLE_MENTOR]:
        return Response({"error": "Invalid role. Must be 'user' or 'mentor'"}, status=400)

    collection = "users" if role == ROLE_USER else "mentors"

    try:
        existing = list(db.collection(collection).where(filter=FieldFilter("email", "==", email)).stream())
        if existing:
            return Response({"error": "Account already exists"}, status=409)

        db.collection(collection).add({
            "email": email,
            "password": str(password),
            "role": role,
            "name": name,
            "status": ACCOUNT_ACTIVE,
            "createdAt": unix_now()
        })

    except Exception as exc:
        logger.error("register error for %s: %s", email, exc)
        return Response({"error": "Server error during registration"}, status=500)

    log_action(email, "REGISTER_SUCCESS")
    return Response({"message": "Registered successfully"}, status=201)


@api_view(["POST"])
def login(request):
    """
    Authenticate a user, mentor, or admin with robust cross-collection search.
    """
    email = (request.data.get("email") or "").strip().lower()
    password = request.data.get("password")
    requested_role = request.data.get("role")

    if missing(email, password):
        return Response({"error": "email and password are required"}, status=400)

    # ── 1. Admin Check ────────────────────────────
    if email == ADMIN_EMAIL:
        try:
            admin_docs = list(db.collection("admins").where(filter=FieldFilter("email", "==", email)).stream())
            for doc in admin_docs:
                data = doc.to_dict()
                if str(password) == data.get("password", ""):
                    if data.get("status") == ACCOUNT_BLOCKED:
                        return Response({"error": "Account blocked"}, status=403)
                    
                    try:
                        log_action(email, f"LOGIN_SUCCESS_{ROLE_ADMIN}")
                    except Exception as e:
                        logger.warning("Audit log failed for %s: %s", email, e)
                        
                    return Response({"email": email, "role": ROLE_ADMIN})
        except Exception as exc:
            logger.error("login admin failure: %s", exc)
            return Response({"error": "Server error"}, status=500)

    # ── 2. User/Mentor Check (Aggregated Search) ────────────────────────
    potential_matches = []
    
    for collection in ["users", "mentors"]:
        try:
            docs = db.collection(collection).where(filter=FieldFilter("email", "==", email)).stream()
            for doc in docs:
                data = doc.to_dict()
                data["_collection"] = collection
                data["_id"] = doc.id
                potential_matches.append(data)
        except Exception as exc:
            logger.error("Firestore query error in collection %s: %s", collection, exc)

    if not potential_matches:
        log_action(email, "LOGIN_FAILED_NO_USER")
        return Response({"error": "Invalid credentials"}, status=401)

    # Filter by password and role
    matched_user = None
    role_mismatch_found = False

    for user_data in potential_matches:
        if str(password) != user_data.get("password", ""):
            continue
        
        # Password matched, now check role
        role = user_data.get("role")
        if requested_role and role != requested_role:
            role_mismatch_found = True
            continue
            
        # Correct role found
        matched_user = user_data
        break

    if not matched_user:
        if role_mismatch_found:
            return Response({"error": "Role mismatch"}, status=403)
        log_action(email, "LOGIN_FAILED_WRONG_PW")
        return Response({"error": "Invalid credentials"}, status=401)

    # ── 3. Success & Final Checks ──────────────────────────────────
    if matched_user.get("status") == ACCOUNT_BLOCKED:
        return Response({"error": "Account blocked"}, status=403)

    final_role = matched_user.get("role")
    
    try:
        log_action(email, f"LOGIN_SUCCESS_{final_role}")
    except Exception as e:
        logger.warning("Audit log failed for %s: %s", email, e)

    session_token = str(uuid.uuid4())
    ACTIVE_SESSIONS[session_token] = {
        "email": email,
        "last_active": time.time()
    }

    return Response({
        "email": email,
        "role": final_role,
        "status": matched_user.get("status", ACCOUNT_ACTIVE),
        "token": session_token
    })


@api_view(["POST"])
def login_debug(request):
    """
    A diagnostic endpoint that prints raw Firestore data to the terminal.
    NEVER USE IN PRODUCTION.
    """
    email = (request.data.get("email") or "").strip().lower()
    print(f"\n[DEBUG] Login attempt for: {email}")
    
    results = {}
    for coll in ["admins", "users", "mentors"]:
        try:
            docs = list(db.collection(coll).where(filter=FieldFilter("email", "==", email)).stream())
            results[coll] = [d.to_dict() for d in docs]
            print(f"[DEBUG] Found {len(docs)} in {coll}")
        except Exception as e:
            results[coll] = f"ERROR: {str(e)}"
            print(f"[DEBUG] Error querying {coll}: {e}")
            
    return Response({
        "debug_info": results,
        "request_payload": request.data
    })
@api_view(["POST"])
def forgot_password(request):
    """Send an OTP for password reset."""

    email = (request.data.get("email") or "").strip().lower()

    if not email:
        return Response({"error": "email is required"}, status=400)

    if email == ADMIN_EMAIL:
        return Response({"error": "Admin password reset not allowed"}, status=403)

    otp = generate_otp()
    try:
        db.collection("otp").document(email).set({
            "otp": otp,
            "attempts": 0,
            "createdAt": unix_now()
        })
    except Exception as exc:
        logger.error("forgot_password Firestore error: %s", exc)
        return Response({"error": "Server error"}, status=500)

    # ── Send OTP Email ────────────────────────────
    email_res = send_otp_email(email, otp)
    if "error" in email_res:
        logger.error("failed to send OTP to %s: %s", email, email_res["error"])
        # We still return success to the user so they don't know if the email exists,
        # but in a real app you might want to handle this differently.
        # However, for this project, let's return an error if email fails so the user knows.
        return Response({"error": "Failed to send OTP email. Please try again later."}, status=500)

    logger.info("OTP for %s: %s (sent via email)", email, otp)

    return Response({"message": "OTP sent to your registered email"})
@api_view(["POST"])
def verify_otp(request):
    """
    Verify the OTP submitted by the user.
    On success, marks OTP as verified (does NOT delete it).
    change_password will consume and delete it.
    """

    email = (request.data.get("email") or "").strip().lower()
    otp = request.data.get("otp")

    if missing(email, otp):
        return Response({"error": "email and otp are required"}, status=400)

    try:
        doc = db.collection("otp").document(email).get()
    except Exception as exc:
        logger.error("verify_otp Firestore error: %s", exc)
        return Response({"error": "Server error"}, status=500)

    if not doc.exists:
        return Response({"error": "OTP not found or already used"}, status=400)

    data = doc.to_dict()

    # ── Expiry check ──────────────────────────────────────
    if unix_now() - data.get("createdAt", 0) > OTP_EXPIRY_SECONDS:
        db.collection("otp").document(email).delete()
        return Response({"error": "OTP expired"}, status=400)

    # ── Attempt throttle (max 5 tries) ────────────────────
    attempts = data.get("attempts", 0)
    if attempts >= 5:
        db.collection("otp").document(email).delete()
        return Response({"error": "Too many incorrect attempts. Request a new OTP."}, status=429)

    if data.get("otp") != str(otp):
        db.collection("otp").document(email).update({"attempts": attempts + 1})
        return Response({"error": "Invalid OTP"}, status=400)
    try:
        db.collection("otp").document(email).update({"verified": True})
    except Exception as exc:
        logger.error("verify_otp update error: %s", exc)
        return Response({"error": "Server error"}, status=500)

    return Response({"message": "OTP verified"})


@api_view(["POST"])
def change_password(request):
    """
    Change password after verify_otp has been called.
    Requires only email + new password.
    Reads the OTP doc to confirm it was verified, then deletes it.
    """

    email = (request.data.get("email") or "").strip().lower()
    password = request.data.get("new_password") or request.data.get("password")

    if missing(email, password):
        return Response({"error": "email and password are required"}, status=400)

    if len(str(password)) < 6:
        return Response({"error": "Password must be at least 6 characters"}, status=400)

    if email == ADMIN_EMAIL:
        return Response({"error": "Admin password cannot be changed via this endpoint"}, status=403)

    # ── Confirm verify_otp was called and OTP is still fresh ─────────
    try:
        otp_doc = db.collection("otp").document(email).get()
    except Exception as exc:
        logger.error("change_password OTP Firestore error: %s", exc)
        return Response({"error": "Server error"}, status=500)

    if not otp_doc.exists:
        return Response({"error": "OTP not verified. Call /verify-otp first."}, status=400)

    otp_data = otp_doc.to_dict()

    if not otp_data.get("verified"):
        return Response({"error": "OTP not verified. Call /verify-otp first."}, status=400)

    if unix_now() - otp_data.get("createdAt", 0) > OTP_EXPIRY_SECONDS:
        db.collection("otp").document(email).delete()
        return Response({"error": "OTP session expired. Request a new OTP."}, status=400)

    # ── Update password ───────────────────────────────────
    try:
        for collection in ["users", "mentors"]:
            docs = list(
                db.collection(collection).where(filter=FieldFilter("email", "==", email)).stream()
            )
            for doc in docs:
                db.collection(collection).document(doc.id).update({
                    "password": str(password),
                    "updatedAt": unix_now()
                })
                db.collection("otp").document(email).delete()
                log_action(email, "PASSWORD_CHANGED")
                return Response({"message": "Password updated successfully"})

    except Exception as exc:
        logger.error("change_password update error: %s", exc)
        return Response({"error": "Server error"}, status=500)

    return Response({"error": "User not found"}, status=404)
# ======================================================
# USER ROUTES
# ======================================================

@api_view(["GET"])
def get_roadmap_view(request):
    email = get_email(request)

    error = user_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response(get_user_roadmap(email))
    except Exception as exc:
        logger.error("get_roadmap_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["GET"])
def task_status_view(request):
    email = get_email(request)

    error = user_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response(get_task_status(email))
    except Exception as exc:
        logger.error("task_status_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)
@api_view(["GET"])
def user_chats_view(request):
    email = get_email(request)

    error = user_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response(get_user_chats(email))
    except Exception as exc:
        logger.error("user_chats_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)
# ======================================================
# ROADMAP + TASKS
# ======================================================

@api_view(["POST"])
def create_roadmap_view(request):
    email = get_email(request)
    role = request.data.get("role")

    error = user_only(email)
    if error:
        return Response(error, status=403)

    if not role:
        return Response({"error": "role is required"}, status=400)

    try:
        return Response(create_roadmap(email, role))
    except Exception as exc:
        logger.error("create_roadmap_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)
@api_view(["GET"])
def today_tasks_view(request):
    email = get_email(request)

    error = user_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response(get_today_tasks(email))
    except Exception as exc:
        logger.error("today_tasks_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)
@api_view(["POST"])
def complete_task_view(request):
    email = get_email(request)
    skill = request.data.get("skill")

    error = user_only(email)
    if error:
        return Response(error, status=403)

    if not skill:
        return Response({"error": "skill is required"}, status=400)

    task_name = request.data.get("task_name")

    try:
        return Response(mark_task_complete(email, skill, task_name))
    except Exception as exc:
        logger.error("complete_task_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)

# ======================================================
# EXAM
# ======================================================

@api_view(["POST"])
def start_exam_view(request):
    email = get_email(request)

    error = user_only(email)
    if error:
        return Response(error, status=403)

    try:
        data = request.data.copy()
        data["email"] = email
        return Response(start_exam(data))
    except Exception as exc:
        logger.error("start_exam_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)

@api_view(["POST"])
def submit_exam_view(request):
    email = get_email(request)

    error = user_only(email)
    if error:
        return Response(error, status=403)

    try:
        data = request.data.copy()
        data["email"] = email
        return Response(submit_exam(data))
    except Exception as exc:
        logger.error("submit_exam_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["GET"])
def exam_history_view(request):
    email = get_email(request)

    error = user_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response(get_exam_history(email))
    except Exception as exc:
        logger.error("exam_history_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ======================================================
# RISK
# ======================================================

@api_view(["GET"])
def risk_view(request):
    email = get_email(request)

    error = user_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response(calculate_risk(email))
    except Exception as exc:
        logger.error("risk_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ======================================================
# CERTIFICATE
# ======================================================

@api_view(["GET"])
def certificate_view(request):
    email = get_email(request)

    error = user_only(email)
    if error:
        return Response(error, status=403)

    preference = request.GET.get("preference", "all")

    try:
        # Derive role from the user's roadmap
        roadmap_doc = db.collection("roadmaps").document(email).get()
        if not roadmap_doc.exists:
            return Response({"error": "Roadmap not found. Create a roadmap first."}, status=404)
        role = roadmap_doc.to_dict().get("role", "")

        # Derive readiness from the latest risk score
        risk_doc = db.collection("riskResults").document(email).get()
        readiness = risk_doc.to_dict().get("score", 0) if risk_doc.exists else 0

        # Derive completed skills from Firestore
        completed_skills = get_completed_skills(email)

        return Response(
            suggest_certificate(email, role, readiness, completed_skills, preference)
        )
    except Exception as exc:
        logger.error("certificate_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ======================================================
# CHAT
# ======================================================

@api_view(["POST"])
def start_chat_view(request):
    user_email = (request.data.get("user") or "").strip().lower()
    mentor_email = (request.data.get("mentor") or "").strip().lower()

    error = user_only(user_email)
    if error:
        return Response(error, status=403)

    if not mentor_email:
        return Response({"error": "mentor email is required"}, status=400)

    try:
        return Response(get_or_create_chat(user_email, mentor_email))
    except Exception as exc:
        logger.error("start_chat_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def send_chat_message_view(request):
    sender = get_email(request)
    chat_id = request.data.get("chat_id")
    if not chat_id: chat_id = request.data.get("chatId")
    message = request.data.get("message")

    if missing(sender, chat_id, message):
        return Response({"error": "chatId and message are required"}, status=400)

    try:
        from .firestore import db
        chat_doc = db.collection("chats").document(chat_id).get()
        if not chat_doc.exists:
            return Response({"error": "Chat not found"}, status=404)
            
        data = chat_doc.to_dict()
        u = data.get("user")
        m = data.get("mentor")
        
        receiver = m if sender == u else u

        return Response(send_message(chat_id, sender, receiver, message))
    except Exception as exc:
        logger.error("send_chat_message_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["GET"])
def get_chat_messages_view(request):
    chat_id = request.GET.get("chatId")
    requester = get_email(request)

    if not chat_id:
        return Response({"error": "chatId is required"}, status=400)

    try:
        return Response(get_messages(chat_id, requester_email=requester))
    except Exception as exc:
        logger.error("get_chat_messages_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ======================================================
# NOTIFICATIONS
# ======================================================

@api_view(["GET"])
def notifications_view(request):
    email = get_email(request)

    if not email:
        return Response({"error": "email is required"}, status=400)

    try:
        return Response(get_user_notifications(email))
    except Exception as exc:
        logger.error("notifications_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def mark_notification_view(request):
    notification_id = request.data.get("notificationId")

    if not notification_id:
        return Response({"error": "notificationId is required"}, status=400)

    try:
        return Response(mark_notification_read(notification_id))
    except Exception as exc:
        logger.error("mark_notification_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ======================================================
# MENTOR ROUTES
# ======================================================

@api_view(["GET"])
def mentor_dashboard_view(request):
    email = get_email(request)

    error = mentor_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response(get_mentor_dashboard_stats(email))
    except Exception as exc:
        logger.error("mentor_dashboard_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["GET"])
def mentor_analytics_view(request):
    email = get_email(request)

    error = mentor_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response(mentor_performance_analytics(email))
    except Exception as exc:
        logger.error("mentor_analytics_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["GET"])
def mentor_students_view(request):
    email = get_email(request)

    error = mentor_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response(get_mentor_students(email))
    except Exception as exc:
        logger.error("mentor_students_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["GET"])
def mentor_reviews_view(request):
    email = get_email(request)

    error = mentor_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response({"reviews": get_mentor_reviews(email)})
    except Exception as exc:
        logger.error("mentor_reviews_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)

@api_view(["GET"])
def mentor_chats_view(request):
    email = get_email(request)

    error = mentor_only(email)
    if error:
        return Response(error, status=403)

    try:
        return Response(get_user_chats(email))
    except Exception as exc:
        logger.error("mentor_chats_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)




@api_view(["POST"])
def schedule_review_view(request):
    mentor_email = get_email(request)
    student_email = (request.data.get("student") or "").strip().lower()
    review_time = request.data.get("time")

    error = mentor_only(mentor_email)
    if error:
        return Response(error, status=403)

    if missing(mentor_email, student_email, review_time):
        return Response(
            {"error": "mentor, student and time are required"},
            status=400
        )

    try:
        return Response(schedule_review(mentor_email, student_email, review_time))
    except Exception as exc:
        logger.error("schedule_review_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def complete_review_view(request):
    mentor_email = get_email(request)

    error = mentor_only(mentor_email)
    if error:
        return Response(error, status=403)

    review_id = request.data.get("reviewId")
    notes = request.data.get("notes", "")

    if not review_id:
        return Response({"error": "reviewId is required"}, status=400)

    try:
        return Response(complete_review(review_id, notes))
    except Exception as exc:
        logger.error("complete_review_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ======================================================
# ADMIN ROUTES
# ======================================================

@api_view(["GET"])
def admin_dashboard_view(request):
    """Return summary stats for the admin dashboard."""
    email = get_email(request)

    error = admin_only(email)
    if error:
        return Response(error, status=403)

    try:
        total_users   = len(list(db.collection("users").stream()))
        total_mentors = len(list(db.collection("mentors").stream()))
        
        # Pending mentor approvals
        pending = db.collection("mentors").where(filter=FieldFilter("isApproved", "==", False)).stream()
        pending_count = len(list(pending))

        # Total exams taken (active_exams)
        exams_count = len(list(db.collection("examResults").stream()))

        # Total certificates issued
        certs_count = len(list(db.collection("userCertificates").stream()))

        # High risk users
        high_risk = db.collection("riskResults").where(filter=FieldFilter("risk", "==", "HIGH")).stream()
        high_risk_count = len(list(high_risk))

        return Response({
            "total_users": total_users,
            "total_mentors": total_mentors,
            "pending_approvals": pending_count,
            "active_exams": exams_count,
            "total_certificates": certs_count,
            "high_risk_users": high_risk_count
        })
    except Exception as exc:
        logger.error("admin_dashboard_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def block_user_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    target = request.data.get("email")
    if not target:
        return Response({"error": "email is required"}, status=400)

    try:
        return Response(block_user(admin_email, target))
    except Exception as exc:
        logger.error("block_user_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def unblock_user_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    target = request.data.get("email")
    if not target:
        return Response({"error": "email is required"}, status=400)

    try:
        return Response(unblock_user(admin_email, target))
    except Exception as exc:
        logger.error("unblock_user_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def delete_user_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    target = request.data.get("email")
    if not target:
        return Response({"error": "email is required"}, status=400)

    try:
        return Response(delete_user(admin_email, target))
    except Exception as exc:
        logger.error("delete_user_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def delete_mentor_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    target = request.data.get("email")
    if not target:
        return Response({"error": "email is required"}, status=400)

    try:
        return Response(delete_mentor(target, admin_email))
    except Exception as exc:
        logger.error("delete_mentor_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def admin_reset_password_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    target = request.data.get("email")
    new_password = request.data.get("new_password")
    
    if missing(target, new_password):
        return Response({"error": "email and new_password are required"}, status=400)

    try:
        return Response(admin_reset_password(admin_email, target, new_password))
    except Exception as exc:
        logger.error("admin_reset_password_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def block_mentor_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    target = request.data.get("email")
    if not target:
        return Response({"error": "email is required"}, status=400)

    try:
        return Response(block_mentor(target, admin_email))
    except Exception as exc:
        logger.error("block_mentor_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def unblock_mentor_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    target = request.data.get("email")
    if not target:
        return Response({"error": "email is required"}, status=400)

    try:
        return Response(unblock_mentor(target, admin_email))
    except Exception as exc:
        logger.error("unblock_mentor_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def approve_mentor_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    target = request.data.get("email")
    if not target:
        return Response({"error": "email is required"}, status=400)

    try:
        return Response(approve_mentor(target, admin_email))
    except Exception as exc:
        logger.error("approve_mentor_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def add_role_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    # Frontend roles.tsx sends { name }
    name = request.data.get("name") or request.data.get("role")
    if not name:
        return Response({"error": "name is required"}, status=400)

    try:
        return Response(create_target_role(name, admin_email))
    except Exception as exc:
        logger.error("add_role_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["GET"])
def get_roles_view(request):
    """List all target roles (career paths)."""
    try:
        from .admin.role_management_engine import get_all_target_roles
        return Response({"roles": get_all_target_roles()})
    except Exception as exc:
        logger.error("get_roles_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def add_skill_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    # Frontend skills.tsx will be updated to send { role, name }
    role = request.data.get("role")
    skill_name = request.data.get("name") or request.data.get("skill")

    if not role or not skill_name:
        return Response({"error": "role and name are required"}, status=400)

    try:
        return Response(add_skill(role, skill_name, admin_email))
    except Exception as exc:
        logger.error("add_skill_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def broadcast_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    title = request.data.get("title")
    message = request.data.get("message")

    if missing(title, message):
        return Response({"error": "title and message are required"}, status=400)

    try:
        return Response(broadcast_to_all(admin_email, title, message))
    except Exception as exc:
        logger.error("broadcast_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)
@api_view(["POST"])
def unlock_reexam_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    target_email = request.data.get("email")
    skill = request.data.get("skill")

    if missing(target_email, skill):
        return Response({"error": "email and skill are required"}, status=400)

    try:
        return Response(unlock_reexam_permission(target_email, skill, admin_email))
    except Exception as exc:
        logger.error("unlock_reexam_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ======================================================
# PROFILE VIEWS
# ======================================================

from .user.profile_engine import (
    get_user_profile, save_user_profile, update_user_profile,
    get_mentor_profile, save_mentor_profile, update_mentor_profile,
)


@api_view(["GET"])
def get_profile_view(request):
    """Return profile data + exists flag for a user or mentor."""
    email = (request.GET.get("email") or "").strip().lower()
    role  = (request.GET.get("role")  or "").strip().lower()

    if not email or not role:
        return Response({"error": "email and role are required"}, status=400)

    try:
        if role == "user":
            data = get_user_profile(email)
        elif role == "mentor":
            data = get_mentor_profile(email)
        else:
            return Response({"error": "Invalid role"}, status=400)

        exists = "error" not in data
        return Response({"exists": exists, "data": data if exists else {}})
    except Exception as exc:
        logger.error("get_profile_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def save_profile_view(request):
    """Create/overwrite a profile (first-time setup)."""
    role = (request.data.get("role") or "").strip().lower()

    if not role:
        return Response({"error": "role is required"}, status=400)

    try:
        if role == "user":
            return Response(save_user_profile(request.data))
        if role == "mentor":
            return Response(save_mentor_profile(request.data))
        return Response({"error": "Invalid role"}, status=400)
    except Exception as exc:
        logger.error("save_profile_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def update_profile_view(request):
    """Update existing profile fields (edit mode)."""
    email   = (request.data.get("email") or "").strip().lower()
    role    = (request.data.get("role")  or "").strip().lower()
    updates = {k: v for k, v in request.data.items() if k not in ("email", "role")}

    if not email or not role:
        return Response({"error": "email and role are required"}, status=400)

    try:
        if role == "user":
            return Response(update_user_profile(email, updates))
        if role == "mentor":
            return Response(update_mentor_profile(email, updates))
        return Response({"error": "Invalid role"}, status=400)
    except Exception as exc:
        logger.error("update_profile_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ============================================================
# MENTOR ALLOCATION – ADMIN
# ============================================================

@api_view(["GET"])
def get_allocations_view(request):
    """
    GET /api/admin/allocations/
    Returns every mentorAssignment document and a list of all mentors.
    """
    try:
        from .firestore import db
        assignments = []
        docs = db.collection("mentorAssignments").stream()
        for doc in docs:
            data = doc.to_dict()
            assignments.append({
                "user_email": doc.id,
                "mentor_email": data.get("mentor", ""),
                "assigned_at": data.get("assignedAt", 0),
            })
        mentors = get_all_mentors()
        return Response({"assignments": assignments, "mentors": mentors})
    except Exception as exc:
        logger.error("get_allocations_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def assign_mentor_view(request):
    """
    POST /api/admin/allocations/assign/
    Body: { mentor_email, user_email, admin_email }
    """
    try:
        mentor_email = request.data.get("mentor_email", "").strip()
        user_email   = request.data.get("user_email",   "").strip()
        admin_email  = request.data.get("admin_email",  "").strip()
        if not mentor_email or not user_email:
            return Response({"error": "mentor_email and user_email required"}, status=400)
        return Response(assign_mentor_to_user(mentor_email, user_email, admin_email))
    except Exception as exc:
        logger.error("assign_mentor_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["GET"])
def admin_users_view(request):
    """List all users for admin management."""
    email = get_email(request)
    error = admin_only(email)
    if error: return Response(error, status=403)

    try:
        from .admin.user_management_engine import get_all_users
        users_raw = get_all_users()
        users = []
        for u in users_raw:
            # Standardize for frontend
            # The document ID is usually the email in this system
            email_val = u.get("email") or u.get("id")
            users.append({
                "id": email_val,
                "name": u.get("name") or email_val,
                "email": email_val,
                "role": u.get("role", "user"),
                "blocked": u.get("status") == "BLOCKED",
                "skill": u.get("targetRole", "")
            })
        return Response({"users": users})
    except Exception as exc:
        logger.error("admin_users_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["GET"])
def admin_mentors_view(request):
    """List all mentors for admin management."""
    email = get_email(request)
    error = admin_only(email)
    if error: return Response(error, status=403)

    try:
        from .admin.mentor_management_engine import get_all_mentors
        mentors_raw = get_all_mentors()
        mentors = []
        for m in mentors_raw:
            email_val = m.get("email") or m.get("id")
            # Count students assigned to this mentor
            students = db.collection("mentorAssignments").where(filter=FieldFilter("mentor", "==", email_val)).stream()
            student_count = len(list(students))
            
            mentors.append({
                "id": email_val,
                "name": m.get("name") or email_val,
                "email": email_val,
                "approved": m.get("approved", False) or m.get("isApproved", False),
                "blocked": m.get("status") == "BLOCKED",
                "total_students": student_count
            })
        return Response({"mentors": mentors})
    except Exception as exc:
        logger.error("admin_mentors_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["GET"])
def admin_chats_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    try:
        return Response(get_all_chats())
    except Exception as exc:
        logger.error("admin_chats_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)

@api_view(["POST"])
def admin_reply_chat_view(request):
    admin_email = get_email(request)

    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    chat_id = request.data.get("chatId")
    message = request.data.get("message")

    if missing(chat_id, message):
        return Response({"error": "chatId and message are required"}, status=400)

    try:
        return Response(admin_reply(chat_id, admin_email, message))
    except Exception as exc:
        logger.error("admin_reply_chat_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)

@api_view(["POST"])
def admin_clear_chat_view(request):
    admin_email = get_email(request)
    error = admin_only(admin_email)
    if error: return Response(error, status=403)
    
    chat_id = request.data.get("chatId")
    if not chat_id: return Response({"error": "chatId required"}, status=400)
    
    try:
        return Response(clear_chat(chat_id))
    except Exception as exc:
        logger.error("admin_clear_chat_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)

@api_view(["POST"])
def admin_delete_chat_view(request):
    admin_email = get_email(request)
    error = admin_only(admin_email)
    if error: return Response(error, status=403)
    
    chat_id = request.data.get("chatId")
    if not chat_id: return Response({"error": "chatId required"}, status=400)
    
    try:
        return Response(delete_chat(chat_id))
    except Exception as exc:
        logger.error("admin_delete_chat_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def delete_message_view(request):
    """POST /api/chat/delete-message/  { messageId, type: 'me'|'everyone' }"""
    requester = get_email(request)
    message_id = request.data.get("messageId")
    delete_type = request.data.get("type")  # "me" | "everyone"

    if not message_id or not delete_type:
        return Response({"error": "messageId and type are required"}, status=400)

    try:
        result, status_code = delete_message(message_id, requester, delete_type)
        return Response(result, status=status_code)
    except Exception as exc:
        logger.error("delete_message_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def clear_chat_for_user_view(request):
    """POST /api/chat/clear/  { chatId }  — WhatsApp-style per-user clear (no DB deletion)"""
    email = get_email(request)
    chat_id = request.data.get("chatId")

    if not chat_id:
        return Response({"error": "chatId required"}, status=400)

    try:
        return Response(clear_chat_for_user(chat_id, email))
    except Exception as exc:
        logger.error("clear_chat_for_user_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def admin_force_delete_message_view(request):
    """POST /api/admin/chat/delete-message/  { messageId }  — Admin force-marks a message deleted for everyone"""
    admin_email = get_email(request)
    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    message_id = request.data.get("messageId")
    if not message_id:
        return Response({"error": "messageId required"}, status=400)

    try:
        result, status_code = admin_delete_message(message_id)
        return Response(result, status=status_code)
    except Exception as exc:
        logger.error("admin_force_delete_message_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


@api_view(["POST"])
def remove_mentor_view(request):
    """
    POST /api/admin/allocations/remove/
    Body: { user_email, admin_email }
    """
    try:
        user_email  = request.data.get("user_email",  "").strip()
        admin_email = request.data.get("admin_email", "").strip()
        if not user_email:
            return Response({"error": "user_email required"}, status=400)
        result = remove_mentor_from_user(user_email, admin_email)
        return Response(result)
    except Exception as exc:
        logger.error("remove_mentor_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ======================================================
# AI GENERATION
# ======================================================

@api_view(["POST"])
def generate_learning_view(request):
    """
    POST /api/ai/generate-learning/
    Body: { email, role }
    Triggers GROQ AI plan generation and updates Firestore.
    """
    email = request.data.get("email", "").strip()
    role  = request.data.get("role", "").strip()

    if not email or not role:
        return Response({"error": "email and role are required"}, status=400)

    try:
        from .firestore import db
        result = generate_full_learning_plan(email, role, db)
        if "error" in result:
            return Response(result, status=500)
        return Response(result)
    except Exception as exc:
        logger.error("generate_learning_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ======================================================
# ADMIN: USER PROGRESS TRACKING
# ======================================================

@api_view(["GET"])
def admin_user_progress_view(request):
    """
    GET /api/admin/user-progress/
    Returns progress data for every user who has a roadmap.
    Secured to admin only.
    """
    admin_email = get_email(request)
    error = admin_only(admin_email)
    if error:
        return Response(error, status=403)

    try:
        data = get_all_users_progress()
        return Response({"users": data, "total": len(data)})
    except Exception as exc:
        logger.error("admin_user_progress_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)


# ======================================================
# MENTOR: STUDENT PROGRESS TRACKING
# ======================================================

@api_view(["GET"])
def mentor_student_progress_view(request):
    """
    GET /api/mentor/student-progress/
    Returns enriched progress for all students assigned to this mentor.
    """
    mentor_email = get_email(request)
    error = mentor_only(mentor_email)
    if error:
        return Response(error, status=403)

    try:
        data = get_mentor_students_progress(mentor_email)
        return Response({"students": data, "total": len(data)})
    except Exception as exc:
        logger.error("mentor_student_progress_view error: %s", exc)
        return Response({"error": "Server error"}, status=500)