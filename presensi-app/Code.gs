/**
 * Presensi Online (Premium) — SMK Tutwuri Handayani (Google Apps Script Backend)
 * Stack: GAS Web App + Google Sheets (DB) + Google Drive (foto/bukti).
 * Deploy: Web App -> Execute as: Me -> Who has access: Anyone.
 * Jalankan setupSheets() sekali dari editor Apps Script untuk inisialisasi tab.
 */

const TZ = 'Asia/Jakarta';
const CACHE_TTL = 300;
const MAX_CLOCK_SKEW_S = 120;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const LOG_HEADERS = ['id', 'tanggal', 'waktu_wib', 'user_id', 'tipe', 'status', 'mnt_telat', 'metode', 'kegiatan', 'dudi_id', 'jarak_m', 'foto_file_id', 'clock_skew_s'];
const REQ_HEADERS = ['id', 'tanggal', 'waktu_wib', 'user_id', 'applicant_role', 'jenis', 'tgl_mulai', 'tgl_selesai', 'alasan', 'bukti_file_id', 'status_verifikasi', 'reviewer_id'];
const JURNAL_HEADERS = ['id', 'tanggal', 'waktu_wib', 'guru_id', 'kelas', 'mapel', 'kegiatan', 'materi', 'catatan_kelas', 'refleksi_guru', 'siswa_tidak_hadir', 'dokumentasi_file_ids'];
const WA_LOG_HEADERS = ['timestamp_wib', 'user_id', 'tujuan', 'tipe', 'pesan', 'status'];
const USER_HEADERS = ['user_id', 'nama', 'role', 'kelas_unit', 'email', 'pin_hash', 'is_pkl', 'aktif', 'no_wa_ortu'];

const ALL_ROLES = ['admin', 'kepsek', 'tu', 'kurikulum', 'mapel', 'walikelas', 'bk', 'pembimbing', 'piket', 'user'];
const STAFF_ROLES = ['admin', 'kepsek', 'tu', 'kurikulum', 'mapel', 'walikelas', 'bk', 'pembimbing', 'piket'];
const APPROVER_STUDENT = ['admin', 'piket', 'walikelas', 'bk'];
const APPROVER_STAFF = ['admin', 'tu', 'kepsek', 'kurikulum'];

function canApproveRequest_(approverRole, applicantRole, jenis) {
  const approvers = Array.isArray(approverRole) ? approverRole.map(String) : [String(approverRole || '')];
  const applicant = String(applicantRole || '');
  const j = String(jenis || '');
  if (STAFF_ROLES.indexOf(applicant) !== -1) {
    if (approvers.some((role) => ['admin', 'tu', 'kepsek'].indexOf(role) !== -1)) return true;
    return approvers.indexOf('kurikulum') !== -1 && ['Izin', 'Sakit', 'Dinas Luar'].indexOf(j) !== -1;
  }
  if (applicant !== 'user') return false;
  if (approvers.some((role) => ['admin', 'piket', 'bk'].indexOf(role) !== -1)) return true;
  return approvers.indexOf('walikelas') !== -1 && ['Izin', 'Sakit'].indexOf(j) !== -1;
}
const VIEW_REKAP_ROLES = ['admin', 'kepsek', 'tu', 'kurikulum', 'walikelas', 'bk', 'piket'];
const DEFAULT_POIN = { Terlambat: 5, 'Tidak Absen Pulang': 5, Alpa: 10, Bolos: 15 };

function getProps_() { return PropertiesService.getScriptProperties(); }

function getSecret_(key) {
  const p = getProps_();
  let val = p.getProperty(key);
  if (!val) {
    val = Utilities.getUuid() + '-' + Utilities.getUuid();
    p.setProperty(key, val);
  }
  return val;
}

function b64url_(bytesOrStr) {
  const b64 = typeof bytesOrStr === 'string'
    ? Utilities.base64EncodeWebSafe(bytesOrStr, Utilities.Charset.UTF_8)
    : Utilities.base64EncodeWebSafe(bytesOrStr);
  return b64.replace(/=+$/, '');
}

function fromB64url_(str) {
  const pad = str.length % 4 ? '='.repeat(4 - (str.length % 4)) : '';
  return Utilities.newBlob(Utilities.base64DecodeWebSafe(str + pad)).getDataAsString('UTF-8');
}

function safeEq_(a, b) {
  const x = String(a || ''), y = String(b || '');
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

function hmacSign_(payload, secret) {
  return b64url_(Utilities.computeHmacSha256Signature(payload, secret));
}

function hashPin_(pin) {
  const salt = Utilities.getUuid() + Utilities.getUuid();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + String(pin));
  return salt + '$' + b64url_(digest);
}

function verifyPin_(pin, storedHash, userId) {
  const stored = String(storedHash || '');
  const sep = stored.indexOf('$');
  if (sep > 0) {
    const salt = stored.slice(0, sep);
    const digest = b64url_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + String(pin)));
    return safeEq_(digest, stored.slice(sep + 1));
  }
  // Kompatibilitas satu kali untuk hash versi lama yang memakai user_id sebagai salt.
  const legacy = b64url_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(userId) + ':' + String(pin)));
  return safeEq_(legacy, stored);
}

function nowWibParts_(dateObj) {
  const d = dateObj || new Date();
  const tanggal = Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
  const waktu = Utilities.formatDate(d, TZ, 'HH:mm:ss');
  const hhmm = waktu.slice(0, 5);
  const [h, m] = hhmm.split(':').map(Number);
  return { date: d, tanggal, waktu, hhmm, minutes: h * 60 + m, monthTab: 'presensi_' + tanggal.slice(0, 7).replace('-', '_') };
}

