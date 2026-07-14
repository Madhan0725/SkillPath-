import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart


SMTP_SERVER = "smtp.gmail.com"
SMTP_PORT = 587

EMAIL_ADDRESS = "madhanmadhan2006007@gmail.com"
EMAIL_PASSWORD = "wjhgiyanbdyauays"


def send_email(to_email, subject, body):

    try:

        msg = MIMEMultipart()
        msg["From"] = EMAIL_ADDRESS
        msg["To"] = to_email
        msg["Subject"] = subject

        msg.attach(MIMEText(body, "plain"))

        server = smtplib.SMTP(SMTP_SERVER, SMTP_PORT)
        server.starttls()

        server.login(EMAIL_ADDRESS, EMAIL_PASSWORD)

        server.sendmail(EMAIL_ADDRESS, to_email, msg.as_string())

        server.quit()

        return {"message": "Email sent successfully"}

    except Exception as e:
        return {"error": str(e)}


# ======================================================
# SEND OTP EMAIL
# ======================================================

def send_otp_email(email, otp):

    subject = "Your OTP Verification Code"

    body = f"""
Hello,

Your OTP verification code is:

{otp}

This OTP will expire in 5 minutes.

Do not share this code with anyone.

Regards,
SkillPath Platform
"""

    return send_email(email, subject, body)


# ======================================================
# PASSWORD RESET EMAIL
# ======================================================

def send_password_reset_email(email):

    subject = "Password Reset Request"

    body = f"""
Hello,

You requested to reset your password.

Please verify the OTP sent to your email.

If you did not request this, please ignore this message.

Regards,
SkillPath Platform
"""

    return send_email(email, subject, body)


# ======================================================
# SYSTEM NOTIFICATION EMAIL
# ======================================================

def send_system_email(email, message):

    subject = "System Notification"

    body = f"""
Hello,

{message}

Regards,
SkillPath Platform
"""

    return send_email(email, subject, body)