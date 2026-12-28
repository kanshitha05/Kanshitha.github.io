import io
import os
import secrets
import requests
from fastapi import Header, HTTPException
from fastapi.responses import Response
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

HEADERS = [
    "timestamp",
    "full_name",
    "email",
    "phone",
    "passout_year",
    "target_track",
    "wants_internship",
    "consent_given",
    "match_score",
    "verdict",
    "matched_skills",
    "missing_skills",
    "ai_summary",
    "resume_file",
    "email_sent",
]


def sheet_call(payload: dict) -> dict:
    """Call the private Google Apps Script webhook with shared secret."""
    webhook = os.environ.get("SHEET_WEBHOOK_URL", "").strip()
    secret = os.environ.get("SHEET_SECRET", "").strip()
    if not webhook or not secret:
        raise RuntimeError("Google Sheet webhook is not configured")

    body = dict(payload)
    body["secret"] = secret
    r = requests.post(webhook, json=body, timeout=20)
    r.raise_for_status()
    data = r.json()
    if not data.get("ok"):
        raise RuntimeError("Google Sheet rejected the request")
    return data


def save_row(row: list) -> None:
    """Append a single submission row to Google Sheets."""
    sheet_call({"action": "append", "row": row})


def export_excel(x_admin_key: str = Header("")):
    """Build applicants.xlsx in memory (Vercel-safe) behind X-Admin-Key."""
    key = os.environ.get("ADMIN_KEY", "")
    if not key or not secrets.compare_digest(x_admin_key.encode(), key.encode()):
        raise HTTPException(status_code=401, detail="Admin key required")

    rows = sheet_call({"action": "list"}).get("rows", [])
    if not rows:
        rows = [HEADERS]

    wb = Workbook()
    ws = wb.active
    ws.title = "Submissions"

    header_fill = PatternFill(start_color="0F172A", end_color="0F172A", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True)

    for r_idx, row in enumerate(rows, start=1):
        ws.append(row)
        for cell in ws[r_idx]:
            if isinstance(cell.value, str):
                # Force plain text so Excel never executes user input as a formula
                cell.data_type = "s"
            if r_idx == 1:
                cell.fill = header_fill
                cell.font = header_font
                cell.alignment = Alignment(horizontal="center", vertical="center")

    ws.freeze_panes = "A2"
    buf = io.BytesIO()
    wb.save(buf)
    return Response(
        buf.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="applicants.xlsx"'},
    )