function hhmmToMin_(hhmm) {
  const [h, m] = String(hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function isValidIsoDate_(value) {
  const iso = String(value || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const date = new Date(iso + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso;
}

function daysInclusive_(startIso, endIso) {
  if (!isValidIsoDate_(startIso) || !isValidIsoDate_(endIso)) return 0;
  const s = Date.parse(String(startIso).slice(0, 10) + 'T00:00:00Z');
  const e = Date.parse(String(endIso).slice(0, 10) + 'T00:00:00Z');
  if (e < s) return 0;
  return Math.round((e - s) / 86400000) + 1;
}

function eachDateIso_(startIso, endIso) {
  const out = [];
  const d = new Date(String(startIso).slice(0, 10) + 'T00:00:00Z');
  const end = new Date(String(endIso).slice(0, 10) + 'T00:00:00Z');
  while (d <= end && out.length < 31) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

function requiresProof_(jenis, jumlahHari) {
  return (jenis === 'Sakit' && jumlahHari >= 3) || jenis === 'Dinas Luar';
}

function isClass12Student_(user) {
  return !!user && String(user.role) === 'user' && /^(XII|12)\b/i.test(String(user.kelas_unit || '').trim());
}

function summarizeMonthNoPulang_(monthRows) {
  const byUserDay = {};
  monthRows.forEach((r) => {
    const k = String(r.user_id) + '|' + String(r.tanggal).slice(0, 10);
    if (!byUserDay[k]) byUserDay[k] = { uid: String(r.user_id), masuk: false, pulang: false, leave: false };
    if (['Izin', 'Sakit', 'Dinas Luar', 'Cuti'].indexOf(String(r.status)) !== -1) byUserDay[k].leave = true;
    else if (r.tipe === 'masuk') byUserDay[k].masuk = true;
    else if (r.tipe === 'pulang') byUserDay[k].pulang = true;
  });
  const counts = {};
  Object.values(byUserDay).forEach((d) => {
    if (d.masuk && !d.pulang && !d.leave) counts[d.uid] = (counts[d.uid] || 0) + 1;
  });
  return counts;
}

function detectBolosFromRows_(gateRows, jurnalRows) {
  const entered = {};
  gateRows.forEach((r) => {
    if (r.tipe === 'masuk' && ['Izin', 'Sakit', 'Dinas Luar', 'Cuti'].indexOf(String(r.status)) === -1) {
      entered[String(r.user_id)] = true;
    }
  });
  const flagged = [];
  jurnalRows.forEach((j) => {
    String(j.siswa_tidak_hadir || '').split(',').map((s) => s.trim()).filter(Boolean).forEach((uid) => {
      if (entered[uid]) flagged.push({ user_id: uid, kelas: j.kelas, mapel: j.mapel, guru_id: j.guru_id, tanggal: String(j.tanggal).slice(0, 10) });
    });
  });
  return flagged;
}

function haversineM_(lat1, lng1, lat2, lng2) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function ss_() {
  const id = String(getProps_().getProperty('SPREADSHEET_ID') || '').trim();
  if (id) return SpreadsheetApp.openById(id);
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  throw new Error('SPREADSHEET_ID belum diatur pada Script Properties.');
}

// Pastikan header selalu mengikuti kontrak schema, sekaligus migrasi kolom lama tanpa membuang data.
function ensureSheet_(name, headers) {
  const book = ss_();
  let sh = book.getSheetByName(name);
  if (!sh) {
    sh = book.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
    return sh;
  }
  const lastRow = sh.getLastRow();
  const lastCol = sh.getLastColumn();
  if (!lastRow || !lastCol) {
    sh.clearContents();
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    sh.setFrozenRows(1);
    return sh;
  }
  const old = sh.getRange(1, 1, lastRow, lastCol).getValues();
  const oldHeaders = old[0].map((v) => String(v || '').trim());
  // Keep existing users/settings columns in place when this app shares the school's workbook.
  // For dedicated attendance tables, put the canonical contract first and retain unknown extras.
  const preserveOrder = name === 'users' || name === 'settings';
  const finalHeaders = preserveOrder
    ? oldHeaders.concat(headers.filter((h) => oldHeaders.indexOf(h) === -1))
    : headers.concat(oldHeaders.filter((h) => h && headers.indexOf(h) === -1));
  const same = finalHeaders.length === oldHeaders.length && finalHeaders.every((h, i) => h === oldHeaders[i]);
  if (!same) {
    const migrated = [finalHeaders];
    for (let i = 1; i < old.length; i++) {
      const row = finalHeaders.map((h) => {
        const idx = oldHeaders.indexOf(h);
        return idx < 0 ? '' : old[i][idx];
      });
      if (row.some((v) => v !== '' && v !== null)) migrated.push(row);
    }
    sh.clearContents();
    sh.getRange(1, 1, migrated.length, finalHeaders.length).setValues(migrated);
    sh.setFrozenRows(1);
  }
  return sh;
}

function cleanText_(value, maxLen) {
  return String(value == null ? '' : value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<\s*script[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .trim().slice(0, maxLen || 2000);
}

function escapeHtml_(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}


function readTable_(name) {
  const sh = ss_().getSheetByName(name);
  if (!sh) return [];
  const rows = sh.getDataRange().getValues();
  if (rows.length < 2) return [];
  const headers = rows[0].map(String);
  return rows.slice(1).map((r) => {
    const o = {};
    headers.forEach((h, i) => (o[h] = r[i]));
    return o;
  });
}

function getCached_(key, loader) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get(key);
  if (hit) return JSON.parse(hit);
  const val = loader();
  cache.put(key, JSON.stringify(val), CACHE_TTL);
  return val;
}

function getSettings_() {
  return getCached_('settings', () => {
    const rows = readTable_('settings');
    const out = { jam_masuk: '07:00', jam_pulang: '15:15', kunci_pulang: true, qr_interval: 15, wajib_selfie: true, wa_aktif: false, kegiatan_aktif: 'Reguler', pkl_aktif: false };
    rows.forEach((r) => {
      if (!r.key) return;
      const v = r.value;
      out[r.key] = (v === 'true' || v === true) ? true : (v === 'false' || v === false) ? false : isNaN(Number(v)) ? v : Number(v);
    });
    out.qr_interval = 15;
    return out;
  });
}

function getUsers_() { return readTable_('users').filter((u) => u.user_id); }
function getDudi_() { return getCached_('dudi', () => readTable_('lokasi_dudi').filter((d) => d.aktif === true || String(d.aktif) === 'true')); }

function logAudit_(actorId, aksi, detail) {
  const sh = ensureSheet_('audit_log', ['timestamp_wib', 'actor_id', 'aksi', 'detail']);
  const p = nowWibParts_();
  sh.appendRow([p.tanggal + ' ' + p.waktu, actorId || '-', aksi, String(detail || '').slice(0, 500)]);
}

/** Kirim notif WA bila WA_API_URL & WA_API_TOKEN diset di Script Properties; jika belum, catat sebagai queued. */
function sendWaNotif_(user, tipe, detail) {
  const st = getSettings_();
  const target = user && user.no_wa_ortu ? String(user.no_wa_ortu) : '';
  const p = nowWibParts_();
  const msg = `[SMK Tutwuri Handayani] ${user ? user.nama : ''} - ${tipe}: ${detail} (${p.waktu} WIB)`;
  let status = 'skipped';
  const apiUrl = getProps_().getProperty('WA_API_URL');
  const apiToken = getProps_().getProperty('WA_API_TOKEN');
  if (st.wa_aktif && target && apiUrl && apiToken) {
    try {
      const response = UrlFetchApp.fetch(apiUrl, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: apiToken },
        payload: JSON.stringify({ target, message: msg }),
        muteHttpExceptions: true,
      });
      const responseCode = response.getResponseCode();
      status = responseCode >= 200 && responseCode < 300 ? 'sent' : 'error';
    } catch (e) {
      status = 'error';
    }
  } else if (target) {
    status = 'queued';
  }
  if (target || status !== 'skipped') {
    ensureSheet_('wa_log', WA_LOG_HEADERS).appendRow([p.tanggal + ' ' + p.waktu, user ? user.user_id : '-', target || '-', tipe, msg, status]);
  }
}

function saveBase64ToDrive_(base64Data, filename, folderIdProp, maxBytes) {
  if (!base64Data) return '';
  const m = String(base64Data).match(/^data:([^;]+);base64,(.+)$/);
  const mime = m ? m[1].toLowerCase() : 'image/jpeg';
  const raw = Utilities.base64Decode(m ? m[2] : base64Data);
  const limit = Number(maxBytes) || 10 * 1024 * 1024;
  if (raw.length > limit) throw new Error('Ukuran file melebihi batas ' + Math.round(limit / (1024 * 1024)) + ' MB.');
  const allowed = [
    'image/jpeg', 'image/png', 'image/webp', 'application/pdf',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ];
  if (allowed.indexOf(mime) === -1) throw new Error('Format file tidak didukung: ' + mime);
  const blob = Utilities.newBlob(raw, mime, cleanText_(filename, 160) || 'lampiran');
  const folderId = getProps_().getProperty(folderIdProp || 'DRIVE_FOLDER_ID');
  const folder = folderId ? DriveApp.getFolderById(folderId) : DriveApp.getRootFolder();
  const file = folder.createFile(blob);
  return file.getId();
}

function verifySession_(token) {
  if (!token || String(token).indexOf('.') === -1) return null;
  const [payload, sig] = String(token).split('.');
  if (!safeEq_(sig, hmacSign_(payload, getSecret_('SESSION_SECRET')))) return null;
  const data = JSON.parse(fromB64url_(payload));
  if (!data || Date.now() > Number(data.exp)) return null;
  return data;
}

function sessionRoles_(session) {
  const roles = Array.isArray(session && session.roles) ? session.roles : [session && session.role];
  const normalized = roles.map((role) => String(role || '').trim()).filter((role) => ALL_ROLES.indexOf(role) !== -1);
  if (session && session.is_piket === true) normalized.push('piket');
  return Array.from(new Set(normalized));
}

function hasRole_(session, role) {
  if (!session) return false;
  if (role === 'piket' && session.is_piket === true) return true;
  return sessionRoles_(session).indexOf(role) !== -1 || String(session.role || '') === role;
}

function makeSession_(user, claims = {}) {
  const role = String(user.role || '');
  const roles = Array.isArray(claims.roles) ? claims.roles.filter((r) => ALL_ROLES.indexOf(String(r)) !== -1) : [role];
  const payload = b64url_(JSON.stringify({
    uid: String(user.user_id),
    role,
    roles: Array.from(new Set([role, ...roles].filter((r) => ALL_ROLES.indexOf(String(r)) !== -1))),
    is_piket: claims.is_piket === true,
    is_sso: claims.is_sso === true,
    exp: Date.now() + SESSION_TTL_MS,
  }));
  return payload + '.' + hmacSign_(payload, getSecret_('SESSION_SECRET'));
}

function requireRole_(session, allowed) {
  if (!session) throw new Error('Sesi berakhir, silakan masuk lagi.');
  const roles = sessionRoles_(session);
  if (!roles.length) throw new Error('Role akun tidak dikenali. Hubungi Admin sekolah.');
  if (allowed && !allowed.some((role) => hasRole_(session, role))) throw new Error('Akses ditolak.');
}

function presensiServiceSecret_() {
  const secret = String(getProps_().getProperty('PRESENSI_SSO_SERVICE_SECRET') || '').trim();
  if (secret.length < 32) throw new Error('PRESENSI_SSO_SERVICE_SECRET belum dikonfigurasi pada Apps Script.');
  return secret;
}

function callSiakadSso_(action, data) {
  const url = String(getProps_().getProperty('SIAKAD_GAS_URL') || '').trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec(?:\?.*)?$/.test(url)) {
    throw new Error('SIAKAD_GAS_URL belum diatur dengan URL Web App SIAKAD yang benar.');
  }
  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'text/plain;charset=utf-8',
    payload: JSON.stringify({ action, data: Object.assign({}, data || {}, { serviceSecret: presensiServiceSecret_() }) }),
    muteHttpExceptions: true,
  });
  const status = response.getResponseCode();
  let result;
  try { result = JSON.parse(response.getContentText()); } catch (error) { throw new Error('Respons SIAKAD bukan JSON yang valid.'); }
  if (status < 200 || status >= 300 || !result || result.ok !== true || !result.data) {
    throw new Error(result && result.error && result.error.message || 'Sesi SIAKAD tidak dapat diverifikasi. Silakan login kembali melalui SIAKAD.');
  }
  return result.data;
}

function upsertSsoUser_(identity) {
  if (!identity || !identity.user_id || !identity.nama || !identity.role || ALL_ROLES.indexOf(String(identity.role)) === -1) {
    throw new Error('Profil SIAKAD tidak lengkap atau memiliki role yang tidak dikenal.');
  }
  const sh = ensureSheet_('users', USER_HEADERS);
  const rows = readTable_('users');
  const uid = String(identity.user_id);
  const match = rows.find((row) => String(row.user_id) === uid);
  const values = {
    user_id: uid,
    nama: cleanText_(identity.nama, 120),
    role: String(identity.role),
    kelas_unit: cleanText_(identity.kelas_unit || '', 80),
    email: cleanText_(identity.email || '', 160),
    pin_hash: '',
    is_pkl: identity.is_pkl === true,
    aktif: true,
    no_wa_ortu: cleanText_(identity.no_wa_ortu || '', 32),
  };
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  // Pertahankan kolom tambahan milik sekolah pada baris yang sudah ada.
  // Hanya kolom proyeksi SSO yang dikelola Presensi yang diperbarui.
  const rowValues = headers.map((header) => {
    if (Object.prototype.hasOwnProperty.call(values, header)) return values[header];
    return match && match[header] !== undefined ? match[header] : '';
  });
  if (match) {
    const rowNumber = match._rowNumber;
    sh.getRange(rowNumber, 1, 1, headers.length).setValues([rowValues]);
  } else {
    sh.appendRow(rowValues);
  }
  CacheService.getScriptCache().remove('users');
  return Object.assign({}, values, { roles: Array.isArray(identity.roles) ? identity.roles : [values.role], is_piket: identity.is_piket === true });
}

function exchangeSiakadTicket_(ticket) {
  const cleanTicket = String(ticket || '').trim();
  if (cleanTicket.length < 40 || cleanTicket.length > 120) throw new Error('Tiket SSO tidak valid atau sudah kedaluwarsa. Buka Presensi dari SIAKAD.');
  const identity = callSiakadSso_('auth.presensi.sso.redeem', { ticket: cleanTicket });
  const user = upsertSsoUser_(identity);
  return { token: makeSession_(user, { roles: identity.roles, is_piket: identity.is_piket, is_sso: true }), user, identity };
}

function refreshSiakadIdentity_(session, currentAccount) {
  if (!session || session.is_sso !== true) throw new Error('Sesi lokal tidak lagi didukung. Masuk melalui SIAKAD.');
  const cache = CacheService.getScriptCache();
  const key = 'sso_identity_' + String(session.uid);
  const cached = cache.get(key);
  let identity;
  if (cached) {
    try { identity = JSON.parse(cached); } catch (error) { cache.remove(key); }
  }
  if (!identity) {
    identity = callSiakadSso_('auth.presensi.sso.introspect', { user_id: String(session.uid) });
    cache.put(key, JSON.stringify(identity), 60);
    upsertSsoUser_(identity);
  }
  if (!identity || String(identity.user_id) !== String(session.uid)) throw new Error('Akun SIAKAD tidak lagi aktif.');
  session.role = String(identity.role || '');
  session.roles = Array.isArray(identity.roles) ? identity.roles : [session.role];
  session.is_piket = identity.is_piket === true;
  const localAccountActive = currentAccount && (currentAccount.aktif === true || String(currentAccount.aktif) === 'true');
  if (!currentAccount || !localAccountActive || String(currentAccount.role) !== session.role || String(currentAccount.nama || '') !== String(identity.nama || '') || String(currentAccount.kelas_unit || '') !== String(identity.kelas_unit || '') || String(currentAccount.email || '') !== String(identity.email || '') || String(currentAccount.no_wa_ortu || '') !== String(identity.no_wa_ortu || '') || String(currentAccount.is_pkl) !== String(identity.is_pkl === true)) {
    currentAccount = upsertSsoUser_(identity);
  }
  return { identity, account: currentAccount };
}

function safeMonthTab_(requested, fallback) {
  const tab = String(requested || fallback || '');
  if (!/^presensi_\d{4}_(0[1-9]|1[0-2])$/.test(tab)) throw new Error('Periode presensi tidak valid.');
  return tab;
}

function makeQrToken_(type, locId) {
  const interval = 15;
  const slot = Math.floor(Date.now() / (interval * 1000));
  const payload = b64url_([locId || 'PIKET', type || 'masuk', slot].join('|'));
  const sig = hmacSign_(payload, getSecret_('QR_SECRET')).slice(0, 16);
  return { token: payload + '.' + sig, slot, interval, expiresInMs: (slot + 1) * interval * 1000 - Date.now(), type: type || 'masuk' };
}

function verifyQrToken_(qrToken, expectedType) {
  if (!qrToken || String(qrToken).indexOf('.') === -1) return { ok: false, reason: 'Format QR tidak valid.' };
  const [payload, sig] = String(qrToken).split('.');
  const expectedSig = hmacSign_(payload, getSecret_('QR_SECRET')).slice(0, 16);
  if (!safeEq_(sig, expectedSig)) return { ok: false, reason: 'Tanda tangan QR tidak cocok.' };
  const [, qrType, slotStr] = fromB64url_(payload).split('|');
  const interval = 15;
  const curSlot = Math.floor(Date.now() / (interval * 1000));
  const tokenSlot = Number(slotStr);
  if (!Number.isInteger(tokenSlot) || tokenSlot !== curSlot) return { ok: false, reason: 'QR sudah kedaluwarsa.' };
  if (expectedType && qrType !== expectedType) return { ok: false, reason: 'QR ini bukan untuk mode ' + expectedType + '.' };
  return { ok: true };
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  const p = nowWibParts_();
  return json_({ ok: true, serverTimeUtc: p.date.toISOString(), tanggalWib: p.tanggal, waktuWib: p.waktu });
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const action = body.action;

    if (action === 'time') {
      const p = nowWibParts_();
      return json_({ ok: true, serverTimeUtc: p.date.toISOString(), tanggalWib: p.tanggal, waktuWib: p.waktu, settings: getSettings_() });
    }

    if (action === 'auth.sso.exchange') {
      const result = exchangeSiakadTicket_(body.ticket);
      const p = nowWibParts_();
      logAudit_(result.user.user_id, 'login_sso', 'Login melalui SIAKAD');
      return json_({
        ok: true,
        token: result.token,
        user: {
          user_id: String(result.user.user_id), nama: cleanText_(result.user.nama, 120), role: result.user.role,
          roles: Array.isArray(result.identity.roles) ? result.identity.roles : [result.user.role],
          is_piket: result.identity.is_piket === true,
          kelas_unit: cleanText_(result.user.kelas_unit, 80), is_pkl: result.user.is_pkl === true,
        },
        settings: getSettings_(),
        serverTimeUtc: p.date.toISOString(), tanggalWib: p.tanggal, waktuWib: p.waktu,
      });
    }

    if (action === 'login') {
      return json_({ ok: false, error: 'Login ID/PIN dinonaktifkan. Silakan masuk melalui akun SIAKAD.' });
    }

    const session = verifySession_(body.token);
    requireRole_(session);
    let currentAccount = readTable_('users').find((u) => String(u.user_id) === String(session.uid)) || null;
    if (session.is_sso !== true) {
      return json_({ ok: false, error: 'Sesi lama tidak didukung. Silakan masuk melalui akun SIAKAD.' });
    }
    try {
      const refreshed = refreshSiakadIdentity_(session, currentAccount);
      currentAccount = refreshed.account || currentAccount;
    } catch (ssoError) {
      return json_({ ok: false, error: ssoError.message || 'Sesi SIAKAD tidak lagi valid. Silakan masuk melalui SIAKAD.' });
    }
    if (!currentAccount || !(currentAccount.aktif === true || String(currentAccount.aktif) === 'true')) {
      return json_({ ok: false, error: 'Akun tidak aktif atau tidak ditemukan di SIAKAD.' });
    }
    if (ALL_ROLES.indexOf(session.role) === -1) return json_({ ok: false, error: 'Role akun tidak dikenali. Hubungi Admin sekolah.' });

    if (action === 'me') {
      const p = nowWibParts_();
      return json_({
        ok: true,
        user: {
          user_id: String(currentAccount.user_id),
          nama: cleanText_(currentAccount.nama, 120),
          role: String(currentAccount.role),
          roles: sessionRoles_(session),
          is_piket: session.is_piket === true,
          kelas_unit: cleanText_(currentAccount.kelas_unit, 80),
          is_pkl: currentAccount.is_pkl === true || String(currentAccount.is_pkl) === 'true',
        },
        settings: getSettings_(),
        serverTimeUtc: p.date.toISOString(),
        tanggalWib: p.tanggal,
        waktuWib: p.waktu,
      });
    }

    if (action === 'qr_token') {
      requireRole_(session, ['admin', 'piket']);
      const type = String(body.type || 'masuk');
      if (type !== 'masuk' && type !== 'pulang') return json_({ ok: false, error: 'Jenis sesi QR tidak valid.' });
      return json_(Object.assign({ ok: true }, makeQrToken_(type, body.loc_id || 'PIKET')));
    }

    if (action === 'get_dudi') {
      const st = getSettings_();
      if (!isClass12Student_(currentAccount) || st.pkl_aktif !== true || st.kegiatan_aktif !== 'PKL') {
        return json_({ ok: false, error: 'Data DU/DI hanya tersedia untuk siswa Kelas 12 saat Mode PKL aktif.' });
      }
      return json_({ ok: true, items: getDudi_() });
    }

    if (action === 'my_history') {
      const p = nowWibParts_();
      const targetUid = session.uid;
      const rows = readTable_(safeMonthTab_(body.month_tab, p.monthTab)).filter((r) => String(r.user_id) === targetUid);
      return json_({ ok: true, items: rows.slice(-60).reverse() });
    }

    if (action === 'checkin') {
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) return json_({ ok: false, error: 'Server sibuk, coba lagi sebentar.' });
      try {
        const p = nowWibParts_();
        const st = getSettings_();
        const tipe = body.tipe === 'pulang' ? 'pulang' : 'masuk';
        const kegiatan = String(st.kegiatan_aktif || 'Reguler');
        const metode = body.metode === 'pkl' ? 'pkl' : 'qr';
        const actorUid = session.uid;
        // Pakai akun yang baru dibaca pada request ini; jangan bergantung pada cache role/kelas.
        const uRec = currentAccount;
        const pklAllowed = st.pkl_aktif === true && isClass12Student_(uRec);

        if (kegiatan === 'PKL' && !pklAllowed) {
          return json_({ ok: false, error: 'Kegiatan PKL hanya dapat digunakan oleh siswa Kelas 12 saat Mode PKL diaktifkan Admin.' });
        }
        if (kegiatan === 'PKL' && metode !== 'pkl') {
          return json_({ ok: false, error: 'Kegiatan aktif adalah PKL. Gunakan presensi PKL dengan GPS dan selfie.' });
        }
        if (metode === 'pkl' && (kegiatan !== 'PKL' || !pklAllowed)) {
          return json_({ ok: false, error: 'Mode PKL hanya berlaku untuk siswa Kelas 12 saat kegiatan PKL diaktifkan Admin.' });
        }
        if (tipe === 'pulang' && st.kunci_pulang && p.minutes < hhmmToMin_(st.jam_pulang)) {
          return json_({ ok: false, error: 'Belum jam pulang (' + st.jam_pulang + ' WIB).' });
        }

        let jarakM = '', dudiId = '', flag = '';
        if (metode === 'qr') {
          const v = verifyQrToken_(body.qr_token, tipe);
          if (!v.ok) return json_({ ok: false, error: v.reason });
        } else {
          const lat = Number(body.lat), lng = Number(body.lng), acc = Number(body.accuracy);
          if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180 || body.lat === '' || body.lng === '') {
            return json_({ ok: false, error: 'Koordinat GPS tidak valid.' });
          }
          const dudi = getDudi_().find((d) => String(d.dudi_id) === String(body.dudi_id));
          if (!dudi) return json_({ ok: false, error: 'Lokasi DU/DI tidak ditemukan.' });
          const dudiLat = Number(dudi.lat), dudiLng = Number(dudi.lng);
          if (!Number.isFinite(dudiLat) || !Number.isFinite(dudiLng) || dudiLat < -90 || dudiLat > 90 || dudiLng < -180 || dudiLng > 180) {
            return json_({ ok: false, error: 'Koordinat lokasi DU/DI belum valid. Hubungi Admin sekolah.' });
          }
          jarakM = haversineM_(lat, lng, dudiLat, dudiLng);
          dudiId = String(dudi.dudi_id);
          if (jarakM > Number(dudi.radius_m || 150)) return json_({ ok: false, error: 'Di luar radius DU/DI (' + jarakM + ' m > ' + dudi.radius_m + ' m).' });
          if (acc === 0 || (acc > 0 && acc < 1)) flag = 'gps_anomali';
        }

        const sh = ensureSheet_(p.monthTab, LOG_HEADERS);
        const monthRows = readTable_(p.monthTab);
        const actorRowsToday = monthRows.filter((r) => String(r.user_id) === actorUid && String(r.tanggal).slice(0, 10) === p.tanggal);
        const approvedLeave = actorRowsToday.find((r) => ['Izin', 'Sakit', 'Dinas Luar', 'Cuti'].indexOf(String(r.status)) !== -1);
        if (approvedLeave) return json_({ ok: false, error: 'Presensi tidak dapat ditambahkan karena sudah ada status ' + approvedLeave.status + ' pada hari ini.' });
        const dup = actorRowsToday.some((r) => r.tipe === tipe && String(r.kegiatan || 'Reguler') === kegiatan);
        if (dup) return json_({ ok: false, error: 'Sudah presensi ' + tipe + ' (' + kegiatan + ') hari ini.' });
        if (tipe === 'pulang' && !actorRowsToday.some((r) => r.tipe === 'masuk' && ['Hadir', 'Terlambat', 'Perlu Cek'].indexOf(String(r.status)) !== -1)) {
          return json_({ ok: false, error: 'Presensi masuk belum tercatat. Catat masuk terlebih dahulu.' });
        }

        let fotoId = '';
        if (metode === 'pkl' && body.foto_base64) {
          if (!/^data:image\/(jpeg|png|webp);base64,/i.test(String(body.foto_base64))) {
            return json_({ ok: false, error: 'Bukti selfie PKL harus berupa foto JPEG, PNG, atau WebP dari kamera.' });
          }
          fotoId = saveBase64ToDrive_(body.foto_base64, actorUid + '_' + p.tanggal + '_' + tipe + '.jpg', 'DRIVE_FOLDER_ID');
        }
        if (metode === 'pkl' && st.wajib_selfie && !fotoId) return json_({ ok: false, error: 'Selfie kamera wajib untuk presensi PKL.' });

        const mntTelat = (tipe === 'masuk' && kegiatan === 'Reguler') ? Math.max(0, p.minutes - hhmmToMin_(st.jam_masuk)) : 0;
        const status = flag ? 'Perlu Cek' : (mntTelat > 0 ? 'Terlambat' : 'Hadir');
        const parsedClientMs = body.client_time_utc ? Date.parse(body.client_time_utc) : NaN;
        const clientMs = Number.isFinite(parsedClientMs) ? parsedClientMs : p.date.getTime();
        const skewS = Math.round((p.date.getTime() - clientMs) / 1000);
        const id = Utilities.getUuid().slice(0, 8);

        sh.appendRow([id, p.tanggal, p.waktu, actorUid, tipe, status, mntTelat, metode, kegiatan, dudiId, jarakM, fotoId, skewS]);
        logAudit_(actorUid, 'checkin', `${tipe} · ${status} · ${metode} · ${kegiatan} · skew=${skewS}s`);
        if (Math.abs(skewS) > MAX_CLOCK_SKEW_S || flag) logAudit_(actorUid, 'anomali', tipe + ' skew=' + skewS + 's ' + flag);

        const targetUser = uRec;
        if (targetUser && String(targetUser.role) === 'user') sendWaNotif_(targetUser, status, `${tipe} (${kegiatan})`);
        return json_({ ok: true, id, tanggal: p.tanggal, waktu_wib: p.waktu, status, mnt_telat: mntTelat, jarak_m: jarakM });
      } finally {
        lock.releaseLock();
      }
    }

    if (action === 'upload_jurnal_attachment') {
      requireRole_(session, ['mapel', 'kurikulum', 'bk', 'walikelas']);
      const name = cleanText_(body.name || 'dokumentasi', 160);
      const mimeType = String(body.mimeType || '').toLowerCase();
      const data = String(body.data || '');
      const match = data.match(/^data:([^;]+);base64,/);
      if (!match || match[1].toLowerCase() !== mimeType) return json_({ ok: false, error: 'Data atau jenis file tidak sesuai.' });
      const allowedMime = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
      if (allowedMime.indexOf(mimeType) === -1) return json_({ ok: false, error: 'Format lampiran tidak didukung.' });
      const fileId = saveBase64ToDrive_(data, name, 'DRIVE_FOLDER_ID', 10 * 1024 * 1024);
      CacheService.getScriptCache().put('j_upload_' + session.uid + '_' + fileId, '1', 1800);
      const attachment = { id: fileId, name, mimeType };
      logAudit_(session.uid, 'upload_jurnal_attachment', name + ' · ' + fileId);
      return json_({ ok: true, attachment });
    }

    if (action === 'submit_jurnal') {
      requireRole_(session, ['mapel', 'kurikulum', 'bk', 'walikelas']);
      const p = nowWibParts_();
      const id = Utilities.getUuid().slice(0, 12);
      const fileIds = Array.isArray(body.dokumentasi_file_ids) ? body.dokumentasi_file_ids : [];
      if (fileIds.length > 10) return json_({ ok: false, error: 'Maksimal 10 lampiran per jurnal.' });
      const cache = CacheService.getScriptCache();
      const cacheKeys = fileIds.map((f) => 'j_upload_' + session.uid + '_' + String(f && f.id || ''));
      if (fileIds.some((f, i) => !f || !f.id || !cache.get(cacheKeys[i]))) return json_({ ok: false, error: 'Ada lampiran yang belum diunggah oleh akun Anda. Unggah kembali lampiran tersebut.' });
      ensureSheet_('jurnal_mapel', JURNAL_HEADERS).appendRow([
        id, p.tanggal, p.waktu, session.uid,
        cleanText_(body.kelas, 80), cleanText_(body.mapel, 120), cleanText_(body.kegiatan, 2000),
        cleanText_(body.materi, 4000), cleanText_(body.catatan_kelas, 4000), cleanText_(body.refleksi_guru, 4000),
        cleanText_(body.siswa_tidak_hadir, 1000), JSON.stringify(fileIds),
      ]);
      if (cacheKeys.length) cache.removeAll(cacheKeys);
      logAudit_(session.uid, 'submit_jurnal', id + ' · ' + cleanText_(body.kelas, 80) + ' · ' + cleanText_(body.mapel, 120));
      return json_({ ok: true, id, attachments: fileIds.length });
    }

    if (action === 'list_jurnal') {
      requireRole_(session, ['admin', 'kurikulum', 'mapel', 'walikelas', 'bk']);
      const users = {};
      getUsers_().forEach((u) => { users[String(u.user_id)] = cleanText_(u.nama, 120); });
      let items = readTable_('jurnal_mapel');
      if (!hasRole_(session, 'admin')) items = items.filter((j) => String(j.guru_id) === String(session.uid));
      items = items.slice(-300).reverse().map((j) => Object.assign({}, j, { guru: users[String(j.guru_id)] || j.guru_id }));
      return json_({ ok: true, items });
    }

    if (action === 'get_jurnal_attachment') {
      requireRole_(session, ['admin', 'kurikulum', 'mapel', 'walikelas', 'bk']);
      const journal = readTable_('jurnal_mapel').find((j) => String(j.id) === String(body.jurnal_id));
      if (!journal) return json_({ ok: false, error: 'Jurnal tidak ditemukan.' });
      if (!hasRole_(session, 'admin') && String(journal.guru_id) !== String(session.uid)) {
        return json_({ ok: false, error: 'Anda tidak berwenang membuka dokumentasi jurnal ini.' });
      }
      let attachments = [];
      try { attachments = JSON.parse(String(journal.dokumentasi_file_ids || '[]')); } catch (_) {}
      const item = attachments.find((f) => String(f.id) === String(body.file_id));
      if (!item) return json_({ ok: false, error: 'Lampiran tidak terhubung dengan jurnal ini.' });
      const file = DriveApp.getFileById(item.id);
      const blob = file.getBlob();
      return json_({ ok: true, name: file.getName(), mimeType: blob.getContentType(), data: Utilities.base64Encode(blob.getBytes()) });
    }

    if (action === 'submit_request') {
      const p = nowWibParts_();
      const jenis = cleanText_(body.jenis || 'Kendala HP', 40);
      const allowedStudent = ['Kendala HP', 'Lupa pulang', 'Izin', 'Sakit'];
      const allowedStaff = ['Kendala HP', 'Lupa pulang', 'Izin', 'Sakit', 'Dinas Luar', 'Cuti'];
      const allowed = hasRole_(session, 'user') ? allowedStudent : allowedStaff;
      if (allowed.indexOf(jenis) === -1) return json_({ ok: false, error: 'Jenis pengajuan tidak valid untuk role Anda.' });
      const targetUid = session.uid;
      const appRole = session.role;
      const tglMulai = String(body.tgl_mulai || p.tanggal).slice(0, 10);
      const tglSelesai = String(body.tgl_selesai || tglMulai).slice(0, 10);
      const jumlahHari = daysInclusive_(tglMulai, tglSelesai);
      if (jumlahHari < 1 || jumlahHari > 14) return json_({ ok: false, error: 'Rentang tanggal tidak valid (maks 14 hari).' });
      if (requiresProof_(jenis, jumlahHari) && !body.bukti_base64) {
        return json_({ ok: false, error: jenis === 'Sakit' ? 'Surat dokter wajib untuk Sakit 3 hari atau lebih.' : 'Lampiran wajib untuk ' + jenis + '.' });
      }
      const buktiId = body.bukti_base64 ? saveBase64ToDrive_(body.bukti_base64, 'bukti_' + targetUid + '_' + tglMulai + '.jpg', 'DRIVE_FOLDER_ID') : '';
      const id = Utilities.getUuid().slice(0, 8);
      ensureSheet_('pengajuan', REQ_HEADERS).appendRow([id, p.tanggal, p.waktu, targetUid, appRole, jenis, tglMulai, tglSelesai, cleanText_(body.alasan, 1000), buktiId, 'Menunggu', '']);
      logAudit_(targetUid, 'submit_request', id + ' · ' + jenis + ' · ' + tglMulai + '–' + tglSelesai);
      return json_({ ok: true, id, jumlah_hari: jumlahHari });
    }

    if (action === 'get_daily_summary') {
      requireRole_(session, VIEW_REKAP_ROLES);
      const p = nowWibParts_();
      const targetDate = String(body.tanggal || p.tanggal).slice(0, 10);
      if (!isValidIsoDate_(targetDate)) {
        return json_({ ok: false, error: 'Tanggal rekap tidak valid.' });
      }
      const monthRows = readTable_(safeMonthTab_('presensi_' + targetDate.slice(0, 7).replace('-', '_'), p.monthTab));
      const todayRows = monthRows.filter((r) => String(r.tanggal).slice(0, 10) === targetDate);
      const jurnalToday = readTable_('jurnal_mapel').filter((j) => String(j.tanggal).slice(0, 10) === targetDate);
      const noPulangCounts = summarizeMonthNoPulang_(monthRows);
      const bolosList = detectBolosFromRows_(todayRows, jurnalToday);
      const st = getSettings_();
      const pastPulang = targetDate < p.tanggal || (targetDate === p.tanggal && p.minutes >= hhmmToMin_(st.jam_pulang));

      const alpa = [], tidakPulang = [], perluCek = [], poinList = [];
      getUsers_().filter((u) => u.aktif === true || String(u.aktif) === 'true').forEach((u) => {
        const uid = String(u.user_id);
        const rows = todayRows.filter((r) => String(r.user_id) === uid);
        const hasLeave = rows.some((r) => ['Izin', 'Sakit', 'Dinas Luar', 'Cuti'].indexOf(String(r.status)) !== -1);
        const hasMasuk = rows.some((r) => r.tipe === 'masuk');
        const hasPulang = rows.some((r) => r.tipe === 'pulang');
        const hasPerluCek = rows.some((r) => String(r.status) === 'Perlu Cek');
        const npCount = noPulangCounts[uid] || 0;
        const base = {
          user_id: uid, nama: u.nama, role: u.role, kelas_unit: u.kelas_unit || '',
          email: (hasRole_(session, 'admin') || hasRole_(session, 'tu')) ? (u.email || '') : '•••',
          no_pulang_month: npCount, perlu_cek_wali: npCount >= 3,
        };
        if (hasPerluCek) perluCek.push(base);
        else if (!hasMasuk && !hasLeave && pastPulang) alpa.push(base);
        else if (hasMasuk && !hasPulang && !hasLeave && pastPulang) tidakPulang.push(base);

        const telatMonth = monthRows.filter((r) => String(r.user_id) === uid && String(r.status) === 'Terlambat').length;
        const bolosCount = bolosList.filter((b) => b.user_id === uid).length;
        const poin = telatMonth * DEFAULT_POIN.Terlambat + npCount * DEFAULT_POIN['Tidak Absen Pulang'] + bolosCount * DEFAULT_POIN.Bolos;
        if (poin > 0) poinList.push(Object.assign({}, base, { telat_month: telatMonth, bolos_today: bolosCount, poin }));
      });
      poinList.sort((a, b) => b.poin - a.poin);
      return json_({
        ok: true, tanggal: targetDate,
        counts: {
          hadir: todayRows.filter((r) => r.tipe === 'masuk' && String(r.status) === 'Hadir').length,
          terlambat: todayRows.filter((r) => r.tipe === 'masuk' && String(r.status) === 'Terlambat').length,
          alpa: alpa.length, tidak_pulang: tidakPulang.length, perlu_cek: perluCek.length,
          bolos: bolosList.length, pola_3x: tidakPulang.filter((x) => x.perlu_cek_wali).length,
        },
        alpa, tidak_pulang: tidakPulang, perlu_cek: perluCek, bolos: bolosList,
        poin_disiplin: poinList.slice(0, 30),
      });
    }

    if (action === 'list_attendance') {
      requireRole_(session, VIEW_REKAP_ROLES);
      const p = nowWibParts_();
      const users = {};
      getUsers_().forEach((u) => (users[String(u.user_id)] = u));
      const rows = readTable_(safeMonthTab_(body.month_tab, p.monthTab)).map((r) => {
        const u = users[String(r.user_id)] || {};
        return Object.assign({}, r, {
          nama: u.nama || r.user_id, kelas_unit: u.kelas_unit || '',
          email: (hasRole_(session, 'admin') || hasRole_(session, 'tu')) ? (u.email || '') : '•••',
        });
      });
      return json_({ ok: true, items: rows.reverse() });
    }

    if (action === 'list_requests') {
      requireRole_(session, APPROVER_STUDENT.concat(APPROVER_STAFF));
      const items = readTable_('pengajuan')
        .filter((r) => canApproveRequest_(sessionRoles_(session), r.applicant_role, r.jenis))
        .map((r) => Object.assign({}, r, {
          tgl_mulai: String(r.tgl_mulai || r.tanggal).slice(0, 10),
          tgl_selesai: String(r.tgl_selesai || r.tgl_mulai || r.tanggal).slice(0, 10),
          jumlah_hari: daysInclusive_(r.tgl_mulai || r.tanggal, r.tgl_selesai || r.tgl_mulai || r.tanggal),
          tanpa_surat: !r.bukti_file_id,
        }))
        .reverse();
      return json_({ ok: true, items });
    }

    if (action === 'resolve_request') {
      requireRole_(session, APPROVER_STUDENT.concat(APPROVER_STAFF));
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) return json_({ ok: false, error: 'Server sibuk, coba lagi sebentar.' });
      try {
        const sh = ss_().getSheetByName('pengajuan');
        const data = sh.getDataRange().getValues();
        const headers = data[0].map(String);
        const col = (name) => headers.indexOf(name);
        const idx = data.findIndex((r, i) => i > 0 && String(r[col('id')]) === String(body.id));
        if (idx === -1) return json_({ ok: false, error: 'Pengajuan tidak ditemukan.' });
        const row = data[idx];
        if (!canApproveRequest_(sessionRoles_(session), row[col('applicant_role')], row[col('jenis')])) {
          return json_({ ok: false, error: 'Role Anda tidak berwenang menyetujui pengajuan ini.' });
        }
        const curStatus = String(row[col('status_verifikasi')] || '');
        if (curStatus === 'Disetujui' || curStatus === 'Ditolak') {
          return json_({ ok: false, error: 'Pengajuan ini sudah diproses (' + curStatus + ').' });
        }
        if (typeof body.approve !== 'boolean') return json_({ ok: false, error: 'Keputusan persetujuan tidak valid.' });
        const approve = body.approve === true;
        const newStatus = approve ? 'Disetujui' : 'Ditolak';
        let added = 0;
        let skipped = 0;
        if (approve) {
          const jenis = String(row[col('jenis')]);
          const tglMulai = String(row[col('tgl_mulai')] || row[col('tanggal')]).slice(0, 10);
          const tglSelesai = String(row[col('tgl_selesai')] || tglMulai).slice(0, 10);
          const isLupaPulang = jenis === 'Lupa pulang';
          const tipeRow = isLupaPulang ? 'pulang' : 'masuk';
          const status = (jenis === 'Kendala HP' || isLupaPulang) ? 'Hadir' : jenis;
          const uid = String(row[col('user_id')]);
          const waktu = row[col('waktu_wib')];
          const bukti = row[col('bukti_file_id')];
          const kegiatanRow = 'Reguler';
          const monthKeys = {};
          const getMonthKeySet = (monthTab) => {
            if (!monthKeys[monthTab]) {
              const s = new Set();
              readTable_(monthTab).forEach((r) => {
                const k = [
                  String(r.user_id || ''),
                  String(r.tanggal || '').slice(0, 10),
                  String(r.tipe || ''),
                  String(r.kegiatan || 'Reguler'),
                ].join('|');
                s.add(k);
              });
              monthKeys[monthTab] = s;
            }
            return monthKeys[monthTab];
          };
          eachDateIso_(tglMulai, tglSelesai).forEach((tgl) => {
            const monthTab = 'presensi_' + tgl.slice(0, 7).replace('-', '_');
            const logSh = ensureSheet_(monthTab, LOG_HEADERS);
            const keySet = getMonthKeySet(monthTab);
            const dupKey = [uid, tgl, tipeRow, kegiatanRow].join('|');
            if (keySet.has(dupKey)) {
              skipped += 1;
              return;
            }
            logSh.appendRow([Utilities.getUuid().slice(0, 8), tgl, waktu, uid, tipeRow, status, 0, 'pengajuan', kegiatanRow, '', '', bukti, 0]);
            keySet.add(dupKey);
            added += 1;
          });
        }
        // Commit status setelah semua baris presensi berhasil diproses; LockService mencegah approval paralel.
        sh.getRange(idx + 1, col('status_verifikasi') + 1, 1, 2).setValues([[newStatus, session.uid]]);
        logAudit_(session.uid, 'resolve_request', body.id + ' -> ' + newStatus + ' (added=' + added + ', skipped=' + skipped + ')');
        return json_({ ok: true, status: newStatus, added, skipped });
      } finally {
        lock.releaseLock();
      }
    }

    if (action === 'list_audit_log') {
      requireRole_(session, ['admin', 'piket', 'bk']);
      return json_({ ok: true, items: readTable_('audit_log').slice(-150).reverse() });
    }

    if (action === 'list_users_for_assistance') {
      requireRole_(session, ['admin', 'piket', 'bk']);
      const items = getUsers_().filter((u) => u.aktif === true || String(u.aktif) === 'true')
        .map((u) => ({ user_id: String(u.user_id), nama: cleanText_(u.nama, 120), role: String(u.role), kelas_unit: cleanText_(u.kelas_unit, 80) }));
      return json_({ ok: true, items });
    }

    if (action === 'manual_checkin') {
      requireRole_(session, ['admin', 'piket', 'bk']);
      const lock = LockService.getScriptLock();
      if (!lock.tryLock(10000)) return json_({ ok: false, error: 'Server sibuk, coba lagi sebentar.' });
      try {
        const targetId = cleanText_(body.user_id, 80);
        const tipe = body.tipe === 'pulang' ? 'pulang' : 'masuk';
        const target = readTable_('users').find((u) => String(u.user_id) === targetId && (u.aktif === true || String(u.aktif) === 'true'));
        if (!target) return json_({ ok: false, error: 'Pengguna aktif tidak ditemukan.' });
        const p = nowWibParts_();
        const st = getSettings_();
        const kegiatan = String(st.kegiatan_aktif || 'Reguler');
        if (kegiatan === 'PKL') return json_({ ok: false, error: 'Bantuan manual tidak dapat menggantikan verifikasi GPS/selfie PKL.' });
        const sh = ensureSheet_(p.monthTab, LOG_HEADERS);
        const rows = readTable_(p.monthTab);
        const targetRowsToday = rows.filter((r) => String(r.user_id) === targetId && String(r.tanggal).slice(0, 10) === p.tanggal);
        const leaveRow = targetRowsToday.find((r) => ['Izin', 'Sakit', 'Dinas Luar', 'Cuti'].indexOf(String(r.status)) !== -1);
        if (leaveRow) return json_({ ok: false, error: 'Pengguna sudah memiliki status ' + leaveRow.status + ' hari ini.' });
        const duplicate = targetRowsToday.some((r) => String(r.tipe) === tipe && String(r.kegiatan || 'Reguler') === kegiatan);
        if (duplicate) return json_({ ok: false, error: 'Presensi jenis ini sudah tercatat hari ini.' });
        if (tipe === 'pulang' && !targetRowsToday.some((r) => r.tipe === 'masuk' && ['Hadir', 'Terlambat', 'Perlu Cek'].indexOf(String(r.status)) !== -1)) {
          return json_({ ok: false, error: 'Presensi masuk belum tercatat. Catat masuk terlebih dahulu.' });
        }
        if (tipe === 'pulang' && st.kunci_pulang && p.minutes < hhmmToMin_(st.jam_pulang)) {
          return json_({ ok: false, error: 'Belum jam pulang (' + st.jam_pulang + ' WIB).' });
        }
        const id = Utilities.getUuid().slice(0, 12);
        const mntTelat = tipe === 'masuk' && kegiatan === 'Reguler' ? Math.max(0, p.minutes - hhmmToMin_(st.jam_masuk)) : 0;
        const status = mntTelat > 0 ? 'Terlambat' : 'Hadir';
        const alasan = cleanText_(body.alasan, 200);
        sh.appendRow([id, p.tanggal, p.waktu, targetId, tipe, status, mntTelat, 'manual', kegiatan, '', '', '', 0]);
        logAudit_(session.uid, 'bantuan_presensi_manual', `${targetId} · ${tipe} · ${alasan || 'Kendala HP'} · ${status}`);
        if (String(target.role) === 'user') sendWaNotif_(target, status, `${tipe} (${kegiatan}) — bantuan petugas`);
        return json_({ ok: true, id, status, waktu_wib: p.waktu, mnt_telat: mntTelat });
      } finally {
        lock.releaseLock();
      }
    }

    if (action === 'list_wa_log') {
      requireRole_(session, ['admin', 'tu']);
      return json_({ ok: true, items: readTable_('wa_log').slice(-50).reverse() });
    }

    if (action === 'update_settings') {
      requireRole_(session, ['admin']);
      const allowed = ['jam_masuk', 'jam_pulang', 'kunci_pulang', 'wajib_selfie', 'wa_aktif', 'kegiatan_aktif', 'pkl_aktif'];
      const incoming = body.settings || {};
      const current = getSettings_();
      const next = Object.assign({}, current);
      allowed.forEach((key) => { if (Object.prototype.hasOwnProperty.call(incoming, key)) next[key] = incoming[key]; });
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(next.jam_masuk)) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(next.jam_pulang))) {
        return json_({ ok: false, error: 'Format jam harus HH:MM.' });
      }
      if (['Reguler', 'PKL', 'Ekskul', 'Ibadah', 'Ujian'].indexOf(String(next.kegiatan_aktif)) === -1) {
        return json_({ ok: false, error: 'Kegiatan aktif tidak valid.' });
      }
      next.qr_interval = 15;
      ['kunci_pulang', 'wajib_selfie', 'wa_aktif', 'pkl_aktif'].forEach((k) => { next[k] = next[k] === true || String(next[k]) === 'true'; });
      const sh = ensureSheet_('settings', ['key', 'value']);
      const settingData = sh.getDataRange().getValues();
      const settingHeaders = settingData[0].map(String);
      const keyCol = settingHeaders.indexOf('key');
      const valueCol = settingHeaders.indexOf('value');
      if (keyCol < 0 || valueCol < 0) throw new Error('Tab settings harus memiliki kolom key dan value.');
      const settingRows = {};
      for (let i = 1; i < settingData.length; i++) {
        const key = String(settingData[i][keyCol] || '');
        if (key) settingRows[key] = i + 1;
      }
      allowed.forEach((key) => {
        const rowIndex = settingRows[key];
        if (rowIndex) {
          sh.getRange(rowIndex, valueCol + 1).setValue(String(next[key]));
        } else {
          const newRow = new Array(settingHeaders.length).fill('');
          newRow[keyCol] = key;
          newRow[valueCol] = String(next[key]);
          sh.appendRow(newRow);
        }
      });
      CacheService.getScriptCache().remove('settings');
      logAudit_(session.uid, 'update_settings', JSON.stringify(next));
      return json_({ ok: true, settings: getSettings_() });
    }

    return json_({ ok: false, error: 'Aksi tidak dikenal: ' + action });
  } catch (err) {
    return json_({ ok: false, error: err.message || String(err) });
  }
}

