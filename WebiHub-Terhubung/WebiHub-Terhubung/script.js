let webinars = [];
let activeCategory = "Semua";
let adminPin = "";
let adminData = null;

const GAS_AVAILABLE = typeof google !== "undefined" && google.script && google.script.run;
const DEMO_WEBINARS = [
  {id:"WH-001",title:"Digital Marketing untuk Pemula",category:"Bisnis & Marketing",date:"15 Jan 2027",time:"19.00 WIB",speaker:"Nadia Putri",mode:"Online",platform:"Zoom",description:"Pelajari strategi pemasaran digital, konten, dan pengenalan iklan.",quota:150},
  {id:"WH-002",title:"UI/UX Design: Dari Ide ke Prototype",category:"Teknologi",date:"20 Jan 2027",time:"13.00 WIB",speaker:"Raka Pratama",mode:"Online",platform:"Google Meet",description:"Kenali proses riset pengguna, wireframe, dan prototype.",quota:100},
  {id:"WH-003",title:"Personal Branding di Dunia Kerja",category:"Karier & Pengembangan Diri",date:"25 Jan 2027",time:"10.00 WIB",speaker:"Alya Rahman",mode:"Offline",platform:"Jakarta",description:"Bangun citra profesional dan portofolio yang kuat.",quota:80},
  {id:"WH-004",title:"Data Analytics dengan Spreadsheet",category:"Data & Produktivitas",date:"02 Feb 2027",time:"15.30 WIB",speaker:"Dimas Saputra",mode:"Online",platform:"Zoom",description:"Pengantar pengolahan data dan visualisasi sederhana.",quota:120}
];
document.addEventListener("DOMContentLoaded", loadWebinars);

function loadWebinars() {
  if (!GAS_AVAILABLE) {
    webinars = DEMO_WEBINARS;
    renderFilters();
    renderEvents();
    return;
  }
  google.script.run
    .withSuccessHandler(data => {
      webinars = data.webinars || [];
      renderFilters();
      renderEvents();
    })
    .withFailureHandler(showLoadError)
    .getInitialData();
}

function showLoadError(error) {
  document.getElementById("eventGrid").innerHTML =
    '<div class="empty-state">Data kegiatan belum dapat dimuat. Pastikan initializeWebiHub() sudah dijalankan di Apps Script.</div>';
}

function showPage(page) {
  document.getElementById("homePage").classList.toggle("hidden", page !== "home");
  document.getElementById("organizerPage").classList.toggle("hidden", page !== "organizer");
  document.getElementById("adminPage").classList.toggle("hidden", page !== "admin");
  document.querySelector(".main-nav").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderFilters() {
  const categories = ["Semua", ...new Set(webinars.map(w => w.category))];
  document.getElementById("categoryFilters").innerHTML = categories.map(category =>
    `<button class="filter-chip ${category === activeCategory ? "active" : ""}" onclick="setCategory(${JSON.stringify(category)})">${escapeHtml(category)}</button>`
  ).join("");
}

function setCategory(category) {
  activeCategory = category;
  renderFilters();
  renderEvents();
}

function renderEvents() {
  const query = (document.getElementById("searchInput")?.value || "").toLowerCase();
  const filtered = webinars.filter(w =>
    (activeCategory === "Semua" || w.category === activeCategory) &&
    (w.title + " " + w.category + " " + w.speaker).toLowerCase().includes(query)
  );
  const grid = document.getElementById("eventGrid");
  if (!filtered.length) {
    grid.innerHTML = '<div class="empty-state">Belum ada kegiatan yang cocok dengan pencarianmu.</div>';
    return;
  }
  grid.innerHTML = filtered.map((w, index) => `
    <article class="event-card">
      <div class="event-cover"><span>${String(index + 1).padStart(2, "0")}</span><small>${escapeHtml(w.mode)}</small></div>
      <div class="event-info">
        <div class="event-category">${escapeHtml(w.category)}</div>
        <h3>${escapeHtml(w.title)}</h3>
        <div class="event-meta">▦ ${escapeHtml(w.date)} · ${escapeHtml(w.time)}<br>⌖ ${escapeHtml(w.platform)}</div>
        <p class="event-desc">${escapeHtml(w.description)}</p>
        <div class="event-bottom"><span class="event-speaker">Oleh ${escapeHtml(w.speaker)}</span><button class="event-register" onclick="openRegister('${escapeJs(w.id)}')">Daftar →</button></div>
      </div>
    </article>`).join("");
}

function openRegister(id) {
  const event = webinars.find(w => w.id === id);
  if (!event) return;
  document.getElementById("registerForm").reset();
  document.getElementById("modalWebinarId").value = event.id;
  document.getElementById("modalEventTitle").textContent = event.title + " · " + event.date;
  setMessage("registerMessage", "");
  document.getElementById("registerModal").classList.remove("hidden");
}

function closeRegister() {
  document.getElementById("registerModal").classList.add("hidden");
}

function submitRegistration(event) {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target).entries());
  if (!GAS_AVAILABLE) {
    setMessage("registerMessage", "Mode preview Chrome: formulir tampil, tetapi data belum dikirim ke Spreadsheet. Deploy melalui Google Apps Script untuk penyimpanan data.", "success");
    return;
  }
  const button = event.target.querySelector("button[type=submit]");
  button.disabled = true;
  button.textContent = "Mengirim...";
  google.script.run
    .withSuccessHandler(result => {
      setMessage("registerMessage", result.message, "success");
      event.target.reset();
      button.disabled = false;
      button.textContent = "Konfirmasi pendaftaran →";
    })
    .withFailureHandler(error => {
      setMessage("registerMessage", error.message || "Pendaftaran gagal.", "error");
      button.disabled = false;
      button.textContent = "Konfirmasi pendaftaran →";
    })
    .registerParticipant(form);
}

