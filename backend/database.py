import json
import os

DB_FILE = "local_db.json"

def load_db():
    if not os.path.exists(DB_FILE):
        return {"employees": {}, "attendance": [], "schedules": []}
    with open(DB_FILE, "r", encoding="utf-8") as f:
        data = json.load(f)
        if "schedules" not in data:
            data["schedules"] = []
        return data

def save_db(data):
    with open(DB_FILE, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
