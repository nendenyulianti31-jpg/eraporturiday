import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const gas = read('gas/Code.gs');
const app = read('src/App.jsx');
const styles = read('src/index.css');
const manifest = JSON.parse(read('public/manifest.json'));
const pkg = JSON.parse(read('package.json'));

const assertions = [];
function check(name, fn) {
  fn();
  assertions.push(name);
}

check('Google Sheets schema headers are present', () => {
  for (const header of [
    "['user_id', 'nama', 'role', 'kelas_unit', 'email', 'pin_hash', 'is_pkl', 'aktif', 'no_wa_ortu']",
    "['id', 'tanggal', 'waktu_wib', 'user_id', 'tipe', 'status', 'mnt_telat', 'metode', 'kegiatan', 'dudi_id', 'jarak_m', 'foto_file_id', 'clock_skew_s']",
    "['id', 'tanggal', 'waktu_wib', 'user_id', 'applicant_role', 'jenis', 'tgl_mulai', 'tgl_selesai', 'alasan', 'bukti_file_id', 'status_verifikasi', 'reviewer_id']",
    "['id', 'tanggal', 'waktu_wib', 'guru_id', 'kelas', 'mapel', 'kegiatan', 'materi', 'catatan_kelas', 'refleksi_guru', 'siswa_tidak_hadir', 'dokumentasi_file_ids']",
    "['timestamp_wib', 'user_id', 'tujuan', 'tipe', 'pesan', 'status']",
  ]) assert.ok(gas.includes(header), `Missing schema header: ${header}`);
});