function submitOrganizer(event) {
  event.preventDefault();
  const form = Object.fromEntries(new FormData(event.target).entries());
  if (!GAS_AVAILABLE) {
    setMessage("organizerMessage", "Mode preview Chrome: formulir tampil, tetapi pengajuan belum dikirim ke Spreadsheet. Deploy melalui Google Apps Script untuk penyimpanan data.", "success");
    return;
  }
  const button = event.target.querySelector("button[type=submit]");
  button.disabled = true;
  button.textContent = "Mengirim...";
  google.script.run
    .withSuccessHandler(result => {
      setMessage("organizerMessage", result.message, "success");
      event.target.reset();
      button.disabled = false;
      button.innerHTML = "Kirim pengajuan <span>→</span>";
    })
    .withFailureHandler(error => {
      setMessage("organizerMessage", error.message || "Pengajuan gagal.", "error");
      button.disabled = false;
      button.innerHTML = "Kirim pengajuan <span>→</span>";
    })
    .submitOrganizerRequest(form);
}

function loginAdmin(event) {
  event.preventDefault();
  if (!GAS_AVAILABLE) {
    setMessage("adminLoginMessage", "Dashboard admin dan database hanya aktif setelah website di-deploy melalui Google Apps Script.", "error");
    return;
  }
  const pin = document.getElementById("adminPin").value;
  setMessage("adminLoginMessage", "Memeriksa PIN...");
  google.script.run
    .withSuccessHandler(result => {
      if (!result.success) {
        setMessage("adminLoginMessage", "PIN admin salah. Silakan coba lagi.", "error");
        return;
      }
      adminPin = pin;
      loadAdminDashboard();
    })
    .withFailureHandler(error => setMessage("adminLoginMessage", error.message, "error"))
    .adminLogin(pin);
}

function loadAdminDashboard() {
  google.script.run
    .withSuccessHandler(data => {
      adminData = data;
      document.getElementById("adminLoginBox").classList.add("hidden");
      document.getElementById("adminDashboard").classList.remove("hidden");
      document.getElementById("dashboardStats").innerHTML = `
        <div class="stat-card"><span>Total webinar</span><strong>${data.totalWebinars}</strong></div>
        <div class="stat-card"><span>Total peserta terdaftar</span><strong>${data.totalParticipants}</strong></div>
        <div class="stat-card"><span>Pengajuan penyelenggara</span><strong>${data.totalRequests}</strong></div>`;
      const select = document.getElementById("adminEventSelect");
      select.innerHTML = data.webinars.map((w, i) =>
        `<option value="${i}">${escapeHtml(w.title)} (${w.count} peserta)</option>`
      ).join("");
      renderAdminParticipants();
      renderAdminRequests();
    })
    .withFailureHandler(error => setMessage("adminLoginMessage", error.message, "error"))
    .getAdminData(adminPin);
}

function renderAdminParticipants() {
  if (!adminData) return;
  const selected = adminData.webinars[Number(document.getElementById("adminEventSelect").value)];
  const body = document.getElementById("participantTable");
  if (!selected || !selected.participants.length) {
    body.innerHTML = '<tr><td colspan="5">Belum ada peserta untuk webinar ini.</td></tr>';
    return;
  }
  body.innerHTML = selected.participants.map(p => `<tr>
    <td>${escapeHtml(p["Nama Peserta"])}</td><td>${escapeHtml(p.Email)}</td>
    <td>${escapeHtml(p["Nomor WhatsApp"])}</td><td>${escapeHtml(p.Institusi)}</td>
    <td>${escapeHtml(p["Waktu Daftar"])}</td></tr>`).join("");
}

function renderAdminRequests() {
  const body = document.getElementById("requestTable");
  if (!adminData.requests.length) {
    body.innerHTML = '<tr><td colspan="5">Belum ada pengajuan penyelenggara.</td></tr>';
    return;
  }
  body.innerHTML = adminData.requests.map(r => `<tr>
    <td>${escapeHtml(r.Nama)}</td><td>${escapeHtml(r["Nama Kegiatan"])}</td>
    <td>${escapeHtml(r.Kategori)}</td><td>${escapeHtml(r.Email)}</td>
    <td>${escapeHtml(r["Tanggal Rencana"])}</td></tr>`).join("");
}

function logoutAdmin() {
  adminPin = "";
  adminData = null;
  document.getElementById("adminPin").value = "";
  document.getElementById("adminDashboard").classList.add("hidden");
  document.getElementById("adminLoginBox").classList.remove("hidden");
  setMessage("adminLoginMessage", "");
}

function setMessage(id, message, type) {
  const el = document.getElementById(id);
  el.textContent = message || "";
  el.className = "form-message" + (type ? " " + type : "");
}

function escapeHtml(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}
function escapeJs(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}