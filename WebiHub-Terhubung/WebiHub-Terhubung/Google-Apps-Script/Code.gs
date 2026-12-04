const CONFIG = {
  SPREADSHEET_ID_KEY: "WEBIHUB_SPREADSHEET_ID",
  ADMIN_PIN_KEY: "WEBIHUB_ADMIN_PIN"
};

function doGet() {
  return HtmlService.createTemplateFromFile("Index")
    .evaluate()
    .setTitle("WebiHub — Temukan Pengalaman Belajarmu")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Jalankan fungsi ini satu kali dari editor Apps Script.
 * Fungsi membuat spreadsheet dan beberapa sheet awal.
 */
function initializeWebiHub() {
  const props = PropertiesService.getScriptProperties();
  let ss;
  const existingId = props.getProperty(CONFIG.SPREADSHEET_ID_KEY);

  if (existingId) {
    ss = SpreadsheetApp.openById(existingId);
  } else {
    ss = SpreadsheetApp.create("Database WebiHub");
    props.setProperty(CONFIG.SPREADSHEET_ID_KEY, ss.getId());
  }

  ensureSheet_(ss, "Webinars", [
    "ID Webinar", "Judul", "Kategori", "Tanggal", "Waktu",
    "Pembicara", "Mode", "Lokasi/Platform", "Deskripsi", "Kuota", "Status"
  ]);
  ensureSheet_(ss, "Participants", [
    "Waktu Daftar", "ID Webinar", "Nama Webinar", "Nama Peserta",
    "Email", "Nomor WhatsApp", "Institusi"
  ]);
  ensureSheet_(ss, "Organizers", [
    "Waktu Pengajuan", "Nama Penyelenggara", "Email",
    "Nomor WhatsApp", "Nama Kegiatan", "Kategori",
    "Tanggal Rencana", "Deskripsi", "Catatan"
  ]);
  ensureSheet_(ss, "OrganizerRequests", [
    "Waktu Pengajuan", "Nama", "Email", "WhatsApp",
    "Nama Kegiatan", "Kategori", "Tanggal Rencana", "Deskripsi"
  ]);

  const webinarSheet = ss.getSheetByName("Webinars");
  if (webinarSheet.getLastRow() === 1) {
    webinarSheet.getRange(2, 1, 4, 11).setValues([
      ["WH-001", "Digital Marketing untuk Pemula", "Bisnis & Marketing", "2027-01-15", "19.00 WIB", "Nadia Putri", "Online", "Zoom", "Pelajari strategi pemasaran digital, konten, dan pengenalan iklan.", 150, "Aktif"],
      ["WH-002", "UI/UX Design: Dari Ide ke Prototype", "Teknologi", "2027-01-20", "13.00 WIB", "Raka Pratama", "Online", "Google Meet", "Kenali proses riset pengguna, wireframe, dan prototype.", 100, "Aktif"],
      ["WH-003", "Personal Branding di Dunia Kerja", "Karier & Pengembangan Diri", "2027-01-25", "10.00 WIB", "Alya Rahman", "Offline", "Jakarta", "Bangun citra profesional dan portofolio yang kuat.", 80, "Aktif"],
      ["WH-004", "Data Analytics dengan Spreadsheet", "Data & Produktivitas", "2027-02-02", "15.30 WIB", "Dimas Saputra", "Online", "Zoom", "Pengantar pengolahan data dan visualisasi sederhana.", 120, "Aktif"]
    ]);
  }

  if (!props.getProperty(CONFIG.ADMIN_PIN_KEY)) {
    props.setProperty(CONFIG.ADMIN_PIN_KEY, "123456");
  }

  Logger.log("WebiHub siap. Spreadsheet: " + ss.getUrl());
  return ss.getUrl();
}

function getInitialData() {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName("Webinars");
  const values = sheet.getDataRange().getValues();
  const webinars = values.slice(1)
    .filter(row => row[0] && String(row[10]).toLowerCase() === "aktif")
    .map(row => ({
      id: String(row[0]), title: String(row[1]), category: String(row[2]),
      date: formatDate_(row[3]), time: String(row[4]), speaker: String(row[5]),
      mode: String(row[6]), platform: String(row[7]), description: String(row[8]),
      quota: Number(row[9]) || 0
    }));

  return { webinars: webinars };
}

function registerParticipant(data) {
  validateRequired_(data, ["webinarId", "name", "email", "phone"]);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email))) {
    throw new Error("Format email belum benar.");
  }

  const ss = getSpreadsheet_();
  const webinars = ss.getSheetByName("Webinars").getDataRange().getValues();
  const event = webinars.slice(1).find(row => String(row[0]) === String(data.webinarId));
  if (!event || String(event[10]).toLowerCase() !== "aktif") {
    throw new Error("Webinar tidak ditemukan atau sudah tidak aktif.");
  }

  const master = ss.getSheetByName("Participants");
  const all = master.getDataRange().getValues();
  const duplicate = all.slice(1).some(row =>
    String(row[1]) === String(data.webinarId) &&
    String(row[4]).toLowerCase() === String(data.email).toLowerCase()
  );
  if (duplicate) throw new Error("Email ini sudah terdaftar pada webinar tersebut.");

  const eventId = String(event[0]);
  const eventTitle = String(event[1]);
  const participantRow = [
    new Date(), eventId, eventTitle, clean_(data.name),
    clean_(data.email), clean_(data.phone), clean_(data.institution || "-")
  ];
  master.appendRow(participantRow);

  // Sheet khusus peserta untuk setiap webinar.
  const participantSheetName = safeSheetName_("Peserta " + eventId);
  const eventSheet = ensureSheet_(ss, participantSheetName, [
    "Waktu Daftar", "ID Webinar", "Nama Webinar", "Nama Peserta",
    "Email", "Nomor WhatsApp", "Institusi"
  ]);
  eventSheet.appendRow(participantRow);

  return { success: true, message: "Pendaftaran berhasil! Data kamu sudah tersimpan." };
}