check('Shared users/settings tabs preserve existing school columns and settings writes do not clear the sheet', () => {
  assert.match(gas, /const preserveOrder = name === 'users' \|\| name === 'settings'/);
  assert.match(gas, /headers\.filter\(\(h\) => oldHeaders\.indexOf\(h\) === -1\)/);
  assert.doesNotMatch(gas, /sh\.clearContents\(\);[\s\S]{0,100}update_settings/);
  assert.match(gas, /settingData = sh\.getDataRange\(\)\.getValues\(\)/);
  assert.match(gas, /getUsers_\(\) \{ return readTable_\('users'\)/);
});

check('Only the ten specified roles are accepted and month-table names are constrained', () => {
  assert.match(gas, /const ALL_ROLES = \['admin', 'kepsek', 'tu', 'kurikulum', 'mapel', 'walikelas', 'bk', 'pembimbing', 'piket', 'user'\]/);
  assert.match(gas, /function safeMonthTab_\(requested, fallback\)[\s\S]*?\^presensi_\\d\{4\}_\(0\[1-9\]\|1\[0-2\]\)\$/);
  assert.match(gas, /readTable_\(safeMonthTab_\(body\.month_tab, p\.monthTab\)\)/);
});

check('Presensi login uses SIAKAD SSO; local ID/PIN login is disabled', () => {
  assert.match(gas, /action === 'auth\.sso\.exchange'[\s\S]*?exchangeSiakadTicket_\(body\.ticket\)/);
  assert.match(gas, /if \(action === 'login'\)[\s\S]*?Login ID\/PIN dinonaktifkan/);
  assert.match(gas, /function callSiakadSso_\(action, data\)[\s\S]*?SIAKAD_GAS_URL[\s\S]*?presensiServiceSecret_\(\)/);
  assert.match(gas, /function presensiServiceSecret_\(\)[\s\S]*?PRESENSI_SSO_SERVICE_SECRET/);
  assert.match(gas, /function exchangeSiakadTicket_\(ticket\)[\s\S]*?auth\.presensi\.sso\.redeem[\s\S]*?is_sso: true/);
  assert.match(gas, /function refreshSiakadIdentity_\(session, currentAccount\)[\s\S]*?auth\.presensi\.sso\.introspect/);
  assert.match(app, /auth\.sso\.exchange/);
  assert.match(app, /Masuk menggunakan akun sekolah melalui SIAKAD/);
  assert.doesNotMatch(app, /name=[\"']pin[\"']|onLogin|uid\s*,\s*pin/);
});

check('SSO preserves multi-role permissions and dynamic Guru Piket assignment', () => {
  assert.match(gas, /function sessionRoles_\(session\)[\s\S]*?session\.roles[\s\S]*?session\.is_piket/);
  assert.match(gas, /function hasRole_\(session, role\)[\s\S]*?session\.is_piket/);
  assert.match(gas, /function makeSession_\(user, claims = \{\}\)[\s\S]*?claims\.roles[\s\S]*?claims\.is_piket/);
  assert.match(gas, /function canApproveRequest_\(approverRole, applicantRole, jenis\)[\s\S]*?Array\.isArray\(approverRole\)/);
});

check('SSO profile upsert preserves school-owned columns on existing users', () => {
  const start = gas.indexOf('function upsertSsoUser_(identity)');
  const end = gas.indexOf('\nfunction ', start + 10);
  assert.ok(start >= 0 && end > start, 'upsertSsoUser_ must exist');
  const isolated = gas.slice(start, end);
  const headers = ['user_id', 'nama', 'role', 'kelas_unit', 'email', 'pin_hash', 'is_pkl', 'aktif', 'no_wa_ortu', 'school_note'];
  const existing = { user_id: 'U-1', nama: 'Nama Lama', role: 'mapel', pin_hash: 'legacy-hash', school_note: 'jangan dihapus', _rowNumber: 2 };
  let written;
  const sheet = {
    getLastColumn: () => headers.length,
    getRange: () => ({ getValues: () => [headers], setValues: (rows) => { written = rows[0]; } }),
    appendRow: () => { throw new Error('existing row should be updated'); },
  };
  const context = {
    ALL_ROLES: ['admin', 'mapel'],
    USER_HEADERS: headers,
    ensureSheet_: () => sheet,
    readTable_: () => [existing],
    cleanText_: (value) => String(value || '').trim(),
    CacheService: { getScriptCache: () => ({ remove: () => {} }) },
    identity: { user_id: 'U-1', nama: 'Nama Baru', role: 'mapel', roles: ['mapel'] },
  };
  vm.createContext(context);
  vm.runInContext(`${isolated}\nupsertSsoUser_(identity);`, context);
  const row = Object.fromEntries(headers.map((header, index) => [header, written[index]]));
  assert.equal(row.nama, 'Nama Baru');
  assert.equal(row.pin_hash, '', 'legacy local PIN hash must be cleared because SSO is the only login');
  assert.equal(row.school_note, 'jangan dihapus', 'school-owned columns must remain unchanged');
});

check('SSO restores a missing local profile projection and checks active status', () => {
  assert.match(gas, /let currentAccount = readTable_\('users'\)\.find[\s\S]*?\|\| null/);
  assert.match(gas, /const localAccountActive = currentAccount && \(currentAccount\.aktif === true \|\| String\(currentAccount\.aktif\) === 'true'\)/);
  assert.match(gas, /if \(!currentAccount \|\| !localAccountActive/);
});

check('SSO token can stay in memory when localStorage is blocked', () => {
  const apiSource = read('src/presensi-api.js');
  assert.match(apiSource, /let memorySessionToken = ''/);
  assert.match(apiSource, /export function setPresensiToken/);
  assert.match(apiSource, /export function getPresensiToken/);
  assert.match(apiSource, /catch \{\s*return memorySessionToken/);
});

check('SIAKAD ticket exchange is one-time and refreshes current identity', () => {
  assert.match(gas, /function exchangeSiakadTicket_\(ticket\)[\s\S]*?auth\.presensi\.sso\.redeem/);
  assert.match(gas, /cleanTicket\.length < 40 \|\| cleanTicket\.length > 120/);
  assert.match(gas, /PRESENSI_SSO_SERVICE_SECRET/);
  assert.match(gas, /payload: JSON\.stringify\(\{ action, data: Object\.assign\(\{\}, data \|\| \{\}, \{ serviceSecret: presensiServiceSecret_\(\) \}\) \}\)/);
});

check('QR HMAC interval is fixed at 15 seconds and rejects future slots', () => {
  assert.match(gas, /function makeQrToken_\(type, locId\)[\s\S]*?const interval = 15;/);
  assert.match(gas, /function verifyQrToken_\(qrToken, expectedType\)[\s\S]*?const interval = 15;[\s\S]*?tokenSlot !== curSlot/);
});

check('PKL is restricted by role, class XII, activity, and current account', () => {
  assert.match(gas, /function isClass12Student_\(user\)[\s\S]*?String\(user\.role\) === 'user'[\s\S]*?\/\^\(XII\|12\)\\b\/i/);
  assert.match(gas, /const uRec = currentAccount;[\s\S]*?isClass12Student_\(uRec\)/);
  assert.match(gas, /action === 'get_dudi'[\s\S]*?isClass12Student_\(currentAccount\)[\s\S]*?st\.pkl_aktif[\s\S]*?st\.kegiatan_aktif !== 'PKL'/);
});

check('Anti-duplicate locking exists for check-in, resolve, and manual entry', () => {
  assert.ok((gas.match(/LockService\.getScriptLock\(\)/g) || []).length >= 3);
  assert.match(gas, /const dup = actorRowsToday\.some/);
  assert.match(gas, /const dupKey = \[uid, tgl, tipeRow, kegiatanRow\]\.join\('\|'\)/);
  assert.match(gas, /curStatus === 'Disetujui' \|\| curStatus === 'Ditolak'/);
  assert.match(gas, /typeof body\.approve !== 'boolean'/);
  assert.match(gas, /function isValidIsoDate_\(value\)/);
});

check('Approval matrix is exercised by backend selfTest', () => {
  const context = {
    Logger: { log: (message) => { context.logged = message; } },
    console: { assert: (condition, message) => { if (!condition) throw new Error(message); } },
  };
  vm.createContext(context);
  vm.runInContext(gas, context, { filename: 'Code.gs' });
  vm.runInContext('selfTest()', context);
  assert.equal(context.logged, 'selfTest OK');
});

check('Journals are separate menus and use own-vs-all server filtering', () => {
  assert.match(app, /label: 'Jurnal pembelajaran'/);
  assert.match(app, /label: 'Riwayat jurnal'/);
  assert.match(gas, /if \(!hasRole_\(session, 'admin'\)\) items = items\.filter\(\(j\) => String\(j\.guru_id\) === String\(session\.uid\)\)/);
  assert.match(gas, /requireRole_\(session, \['mapel', 'kurikulum', 'bk', 'walikelas'\]\)/);
});

check('Journal uploads enforce type/10MB and use Drive receipt ownership', () => {
  assert.match(gas, /saveBase64ToDrive_\(data, name, 'DRIVE_FOLDER_ID', 10 \* 1024 \* 1024\)/);
  assert.match(gas, /j_upload_' \+ session\.uid \+ '_' \+ fileId/);
  assert.match(app, /f\.size > 10 \* 1024 \* 1024/);
});

check('No browser-native alert dialogs or prohibited device/identity features', () => {
  assert.doesNotMatch(app, /\b(?:alert|confirm|prompt)\s*\(/);
  assert.doesNotMatch(`${app}\n${gas}`, /device_id|fingerprint|RFID|NFC|anak_user_id|ortu_login|face\s*recognition|export_erapor/i);
});

check('Server session can be restored and clock sync does not refetch in a state loop', () => {
  assert.match(gas, /action === 'me'[\s\S]*?currentAccount\.role[\s\S]*?getSettings_\(\)/);
  assert.match(app, /callGas\('me', \{\}, 0\)/);
  assert.match(app, /callGas\('time', \{\}, 0\)[\s\S]*?\}, \[\]\);/);
  assert.match(read('src/presensi-api.js'), /retries = 0/);
});

check('PWA manifest and service worker are present', () => {
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some((x) => x.sizes === '192x192'));
  assert.ok(manifest.icons.some((x) => x.sizes === '512x512'));
  assert.ok(fs.existsSync(path.join(root, 'public/sw.js')));
  assert.match(read('src/main.jsx'), /serviceWorker\.register\('\/sw\.js'\)/);
});

check('Required packages match the requested React/Vite QR stack', () => {
  assert.ok(pkg.dependencies.react.startsWith('^18'));
  assert.equal(pkg.dependencies.qrcode, '^1.5.4');
  assert.equal(pkg.dependencies['html5-qrcode'], '^2.3.8');
  assert.ok(pkg.devDependencies.vite.startsWith('^5'));
  assert.ok(styles.includes('prefers-reduced-motion'));
});

console.log(`SPEC CHECK PASS: ${assertions.length} checks`);
for (const name of assertions) console.log(`- ${name}`);
