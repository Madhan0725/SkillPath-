import os
import firebase_admin
from firebase_admin import credentials, firestore

# Absolute path to the key, anchored to this file — works regardless of CWD
_KEY_PATH = os.path.join(os.path.dirname(__file__), "..", "firebase", "firebase-key.json")


def initialize_firebase():
    if not firebase_admin._apps:
        try:
            cred = credentials.Certificate(os.path.abspath(_KEY_PATH))
            firebase_admin.initialize_app(cred)
        except Exception as e:
            print("Firebase initialization error:", e)

    return firestore.client()


db = initialize_firebase()