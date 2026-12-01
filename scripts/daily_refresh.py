#!/usr/bin/env python3
"""Daily refresh script for GeoPulse (geophysics-tracker).

Updates `last_updated` in data/conferences.json and logs upcoming 7-day
deadlines into data/announcements.json so the website refreshes daily.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFERENCES_FILE = ROOT / "data" / "conferences.json"
ANNOUNCEMENTS_FILE = ROOT / "data" / "announcements.json"


def main() -> None:
    today_dt = datetime.now(timezone.utc).date()
    today_str = today_dt.strftime("%Y-%m-%d")

    conf_data = json.loads(CONFERENCES_FILE.read_text(encoding="utf-8"))
    conf_data["last_updated"] = today_str

    urgent_items: list[str] = []
    for conf in conf_data.get("conferences", []):
        name = conf.get("acronym") or conf.get("name")
        for kind, dl in (conf.get("deadlines") or {}).items():
            if not dl:
                continue
            try:
                dl_dt = datetime.strptime(dl, "%Y-%m-%d").date()
                days_left = (dl_dt - today_dt).days
                if 0 <= days_left <= 7:
                    urgent_items.append(f"{name} ({kind.replace('_', ' ')}: {dl}, {days_left}d left)")
            except ValueError:
                pass

    CONFERENCES_FILE.write_text(json.dumps(conf_data, indent=2) + "\n", encoding="utf-8")

    if urgent_items and ANNOUNCEMENTS_FILE.exists():
        ann_data = json.loads(ANNOUNCEMENTS_FILE.read_text(encoding="utf-8"))
        daily_id = f"daily-urgent-{today_str}"
        existing_ids = {a.get("id") for a in ann_data.get("announcements", [])}
        if daily_id not in existing_ids:
            ann_data["announcements"].insert(
                0,
                {
                    "id": daily_id,
                    "date": today_str,
                    "title": f"Upcoming Deadlines (Next 7 Days) — {today_str}",
                    "summary": "Deadlines due within 7 days: " + "; ".join(urgent_items),
                    "emailed": False,
                },
            )
            ANNOUNCEMENTS_FILE.write_text(json.dumps(ann_data, indent=2) + "\n", encoding="utf-8")

    print(f"Refreshed geophysics-tracker for {today_str} ({len(urgent_items)} deadlines within 7 days).")


if __name__ == "__main__":
    main()
