#!/usr/bin/env python3
"""Check upcoming geophysics deadlines and new announcements, then email a digest."""

import argparse
import html
import json
import os
import smtplib
import ssl
from datetime import date, datetime
from email.message import EmailMessage
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFERENCES_FILE = ROOT / "data" / "conferences.json"
ANNOUNCEMENTS_FILE = ROOT / "data" / "announcements.json"


def parse_date(date_str: str) -> date:
    return datetime.strptime(date_str, "%Y-%m-%d").date()


def collect_upcoming_deadlines(conferences: list[dict], today: date, days_ahead: int) -> list[dict]:
    upcoming = []
    label_map = {
        "abstract": "Abstract Submission",
        "travel_grant": "Travel Grant",
        "waiver": "Fee Waiver",
    }
    for conf in conferences:
        for key, date_str in (conf.get("deadlines") or {}).items():
            if not date_str:
                continue
            target = parse_date(date_str)
            delta = (target - today).days
            if 0 <= delta <= days_ahead:
                upcoming.append(
                    {
                        "conference": conf["name"],
                        "location": conf["location"],
                        "website": conf["website"],
                        "deadline_type": label_map.get(key, key.replace("_", " ").title()),
                        "date": date_str,
                        "days_left": delta,
                    }
                )
    upcoming.sort(key=lambda item: item["days_left"])
    return upcoming


def build_email_bodies(upcoming: list[dict], new_announcements: list[dict], site_url: str) -> tuple[str, str]:
    plain_lines = ["GeoPulse — Geophysics Conferences, Grants & Waivers Update", "=" * 60, ""]
    html_parts = [
        "<html><body style='font-family:Arial,sans-serif;color:#111827;line-height:1.5;'>",
        "<h2 style='color:#0284c7;'>GeoPulse — Geophysics Deadlines &amp; Announcements</h2>",
    ]

    if new_announcements:
        plain_lines.append("NEW ANNOUNCEMENTS:")
        html_parts.append("<h3>New Announcements</h3><ul>")
        for ann in new_announcements:
            plain_lines.append(f"- [{ann['date']}] {ann['title']}: {ann['summary']} ({ann.get('link', '')})")
            link_html = (
                f" <a href='{html.escape(ann['link'])}'>Official link</a>" if ann.get("link") else ""
            )
            html_parts.append(
                f"<li><strong>[{html.escape(ann['date'])}] {html.escape(ann['title'])}</strong>: "
                f"{html.escape(ann['summary'])}{link_html}</li>"
            )
        plain_lines.append("")
        html_parts.append("</ul>")

    if upcoming:
        plain_lines.append("UPCOMING DEADLINES:")
        html_parts.append(
            "<h3>Upcoming Deadlines</h3>"
            "<table style='border-collapse:collapse;width:100%;max-width:720px;'>"
            "<tr style='background:#eef2f9;text-align:left;'>"
            "<th style='padding:8px;border:1px solid #d8e0ef;'>Conference</th>"
            "<th style='padding:8px;border:1px solid #d8e0ef;'>Type</th>"
            "<th style='padding:8px;border:1px solid #d8e0ef;'>Deadline</th>"
            "<th style='padding:8px;border:1px solid #d8e0ef;'>Days Left</th>"
            "</tr>"
        )
        for item in upcoming:
            plain_lines.append(
                f"- {item['conference']} | {item['deadline_type']} | {item['date']} ({item['days_left']} days left)"
            )
            html_parts.append(
                "<tr>"
                f"<td style='padding:8px;border:1px solid #d8e0ef;'>"
                f"<a href='{html.escape(item['website'])}'>{html.escape(item['conference'])}</a></td>"
                f"<td style='padding:8px;border:1px solid #d8e0ef;'>{html.escape(item['deadline_type'])}</td>"
                f"<td style='padding:8px;border:1px solid #d8e0ef;'>{html.escape(item['date'])}</td>"
                f"<td style='padding:8px;border:1px solid #d8e0ef;'><strong>{item['days_left']}d</strong></td>"
                "</tr>"
            )
        html_parts.append("</table>")

    if site_url:
        plain_lines.extend(["", f"View full tracker: {site_url}"])
        html_parts.append(f"<p style='margin-top:16px;'><a href='{html.escape(site_url)}'>Open GeoPulse Tracker</a></p>")

    html_parts.append("</body></html>")
    return "\n".join(plain_lines), "".join(html_parts)


def send_email(subject: str, plain_body: str, html_body: str) -> None:
    host = os.environ.get("SMTP_HOST") or "smtp.gmail.com"
    port = int(os.environ.get("SMTP_PORT") or "587")
    user = os.environ["SMTP_USER"]
    password = os.environ.get("SMTP_PASSWORD") or os.environ["SMTP_PASS"]
    mail_from = os.environ.get("MAIL_FROM") or user
    raw_to = os.environ.get("RECIPIENT_EMAIL") or os.environ["MAIL_TO"]
    recipients = [addr.strip() for addr in raw_to.split(",") if addr.strip()]

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = mail_from
    msg["To"] = ", ".join(recipients)
    msg.set_content(plain_body)
    msg.add_alternative(html_body, subtype="html")

    context = ssl.create_default_context()
    if port == 465:
        with smtplib.SMTP_SSL(host, port, context=context) as server:
            server.login(user, password)
            server.send_message(msg)
    else:
        with smtplib.SMTP(host, port) as server:
            server.starttls(context=context)
            server.login(user, password)
            server.send_message(msg)


def main() -> None:
    parser = argparse.ArgumentParser(description="Send geophysics deadline and announcement email alerts.")
    parser.add_argument("--days-ahead", type=int, default=45, help="Notify for deadlines within N days (default: 45)")
    parser.add_argument("--dry-run", action="store_true", help="Print the email digest without sending")
    parser.add_argument("--mark-emailed", action="store_true", help="Mark new announcements as emailed=true")
    args = parser.parse_args()

    today = date.today()
    conf_data = json.loads(CONFERENCES_FILE.read_text(encoding="utf-8"))
    ann_data = json.loads(ANNOUNCEMENTS_FILE.read_text(encoding="utf-8"))

    upcoming = collect_upcoming_deadlines(conf_data.get("conferences", []), today, args.days_ahead)
    new_announcements = [a for a in ann_data.get("announcements", []) if not a.get("emailed", False)]

    if not upcoming and not new_announcements:
        print("No upcoming deadlines or new announcements to notify.")
        return

    site_url = os.environ.get("SITE_URL", "")
    plain_body, html_body = build_email_bodies(upcoming, new_announcements, site_url)
    subject = f"[GeoPulse] {len(upcoming)} Upcoming Deadlines & {len(new_announcements)} New Announcements ({today.isoformat()})"

    if args.dry_run:
        print(f"SUBJECT: {subject}\n")
        print(plain_body)
        return

    send_email(subject, plain_body, html_body)
    print(f"Email sent: {len(upcoming)} deadlines, {len(new_announcements)} announcements.")

    if args.mark_emailed and new_announcements:
        for ann in ann_data["announcements"]:
            ann["emailed"] = True
        ANNOUNCEMENTS_FILE.write_text(json.dumps(ann_data, indent=2) + "\n", encoding="utf-8")
        print("Marked announcements as emailed=true.")


if __name__ == "__main__":
    main()