function setupSheets() {
  ensureSheet_('users', USER_HEADERS);
  ensureSheet_('lokasi_dudi', ['dudi_id', 'nama', 'lat', 'lng', 'radius_m', 'aktif']);
  ensureSheet_('pengajuan', REQ_HEADERS);
  ensureSheet_('jurnal_mapel', JURNAL_HEADERS);
  ensureSheet_('wa_log', WA_LOG_HEADERS);
  ensureSheet_('settings', ['key', 'value']);
  ensureSheet_('audit_log', ['timestamp_wib', 'actor_id', 'aksi', 'detail']);

  if (!readTable_('settings').length) {
    const defaults = [
      ['jam_masuk', '07:00'], ['jam_pulang', '15:15'], ['kunci_pulang', 'true'],
      ['qr_interval', '15'], ['wajib_selfie', 'true'], ['wa_aktif', 'false'],
      ['kegiatan_aktif', 'Reguler'], ['pkl_aktif', 'false'],
    ];
    const sh = ss_().getSheetByName('settings');
    sh.getRange(1, 1, 1, 2).setValues([['key', 'value']]);
    sh.getRange(2, 1, defaults.length, 2).setValues(defaults);
  }
  getSecret_('QR_SECRET');
  getSecret_('SESSION_SECRET');
  CacheService.getScriptCache().removeAll(['settings', 'users', 'dudi']);
  logAudit_('SYSTEM', 'setup_sheets', 'Tab dan header diperiksa/dibuat');
}