function submitOrganizerRequest(data) {
  validateRequired_(data, ["name", "email", "phone", "eventName", "category", "date"]);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email))) {
    throw new Error("Format email belum benar.");
  }

  const ss = getSpreadsheet_();
  ss.getSheetByName("OrganizerRequests").appendRow([
    new Date(), clean_(data.name), clean_(data.email), clean_(data.phone),
    clean_(data.eventName), clean_(data.category), clean_(data.date),
    clean_(data.description || "-")
  ]);
  return { success: true, message: "Pengajuan berhasil dikirim. Tim WebiHub akan meninjau datamu." };
}

function adminLogin(pin) {
  const savedPin = PropertiesService.getScriptProperties().getProperty(CONFIG.ADMIN_PIN_KEY);
  return { success: Boolean(savedPin) && String(pin) === String(savedPin) };
}

function getAdminData(pin) {
  if (!adminLogin(pin).success) throw new Error("PIN admin tidak valid.");

  const ss = getSpreadsheet_();
  const webinars = rowsAsObjects_(ss.getSheetByName("Webinars"));
  const participants = rowsAsObjects_(ss.getSheetByName("Participants"));
  const requests = rowsAsObjects_(ss.getSheetByName("OrganizerRequests"));

  const eventSummaries = webinars.map(event => {
    const list = participants.filter(p => String(p["ID Webinar"]) === String(event["ID Webinar"]));
    return {
      id: event["ID Webinar"],
      title: event["Judul"],
      category: event["Kategori"],
      date: formatDate_(event["Tanggal"]),
      count: list.length,
      participants: list
    };
  });

  return {
    webinars: eventSummaries,
    participants: participants,
    requests: requests,
    totalParticipants: participants.length,
    totalRequests: requests.length,
    totalWebinars: webinars.length
  };
}

function getSpreadsheet_() {
  const id = PropertiesService.getScriptProperties().getProperty(CONFIG.SPREADSHEET_ID_KEY);
  if (!id) throw new Error("Database belum dibuat. Jalankan initializeWebiHub() terlebih dahulu.");
  return SpreadsheetApp.openById(id);
}

function ensureSheet_(ss, name, headers) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  }
  return sheet;
}

function rowsAsObjects_(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).filter(row => row.some(cell => cell !== "")).map(row => {
    const obj = {};
    headers.forEach((header, i) => obj[header] = row[i] instanceof Date ? formatDate_(row[i]) : row[i]);
    return obj;
  });
}

function validateRequired_(data, keys) {
  if (!data) throw new Error("Data formulir tidak ditemukan.");
  keys.forEach(key => {
    if (!String(data[key] || "").trim()) throw new Error("Mohon lengkapi semua kolom wajib.");
  });
}

function clean_(value) {
  // Mencegah input pengguna diperlakukan sebagai formula spreadsheet.
  const text = String(value == null ? "" : value).trim();
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

function safeSheetName_(name) {
  return name.replace(/[\\/?*[\]:]/g, "-").substring(0, 99);
}

function formatDate_(value) {
  if (value instanceof Date) {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "dd MMM yyyy");
  }
  return String(value || "");
}
