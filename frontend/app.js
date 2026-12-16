const API_URL = "https://quan-ly-lich-lam-sc.onrender.com";
let currentUser = JSON.parse(localStorage.getItem("user")) || null;
let allEmployeesCache = [];
let allSchedulesCache = [];
let totalHoursCache = {};
let activeTabId = localStorage.getItem("activeTabId") || null;
let selectedViewDate = localStorage.getItem("selectedViewDate") || null;

function getDateOffsetStr(daysOffset = 0) {
  const now = new Date();
  now.setDate(now.getDate() + daysOffset);
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now - offset).toISOString().split("T")[0];
}

function getDayOfWeek(dateStr) {
  const days = ["Chủ Nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
  const d = new Date(dateStr + "T00:00:00");
  return days[d.getDay()];
}

function switchTab(tabId, btnElement) {
  const targetEl = document.getElementById(tabId);
  if (!targetEl) return;

  activeTabId = tabId;
  localStorage.setItem("activeTabId", tabId);

  document.querySelectorAll(".tab-content").forEach(el => el.classList.add("hidden"));
  targetEl.classList.remove("hidden");

  // Tự tìm đúng nút trên thanh menu để tô sáng kể cả khi trang vừa reload
  const activeBtn = btnElement || document.querySelector(`.nav-btn[onclick*="'${tabId}'"]`);
  if (activeBtn) {
    const parentNav = activeBtn.parentElement;
    parentNav.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    activeBtn.classList.add("active");
  }
}

async function handleLogin() {
  const username = document.getElementById("login-user").value.trim();
  const password = document.getElementById("login-pass").value.trim();
  if (!username) return alert("Vui lòng nhập tài khoản!");

  const res = await fetch(`${API_URL}/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });
  if (!res.ok) return alert((await res.json()).detail);

  currentUser = await res.json();
  activeTabId = null;
  localStorage.removeItem("activeTabId");
  localStorage.setItem("user", JSON.stringify(currentUser));
  renderApp();
}

function logout() {
  localStorage.removeItem("user");
  localStorage.removeItem("activeTabId");
  localStorage.removeItem("selectedScheduleEmpId");
  currentUser = null;
  activeTabId = null;
  document.getElementById("login-screen").classList.remove("hidden");
  document.getElementById("app-screen").classList.add("hidden");
}


function selectViewOffset(daysOffset, btnElement) {
  selectedViewDate = getDateOffsetStr(daysOffset);
  document.getElementById("view-shift-date").value = selectedViewDate;
  document.querySelectorAll(".day-btn").forEach(b => b.classList.remove("active"));
  if (btnElement) btnElement.classList.add("active");
  renderGroupedShifts();
}

function onCustomViewDateChange() {
  selectedViewDate = document.getElementById("view-shift-date").value;
  document.querySelectorAll(".day-btn").forEach(b => b.classList.remove("active"));
  renderGroupedShifts();
}


// tinh so gio bi du va sua trong truong hop lon hon 28 tieng 
function getRolling28hStatus(employeeId, targetDateStr) {
  const endDate = new Date(targetDateStr + "T00:00:00");
  const startDate = new Date(endDate);
  startDate.setDate(endDate.getDate() - 6);

  const startStr = new Date(startDate.getTime() - startDate.getTimezoneOffset() * 60000).toISOString().split("T")[0];
  const endStr = targetDateStr;

  const empSchedules = allSchedulesCache.filter(s => s.employee_id === employeeId);
  let usedHours = 0;
  empSchedules.forEach(s => {
    if (s.work_date >= startStr && s.work_date <= endStr) {
      usedHours += Number(s.planned_hours || 0);
    }
  });

  const diff = Number((28 - usedHours).toFixed(2));
  return {
    used: Number(usedHours.toFixed(2)),
    remaining: diff >= 0 ? diff : 0,
    over: diff < 0 ? Number(Math.abs(diff).toFixed(2)) : 0, // Số giờ bị dư vượt quá 28h
    fromDate: startStr,
    fromDay: getDayOfWeek(startStr),
    toDate: endStr,
    toDay: getDayOfWeek(endStr)
  };
}

function renderGroupedShifts() {
  if (!selectedViewDate) selectedViewDate = getDateOffsetStr(0);
  const todayStr = getDateOffsetStr(0);
  const tomorrowStr = getDateOffsetStr(1);
  const dayAfterStr = getDateOffsetStr(2);

  let label = "";
  if (selectedViewDate === todayStr) label = " (Hôm nay)";
  else if (selectedViewDate === tomorrowStr) label = " (Ngày mai)";
  else if (selectedViewDate === dayAfterStr) label = " (Ngày kia)";

  const daySchedules = allSchedulesCache.filter(s => s.work_date === selectedViewDate);
  document.getElementById("view-shift-title").innerText =
    `📅 ${getDayOfWeek(selectedViewDate)}, ${selectedViewDate}${label} — Tổng: ${daySchedules.length} nhân viên đi làm`;

  const container = document.getElementById("grouped-shifts-container");
  if (daySchedules.length === 0) {
    container.innerHTML = `<p style="color:#666; padding:10px 0;">Không có nhân viên nào được xếp lịch vào ngày này.</p>`;
    return;
  }

  const groups = {};
  daySchedules.forEach(s => {
    const startKey = s.start_time;
    if (!groups[startKey]) groups[startKey] = [];
    groups[startKey].push(s);
  });

  const sortedStartTimes = Object.keys(groups).sort();
  container.innerHTML = sortedStartTimes.map(startTime => {
    const emps = groups[startTime];
    return `
      <div class="shift-group-card">
        <div class="shift-group-header">
          <span>⏰ Ca ${startTime}</span>
          <span class="shift-count-badge">${emps.length} người</span>
        </div>
        <ul class="shift-emp-list">
          ${emps.map(e => {
            const status = getRolling28hStatus(e.employee_id, selectedViewDate);
            const isOver = status.over > 0;
            const isLow = !isOver && status.remaining <= 4;

            // Hiển thị rõ ràng số giờ bị dư nếu vượt 28h, hoặc số giờ còn lại nếu chưa vượt
            const limitText = isOver
              ? `🚨 Bị dư: <b>+${status.over}h</b> (Đã xếp ${status.used}h/28h`
              : `⏳ Còn <b>${status.remaining}h</b>/28h (Đã xếp ${status.used}h`;

            return `
              <li class="compact-emp-item">
                <div class="compact-emp-top">
                  <span class="compact-emp-name"><b>${e.employee_name}</b> <code>${e.employee_id}</code></span>
                  <span class="compact-time-tag">${e.start_time}–${e.end_time}</span>
                </div>
                <div class="compact-emp-sub">
                  <span class="${(isOver || isLow) ? 'limit-warn' : 'limit-ok'}">
                    ${limitText} | ${status.fromDay} ${status.fromDate.slice(5)} → ${status.toDay} ${status.toDate.slice(5)})
                  </span>
                  ${e.note ? `<span class="compact-note">• ${e.note}</span>` : ""}
                </div>
              </li>
            `;
          }).join("")}
        </ul>
      </div>
    `;
  }).join("");
}



function filterEmployeeOptions() {
  const keyword = document.getElementById("emp-search").value.toLowerCase().trim();
  const select = document.getElementById("schedule-emp-select");
  const savedEmpId = localStorage.getItem("selectedScheduleEmpId");

  const filtered = allEmployeesCache.filter(e =>
    e.name.toLowerCase().includes(keyword) || e.id.toLowerCase().includes(keyword)
  );
  select.innerHTML = filtered.length === 0
    ? `<option value="">-- Không tìm thấy nhân viên --</option>`
    : filtered.map(e => `<option value="${e.id}">${e.id} - ${e.name} (${e.department})</option>`).join("");

  if (savedEmpId && filtered.some(e => e.id === savedEmpId)) {
    select.value = savedEmpId;
  }
  renderSelectedEmployeeSchedule();
}

function renderSelectedEmployeeSchedule() {
  const empId = document.getElementById("schedule-emp-select").value;
  const titleEl = document.getElementById("selected-emp-schedule-title");
  const tbody = document.getElementById("admin-schedule-list");
  const todayStr = getDateOffsetStr(0);

  if (!empId) {
    if (titleEl) titleEl.innerText = "";
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; color:#777;">Vui lòng chọn nhân viên để xem và xếp lịch</td></tr>`;
    return;
  }

  const emp = allEmployeesCache.find(e => e.id === empId);
  const empSchedules = allSchedulesCache.filter(s => s.employee_id === empId);
  const totalEmpHours = empSchedules.reduce((sum, s) => sum + Number(s.planned_hours || 0), 0);

  if (titleEl && emp) {
    titleEl.innerText = `📋 Lịch làm việc của: ${emp.name} (${emp.id}) — Tổng đã xếp: ${totalEmpHours.toFixed(2)} giờ`;
  }

   tbody.innerHTML = empSchedules.map(s => `
    <tr>
      <td>${s.work_date} ${s.work_date === todayStr ? "<span class='badge-today'>Hôm nay</span>" : ""}</td>
      <td>${getDayOfWeek(s.work_date)}</td>
      <td><code>${s.employee_id}</code></td>
      <td><b>${s.employee_name}</b></td>
      <td>${s.start_time} - ${s.end_time}</td>
      <td>${s.break_minutes || 0}p</td>
      <td><b>${s.planned_hours}h</b></td>
      <td>${s.note || "-"}</td>
      <td>
        <button class="btn-warning" onclick="openEditSchedule('${s.id}')">✏️ Sửa</button>
        <button class="btn-danger" onclick="deleteSchedule('${s.id}')">Xóa</button>
      </td>
    </tr>
  `).join("") || `<tr><td colspan="9" style="text-align:center; color:#777;">Nhân viên này chưa có lịch làm việc nào</td></tr>`;

   }

async function searchEmployeeToManage() {
  const keyword = document.getElementById("manage-emp-search").value.toLowerCase().trim();
  const resultDiv = document.getElementById("manage-emp-result");
  cancelEditEmployee();

  if (!keyword) {
    resultDiv.innerHTML = `<p style="color:#666; font-size:14px;">Vui lòng nhập Mã NV hoặc Tên nhân viên để tra cứu.</p>`;
    return;
  }

  const [empRes, scheduleRes] = await Promise.all([
    fetch(`${API_URL}/employees`),
    fetch(`${API_URL}/schedules`)
  ]);
  allEmployeesCache = await empRes.json();
  const latestSchedules = await scheduleRes.json();

  const matches = allEmployeesCache.filter(e =>
    e.id.toLowerCase().includes(keyword) || e.name.toLowerCase().includes(keyword)
  );

  if (matches.length === 0) {
    resultDiv.innerHTML = `<p style="color:#dc2626; font-size:14px;">Không tìm thấy nhân viên nào khớp với "<b>${keyword}</b>".</p>`;
    return;
  }

  resultDiv.innerHTML = matches.map(e => {
    const empSchedules = latestSchedules.filter(s => s.employee_id === e.id);
    const totalHours = empSchedules.reduce((sum, s) => sum + Number(s.planned_hours || 0), 0);
    return `
      <div class="emp-result-card">
        <div>
          <b>${e.name}</b> (Mã NV: <code>${e.id}</code>)<br>
          <small>Phòng ban: <b>${e.department || "-"}</b> | Chức vụ: <b>${e.role || "-"}</b> | Tổng giờ làm: <b>${totalHours.toFixed(2)} giờ</b> (${empSchedules.length} ca)</small>
        </div>
        <div>
          ${currentUser.role === "full_admin" ? `
            <button class="btn-warning" onclick="openEditEmployee('${e.id}')">✏️ Sửa</button>
            <button class="btn-danger" onclick="deleteEmp('${e.id}')">🗑️ Xóa</button>
          ` : `<span style="color:#64748b; font-size:13px;">Chỉ xem</span>`}
        </div>

      </div>
    `;
  }).join("");
}

function openEditEmployee(id) {
  const emp = allEmployeesCache.find(e => e.id === id);
  if (!emp) return;
  document.getElementById("edit-emp-box").classList.remove("hidden");
  document.getElementById("edit-emp-id-display").innerText = emp.id;
  document.getElementById("edit-emp-id").value = emp.id;
  document.getElementById("edit-emp-name").value = emp.name;
  document.getElementById("edit-emp-dept").value = emp.department;
  document.getElementById("edit-emp-role").value = emp.role;
}

function cancelEditEmployee() {
  const box = document.getElementById("edit-emp-box");
  if (box) box.classList.add("hidden");
}

async function saveEditEmployee() {
  const id = document.getElementById("edit-emp-id").value;
  const name = document.getElementById("edit-emp-name").value.trim();
  const department = document.getElementById("edit-emp-dept").value.trim();
  const role = document.getElementById("edit-emp-role").value.trim();
  if (!name) return alert("Tên nhân viên không được để trống!");

  const res = await fetch(`${API_URL}/employees/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, department, role })
  });
  if (!res.ok) return alert((await res.json()).detail);

  alert("Cập nhật thông tin thành công!");
  cancelEditEmployee();
  await renderApp();
  searchEmployeeToManage();
}

async function renderApp() {
  if (!currentUser) return;
  document.getElementById("login-screen").classList.add("hidden");
  document.getElementById("app-screen").classList.remove("hidden");
  document.getElementById("user-display").innerText = currentUser.name;

  const todayStr = getDateOffsetStr(0);
  const dateInput = document.getElementById("schedule-date");
  if (dateInput && !dateInput.value) dateInput.value = todayStr;

  if (!selectedViewDate) {
    selectedViewDate = todayStr;
    const viewDateInput = document.getElementById("view-shift-date");
    if (viewDateInput) viewDateInput.value = todayStr;
  }

  const [logRes, scheduleRes] = await Promise.all([
    fetch(`${API_URL}/attendance`),
    fetch(`${API_URL}/schedules`)
  ]);
  const allLogs = await logRes.json();
  allSchedulesCache = await scheduleRes.json();

  totalHoursCache = {};
  allSchedulesCache.forEach(s => {
    totalHoursCache[s.employee_id] = (totalHoursCache[s.employee_id] || 0) + Number(s.planned_hours || 0);
  });
  if (currentUser.role === "full_admin" || currentUser.role === "sub_manager") {
    const isFullAdmin = currentUser.role === "full_admin";
    document.getElementById("role-display").innerText = `Chức vụ: ${currentUser.job_title}`;
    document.getElementById("admin-nav").classList.remove("hidden");
    document.getElementById("emp-nav").classList.add("hidden");

    document.getElementById("nav-btn-schedule").classList.toggle("hidden", !isFullAdmin);
    document.getElementById("nav-btn-attendance").classList.toggle("hidden", !isFullAdmin);
    document.getElementById("nav-btn-my-schedule").classList.toggle("hidden", !currentUser.employee_id);
    const addBox = document.getElementById("add-emp-box");
    if (addBox) addBox.classList.toggle("hidden", !isFullAdmin);

    switchTab(activeTabId || "tab-employees");

    const empRes = await fetch(`${API_URL}/employees`);
    allEmployeesCache = await empRes.json();
    document.getElementById("total-emp-count").innerText = allEmployeesCache.length;
    filterEmployeeOptions();

    renderGroupedShifts();
    renderLogs("admin-log-list", allLogs);

    if (currentUser.employee_id) {
      const mySchedules = allSchedulesCache.filter(s => s.employee_id === currentUser.employee_id);
      document.getElementById("my-schedule-list").innerHTML = mySchedules.map(s => `
        <tr>
          <td>${s.work_date} ${s.work_date === todayStr ? "<span class='badge-today'>Hôm nay</span>" : ""}</td>
          <td>${getDayOfWeek(s.work_date)}</td>
          <td><b>${s.start_time} - ${s.end_time}</b></td>
          <td>${s.planned_hours} giờ</td>
          <td>${s.note || "-"}</td>
        </tr>
      `).join("") || `<tr><td colspan="5" style="text-align:center; color:#777;">Bạn chưa có lịch làm việc nào</td></tr>`;
    }
  } else {
    document.getElementById("role-display").innerText = `${currentUser.job_title} (Mã NV: ${currentUser.employee_id})`;
    document.getElementById("admin-nav").classList.add("hidden");
    document.getElementById("emp-nav").classList.remove("hidden");

    const checkinNavBtn = document.querySelector("#emp-nav .nav-btn");
    if (checkinNavBtn) checkinNavBtn.classList.add("hidden");

    switchTab("tab-emp-schedule");

    const mySchedules = allSchedulesCache.filter(s => s.employee_id === currentUser.employee_id);
    document.getElementById("my-schedule-list").innerHTML = mySchedules.map(s => `
      <tr>
        <td>${s.work_date} ${s.work_date === todayStr ? "<span class='badge-today'>Hôm nay</span>" : ""}</td>
        <td>${getDayOfWeek(s.work_date)}</td>
        <td><b>${s.start_time} - ${s.end_time}</b></td>
        <td>${s.planned_hours} giờ</td>
        <td>${s.note || "-"}</td>
      </tr>
    `).join("") || `<tr><td colspan="5" style="text-align:center; color:#777;">Bạn chưa có lịch làm việc nào</td></tr>`;
  }
}

function renderLogs(elementId, logs) {
  document.getElementById(elementId).innerHTML = logs.slice().reverse().map(l => `
    <tr>
      <td>${l.employee_name}</td>
      <td>${l.check_in}</td>
      <td>${l.check_out || "<span class='status-working'>Đang làm việc...</span>"}</td>
      <td>${l.hours} giờ</td>
    </tr>
  `).join("");
}

async function addEmployee() {
  const id = document.getElementById("emp-id").value.trim();
  const name = document.getElementById("name").value.trim();
  const department = document.getElementById("dept").value.trim();
  const role = document.getElementById("role").value.trim();
  if (!id || !name) return alert("Vui lòng nhập đủ Mã NV và Tên nhân viên!");

  const res = await fetch(`${API_URL}/employees`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, name, department, role })
  });
  if (!res.ok) return alert((await res.json()).detail);

  alert(`Đã thêm nhân viên ${name} (${id})!`);
  document.getElementById("emp-id").value = "";
  document.getElementById("name").value = "";
  document.getElementById("dept").value = "";
  document.getElementById("role").value = "";
  renderApp();
}

async function deleteEmp(id) {
  if (!confirm(`Bạn chắc chắn muốn xóa nhân viên ${id}?`)) return;
  await fetch(`${API_URL}/employees/${id}`, { method: "DELETE" });
  alert("Đã xóa nhân viên!");
  await renderApp();
  searchEmployeeToManage();
}


// async function addSchedule() {
//   const employee_id = document.getElementById("schedule-emp-select").value;
//   const work_date = document.getElementById("schedule-date").value;
//   const start_time = document.getElementById("schedule-start").value;
//   const end_time = document.getElementById("schedule-end").value;
//   const note = document.getElementById("schedule-note").value;
//   if (!employee_id) return alert("Vui lòng chọn nhân viên!");

//   const res = await fetch(`${API_URL}/schedules`, {
//     method: "POST",
//     headers: { "Content-Type": "application/json" },
//     body: JSON.stringify({ employee_id, work_date, start_time, end_time, note })
//   });
//   if (!res.ok) return alert((await res.json()).detail);
//     const created = await res.json();
//   alert(`✅ Đã xếp lịch thành công cho ${created.employee_name} ngày ${created.work_date} (${created.start_time} - ${created.end_time})!`);

//   document.getElementById("schedule-note").value = "";
//   renderApp();
// }

// Tự động gợi ý nghỉ 60p nếu ca làm dài trên 7 tiếng, ngược lại 0p
function autoSuggestBreak() {
  const startStr = document.getElementById("schedule-start").value;
  const endStr = document.getElementById("schedule-end").value;
  if (!startStr || !endStr) return;

  const [sh, sm] = startStr.split(":").map(Number);
  const [eh, em] = endStr.split(":").map(Number);
  const rawHours = (eh + em / 60) - (sh + sm / 60);

  document.getElementById("schedule-break").value = rawHours > 7 ? "60" : "0";
}

async function addSchedule() {
  const employee_id = document.getElementById("schedule-emp-select").value;
  const work_date = document.getElementById("schedule-date").value;
  const start_time = document.getElementById("schedule-start").value;
  const end_time = document.getElementById("schedule-end").value;
  const break_minutes = Number(document.getElementById("schedule-break").value || 0);
  const note = document.getElementById("schedule-note").value;
  if (!employee_id) return alert("Vui lòng chọn nhân viên!");

  localStorage.setItem("selectedScheduleEmpId", employee_id);

  const res = await fetch(`${API_URL}/schedules`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ employee_id, work_date, start_time, end_time, break_minutes, note })
  });
  if (!res.ok) return alert((await res.json()).detail);

  const created = await res.json();
  alert(`✅ Đã xếp lịch cho ${created.employee_name} ngày ${created.work_date} (${created.start_time}–${created.end_time}, nghỉ ${created.break_minutes}p → tính ${created.planned_hours}h)!`);

  document.getElementById("schedule-note").value = "";
  await renderApp();
  document.getElementById("schedule-emp-select").value = employee_id;
  renderSelectedEmployeeSchedule();
}


async function deleteSchedule(id) {
  if (!confirm("Xóa lịch làm này?")) return;
  await fetch(`${API_URL}/schedules/${id}`, { method: "DELETE" });
  renderApp();
}
function openEditSchedule(scheduleId) {
  const sch = allSchedulesCache.find(s => s.id === scheduleId);
  if (!sch) return;
  document.getElementById("edit-schedule-box").classList.remove("hidden");
  document.getElementById("edit-sch-emp-name").innerText = `${sch.employee_name} (${sch.employee_id})`;
  document.getElementById("edit-sch-id").value = sch.id;
  document.getElementById("edit-sch-date").value = sch.work_date;
  document.getElementById("edit-sch-start").value = sch.start_time;
  document.getElementById("edit-sch-end").value = sch.end_time;
  document.getElementById("edit-sch-break").value = sch.break_minutes || 0;
  document.getElementById("edit-sch-note").value = sch.note || "";
}
function cancelEditSchedule() {
  const box = document.getElementById("edit-schedule-box");
  if (box) box.classList.add("hidden");
}

async function saveEditSchedule() {
  const scheduleId = document.getElementById("edit-sch-id").value;
  const work_date = document.getElementById("edit-sch-date").value;
  const start_time = document.getElementById("edit-sch-start").value;
  const end_time = document.getElementById("edit-sch-end").value;
  const break_minutes = Number(document.getElementById("edit-sch-break").value || 0);
  const note = document.getElementById("edit-sch-note").value;
  const currentEmpId = document.getElementById("schedule-emp-select").value;

  if (!scheduleId) return alert("Lỗi: Không tìm thấy ID ca làm đang sửa!");
  localStorage.setItem("selectedScheduleEmpId", currentEmpId);

  const res = await fetch(`${API_URL}/schedules/${scheduleId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ work_date, start_time, end_time, break_minutes, note })
  });
  if (!res.ok) return alert("Không lưu được: " + ((await res.json()).detail || res.status));

  alert("Đã cập nhật giờ làm thành công!");
  cancelEditSchedule();
  await renderApp();
  document.getElementById("schedule-emp-select").value = currentEmpId;
  renderSelectedEmployeeSchedule();
}


async function checkIn(id) {
  const res = await fetch(`${API_URL}/attendance/check-in`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ employee_id: id })
  });
  if (!res.ok) alert((await res.json()).detail);
  renderApp();
}

async function checkOut(id) {
  const res = await fetch(`${API_URL}/attendance/check-out`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ employee_id: id })
  });
  if (!res.ok) alert((await res.json()).detail);
  renderApp();
}

if (currentUser) renderApp();


// Tự động tạo danh sách khung giờ 15 phút từ 06:00 đến 28:45
(function populateAllTimeSelects() {
  const mins = ["00", "15", "30", "45"];
  let optionsHtml = "";
  for (let h = 6; h <= 28; h++) {
    const hh = String(h).padStart(2, "0");
    mins.forEach(mm => {
      optionsHtml += `<option value="${hh}:${mm}">${hh}:${mm}</option>`;
    });
  }

  ["schedule-start", "schedule-end", "edit-sch-start", "edit-sch-end"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = optionsHtml;
  });

  const sStart = document.getElementById("schedule-start");
  const sEnd = document.getElementById("schedule-end");
  if (sStart) sStart.value = "18:00";
  if (sEnd) sEnd.value = "25:00";
})();