function setUserPin(userId, pin) {
  const uid = cleanText_(userId, 80);
  const value = String(pin || '');
  if (!uid || value.length < 4 || value.length > 12) throw new Error('PIN harus 4–12 karakter.');
  const sh = ensureSheet_('users', USER_HEADERS);
  const values = sh.getDataRange().getValues();
  const headers = values[0].map(String);
  const idCol = headers.indexOf('user_id'), pinCol = headers.indexOf('pin_hash');
  const row = values.findIndex((r, i) => i > 0 && String(r[idCol]) === uid);
  if (row < 1) throw new Error('user_id tidak ditemukan. Tambahkan data pengguna lebih dahulu.');
  sh.getRange(row + 1, pinCol + 1).setValue(hashPin_(value));
  CacheService.getScriptCache().remove('users');
  logAudit_(uid, 'set_pin', 'PIN diperbarui oleh operator');
  return 'PIN tersimpan dalam bentuk hash.';
}

function hashPendingPins() {
  const sh = ss_().getSheetByName('users');
  if (!sh) throw new Error('Tab users belum ada.');
  const data = sh.getDataRange().getValues();
  const headers = data[0].map(String);
  const cUid = headers.indexOf('user_id'), cPin = headers.indexOf('pin_hash');
  if (cUid === -1 || cPin === -1) throw new Error('Kolom user_id / pin_hash tidak ditemukan.');
  let count = 0;
  for (let i = 1; i < data.length; i++) {
    const uid = String(data[i][cUid] || '').trim(), raw = String(data[i][cPin] || '').trim();
    if (uid && raw && raw.indexOf('$') === -1) { sh.getRange(i + 1, cPin + 1).setValue(hashPin_(raw)); count++; }
  }
  CacheService.getScriptCache().remove('users');
  return count;
}

