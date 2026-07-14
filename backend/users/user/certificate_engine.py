import time
from ..firestore import db
from google.cloud.firestore_v1.base_query import FieldFilter
from ..constants import ROLE_SKILLS


def now():
    return int(time.time())


DEFAULT_CERT_DB = {

    "frontend": [
        {
            "name": "Responsive Web Design",
            "platform": "freeCodeCamp",
            "type": "free",
            "level": "Foundation",
            "link": "https://www.freecodecamp.org/"
        },
        {
            "name": "Meta Front-End Developer",
            "platform": "Coursera",
            "type": "paid",
            "level": "Professional",
            "link": "https://www.coursera.org/"
        }
    ],

    "backend": [
        {
            "name": "Python for Everybody",
            "platform": "Coursera",
            "type": "free",
            "level": "Foundation",
            "link": "https://www.coursera.org/"
        },
        {
            "name": "Django Developer Certification",
            "platform": "Udemy",
            "type": "paid",
            "level": "Professional",
            "link": "https://www.udemy.com/"
        }
    ],

    "cloud": [
        {
            "name": "AWS Cloud Practitioner",
            "platform": "AWS",
            "type": "paid",
            "level": "Associate",
            "link": "https://aws.amazon.com/"
        }
    ],

    "ai": [
        {
            "name": "AI For Everyone",
            "platform": "Coursera",
            "type": "free",
            "level": "Foundation",
            "link": "https://www.coursera.org/"
        }
    ]
}


# DETERMINE CERTIFICATE LEVEL BASED ON READINESS
def get_certificate_level(readiness):

    if readiness < 40:
        return "Foundation"

    if readiness < 70:
        return "Associate"

    if readiness < 90:
        return "Professional"

    return "Expert"


# CHECK IF ROLE SKILLS ARE COMPLETED
def is_role_completed(role, completed_skills):

    role_skills = ROLE_SKILLS.get(role, [])

    if not completed_skills:
        return False

    return all(skill in completed_skills for skill in role_skills)


# GET CERTIFICATES FROM FIRESTORE OR DEFAULT
def get_certificates_from_db(role):

    doc = db.collection("certificates").document(role).get()

    if doc.exists:
        data = doc.to_dict().get("data", [])

        if data:
            return data

    return DEFAULT_CERT_DB.get(role, [])


# SUGGEST CERTIFICATES
def suggest_certificate(email, role, readiness, completed_skills, preference="all"):

    if not is_role_completed(role, completed_skills):
        return {"message": "Complete all skills to unlock certificates"}

    certificates = get_certificates_from_db(role)

    level = get_certificate_level(readiness)

    filtered = [
        cert for cert in certificates
        if cert.get("level") == level
    ]

    if preference != "all":
        filtered = [
            cert for cert in filtered
            if cert.get("type") == preference
        ]

    if not filtered:
        return {"message": "No certificates found"}

    return {
        "role": role,
        "level": level,
        "certificates": filtered
    }


# USER REQUEST CERTIFICATE
def request_certificate(email, role, certificate_name):

    db.collection("certificateRequests").add({
        "user": email,
        "role": role,
        "certificate": certificate_name,
        "status": "PENDING",
        "requestedAt": now()
    })

    return {"message": "Request submitted"}


# MENTOR APPROVES CERTIFICATE
def approve_certificate(request_id, mentor_email):

    db.collection("certificateRequests").document(request_id).update({
        "status": "APPROVED",
        "approvedBy": mentor_email,
        "approvedAt": now()
    })

    return {"message": "Approved"}


# MENTOR REJECTS CERTIFICATE
def reject_certificate(request_id, mentor_email):

    db.collection("certificateRequests").document(request_id).update({
        "status": "REJECTED",
        "reviewedBy": mentor_email,
        "reviewedAt": now()
    })

    return {"message": "Rejected"}


# USER MARK CERTIFICATE COMPLETED
def mark_certificate_completed(email, certificate_name):

    db.collection("userCertificates").add({
        "user": email,
        "certificate": certificate_name,
        "completedAt": now()
    })

    return {"message": "Certificate marked completed"}


# GET USER CERTIFICATES
def get_user_certificates(email):

    docs = db.collection("userCertificates") \
        .where(filter=FieldFilter("user", "==", email)) \
        .stream()

    return [
        {"id": d.id, **d.to_dict()}
        for d in docs
    ]


# GET PENDING CERTIFICATE REQUESTS
def get_pending_requests():

    docs = db.collection("certificateRequests") \
        .where(filter=FieldFilter("status", "==", "PENDING")) \
        .stream()

    return [
        {"id": d.id, **d.to_dict()}
        for d in docs
    ]