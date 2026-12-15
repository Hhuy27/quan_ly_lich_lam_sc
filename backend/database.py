# import json
# import os

# DB_FILE = "local_db.json"

# def load_db():
#     if not os.path.exists(DB_FILE):
#         return {"employees": {}, "attendance": [], "schedules": []}
#     with open(DB_FILE, "r", encoding="utf-8") as f:
#         data = json.load(f)
#         if "schedules" not in data:
#             data["schedules"] = []
#         return data

# def save_db(data):
#     with open(DB_FILE, "w", encoding="utf-8") as f:
#         json.dump(data, f, ensure_ascii=False, indent=2)
import json
import os

# Lấy đường dẫn Database từ biến môi trường (an toàn, không lộ mật khẩu trên GitHub)
DATABASE_URL = os.getenv("DATABASE_URL")
DB_FILE = "local_db.json"

if DATABASE_URL:
    import psycopg2

    def get_conn():
        return psycopg2.connect(DATABASE_URL)

    # Tự động tạo bảng lưu trữ trên Supabase ngay lần đầu kết nối
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                CREATE TABLE IF NOT EXISTS hrm_store (
                    id INT PRIMARY KEY,
                    data JSONB NOT NULL
                );
            """)
        conn.commit()

def load_db():
    # Nếu chạy trên máy tính (chưa đặt DATABASE_URL) -> dùng file local_db.json
    if not DATABASE_URL:
        if not os.path.exists(DB_FILE):
            return {"employees": {}, "attendance": [], "schedules": []}
        with open(DB_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            data.setdefault("schedules", [])
            data.setdefault("attendance", [])
            return data

    # Nếu chạy trên Cloud (đã đặt DATABASE_URL) -> đọc từ Supabase
    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("SELECT data FROM hrm_store WHERE id = 1;")
            row = cur.fetchone()
            if not row:
                return {"employees": {}, "attendance": [], "schedules": []}
            data = row[0]
            data.setdefault("schedules", [])
            data.setdefault("attendance", [])
            return data

def save_db(data):
    if not DATABASE_URL:
        with open(DB_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        return

    with get_conn() as conn:
        with conn.cursor() as cur:
            cur.execute("""
                INSERT INTO hrm_store (id, data)
                VALUES (1, %s::jsonb)
                ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data;
            """, (json.dumps(data, ensure_ascii=False),))
        conn.commit()
