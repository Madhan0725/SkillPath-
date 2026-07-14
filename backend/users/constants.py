# =========================================================
# SYSTEM ROLES (LOGIN ROLES)
# =========================================================

import os

ROLE_USER = "user"
ROLE_MENTOR = "mentor"
ROLE_ADMIN = "admin"
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "madhanmadhan2006007@gmail.com")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "madhan@123")

SYSTEM_ROLES = [
    ROLE_USER,
    ROLE_MENTOR,
    ROLE_ADMIN
]


# =========================================================
# ACCOUNT STATUS
# =========================================================

ACCOUNT_ACTIVE = "ACTIVE"
ACCOUNT_BLOCKED = "BLOCKED"


# =========================================================
# OTP SETTINGS
# =========================================================

OTP_EXPIRY_SECONDS = 300


# =========================================================
# TARGET ROLES (CAREER PATH)
# =========================================================

TARGET_ROLES = [
    "frontend",
    "backend",
    "fullstack",
    "data",
    "cloud",
    "cybersecurity",
    "ai"
]


# =========================================================
# ROLE → SKILLS MAP
# =========================================================

ROLE_SKILLS = {

    "frontend": [
        "html",
        "css",
        "javascript",
        "react",
        "ui_design"
    ],

    "backend": [
        "python",
        "django",
        "api_design",
        "database",
        "authentication"
    ],

    "fullstack": [
        "html",
        "css",
        "javascript",
        "react",
        "python",
        "django",
        "database"
    ],

    "data": [
        "python",
        "pandas",
        "data_visualization",
        "statistics",
        "sql"
    ],

    "cloud": [
        "linux",
        "networking",
        "aws_basics",
        "docker",
        "cloud_security"
    ],

    "cybersecurity": [
        "network_security",
        "linux",
        "penetration_testing",
        "ethical_hacking",
        "web_security"
    ],

    "ai": [
        "python",
        "machine_learning",
        "deep_learning",
        "nlp",
        "model_deployment"
    ]
}