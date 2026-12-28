import os
import smtplib
from email.message import EmailMessage


def send_report(to_email: str, name: str, track: str, result: dict) -> None:
    """Send a plain-text and HTML match report via Gmail SMTP SSL."""
    user = os.environ["GMAIL_USER"]
    password = os.environ["GMAIL_APP_PASSWORD"].replace(" ", "")
    safe_name = " ".join(name.split())

    score = result["match_score"]
    verdict = result["verdict"]
    matched = ", ".join(result["matched_skills"]) or "None detected"
    missing = ", ".join(result["missing_skills"]) or "None"
    strengths_lines = "\n".join(f"- {s}" for s in result["strengths"])
    tips_lines = "\n".join(f"- {t}" for t in result["improvement_suggestions"])

    msg = EmailMessage()
    msg["Subject"] = f"Your resume match report: {score}/100 ({verdict})"
    msg["From"] = user
    msg["To"] = to_email
    msg.set_content(
        f"Hi {safe_name},\n\n"
        f"Track: {track}\n"
        f"Match Score: {score}/100 ({verdict})\n\n"
        f"Summary:\n{result['summary']}\n\n"
        f"Matched skills: {matched}\n"
        f"Missing skills: {missing}\n\n"
        f"Strengths:\n{strengths_lines}\n\n"
        f"Next steps:\n{tips_lines}\n\n"
        "This is a learning tool. It does not promise a job or internship."
    )

    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=20) as smtp:
        smtp.login(user, password)
        smtp.send_message(msg)
