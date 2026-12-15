# from fastapi import FastAPI, HTTPException
# from fastapi.middleware.cors import CORSMiddleware
# from pydantic import BaseModel
# from datetime import datetime, timedelta

# import uuid
# from backend.database import load_db, save_db

# app = FastAPI()

# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=["*"],
#     allow_methods=["*"],
#     allow_headers=["*"],
# )

# # --- CÁC MODEL DỮ LIỆU ---
# class EmployeeCreate(BaseModel):
#     id: str
#     name: str
#     department: str
#     role: str

# class EmployeeUpdate(BaseModel):
#     name: str
#     department: str
#     role: str

# class CheckAction(BaseModel):
#     employee_id: str

# class LoginRequest(BaseModel):
#     username: str
#     password: str = ""

# class ScheduleCreate(BaseModel):
#     employee_id: str
#     work_date: str
#     start_time: str
#     end_time: str
#     break_minutes: int = 0
    
#     note: str = ""

# class ScheduleUpdate(BaseModel):
#     work_date: str
#     start_time: str
#     end_time: str
#     break_minutes: int = 0
#     note: str = ""

# # --- API ĐĂNG NHẬP ---
# @app.post("/login")
# def login(data: LoginRequest):
#     if data.username == "admin" and data.password == "123456":
#         return {
#             "role": "full_admin",
#             "job_title": "Quản Trị Hệ Thống",
#             "name": "Quản Trị Viên",
#             "employee_id": None
#         }
    
#     db = load_db()
#     if data.username in db["employees"]:
#         emp = db["employees"][data.username]
#         job_title = emp.get("role", "").strip().lower()

#         # Xác định cấp quyền dựa trên chức vụ của nhân viên
#         if any(k in job_title for k in ["quản lý tổng", "quan ly tong", "rida", "leader"]):
#             # Loại trừ "cac chuc vu" khỏi nhóm toàn quyền
#             if "phó" in job_title or "pho" in job_title or "sub" in job_title:
#                 access_level = "sub_manager"
#             else:
#                 access_level = "full_admin"
#         elif any(k in job_title for k in ["phó rida", "pho rida", "hỗ trợ", "ho tro", "sub"]):
#             access_level = "sub_manager"
#         else:
#             access_level = "staff"

#         return {
#             "role": access_level,
#             "job_title": emp.get("role", "Nhân viên"),
#             "name": emp["name"],
#             "employee_id": emp["id"]
#         }
    
#     raise HTTPException(status_code=401, detail="Sai tài khoản hoặc Mã nhân viên không tồn tại!")


# # --- API QUẢN LÝ NHÂN VIÊN ---
# @app.get("/employees")
# def get_employees():
#     db = load_db()
#     return list(db["employees"].values())

# @app.post("/employees")
# def add_employee(emp: EmployeeCreate):
#     db = load_db()
#     emp_id = emp.id.strip()
#     if not emp_id:
#         raise HTTPException(status_code=400, detail="Mã nhân viên không được để trống!")
#     if emp_id in db["employees"]:
#         raise HTTPException(status_code=400, detail=f"Mã nhân viên '{emp_id}' đã tồn tại!")

#     db["employees"][emp_id] = {
#         "id": emp_id,
#         "name": emp.name,
#         "department": emp.department,
#         "role": emp.role
#     }
#     save_db(db)
#     return db["employees"][emp_id]

# @app.put("/employees/{emp_id}")
# def update_employee(emp_id: str, emp: EmployeeUpdate):
#     db = load_db()
#     if emp_id not in db["employees"]:
#         raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")
    
#     db["employees"][emp_id]["name"] = emp.name.strip()
#     db["employees"][emp_id]["department"] = emp.department.strip()
#     db["employees"][emp_id]["role"] = emp.role.strip()
#     save_db(db)
#     return db["employees"][emp_id]

# @app.delete("/employees/{emp_id}")
# def delete_employee(emp_id: str):
#     db = load_db()
#     if emp_id not in db["employees"]:
#         raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")
#     del db["employees"][emp_id]
#     save_db(db)
#     return {"message": "Đã xóa nhân viên"}

# # --- API XẾP LỊCH LÀM HÀNG TUẦN ---
# @app.get("/schedules")
# def get_schedules():
#     db = load_db()
#     return sorted(db["schedules"], key=lambda x: (x["work_date"], x.get("start_time", "")))


# # Hàm đổi chuỗi giờ hệ 30h của Nhật (VD: "25:30" -> 25.5 giờ)


# def parse_extended_time(time_str: str) -> float:
#     parts = time_str.strip().split(":")
#     if len(parts) != 2:
#         raise ValueError("Sai định dạng")
#     hours = int(parts[0])
#     minutes = int(parts[1])
#     if not (0 <= hours <= 30 and 0 <= minutes <= 59):
#         raise ValueError("Giờ vượt quá phạm vi 00:00 - 30:59")
#     return hours + minutes / 60.0


