import os
import sys
import django

# Setup Django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backend.settings")
django.setup()

from users.firestore import db

def check():
    docs = db.collection("mentorAssignments").stream()
    assignments = []
    for d in docs:
        assignments.append({"student": d.id, "data": d.to_dict()})
    
    print("ALL ASSIGNMENTS:", assignments)

if __name__ == "__main__":
    check()
