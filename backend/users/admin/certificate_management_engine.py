import time
from ..firestore import db


def now():
    return int(time.time())


# ADD CERTIFICATE
def add_certificate(role, certificate_data):

    doc = db.collection("certificates").document(role).get()

    if doc.exists:
        certificates = doc.to_dict().get("data", [])
    else:
        certificates = []

    certificates.append(certificate_data)

    db.collection("certificates").document(role).set({
        "data": certificates,
        "updatedAt": now()
    })

    return {"message": "Certificate added successfully"}


# UPDATE CERTIFICATE
def update_certificate(role, index, certificate_data):

    doc = db.collection("certificates").document(role).get()

    if not doc.exists:
        return {"error": "Role not found"}

    certificates = doc.to_dict().get("data", [])

    if index >= len(certificates):
        return {"error": "Invalid certificate index"}

    certificates[index] = certificate_data

    db.collection("certificates").document(role).update({
        "data": certificates,
        "updatedAt": now()
    })

    return {"message": "Certificate updated successfully"}


# DELETE CERTIFICATE
def delete_certificate(role, index):

    doc = db.collection("certificates").document(role).get()

    if not doc.exists:
        return {"error": "Role not found"}

    certificates = doc.to_dict().get("data", [])

    if index >= len(certificates):
        return {"error": "Invalid certificate index"}

    certificates.pop(index)

    db.collection("certificates").document(role).update({
        "data": certificates,
        "updatedAt": now()
    })

    return {"message": "Certificate deleted successfully"}


# GET CERTIFICATES FOR A ROLE
def get_role_certificates(role):

    doc = db.collection("certificates").document(role).get()

    if not doc.exists:
        return []

    return doc.to_dict().get("data", [])


# GET ALL CERTIFICATES
def get_all_certificates():

    docs = db.collection("certificates").stream()

    result = {}

    for doc in docs:
        result[doc.id] = doc.to_dict().get("data", [])

    return result