# @app.post("/schedules")
# def add_schedule(item: ScheduleCreate):
#     db = load_db()
#     if item.employee_id not in db["employees"]:
#         raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên trong danh sách!")
#     if not item.work_date or not item.start_time or not item.end_time:
#         raise HTTPException(status_code=400, detail="Vui lòng nhập đầy đủ ngày, giờ bắt đầu và giờ kết thúc!")

#     try:
#         start_val = parse_extended_time(item.start_time)
#         end_val = parse_extended_time(item.end_time)
#         break_hours = item.break_minutes / 60.0
#         diff_hours = round(end_val - start_val - break_hours, 2)
#         if diff_hours <= 0:
#             raise HTTPException(status_code=400, detail="Giờ làm thực tế (sau khi trừ giải lao) phải lớn hơn 0!")
#     except ValueError:
#         raise HTTPException(status_code=400, detail="Định dạng giờ không hợp lệ!")

#     emp = db["employees"][item.employee_id]
#     new_schedule = {
#         "id": str(uuid.uuid4())[:6],
#         "employee_id": emp["id"],
#         "employee_name": emp["name"],
#         "department": emp["department"],
#         "work_date": item.work_date,
#         "start_time": item.start_time,
#         "end_time": item.end_time,
#         "break_minutes": item.break_minutes,
#         "planned_hours": diff_hours,
#         "note": item.note.strip()
#     }

#     db["schedules"].append(new_schedule)
#     save_db(db)
#     return new_schedule

# @app.delete("/schedules/{schedule_id}")
# def delete_schedule(schedule_id: str):
#     db = load_db()
#     db["schedules"] = [s for s in db["schedules"] if s["id"] != schedule_id]
#     save_db(db)
#     return {"message": "Đã xóa lịch làm"}

# # --- API CHẤM CÔNG ---
# @app.post("/attendance/check-in")
# def check_in(data: CheckAction):
#     db = load_db()
#     if data.employee_id not in db["employees"]:
#         raise HTTPException(status_code=404, detail="Không tìm thấy nhân viên")
    
#     for r in db["attendance"]:
#         if r["employee_id"] == data.employee_id and r["check_out"] is None:
#             raise HTTPException(status_code=400, detail="Nhân viên đang trong ca làm rồi!")

#     record = {
#         "employee_id": data.employee_id,
#         "employee_name": db["employees"][data.employee_id]["name"],
#         "check_in": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
#         "check_out": None,
#         "hours": 0
#     }
#     db["attendance"].append(record)
#     save_db(db)
#     return {"message": "Check-in thành công", "data": record}

# @app.post("/attendance/check-out")
# def check_out(data: CheckAction):
#     db = load_db()
#     for record in reversed(db["attendance"]):
#         if record["employee_id"] == data.employee_id and record["check_out"] is None:
#             now = datetime.now()
#             start = datetime.strptime(record["check_in"], "%Y-%m-%d %H:%M:%S")
#             record["check_out"] = now.strftime("%Y-%m-%d %H:%M:%S")
#             record["hours"] = round((now - start).total_seconds() / 3600, 2)
#             save_db(db)
#             return {"message": "Check-out thành công", "data": record}
#     raise HTTPException(status_code=400, detail="Nhân viên chưa check-in")

# @app.get("/attendance")
# def get_attendance():
#     db = load_db()
#     return db["attendance"]



# # ---- chỉnh sửa thời gian (cho phép sửa cả khi vượt 28h & hỗ trợ giờ qua đêm 25h-28h) ----
# @app.put("/schedules/{schedule_id}")
# def update_schedule(schedule_id: str, item: ScheduleUpdate):
#     db = load_db()
#     target_schedule = next((s for s in db["schedules"] if s["id"] == schedule_id), None)
#     if not target_schedule:
#         raise HTTPException(status_code=404, detail="Không tìm thấy lịch làm này!")

#     try:
#         start_val = parse_extended_time(item.start_time)
#         end_val = parse_extended_time(item.end_time)
#         break_hours = item.break_minutes / 60.0
#         diff_hours = round(end_val - start_val - break_hours, 2)
#         if diff_hours <= 0:
#             raise HTTPException(status_code=400, detail="Giờ làm thực tế (sau khi trừ giải lao) phải lớn hơn 0!")
#     except ValueError:
#         raise HTTPException(status_code=400, detail="Định dạng giờ không hợp lệ!")

#     target_schedule["work_date"] = item.work_date
#     target_schedule["start_time"] = item.start_time
#     target_schedule["end_time"] = item.end_time
#     target_schedule["break_minutes"] = item.break_minutes
#     target_schedule["planned_hours"] = diff_hours
#     target_schedule["note"] = item.note.strip()

#     save_db(db)
#     return target_schedule





# # --- DÀNH CHO AWS LAMBDA SAU NÀY ---
# # Khi đẩy lên AWS, cài thêm 'mangum' và mở 2 dòng dưới đây:
# # from mangum import Mangum
# # handler = Mangum(app)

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
