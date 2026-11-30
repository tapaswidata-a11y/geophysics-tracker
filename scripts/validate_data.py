#!/usr/bin/env python3
"""Validate conferences.json and announcements.json schemas and date formats."""

import json
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFERENCES_FILE = ROOT / "data" / "conferences.json"
ANNOUNCEMENTS_FILE = ROOT / "data" / "announcements.json"
INDIAN_GRANTS_FILE = ROOT / "data" / "indian_grants.json"


def check_iso_date(value: str, label: str) -> None:
    try:
        datetime.strptime(value, "%Y-%m-%d")
    except ValueError as exc:
        raise ValueError(f"Invalid date '{value}' for {label}; expected YYYY-MM-DD") from exc


def validate() -> None:
    conf_data = json.loads(CONFERENCES_FILE.read_text(encoding="utf-8"))
    if "conferences" not in conf_data or not isinstance(conf_data["conferences"], list):
        raise ValueError("conferences.json must contain a 'conferences' list")

    seen_ids = set()
    for idx, conf in enumerate(conf_data["conferences"]):
        for req in ("id", "name", "organizer", "category", "start_date", "end_date", "location", "website"):
            if not conf.get(req):
                raise ValueError(f"Conference at index {idx} is missing '{req}'")
        if conf["id"] in seen_ids:
            raise ValueError(f"Duplicate conference id: {conf['id']}")
        seen_ids.add(conf["id"])
        check_iso_date(conf["start_date"], f"{conf['id']}.start_date")
        check_iso_date(conf["end_date"], f"{conf['id']}.end_date")
        for key, date_val in (conf.get("deadlines") or {}).items():
            if date_val is not None:
                check_iso_date(date_val, f"{conf['id']}.deadlines.{key}")

    ann_data = json.loads(ANNOUNCEMENTS_FILE.read_text(encoding="utf-8"))
    if "announcements" not in ann_data or not isinstance(ann_data["announcements"], list):
        raise ValueError("announcements.json must contain an 'announcements' list")

    for idx, ann in enumerate(ann_data["announcements"]):
        for req in ("id", "date", "title", "summary"):
            if not ann.get(req):
                raise ValueError(f"Announcement at index {idx} is missing '{req}'")
        check_iso_date(ann["date"], f"{ann['id']}.date")

    ind_data = json.loads(INDIAN_GRANTS_FILE.read_text(encoding="utf-8"))
    if "indian_grants" not in ind_data or not isinstance(ind_data["indian_grants"], list):
        raise ValueError("indian_grants.json must contain an 'indian_grants' list")
    for idx, grant in enumerate(ind_data["indian_grants"]):
        for req in ("id", "name", "agency", "eligibility", "coverage", "portal"):
            if not grant.get(req):
                raise ValueError(f"Indian grant at index {idx} is missing '{req}'")

    print(
        f"Validation passed: {len(conf_data['conferences'])} conferences, "
        f"{len(ind_data['indian_grants'])} Indian grants, "
        f"{len(ann_data['announcements'])} announcements."
    )


if __name__ == "__main__":
    try:
        validate()
    except Exception as error:
        print(f"Validation failed: {error}", file=sys.stderr)
        sys.exit(1)