function selfTest() {
  console.assert(haversineM_(-6.8245, 107.1419, -6.8245, 107.1419) === 0, 'Haversine nol gagal');
  console.assert(safeEq_('abc', 'abc') && !safeEq_('abc', 'abd'), 'safeEq gagal');
  console.assert(!requiresProof_('Sakit', 2) && requiresProof_('Sakit', 3) && requiresProof_('Dinas Luar', 1) && !requiresProof_('Cuti', 1), 'requiresProof gagal');
  console.assert(canApproveRequest_('walikelas', 'user', 'Izin') && !canApproveRequest_('walikelas', 'user', 'Kendala HP'), 'RBAC wali kelas gagal');
  console.assert(canApproveRequest_('kurikulum', 'mapel', 'Dinas Luar') && !canApproveRequest_('kurikulum', 'mapel', 'Cuti') && !canApproveRequest_('kurikulum', 'user', 'Izin'), 'RBAC kurikulum gagal');
  console.assert(canApproveRequest_('admin', 'mapel', 'Cuti') && canApproveRequest_('piket', 'user', 'Lupa pulang') && !canApproveRequest_('piket', 'unexpected', 'Izin'), 'RBAC admin/piket gagal');
  console.assert(['admin', 'piket', 'bk'].every((role) => ['Izin', 'Sakit', 'Kendala HP', 'Lupa pulang'].every((j) => canApproveRequest_(role, 'user', j))), 'RBAC persetujuan siswa gagal');
  console.assert(['admin', 'tu', 'kepsek'].every((role) => ['Izin', 'Sakit', 'Dinas Luar', 'Cuti', 'Kendala HP', 'Lupa pulang'].every((j) => canApproveRequest_(role, 'mapel', j))), 'RBAC persetujuan staf gagal');
  console.assert(['Izin', 'Sakit', 'Dinas Luar'].every((j) => canApproveRequest_('kurikulum', 'mapel', j)) && !canApproveRequest_('kurikulum', 'mapel', 'Cuti'), 'RBAC Dinas Luar/Cuti kurikulum gagal');
  console.assert(!canApproveRequest_('walikelas', 'mapel', 'Izin') && !canApproveRequest_('kurikulum', 'user', 'Sakit'), 'RBAC lintas jenis pemohon gagal');
  console.assert(isClass12Student_({ role: 'user', kelas_unit: 'XII RPL 1' }) && !isClass12Student_({ role: 'mapel', kelas_unit: 'XII RPL 1' }) && !isClass12Student_({ role: 'user', kelas_unit: 'XI RPL 1' }), 'filter kelas XII gagal');
  const bolos = detectBolosFromRows_(
    [{ user_id: 'S1', tipe: 'masuk', status: 'Hadir' }],
    [{ tanggal: '2026-12-31', kelas: 'XII TKJ 1', mapel: 'Matematika', guru_id: 'G1', siswa_tidak_hadir: 'S1,S2' }]
  );
  console.assert(bolos.length === 1 && bolos[0].user_id === 'S1', 'detectBolos gagal');
  const np = summarizeMonthNoPulang_([
    { user_id: 'S1', tanggal: '2026-12-01', tipe: 'masuk', status: 'Hadir' },
    { user_id: 'S1', tanggal: '2026-12-02', tipe: 'masuk', status: 'Hadir' },
    { user_id: 'S1', tanggal: '2026-12-03', tipe: 'masuk', status: 'Hadir' },
  ]);
  console.assert(np.S1 === 3, 'summarizeMonthNoPulang_ gagal');
  Logger.log('selfTest OK');
}
