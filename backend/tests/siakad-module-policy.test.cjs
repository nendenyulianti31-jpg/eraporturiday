'use strict';

// Authorization tests follow the active Guru Piket assignment and role-navigation policy.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');
const appShellSource = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'components', 'AppShell.jsx'), 'utf8');
const adminPageSource = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'AdminPage.jsx'), 'utf8');
const appSource = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'App.jsx'), 'utf8');
const attendancePageSource = fs.readFileSync(
  path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'AttendanceMonitoringPage.jsx'),
  'utf8'
);
const attendanceApiSource = fs.readFileSync(
  path.join(__dirname, '..', '..', 'frontend', 'src', 'api.js'),
  'utf8'
);
const employeeAttendancePageSource = fs.readFileSync(
  path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'EmployeeAttendancePage.jsx'),
  'utf8'
);

function extractFrontendFunction(name) {
  const start = attendancePageSource.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'Missing frontend helper: ' + name);
  const nextFunction = attendancePageSource.indexOf('\nfunction ', start + 10);
  const nextExportedFunction = attendancePageSource.indexOf('\nexport default function ', start + 10);
  const boundaries = [nextFunction, nextExportedFunction].filter((index) => index !== -1);
  const end = boundaries.length ? Math.min(...boundaries) : -1;
  return attendancePageSource.slice(start, end === -1 ? attendancePageSource.length : end);
}

function extractEmployeeAttendanceFunction(name) {
  const start = employeeAttendancePageSource.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'Missing employee attendance helper: ' + name);
  const nextFunction = employeeAttendancePageSource.indexOf('\nfunction ', start + 10);
  const nextExportedFunction = employeeAttendancePageSource.indexOf('\nexport default function ', start + 10);
  const boundaries = [nextFunction, nextExportedFunction].filter((index) => index !== -1);
  const end = boundaries.length ? Math.min(...boundaries) : -1;
  return employeeAttendancePageSource.slice(start, end === -1 ? employeeAttendancePageSource.length : end);
}

function extractFunction(name) {
  const start = source.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'Missing backend function: ' + name);
  const end = source.indexOf('\nfunction ', start + 10);
  return source.slice(start, end === -1 ? source.length : end);
}

function createPolicyChecker() {
  const match = source.match(/const SIAKAD_MODULE_ACCESS = Object\.freeze\((\{[\s\S]*?\})\);/);
  assert.ok(match, 'SIAKAD_MODULE_ACCESS policy must exist');
  const normalizeRoleList = (value) => Array.isArray(value)
    ? value
    : JSON.parse(value || '[]');
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  return new Function(
    'normalizeRoleList_', 'apiError_',
    'const SIAKAD_MODULE_ACCESS = Object.freeze(' + match[1] + ');' +
      extractFunction('getSIAKADModulePolicy_') +
      '; return getSIAKADModulePolicy_;'
  )(normalizeRoleList, apiError);
}

const check = createPolicyChecker();

function createAdminQrSessionValidator() {
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  const requiredString = (value, label) => {
    const result = String(value || '').trim();
    if (!result) throw apiError('VALIDATION_ERROR', label + ' wajib diisi.');
    return result;
  };
  const parsePayload = (row) => JSON.parse(row.payloadJson || '{}');
  const nowIso = () => '2026-12-27T00:00:00.000Z';
  return new Function('apiError_', 'requiredString_', 'parseSIAKADPayload_', 'nowIso_',
    extractFunction('validateAdminPresensiQrSession_') + '; return validateAdminPresensiQrSession_;'
  )(apiError, requiredString, parsePayload, nowIso);
}


function createAdminSwitchPinExtraHarness(initial = {}) {
  const store = Object.assign({}, initial);
  let now = 1_798_500_000_000;
  const properties = {
    getProperty(key) {
      return Object.prototype.hasOwnProperty.call(store, key) ? String(store[key]) : null;
    },
    setProperty(key, value) {
      store[key] = String(value);
    },
    setProperties(values) {
      Object.keys(values).forEach((key) => { store[key] = String(values[key]); });
    },
    deleteProperty(key) {
      delete store[key];
    }
  };
  const PropertiesService = { getScriptProperties: () => properties };
  const randomHex = () => '0123456789abcdef0123456789abcdef';
  const hashPassword = (password, salt, iterations) => {
    const encoded = Array.from(String(password)).map((character) => character.charCodeAt(0).toString(16)).join('');
    return 'test-hash:' + String(salt) + ':' + String(iterations) + ':' + encoded;
  };
  const constantTimeEquals = (left, right) => String(left) === String(right);
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  class MockDate extends Date {
    static now() { return now; }
  }
  const mockConsole = { log() {} };
  const verify = new Function(
    'PropertiesService', 'apiError_', 'hashPassword_', 'constantTimeEquals_', 'Date', 'console',
    extractFunction('verifyAdminSwitchPin_') + '; return verifyAdminSwitchPin_;'
  )(PropertiesService, apiError, hashPassword, constantTimeEquals, MockDate, mockConsole);
  return {
    store,
    verify,
    setNow(value) { now = value; },
    advance(ms) { now += ms; },
    expectedHash(pin) { return hashPassword(pin, store.ADMIN_SWITCH_PIN_SALT, Number(store.ADMIN_SWITCH_PIN_ITERATIONS)); }
  };
}

function createPrintActions(rows, user) {
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  const requireRole = (actor, allowed) => {
    if (!(actor.roles || []).some((role) => allowed.includes(role))) throw apiError('FORBIDDEN', 'Role tidak diizinkan.');
  };
  const requiredString = (value, label) => {
    const result = String(value || '').trim();
    if (!result) throw apiError('VALIDATION_ERROR', label + ' wajib diisi.');
    return result;
  };
  const getRows = (name) => name === 'DataSIAKAD' ? rows : [];
  const parsePayload = (row) => JSON.parse(row.payloadJson || '{}');
  return new Function('requireRole_', 'requiredString_', 'getRows_', 'parseSIAKADPayload_', 'apiError_',
    extractFunction('getKepalaTULetterForPrint_') +
    extractFunction('getBendaharaReceiptForPrint_') +
    '; return { letter: getKepalaTULetterForPrint_, receipt: getBendaharaReceiptForPrint_ };'
  )(requireRole, requiredString, getRows, parsePayload, apiError);
}

const roles = [
  'ADMIN', 'STAF_TU', 'KEPALA_TU', 'BENDAHARA', 'KEPALA_SEKOLAH',
  'WAKASEK_HUBIN', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'KAPROG',
  'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'SISWA'
];

test('private BK counseling read is allowed only for Admin and Guru BK', () => {
  for (const role of roles) {
    const user = { roles: [role] };
    if (['ADMIN', 'GURU_BK'].includes(role)) {
      assert.doesNotThrow(() => check('bk.counseling', user, 'read'), role);
    } else {
      assert.throws(
        () => check('bk.counseling', user, 'read'),
        (error) => error && error.code === 'FORBIDDEN',
        role + ' must be denied'
      );
    }
  }
});

test('Waka Kesiswaan may read BK points but not private counseling notes', () => {
  const user = { roles: ['WAKA_KESISWAAN'] };
  assert.doesNotThrow(() => check('bk.points', user, 'read'));
  assert.throws(
    () => check('bk.counseling', user, 'read'),
    (error) => error && error.code === 'FORBIDDEN'
  );
});

test('Kepala TU may read GTK profiles but cannot write them', () => {
  const user = { roles: ['KEPALA_TU'] };
  assert.doesNotThrow(() => check('stafftu.gtkProfiles', user, 'read'));
  assert.throws(
    () => check('stafftu.gtkProfiles', user, 'write'),
    (error) => error && error.code === 'FORBIDDEN'
  );
});

test('Kepala Sekolah may read finance summary but cannot read individual payroll records', () => {
  const user = { roles: ['KEPALA_SEKOLAH'] };
  assert.doesNotThrow(() => check('bendahara.finance', user, 'read'));
  assert.throws(
    () => check('bendahara.payroll', user, 'read'),
    (error) => error && error.code === 'FORBIDDEN'
  );
  assert.throws(
    () => check('bendahara.payroll', user, 'write'),
    (error) => error && error.code === 'FORBIDDEN'
  );
});

test('multi-role accounts receive only the union of explicit module permissions', () => {
  const combined = { roles: ['GURU_MAPEL', 'KAPROG'] };
  assert.doesNotThrow(() => check('kaprog.workshopAssets', combined, 'read'));
  assert.doesNotThrow(() => check('hubin.placements', combined, 'read'));
  assert.throws(
    () => check('bk.counseling', combined, 'read'),
    (error) => error && error.code === 'FORBIDDEN'
  );
});

test('Siswa plus Wali Kelas does not gain private BK counseling access', () => {
  const combined = { roles: ['SISWA', 'WALI_KELAS'] };
  assert.doesNotThrow(() => check('siswa.pklJournal', combined, 'read'));
  assert.throws(
    () => check('bk.counseling', combined, 'read'),
    (error) => error && error.code === 'FORBIDDEN'
  );
});

test('unknown module is rejected as a bad request', () => {
  assert.throws(
    () => check('bk.secretUnknown', { roles: ['ADMIN'] }, 'read'),
    (error) => error && error.code === 'BAD_REQUEST'
  );
});

test('unknown action does not inherit read or write permission', () => {
  assert.throws(
    () => check('bk.counseling', { roles: ['ADMIN'] }, 'approve'),
    (error) => error && error.code === 'FORBIDDEN'
  );
});

function createScopedHelpers(rows) {
  const getRows = (sheet) => sheet === 'DataSIAKAD' ? rows : [];
  const parsePayload = (row) => row.payload || {};
  return {
    getTeacherScopes: new Function('getRows_', 'parseSIAKADPayload_', extractFunction('getActiveHubinTeacherScopes_') + '; return getActiveHubinTeacherScopes_;')(getRows, parsePayload),
    matchesTeacherScope: new Function(extractFunction('isHubinTeacherScopeMatch_') + '; return isHubinTeacherScopeMatch_;')(),
    ownsAttendance: new Function(extractFunction('isAttendanceRecordOwnedByUser_') + '; return isAttendanceRecordOwnedByUser_;')(),
    activePiketSessionAllowed: new Function('normalizeRoleList_', 'hasActivePiketAssignment_', extractFunction('isActiveStudentPiketSessionAllowed_') + '; return isActiveStudentPiketSessionAllowed_;')((value) => Array.isArray(value) ? value : JSON.parse(value || '[]'), () => true)
  };
}

test('Guru Mapel hanya mendapat penugasan Hubin aktif miliknya', () => {
  const rows = [
    { moduleKey: 'hubin.mentorAssignments', payload: { teacherUserId: 'T-1', username: 'guru.a', status: 'Aktif', className: 'XI-RPL', program: 'RPL' } },
    { moduleKey: 'hubin.mentorAssignments', payload: { teacherUserId: 'T-2', username: 'guru.b', status: 'Aktif', className: 'XI-TKR', program: 'TKR' } },
    { moduleKey: 'hubin.mentorAssignments', payload: { teacherUserId: 'T-2', username: 'guru.a', status: 'Aktif', className: 'X-RPL', program: 'RPL' } },
    { moduleKey: 'hubin.mentorAssignments', payload: { teacherUserId: 'T-1', username: 'guru.a', status: 'Selesai', className: 'X-TPM', program: 'TPM' } },
    { moduleKey: 'hubin.placements', payload: { teacherUserId: 'T-1', status: 'Aktif', className: 'XI-RPL', program: 'RPL' } }
  ];
  const helpers = createScopedHelpers(rows);
  assert.deepEqual(helpers.getTeacherScopes('GURU.A', 'T-1'), [
    { className: 'xi-rpl', program: 'RPL' }
  ]);
});

test('cakupan monitoring guru harus cocok kelas dan Program Keahlian', () => {
  const helpers = createScopedHelpers([]);
  const scope = [{ className: 'xi-rpl', program: 'RPL' }];
  assert.equal(helpers.matchesTeacherScope({ className: 'XI-RPL', program: 'rpl' }, scope), true);
  assert.equal(helpers.matchesTeacherScope({ className: 'X-RPL', program: 'RPL' }, scope), false);
  assert.equal(helpers.matchesTeacherScope({ className: 'XI-RPL', program: 'TKR' }, scope), false);
});


test('Guru Piket tidak dapat mengubah atau menyisipkan field payload saat menutup sesi QR', () => {
  const save = extractFunction('saveSIAKADRecord_');
  assert.match(save, /Object\.keys\(previousSession\)\.concat\(Object\.keys\(record\)\)/);
  assert.match(save, /field !== 'status' && field !== 'closedAt'/);
  assert.match(save, /changedSessionFields/);
});

test('list presensi.sessions selalu membatasi Admin ke sesi QR sekolah yang masih aktif', () => {
  const listing = extractFunction('listSIAKADRecords_');
  assert.match(listing, /roles\.indexOf\('ADMIN'\) !== -1 && access\.key === 'presensi\.sessions'/);
  assert.match(listing, /records = records\.filter\(function \(record\) \{\s*return isActiveStudentPiketSessionAllowed_\(record, user\);/);
});

test('Admin hanya dapat membuat QR sekolah Siswa/Guru dan hanya menutup sesi tanpa mengubah payload', () => {
  const validate = createAdminQrSessionValidator();
  for (const target of ['SISWA', 'GURU']) {
    const record = {
      id: 'SES-' + target, sessionId: 'SES-' + target, target, nonce: 'a'.repeat(32),
      action: 'MASUK', status: 'AKTIF', classId: 'SHOULD-STRIP', subjectId: 'SHOULD-STRIP',
      partnerName: 'SHOULD-STRIP', createdBy: 'spoofed', createdAt: 'spoofed', expiresAt: 1
    };
    validate(record, null, { userId: 'ADMIN-1' });
    assert.equal(record.target, target);
    assert.equal(record.createdBy, 'ADMIN-1');
    assert.equal(record.status, 'AKTIF');
    assert.equal(record.classId, undefined);
    assert.equal(record.subjectId, undefined);
    assert.equal(record.partnerName, undefined);
    assert.ok(record.expiresAt > Date.now());
  }

  for (const target of ['MAPEL', 'PKL', 'DINAS', 'UNKNOWN']) {
    assert.throws(() => validate({
      id: 'SES-X', sessionId: 'SES-X', target, nonce: 'b'.repeat(32),
      action: 'MASUK', status: 'AKTIF'
    }, null, { userId: 'ADMIN-1' }), (error) => error.code === 'FORBIDDEN');
  }

  const previous = {
    id: 'SES-CLOSE', sessionId: 'SES-CLOSE', target: 'SISWA', nonce: 'c'.repeat(32),
    action: 'MASUK', status: 'AKTIF', createdBy: 'TEACHER-1',
    createdAt: '2026-12-27T00:00:00.000Z', expiresAt: Date.now() + 60000
  };
  const closing = { ...previous, status: 'DITUTUP', closedAt: 'client-value' };
  validate(closing, { payloadJson: JSON.stringify(previous) }, { userId: 'ADMIN-1' });
  assert.equal(closing.status, 'DITUTUP');
  assert.equal(closing.closedAt, '2026-12-27T00:00:00.000Z');

  assert.throws(() => validate({ ...previous, target: 'MAPEL', status: 'DITUTUP' },
    { payloadJson: JSON.stringify({ ...previous, target: 'MAPEL' }) }, { userId: 'ADMIN-1' }),
    (error) => error.code === 'FORBIDDEN');
  assert.throws(() => validate({ ...previous, nonce: 'd'.repeat(32), status: 'DITUTUP' },
    { payloadJson: JSON.stringify(previous) }, { userId: 'ADMIN-1' }),
    (error) => error.code === 'FORBIDDEN');
  assert.throws(() => validate({ ...previous, status: 'AKTIF' },
    { payloadJson: JSON.stringify(previous) }, { userId: 'ADMIN-1' }),
    (error) => error.code === 'FORBIDDEN');
});

test('Waka Kurikulum hanya dapat membuat dan menutup QR sekolah Siswa/Guru', () => {
  const validate = createAdminQrSessionValidator();
  for (const target of ['SISWA', 'GURU']) {
    const record = {
      id: 'WAKA-' + target, sessionId: 'WAKA-' + target, target, nonce: 'e'.repeat(32),
      action: 'MASUK', status: 'AKTIF', classId: 'UNTRUSTED', subjectId: 'UNTRUSTED'
    };
    validate(record, null, { userId: 'WAKA-1' }, 'Waka Kurikulum');
    assert.equal(record.target, target);
    assert.equal(record.createdBy, 'WAKA-1');
    assert.equal(record.classId, undefined);
    assert.equal(record.subjectId, undefined);
  }
  for (const target of ['MAPEL', 'PKL', 'DINAS']) {
    assert.throws(() => validate({
      id: 'WAKA-X', sessionId: 'WAKA-X', target, nonce: 'f'.repeat(32),
      action: 'MASUK', status: 'AKTIF'
    }, null, { userId: 'WAKA-1' }, 'Waka Kurikulum'),
    (error) => error.code === 'FORBIDDEN');
  }
  const previous = {
    id: 'WAKA-CLOSE', sessionId: 'WAKA-CLOSE', target: 'GURU', nonce: 'a'.repeat(32),
    action: 'PULANG', status: 'AKTIF', createdBy: 'ADMIN-1',
    createdAt: '2026-12-27T00:00:00.000Z', expiresAt: Date.now() + 60000
  };
  const closing = { ...previous, status: 'DITUTUP', closedAt: 'client-value' };
  validate(closing, { payloadJson: JSON.stringify(previous) }, { userId: 'WAKA-1' }, 'Waka Kurikulum');
  assert.equal(closing.status, 'DITUTUP');
  assert.equal(closing.closedAt, '2026-12-27T00:00:00.000Z');
  assert.throws(() => validate({ ...previous, action: 'HACK', status: 'DITUTUP' },
    { payloadJson: JSON.stringify(previous) }, { userId: 'WAKA-1' }, 'Waka Kurikulum'),
    (error) => error.code === 'FORBIDDEN');
});

test('Admin hanya dapat memuat ulang sesi QR sekolah aktif untuk Siswa dan Guru/Pegawai', () => {
  const helpers = createScopedHelpers([]);
  const admin = { roles: ['ADMIN'], userId: 'A-1' };
  const active = { status: 'AKTIF', expiresAt: Date.now() + 60000, createdBy: 'A-1' };
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'SISWA' }, admin), true);
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'GURU' }, admin), true);
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'MAPEL' }, admin), false);
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'GURU', expiresAt: Date.now() - 1 }, admin), false);
  const waka = { roles: ['WAKA_KURIKULUM'], userId: 'W-1' };
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'SISWA' }, waka), true);
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'GURU' }, waka), true);
});

test('otorisasi sesi QR tetap konsisten untuk akun multi-role', () => {
  const helpers = createScopedHelpers([]);
  const active = { status: 'AKTIF', expiresAt: Date.now() + 60000, createdBy: 'G-1' };
  const adminWaka = { roles: ['ADMIN', 'WAKA_KURIKULUM'], userId: 'A-1' };
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'SISWA' }, adminWaka), true);
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'GURU' }, adminWaka), true);
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'PKL' }, adminWaka), false);

  const wakaGuru = { roles: ['WAKA_KURIKULUM', 'GURU_MAPEL'], userId: 'W-1' };
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'SISWA' }, wakaGuru), true);
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'GURU' }, wakaGuru), true);

  const piketGuru = { roles: ['GURU_MAPEL', 'KAPROG'], userId: 'G-1' };
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'SISWA' }, piketGuru), true);
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'SISWA', createdBy: 'OTHER' }, piketGuru), true);
  assert.equal(helpers.activePiketSessionAllowed({ ...active, target: 'GURU' }, piketGuru), false);
});

function createAttendancePersonResolverFixture() {
  const students = [
    { studentId: 'S-1', nis: '1001', fullName: 'Siswa Satu', classId: 'C-1', enrollmentYear: '2026' },
    { studentId: 'S-2', nis: '1002', fullName: 'Siswa Dua', classId: 'C-2', enrollmentYear: '2026' }
  ];
  const users = [
    { userId: 'U-1', username: 'pegawai1', fullName: 'Pegawai Satu', roles: JSON.stringify(['STAF_TU']) },
    { userId: 'U-2', username: 'pegawai2', fullName: 'Pegawai Dua', roles: JSON.stringify(['GURU_MAPEL']) }
  ];
  const classes = [
    { classId: 'C-1', className: 'X-RPL.1' },
    { classId: 'C-2', className: 'X-TKR.1' }
  ];
  const resolve = new Function(
    'normalizeRoleList_', 'apiError_', 'getRows_', 'getStudentRecordForAccount_', 'requiredString_', 'parseJsonArray_',
    extractFunction('getAttendancePerson_') + '; return getAttendancePerson_;'
  )(
    (value) => Array.isArray(value) ? value : JSON.parse(value || '[]'),
    (code, message) => Object.assign(new Error(message), { code }),
    (sheet) => sheet === 'Siswa' ? students : sheet === 'Kelas' ? classes : sheet === 'Users' ? users : [],
    (user) => students.find((item) => String(item.nis) === String(user.username)) || null,
    (value, label) => {
      const result = String(value || '').trim();
      if (!result) throw Object.assign(new Error(label + ' wajib diisi.'), { code: 'VALIDATION_ERROR' });
      return result;
    },
    (value) => Array.isArray(value) ? value : JSON.parse(value || '[]')
  );
  return { resolve };
}

test('QR attendance is self-only for staff and multi-role accounts while manual entry retains petugas scope', () => {
  const { resolve } = createAttendancePersonResolverFixture();
  const staff = { userId: 'U-1', username: 'pegawai1', fullName: 'Pegawai Satu', roles: ['STAF_TU'] };

  assert.throws(
    () => resolve({ personId: 'S-2' }, staff, 'SISWA', true),
    (error) => error.code === 'FORBIDDEN'
  );
  assert.throws(
    () => resolve({ personId: 'U-2' }, staff, 'GURU', true),
    (error) => error.code === 'FORBIDDEN'
  );
  assert.equal(resolve({ personId: 'U-1' }, staff, 'GURU', true).personId, 'U-1');

  // The manual path omits selfOnly and preserves the existing delegated entry.
  assert.equal(resolve({ personId: 'S-2' }, staff, 'SISWA').personId, 'S-2');

  const studentStaff = {
    userId: 'U-1', username: '1001', fullName: 'Pegawai Satu',
    roles: ['SISWA', 'STAF_TU']
  };
  assert.equal(resolve({}, studentStaff, 'SISWA', true).personId, 'S-1');
  assert.throws(
    () => resolve({ personId: 'S-2' }, studentStaff, 'SISWA', true),
    (error) => error.code === 'FORBIDDEN'
  );
});

test('QR submission explicitly resolves only the authenticated person', () => {
  assert.match(extractFunction('submitPresensiQr_'), /getAttendancePerson_\(data, user, target, true\)/);
});

test('presensi hanya terlihat oleh pemilik identitas siswa atau pegawai', () => {
  const helpers = createScopedHelpers([]);
  const owner = { username: 'siswa01', userId: 'U-1', studentId: 'S-1', nis: '1001' };
  assert.equal(helpers.ownsAttendance({ personId: 'S-1', personType: 'SISWA' }, owner), true);
  assert.equal(helpers.ownsAttendance({ personId: 'S-2', personType: 'SISWA' }, owner), false);
  assert.equal(helpers.ownsAttendance({ personId: 'U-1', personType: 'PEGAWAI' }, owner), true);
  assert.equal(helpers.ownsAttendance({ personId: 'U-2', personType: 'PEGAWAI' }, owner), false);
  assert.equal(helpers.ownsAttendance({ nis: '1001' }, owner), true);
  assert.equal(helpers.ownsAttendance({ username: 'other' }, owner), false);
});


test('Admin hanya dapat mengelola konfigurasi dan sesi QR, bukan data operasional Presensi Online', () => {
  for (const user of [{ roles: ['ADMIN'] }, { roles: ['ADMIN', 'WAKA_KURIKULUM'] }]) {
    for (const moduleKey of ['presensi.config', 'presensi.sessions']) {
      assert.doesNotThrow(() => check(moduleKey, user, 'read'), moduleKey + ' boleh dibaca untuk pengelolaan QR');
    }
    assert.doesNotThrow(() => check('presensi.config', user, 'update'));
    assert.throws(() => check('presensi.config', user, 'delete'), (error) => error && error.code === 'FORBIDDEN');
    assert.doesNotThrow(() => check('presensi.sessions', user, 'create'));
    assert.throws(() => check('presensi.sessions', user, 'delete'), (error) => error && error.code === 'FORBIDDEN');
    for (const moduleKey of ['presensi.piketAssignments', 'presensi.pklSites', 'presensi.requests', 'presensi.audit', 'presensi.records']) {
      assert.throws(
        () => check(moduleKey, user, 'read'),
        (error) => error && error.code === 'FORBIDDEN',
        moduleKey + ' harus tetap menolak Admin'
      );
    }
  }
});

test('Admin cannot issue a SIAKAD-to-Presensi SSO ticket through the authenticated API', () => {
  const dispatcherStart = source.indexOf('function dispatchAuthenticated_');
  const dispatcherEnd = source.indexOf('\nfunction ', dispatcherStart + 10);
  const dispatcher = source.slice(dispatcherStart, dispatcherEnd);
  assert.ok(dispatcher.includes("String(action || '').indexOf('auth.presensi.') === 0"));
  assert.ok(dispatcher.includes('Admin tidak menggunakan modul Presensi Online'));
});

test('Waka Kurikulum QR session listing and save use school-only validation', () => {
  const save = extractFunction('saveSIAKADRecord_');
  const listing = extractFunction('listSIAKADRecords_');
  assert.match(save, /access\.key === 'presensi\.sessions' && !isAdmin && roles\.indexOf\('WAKA_KURIKULUM'\) !== -1 && String\(record\.target \|\| ''\)\.trim\(\)\.toUpperCase\(\) !== 'MAPEL'\)\s*\{\s*validateAdminPresensiQrSession_\(record, existing, user, 'Waka Kurikulum'\);/);
  assert.match(listing, /roles\.indexOf\('WAKA_KURIKULUM'\) !== -1 && roles\.indexOf\('ADMIN'\) === -1 && access\.key === 'presensi\.sessions'/);
});

test('Admin QR session validation is enforced on save and delete is deny-by-default', () => {
  const save = extractFunction('saveSIAKADRecord_');
  const remove = extractFunction('deleteSIAKADRecord_');
  assert.match(save, /access\.key === 'presensi\.sessions' && isAdmin\)\s*\{\s*validateAdminPresensiQrSession_\(record, existing, user\);/);
  assert.match(remove, /if \(access\.key === 'presensi\.sessions'\)\s*\{\s*throw apiError_\('FORBIDDEN'/);
  assert.match(source, /'presensi\.sessions': \{[^\n]*delete: \[\] \}/);
});

test('izin create dan update dievaluasi terpisah dengan fallback kompatibilitas write', () => {
  const user = { roles: ['STAF_TU'] };
  assert.doesNotThrow(() => check('stafftu.gtkProfiles', user, 'create'));
  assert.doesNotThrow(() => check('stafftu.gtkProfiles', user, 'update'));
  assert.throws(() => check('stafftu.gtkProfiles', { roles: ['KEPALA_TU'] }, 'create'), (error) => error && error.code === 'FORBIDDEN');
  assert.throws(() => check('stafftu.gtkProfiles', { roles: ['KEPALA_TU'] }, 'update'), (error) => error && error.code === 'FORBIDDEN');
});


test('Kepala Sekolah hanya boleh melihat ringkasan payroll, bukan record payroll individual', () => {
  const user = { roles: ['KEPALA_SEKOLAH'] };
  assert.throws(
    () => check('bendahara.payroll', user, 'read'),
    (error) => error && error.code === 'FORBIDDEN'
  );
  assert.throws(
    () => check('bendahara.payroll', { roles: ['KEPALA_SEKOLAH', 'GURU_MAPEL'] }, 'read'),
    (error) => error && error.code === 'FORBIDDEN'
  );
  assert.doesNotThrow(() => check('bendahara.payroll', { roles: ['BENDAHARA'] }, 'read'));
});

test('surat hanya dapat dicetak Kepala TU dan hanya setelah status Terbit', () => {
  const rows = [{ moduleKey: 'kepalatu.workspace', recordId: 'kepalatu.workspace::SUR-1', payloadJson: JSON.stringify({ id: 'SUR-1', module: 'surat', status: 'Terbit', title: 'Surat Aktif' }) }];
  const actions = createPrintActions(rows, { roles: ['KEPALA_TU'] });
  assert.equal(actions.letter({ id: 'SUR-1' }, { roles: ['KEPALA_TU'] }).status, 'Terbit');
  assert.throws(() => actions.letter({ id: 'SUR-1' }, { roles: ['ADMIN'] }), (error) => error.code === 'FORBIDDEN');
  for (const role of roles.filter((item) => item !== 'KEPALA_TU')) {
    assert.throws(() => actions.letter({ id: 'SUR-1' }, { roles: [role] }), (error) => error.code === 'FORBIDDEN', role + ' tidak boleh mencetak surat');
  }
  const draftRows = [{ ...rows[0], payloadJson: JSON.stringify({ id: 'SUR-1', module: 'surat', status: 'Draft' }) }];
  const draftActions = createPrintActions(draftRows, { roles: ['KEPALA_TU'] });
  assert.throws(() => draftActions.letter({ id: 'SUR-1' }, { roles: ['KEPALA_TU'] }), (error) => error.code === 'FORBIDDEN');
});

test('kuitansi hanya dapat dicetak Bendahara setelah pembayaran terverifikasi dan cocok dengan tagihan', () => {
  const payloads = [
    { recordType: 'receipt', id: 'KWT-1', paymentId: 'PAY-1', billId: 'BILL-1', student: 'Siswa A', nis: '1001', amount: 50000 },
    { recordType: 'payment', id: 'PAY-1', billId: 'BILL-1', student: 'Siswa A', nis: '1001', className: 'X-RPL', item: 'SPP', amount: 50000, status: 'Terverifikasi', date: '2026-12-01', method: 'Transfer' },
    { recordType: 'bill', id: 'BILL-1', amount: 100000, paidAmount: 50000 }
  ];
  const rows = payloads.map((item) => ({ moduleKey: 'bendahara.finance', payloadJson: JSON.stringify(item) }));
  const actions = createPrintActions(rows, { roles: ['BENDAHARA'] });
  const printable = actions.receipt({ id: 'KWT-1' }, { roles: ['BENDAHARA'] });
  assert.equal(printable.paymentId, 'PAY-1');
  assert.equal(printable.amount, 50000);
  assert.throws(() => actions.receipt({ id: 'KWT-1' }, { roles: ['ADMIN'] }), (error) => error.code === 'FORBIDDEN');
  for (const role of roles.filter((item) => item !== 'BENDAHARA')) {
    assert.throws(() => actions.receipt({ id: 'KWT-1' }, { roles: [role] }), (error) => error.code === 'FORBIDDEN', role + ' tidak boleh mencetak kuitansi');
  }
  const unverifiedRows = rows.map((row, index) => index === 1
    ? { ...row, payloadJson: JSON.stringify({ ...payloads[1], status: 'Menunggu Verifikasi' }) }
    : row);
  const unverifiedActions = createPrintActions(unverifiedRows, { roles: ['BENDAHARA'] });
  assert.throws(() => unverifiedActions.receipt({ id: 'KWT-1' }, { roles: ['BENDAHARA'] }), (error) => error.code === 'FORBIDDEN');
});

test('pratinjau Guru Mapel tidak menampilkan kontrol unduh Word atau cetak rapor resmi', () => {
  const reportPrintSource = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'components', 'ReportPrint.jsx'), 'utf8');
  const teacherPageSource = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'TeacherPage.jsx'), 'utf8');
  assert.match(reportPrintSource, /allowExport\s*=\s*true/);
  assert.match(reportPrintSource, /allowExport\s*&&\s*!isTeacherPreview/);
  assert.match(teacherPageSource, /<ReportPrint reports=\{previewReports\} allowExport=\{false\} \/>/);
  assert.match(reportPrintSource, /Unduh Word \(\.docx\)/);
  assert.match(reportPrintSource, /Cetak \/ Simpan PDF/);
});


test('semua endpoint Presensi langsung berada di bawah guard Admin pada dispatcher terautentikasi', () => {
  const dispatcher = extractFunction('dispatchAuthenticated_');
  const guard = dispatcher.indexOf("String(action || '').indexOf('presensi.') === 0");
  const switchIndex = dispatcher.indexOf('switch (action)');
  assert.ok(guard >= 0 && switchIndex > guard, 'Guard prefix presensi harus dijalankan sebelum switch endpoint');
  for (const action of [
    'presensi.qr.submit',
    'presensi.manual.submit',
    'presensi.request.review',
    'presensi.selfie.upload',
    'presensi.pkl.submit'
  ]) {
    assert.ok(dispatcher.includes("case '" + action + "'"), 'Endpoint ' + action + ' harus melewati dispatcher yang sama');
  }
  const doPost = extractFunction('doPost');
  assert.match(doPost, /const user = authenticate_\(request\.token\)/);
  assert.match(doPost, /dispatchAuthenticated_\(action, request\.data \|\| \{\}, user\)/);
});


test('delete is deny-by-default and write permission does not grant deletion', () => {
  const user = { roles: ['STAF_TU'] };
  assert.doesNotThrow(() => check('stafftu.gtkProfiles', user, 'write'));
  assert.throws(
    () => check('stafftu.gtkProfiles', user, 'delete'),
    (error) => error && error.code === 'FORBIDDEN'
  );
  assert.doesNotThrow(() => check('stafftu.gtkProfiles', { roles: ['ADMIN'] }, 'delete'));
});

test('explicit delete permissions preserve only scoped workflows', () => {
  assert.doesNotThrow(() => check('stafftu.mutations', { roles: ['STAF_TU'] }, 'delete'));
  assert.doesNotThrow(() => check('stafftu.mutations', { roles: ['ADMIN'] }, 'delete'));
  assert.throws(() => check('stafftu.mutations', { roles: ['KEPALA_TU'] }, 'delete'), (error) => error && error.code === 'FORBIDDEN');
  assert.throws(() => check('presensi.requests', { roles: ['SISWA'] }, 'delete'), (error) => error && error.code === 'FORBIDDEN');
  assert.throws(() => check('siswa.pklJournal', { roles: ['SISWA'] }, 'delete'), (error) => error && error.code === 'FORBIDDEN');
  assert.throws(() => check('siswa.learningSubmissions', { roles: ['SISWA'] }, 'delete'), (error) => error && error.code === 'FORBIDDEN');
  assert.doesNotThrow(() => check('siswa.learningMaterials', { roles: ['GURU_MAPEL'] }, 'delete'));
  assert.throws(() => check('hubin.monitorings', { roles: ['WAKASEK_HUBIN'] }, 'delete'), (error) => error && error.code === 'FORBIDDEN');
  assert.doesNotThrow(() => check('hubin.monitorings', { roles: ['ADMIN'] }, 'delete'));
  assert.doesNotThrow(() => check('siswa.pklJournal', { roles: ['ADMIN'] }, 'delete'));
  assert.doesNotThrow(() => check('siswa.learningMaterials', { roles: ['ADMIN'] }, 'delete'));
  assert.doesNotThrow(() => check('siswa.learningSubmissions', { roles: ['ADMIN'] }, 'delete'));
  assert.throws(() => check('hubin.monitorings', { roles: ['GURU_MAPEL'] }, 'delete'), (error) => error && error.code === 'FORBIDDEN');
  assert.throws(() => check('siswa.pklJournal', { roles: ['WALI_KELAS'] }, 'delete'), (error) => error && error.code === 'FORBIDDEN');
});

test('endpoint hapus jadwal KBM hanya dapat dipanggil Admin dan Waka Kurikulum', () => {
  const dispatcher = extractFunction('dispatchAuthenticated_');
  assert.match(dispatcher, /case 'schedule\.delete':\s*requireRole_\(user, \['ADMIN', 'WAKA_KURIKULUM'\]\);\s*return deleteTeachingSchedule_\(data, user\);/);
  const remove = extractFunction('deleteTeachingSchedule_');
  assert.match(remove, /findById_\('JadwalKBM', scheduleId\)/);
  assert.match(remove, /deleteRecord_\('JadwalKBM', existing\._rowNumber\)/);
});

test('hapus titik lokasi mitra PKL hanya dapat dilakukan Waka Kurikulum atau Waka Hubin', () => {
  assert.doesNotThrow(() => check('presensi.pklSites', { roles: ['WAKA_KURIKULUM'] }, 'delete'));
  assert.doesNotThrow(() => check('presensi.pklSites', { roles: ['WAKASEK_HUBIN'] }, 'delete'));
  assert.throws(() => check('presensi.pklSites', { roles: ['KAPROG'] }, 'delete'), (error) => error && error.code === 'FORBIDDEN');
});

test('hapus kop surat dan aset surat hanya dapat dilakukan Admin atau Kepala TU', () => {
  assert.doesNotThrow(() => check('kepalatu.letterBranding', { roles: ['KEPALA_TU'] }, 'delete'));
  assert.doesNotThrow(() => check('kepalatu.letterBranding', { roles: ['ADMIN'] }, 'delete'));
  assert.throws(() => check('kepalatu.letterBranding', { roles: ['STAF_TU'] }, 'delete'), (error) => error && error.code === 'FORBIDDEN');
  const dispatcher = extractFunction('dispatchAuthenticated_');
  assert.match(dispatcher, /case 'kepalatu\.workspace\.letterBranding\.delete':\s*requireRole_\(user, \['ADMIN', 'KEPALA_TU'\]\);\s*return deleteKepalaTULetterBranding_\(data, user\);/);
});

test('delete endpoint evaluates delete policy before entering record deletion flow', () => {
  const fn = extractFunction('deleteSIAKADRecord_');
  assert.match(fn, /getSIAKADModulePolicy_\(data\.moduleKey, user, 'delete'\)/);
  assert.match(fn, /hanya dapat menghapus pengajuan miliknya sendiri/);
  assert.match(fn, /Akun hanya dapat menghapus catatannya sendiri/);
  assert.match(fn, /Guru hanya dapat menghapus materi miliknya sendiri/);
  assert.ok(fn.includes("'siswa.pklJournal', 'siswa.learningSubmissions'"));
  assert.ok(fn.includes("'hubin.monitorings'"));
});


test('presensi PKL dan selfie hanya dapat dilakukan sendiri oleh akun siswa kelas XII', () => {
  const helperSource = extractFunction('getSelfPklStudent_');
  const students = {
    'student-12': { studentId: 'student-12', classId: 'class-12', nis: '12001' },
    'student-11': { studentId: 'student-11', classId: 'class-11', nis: '11001' }
  };
  const resolve = new Function(
    'normalizeRoleList_', 'getStudentRecordForAccount_', 'isGradeTwelveStudent_', 'apiError_',
    helperSource + '; return getSelfPklStudent_;'
  )(
    (value) => Array.isArray(value) ? value : JSON.parse(value || '[]'),
    (user) => students[user.userId] || null,
    (person) => person.classId === 'class-12',
    (code, message) => Object.assign(new Error(message), { code })
  );

  assert.equal(resolve({}, { userId: 'student-12', roles: ['SISWA'] }).studentId, 'student-12');
  assert.equal(resolve({ personId: 'student-12' }, { userId: 'student-12', roles: ['SISWA', 'WAKA_KURIKULUM'] }).studentId, 'student-12');
  assert.throws(
    () => resolve({ personId: 'student-11' }, { userId: 'student-12', roles: ['SISWA', 'WAKA_KURIKULUM'] }),
    (error) => error && error.code === 'FORBIDDEN'
  );
  assert.throws(
    () => resolve({ personId: 'student-12' }, { userId: 'waka-1', roles: ['WAKA_KURIKULUM'] }),
    (error) => error && error.code === 'FORBIDDEN'
  );
  assert.throws(
    () => resolve({}, { userId: 'waka-1', roles: ['WAKA_KURIKULUM'] }),
    (error) => error && error.code === 'FORBIDDEN'
  );
  assert.throws(
    () => resolve({}, { userId: 'admin-1', roles: ['ADMIN', 'SISWA'] }),
    (error) => error && error.code === 'FORBIDDEN'
  );
  assert.throws(
    () => resolve({}, { userId: 'student-11', roles: ['SISWA'] }),
    (error) => error && error.code === 'FORBIDDEN'
  );
});

test('PKL selfie upload and submission dispatcher require SISWA role only', () => {
  const dispatcher = extractFunction('dispatchAuthenticated_');
  for (const action of ['presensi.selfie.upload', 'presensi.pkl.submit']) {
    const start = dispatcher.indexOf("case '" + action + "':");
    assert.notEqual(start, -1);
    const nextCase = dispatcher.indexOf("\n    case '", start + 10);
    const block = dispatcher.slice(start, nextCase === -1 ? dispatcher.length : nextCase);
    assert.match(block, /requireRole_\(user, \['SISWA'\]\)/);
    assert.doesNotMatch(block, /requireRole_\(user, \[[^\]]*(?:WAKA_KURIKULUM|ADMIN)/);
  }
  assert.match(source, /function uploadPresensiSelfie_\(data, user\) \{\s*const student = getSelfPklStudent_\(data, user\);/);
  assert.match(source, /function submitPklPresensi_\(data, user\) \{\s*const student = getSelfPklStudent_\(data, user\);/);
});

test('Guru tidak dapat mencatat monitoring PKL di luar periode penempatan siswa', () => {
  const save = extractFunction('saveSIAKADRecord_');
  const monitoringStart = save.indexOf("if (access.key === 'hubin.monitorings' &&");
  const monitoring = save.slice(monitoringStart);
  assert.match(monitoring, /getMatchingPklPlacementsForMonitoring_\(record, monitoringDate\)/);
  assert.match(monitoring, /tanggal monitoring harus sesuai satu periode penempatan PKL/);
  const matching = extractFunction('getMatchingPklPlacementsForMonitoring_');
  assert.match(matching, /isPklPlacementWithinDateRange_\(item, monitoringDate\)/);
});


function createPresensiRequestReviewPolicy() {
  return new Function(
    extractFunction('isPresensiRequestReviewAllowed_') +
    '; return isPresensiRequestReviewAllowed_;'
  )();
}

function createPresensiRequestSaveHarness(initialRows, actor, studentProfile) {
  const rows = (initialRows || []).map((row, index) => ({ ...row, _rowNumber: row._rowNumber || index + 2 }));
  let clock = 0;
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  const requiredString = (value, label, maxLength) => {
    const result = String(value || '').trim();
    if (!result) throw apiError('VALIDATION_ERROR', label + ' wajib diisi.');
    return maxLength ? result.slice(0, maxLength) : result;
  };
  const getRows = (sheet) => {
    if (sheet === 'DataSIAKAD') return rows;
    if (sheet === 'Kelas') return [{ classId: 'C-7', className: 'XII-RPL.1' }];
    return [];
  };
  const parsePayload = (row) => JSON.parse(row.payloadJson || '{}');
  const getStudent = (user) => (user.roles || []).includes('SISWA') ? studentProfile : null;
  const getOwnerScope = (user, actorRoles) => ({
    username: String(user.username || '').trim().toLowerCase(),
    userId: String(user.userId || '').trim(),
    studentId: actorRoles.includes('SISWA') ? String(studentProfile?.studentId || '') : '',
    nis: actorRoles.includes('SISWA') ? String(studentProfile?.nis || '').trim().toLowerCase() : ''
  });
  const owns = new Function(
    extractFunction('isAttendanceRecordOwnedByUser_') + '; return isAttendanceRecordOwnedByUser_;'
  )();
  const validateRequest = new Function(
    'apiError_', extractFunction('validatePresensiRequestFields_') + '; return validatePresensiRequestFields_;'
  )(apiError);
  const requestUpdateState = new Function(
    extractFunction('getPresensiRequestOwnerUpdateState_') + '; return getPresensiRequestOwnerUpdateState_;'
  )();
  const writeRecord = (sheet, rowNumber, record) => {
    assert.equal(sheet, 'DataSIAKAD');
    const index = rows.findIndex((row) => row._rowNumber === rowNumber);
    if (index < 0) throw new Error('Test write row not found: ' + rowNumber);
    rows[index] = { ...record, _rowNumber: rowNumber };
  };
  const appendRecords = (sheet, newRows) => {
    assert.equal(sheet, 'DataSIAKAD');
    newRows.forEach((row) => rows.push({ ...row, _rowNumber: rows.length + 2 }));
  };
  const noOp = () => undefined;
  const save = new Function(
    'getSIAKADModulePolicy_', 'requiredString_', 'apiError_', 'getRows_',
    'getStudentRecordForAccount_', 'validatePresensiRequestFields_', 'isGradeTwelveStudent_',
    'withWriteLock_', 'getAttendanceOwnerScope_', 'isAttendanceRecordOwnedByUser_',
    'parseSIAKADPayload_', 'writeRecord_', 'appendRecords_', 'nowIso_', 'addLog_',
    'makeId_', 'getPresensiRequestOwnerUpdateState_', 'hasUnscopedKaprogModuleAccess_',
    'parseJsonArray_', 'toBoolean_', 'normalizeRoleList_',
    'assertLearningAttachmentUpload_', 'assertStaffTuPhotoUpload_', 'findByIdCached_',
    'findUniqueEntityById_', 'findUniqueStudentByNis_', 'getMatchingPklPlacementsForMonitoring_',
    'hasActivePiketAssignment_', 'hasDuplicatePklPartnerName_', 'hasOtherActivePklPlacement_',
    'isActivePklPartnerCompany_', 'isHubinMentorAssignmentReferencedByMonitoring_',
    'isPklPartnerReferenced_', 'isPklPlacementReferencedByAttendance_',
    'isPklPlacementReferencedByMonitoring_', 'isPklSiteReferencedByAttendance_',
    'recoverPresensiCorrectionAuditFailure_', 'staffTuFindStudentDocumentArchiveRows_',
    'validateAdminPresensiQrSession_', 'validatePklSiteRecord_',
    extractFunction('saveSIAKADRecord_') + '; return saveSIAKADRecord_;'
  )(
    (moduleKey, user, permission) => {
      assert.equal(moduleKey, 'presensi.requests');
      assert.ok(['create', 'update'].includes(permission));
      return { key: moduleKey, roles: user.roles || [] };
    },
    requiredString, apiError, getRows, getStudent, validateRequest, () => true,
    (callback) => callback(), getOwnerScope, owns, parsePayload, writeRecord,
    appendRecords, () => '2026-12-28T12:00:' + String(++clock).padStart(2, '0') + '.000Z',
    noOp, () => 'generated-id', requestUpdateState, () => false,
    (value) => Array.isArray(value) ? value : JSON.parse(value || '[]'),
    (value) => Boolean(value), (value) => Array.isArray(value) ? value : JSON.parse(value || '[]'),
    noOp, noOp, () => null, () => null, () => null, () => [],
    () => false, () => false, () => false, () => false, () => false, () => false,
    () => false, () => false, noOp, () => [], noOp, noOp, noOp
  );
  return {
    rows,
    save: (record) => save({ moduleKey: 'presensi.requests', record }, actor)
  };
}

function createPresensiRequestOwnerUpdateState() {
  return new Function(
    extractFunction('getPresensiRequestOwnerUpdateState_') +
    '; return getPresensiRequestOwnerUpdateState_;'
  )();
}

test('review pengajuan siswa dibatasi pada Waka Kesiswaan atau Wali Kelas yang ditugaskan', () => {
  const allowed = createPresensiRequestReviewPolicy();
  const request = { personType: 'SISWA', type: 'Izin', classId: 'C-1', className: 'X-RPL.1' };

  assert.equal(allowed(request, ['WAKA_KESISWAAN'], [], []), true);
  assert.equal(allowed(request, ['WALI_KELAS'], ['C-1'], []), true);
  assert.equal(allowed(request, ['WALI_KELAS'], [], ['x-rpl.1']), true);
  assert.equal(allowed(request, ['WALI_KELAS'], ['C-2'], ['x-tkr.1']), false);
  assert.equal(allowed(request, ['GURU_MAPEL'], [], []), false);
  assert.equal(allowed({ ...request, personType: 'PEGAWAI' }, ['WAKA_KESISWAAN'], [], []), false);
});

test('review pengajuan pegawai hanya oleh Waka Kurikulum dan verifikasi PKL hanya oleh Hubin', () => {
  const allowed = createPresensiRequestReviewPolicy();
  const employeeRequest = { personType: 'PEGAWAI', type: 'Izin' };
  const pklRequest = { personType: 'SISWA', type: 'Verifikasi PKL' };

  assert.equal(allowed(employeeRequest, ['WAKA_KURIKULUM'], [], []), true);
  assert.equal(allowed(employeeRequest, ['WAKA_KESISWAAN'], [], []), false);
  assert.equal(allowed(employeeRequest, ['WALI_KELAS'], ['C-1'], []), false);
  assert.equal(allowed(pklRequest, ['WAKASEK_HUBIN'], [], []), true);
  assert.equal(allowed(pklRequest, ['WAKA_KURIKULUM'], [], []), false);
  assert.equal(allowed({ ...pklRequest, personType: 'PEGAWAI' }, ['WAKASEK_HUBIN'], [], []), false);
  assert.equal(allowed({ personType: 'GTK', type: 'Izin' }, ['WAKA_KURIKULUM'], [], []), false);
});

test('pengajuan yang perlu dilengkapi kembali ke antrean tanpa menghapus waktu pengajuan', () => {
  const updateState = createPresensiRequestOwnerUpdateState();
  const returned = updateState({
    status: 'Perlu Dilengkapi',
    reviewNote: 'Lampiran belum jelas',
    reviewedAt: '2026-12-27T08:00:00.000Z',
    reviewedBy: 'Petugas',
    createdAt: '2026-12-26T08:00:00.000Z'
  });

  assert.equal(returned.status, 'Menunggu Verifikasi');
  assert.equal(returned.reviewNote, '');
  assert.equal(returned.reviewedAt, '');
  assert.equal(returned.reviewedBy, '');
  assert.equal(returned.createdAt, '2026-12-26T08:00:00.000Z');
});

test('pemilik pengajuan tidak dapat mengubah identitas, status, atau metadata keputusan melalui CRUD umum', () => {
  const save = extractFunction('saveSIAKADRecord_');
  assert.match(save, /previousOwnerMatches\s*=\s*previousPersonId\s*\?\s*isAttendanceRecordOwnedByUser_\(previousRequest, ownerScope\)/);
  assert.match(save, /if \(!previousOwnerMatches\)\s*\{\s*throw apiError_\('FORBIDDEN', 'Pengajuan presensi hanya dapat diubah oleh pemilik identitas Siswa\/Pegawai yang tercatat\.'\)/);
  assert.match(save, /if \(String\(record\.status \|\| ''\) !== String\(previousRequest\.status \|\| ''\) && !isOwnerResubmission\)/);
  assert.match(save, /const protectedReviewFields = \['reviewedAt', 'reviewedBy', 'reviewNote'\]/);
  assert.match(save, /const immutableRequestFields = \['personType', 'personId', 'personName', 'nis', 'classId', 'className', 'type', 'date', 'dateFrom', 'dateTo', 'createdAt', 'createdBy'\]/);
});

test('verifikasi pengajuan menyimpan audit otomatis dan memulihkan status setelah audit gagal', () => {
  const review = extractFunction('reviewPresensiRequest_');
  assert.match(review, /const auditId = makeId_\(\)/);
  assert.match(review, /recordId: 'presensi\.audit::' \+ auditId/);
  assert.match(review, /id: auditId, action: 'Verifikasi pengajuan presensi'/);
  assert.match(review, /catch \(auditError\) \{\s*const recovery = recoverPresensiRequestReviewFailure_/);
  assert.match(review, /recovery\.status === 'persisted'/);
  assert.match(review, /recovery\.status === 'rolled_back'[\s\S]*?throw apiError_\('AUDIT_LOG_FAILED'/);
  assert.match(review, /throw apiError_\('AUDIT_ROLLBACK_FAILED'/);
  assert.doesNotMatch(review, /catch \(error\) \{ console\.warn\('Audit verifikasi pengajuan presensi gagal ditulis:/);
  const recovery = extractFunction('recoverPresensiRequestReviewFailure_');
  assert.match(recovery, /auditRows\.length === 1 && String\(auditRows\[0\]\.payloadJson \|\| ''\) === expectedPayloadJson/);
  assert.match(recovery, /deleteRecord_\('DataSIAKAD', auditRow\._rowNumber\)/);
  assert.match(recovery, /currentRequests\.length !== 1/);
});


function createPresensiRequestReviewHarness(request, reviewer, options = {}) {
  const rows = [{
    moduleKey: 'presensi.requests',
    recordId: 'presensi.requests::' + request.id,
    payloadJson: JSON.stringify(request),
    createdBy: options.requestCreatedBy || 'U-REQUEST-OWNER',
    updatedBy: options.requestCreatedBy || 'U-REQUEST-OWNER',
    createdAt: request.createdAt || '2026-12-26T08:00:00.000Z',
    updatedAt: request.submittedAt || request.createdAt || '2026-12-26T08:00:00.000Z',
    _rowNumber: 2
  }];
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  const requiredString = (value, label, maxLength) => {
    const result = String(value || '').trim();
    if (!result) throw apiError('VALIDATION_ERROR', label + ' wajib diisi.');
    return maxLength ? result.slice(0, maxLength) : result;
  };
  const parsePayload = (row) => JSON.parse(row.payloadJson || '{}');
  const normalizeRoles = (value) => Array.isArray(value) ? value : JSON.parse(value || '[]');
  const getRows = (sheet) => {
    if (sheet === 'DataSIAKAD') return rows;
    if (sheet === 'Kelas') return options.classes || [];
    return [];
  };
  const getStudent = (user) => user && (user.roles || []).includes('SISWA')
    ? (options.reviewerStudent || null)
    : null;
  const writeRecord = (sheet, rowNumber, record) => {
    assert.equal(sheet, 'DataSIAKAD');
    const index = rows.findIndex((row) => row._rowNumber === rowNumber);
    if (index < 0) throw new Error('Review test row not found.');
    rows[index] = { ...record, _rowNumber: rowNumber };
  };
  const appendRecords = (sheet, records) => {
    assert.equal(sheet, 'DataSIAKAD');
    records.forEach((record) => rows.push({ ...record, _rowNumber: rows.length + 2 }));
  };
  const allowed = new Function(
    extractFunction('isPresensiRequestReviewAllowed_') + '; return isPresensiRequestReviewAllowed_;'
  )();
  const review = new Function(
    'apiError_', 'requiredString_', 'withWriteLock_', 'getRows_', 'parseSIAKADPayload_',
    'normalizeRoleList_', 'getStudentRecordForAccount_', 'isPresensiRequestReviewAllowed_',
    'nowIso_', 'makeId_', 'writeRecord_', 'appendRecords_', 'recoverPresensiRequestReviewFailure_',
    'Utilities', 'Session', extractFunction('reviewPresensiRequest_') + '; return reviewPresensiRequest_;'
  )(
    apiError, requiredString, (callback) => callback(), getRows, parsePayload,
    normalizeRoles, getStudent, allowed, () => '2026-12-28T12:30:00.000Z',
    () => 'AUD-REVIEW-1', writeRecord, appendRecords, () => ({ status: 'rolled_back' }),
    { formatDate: () => '2026-12-28' }, { getScriptTimeZone: () => 'Asia/Jakarta' }
  );
  return {
    rows,
    review: (data) => review(data, reviewer)
  };
}

function createPresensiRequestAuditRecoveryFixture(initialRows, options) {
  const rows = initialRows.map((row, index) => ({ ...row, _rowNumber: row._rowNumber || index + 2 }));
  const writes = [];
  const deletes = [];
  const getRows = (sheet) => {
    if (options && options.failRead) throw new Error('DataSIAKAD read unavailable');
    return sheet === 'DataSIAKAD' ? rows.map((row) => ({ ...row })) : [];
  };
  const writeRecord = (sheet, rowNumber, record) => {
    if (options && options.failRestore) throw new Error('request rollback unavailable');
    const index = rows.findIndex((row) => row._rowNumber === rowNumber);
    if (index < 0) throw new Error('row missing');
    rows[index] = { ...record, _rowNumber: rowNumber };
    writes.push(rowNumber);
  };
  const deleteRecord = (sheet, rowNumber) => {
    if (options && options.failDelete) throw new Error('audit cleanup unavailable');
    const index = rows.findIndex((row) => row._rowNumber === rowNumber);
    if (index >= 0) rows.splice(index, 1);
    rows.forEach((row, index) => { row._rowNumber = index + 2; });
    deletes.push(rowNumber);
  };
  const recover = new Function('getRows_', 'writeRecord_', 'deleteRecord_',
    extractFunction('recoverPresensiRequestReviewFailure_') +
    '; return recoverPresensiRequestReviewFailure_;'
  )(getRows, writeRecord, deleteRecord);
  return { recover, rows, writes, deletes };
}

test('audit verifikasi yang sudah tersimpan tetap dianggap berhasil setelah error pasca-tulis', () => {
  const requestRow = { recordId: 'presensi.requests::Q-1', moduleKey: 'presensi.requests', payloadJson: '{"id":"Q-1","status":"Menunggu Verifikasi"}', _rowNumber: 2 };
  const auditPayload = JSON.stringify({ id: 'A-1', action: 'Verifikasi pengajuan presensi', status: 'Disetujui' });
  const fixture = createPresensiRequestAuditRecoveryFixture([
    requestRow,
    { recordId: 'presensi.audit::A-1', moduleKey: 'presensi.audit', payloadJson: auditPayload, _rowNumber: 3 }
  ]);
  const result = fixture.recover(requestRow, 'A-1', auditPayload);
  assert.equal(result.status, 'persisted');
  assert.equal(fixture.writes.length, 0);
  assert.equal(fixture.deletes.length, 0);
});

test('audit verifikasi yang tidak tersimpan membersihkan audit parsial dan memulihkan pengajuan', () => {
  const requestRow = { recordId: 'presensi.requests::Q-1', moduleKey: 'presensi.requests', payloadJson: '{"id":"Q-1","status":"Menunggu Verifikasi"}', _rowNumber: 2 };
  const auditPayload = JSON.stringify({ id: 'A-2', action: 'Verifikasi pengajuan presensi', status: 'Ditolak' });
  const missing = createPresensiRequestAuditRecoveryFixture([requestRow]);
  assert.equal(missing.recover(requestRow, 'A-2', auditPayload).status, 'rolled_back');
  assert.deepEqual(missing.writes, [2]);

  const partial = createPresensiRequestAuditRecoveryFixture([
    requestRow,
    { recordId: 'presensi.audit::A-2', moduleKey: 'presensi.audit', payloadJson: '{"partial":true}', _rowNumber: 3 }
  ]);
  assert.equal(partial.recover(requestRow, 'A-2', auditPayload).status, 'rolled_back');
  assert.deepEqual(partial.deletes, [3]);
  assert.deepEqual(partial.writes, [2]);
  assert.equal(partial.rows.some((row) => row.moduleKey === 'presensi.audit'), false);
});

test('audit verifikasi tetap melaporkan status tidak pasti jika pemeriksaan atau pemulihan gagal', () => {
  const requestRow = { recordId: 'presensi.requests::Q-1', moduleKey: 'presensi.requests', payloadJson: '{"id":"Q-1","status":"Menunggu Verifikasi"}', _rowNumber: 2 };
  const readFailure = createPresensiRequestAuditRecoveryFixture([requestRow], { failRead: true });
  const unknown = readFailure.recover(requestRow, 'A-3', '{}');
  assert.equal(unknown.status, 'unverified');
  assert.equal(unknown.requestRestored, true);

  const rollbackFailure = createPresensiRequestAuditRecoveryFixture([requestRow], { failRestore: true });
  assert.equal(rollbackFailure.recover(requestRow, 'A-4', '{}').status, 'rollback_failed');

  const cleanupFailure = createPresensiRequestAuditRecoveryFixture([
    requestRow,
    { recordId: 'presensi.audit::A-5', moduleKey: 'presensi.audit', payloadJson: '{"partial":true}', _rowNumber: 3 }
  ], { failDelete: true });
  const cleanup = cleanupFailure.recover(requestRow, 'A-5', '{}');
  assert.equal(cleanup.status, 'rollback_failed');
  assert.equal(cleanup.requestRestored, true);
});

test('verifikasi hanya menerima versi pengajuan terbaru dan status Menunggu Verifikasi', () => {
  const review = extractFunction('reviewPresensiRequest_');
  assert.match(review, /const expectedSubmittedAt = requiredString_\(data\.expectedSubmittedAt/);
  assert.match(review, /currentSubmittedAt !== expectedSubmittedAt/);
  assert.match(review, /if \(currentStatus === 'Perlu Dilengkapi'\)/);
  assert.match(review, /if \(currentStatus !== 'Menunggu Verifikasi'\)/);
  assert.match(review, /nextStatus === 'Perlu Dilengkapi' && !note\.trim\(\)/);
  assert.match(review, /return withWriteLock_\(function \(\) \{/);
});

test('pemilik hanya dapat mengubah status melalui transisi pengiriman ulang dari Perlu Dilengkapi', () => {
  const save = extractFunction('saveSIAKADRecord_');
  assert.match(save, /const isOwnerResubmission =\s*String\(previousRequest\.status \|\| ''\)\.trim\(\) === 'Perlu Dilengkapi' &&\s*String\(record\.status \|\| ''\)\.trim\(\) === 'Menunggu Verifikasi'/);
  assert.match(save, /&& !isOwnerResubmission\)\s*\{\s*throw apiError_\('FORBIDDEN'/);
  assert.match(save, /const isOwnerReturnedResubmission =\s*String\(previousRequest\.status \|\| ''\)\.trim\(\) === 'Perlu Dilengkapi' &&\s*String\(record\.status \|\| ''\)\.trim\(\) === 'Menunggu Verifikasi'/);
  assert.match(save, /if \(changedReviewMetadata && !isOwnerReturnedResubmission\)/);
  assert.match(save, /record\.status = resubmission\.status/);
});

test('pengiriman ulang pemilik mengganti versi server dan melindunginya dari payload klien', () => {
  const save = extractFunction('saveSIAKADRecord_');
  assert.match(save, /record\.submittedAt = nowIso_\(\);/);
  assert.match(save, /record\.submittedAt = record\.createdAt;/);
  assert.doesNotMatch(save, /const immutableRequestFields = \[[^\]]*'submittedAt'/);
  const ownerBranch = save.indexOf("if (access.key === 'presensi.requests' && !isAdmin)");
  const validation = save.indexOf("const immutableRequestFields =", ownerBranch);
  assert.ok(ownerBranch >= 0 && validation > ownerBranch);
  assert.match(save.slice(ownerBranch, validation), /record\.submittedAt = nowIso_\(\)/);
});

test('frontend mengirim versi pengajuan dan mencegah aksi pemeriksa ganda', () => {
  assert.match(attendanceApiSource, /presensiRequestReview: \(id, status, note, expectedSubmittedAt, token\) => apiCall\('presensi\.request\.review', \{ id, status, note, expectedSubmittedAt \}, token\)/);
  assert.match(attendancePageSource, /request\.submittedAt \|\| request\.createdAt/);
  assert.match(attendancePageSource, /const \[reviewingRequestId, setReviewingRequestId\] = useState\(''\)/);
  assert.match(attendancePageSource, /finally \{\s*setReviewingRequestId\(''\)/);
  assert.match(attendancePageSource, /Minta Dilengkapi/);
  assert.match(attendancePageSource, /<option>Perlu Dilengkapi<\/option>/);
});

test('verifikasi pengajuan menolak pemeriksaan mandiri lewat username, pembuat, atau ID subjek', () => {
  const review = extractFunction('reviewPresensiRequest_');
  assert.match(review, /sameUsername\s*=\s*Boolean\(requestUsername && reviewerUsername && requestUsername === reviewerUsername\)/);
  assert.match(review, /sameCreator\s*=\s*Boolean\(row\.createdBy && user\.userId && String\(row\.createdBy\) === String\(user\.userId\)\)/);
  assert.match(review, /samePerson\s*=\s*Boolean\(request\.personId && user\.userId && String\(request\.personId\) === String\(user\.userId\)\)/);
  assert.match(review, /if \(!allowed\) throw apiError_\('FORBIDDEN'/);
});


function createAttendanceListFixture(rows, classes) {
  const getRows = (sheet) => sheet === 'DataSIAKAD' ? rows : sheet === 'Kelas' ? classes : [];
  const policy = (moduleKey, user) => ({ key: moduleKey, roles: user.roles || [] });
  const ownerScope = (user, actorRoles) => ({
    username: String(user.username || '').toLowerCase(),
    userId: String(user.userId || ''),
    studentId: actorRoles.includes('SISWA') ? String(user.studentId || 'S-1') : '',
    nis: actorRoles.includes('SISWA') ? String(user.nis || '1001') : ''
  });
  const studentForAccount = (user) => (user.roles || []).includes('SISWA')
    ? { studentId: String(user.studentId || 'S-1'), nis: String(user.nis || '1001'), classId: 'C-1' }
    : null;
  return new Function(
    'getSIAKADModulePolicy_', 'getAttendanceOwnerScope_', 'getRows_', 'parseSIAKADPayload_',
    'hasUnscopedKaprogModuleAccess_', 'getStudentRecordForAccount_', 'isAttendanceRecordOwnedByUser_',
    'isPresensiAuditRecordVisibleToRoles_', 'isBendaharaEmployeeAttendanceRecord_', 'SIAKAD_MODULE_ACCESS',
    extractFunction('isAttendanceRecordOwnedByUser_') +
      extractFunction('isPresensiAuditRecordVisibleToRoles_') +
      extractFunction('isBendaharaEmployeeAttendanceRecord_') +
      extractFunction('listSIAKADRecords_') +
      '; return listSIAKADRecords_;'
  )(
    policy, ownerScope, getRows, (row) => JSON.parse(row.payloadJson || '{}'),
    () => false, studentForAccount, new Function(
      extractFunction('isAttendanceRecordOwnedByUser_') + '; return isAttendanceRecordOwnedByUser_;'
    )(), new Function(
      extractFunction('isPresensiAuditRecordVisibleToRoles_') + '; return isPresensiAuditRecordVisibleToRoles_;'
    )(), new Function(
      extractFunction('isBendaharaEmployeeAttendanceRecord_') + '; return isBendaharaEmployeeAttendanceRecord_;'
    )(),
    {
      'presensi.records': { read: roles },
      'presensi.requests': { read: roles },
      'presensi.audit': { read: roles }
    }
  );
}


function createSIAKADListFixture(rows, majors) {
  const policyMatch = source.match(/const SIAKAD_MODULE_ACCESS = Object\.freeze\((\{[\s\S]*?\})\);/);
  assert.ok(policyMatch, 'SIAKAD_MODULE_ACCESS policy must exist');
  const getRows = (sheet) => sheet === 'DataSIAKAD'
    ? rows
    : sheet === 'Jurusan' ? (majors || []) : [];
  const normalizeRoleList = (value) => Array.isArray(value)
    ? value
    : JSON.parse(value || '[]');
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  return new Function(
    'getRows_', 'parseSIAKADPayload_', 'parseJsonArray_', 'toBoolean_',
    'getAttendanceOwnerScope_', 'normalizeRoleList_', 'apiError_',
    'const SIAKAD_MODULE_ACCESS = Object.freeze(' + policyMatch[1] + ');' +
      extractFunction('getSIAKADModulePolicy_') +
      extractFunction('hasUnscopedKaprogModuleAccess_') +
      extractFunction('listSIAKADRecords_') +
      '; return listSIAKADRecords_;'
  )(
    getRows,
    (row) => JSON.parse(row.payloadJson || '{}'),
    (value) => {
      try {
        const parsed = JSON.parse(String(value || '[]'));
        return Array.isArray(parsed) ? parsed : [];
      } catch (error) {
        return [];
      }
    },
    (value) => value === true || String(value).toLowerCase() === 'true' || String(value) === '1',
    () => null,
    normalizeRoleList,
    apiError
  );
}



function createTeacherAssignmentValidator(assignments, classes, groups, participants) {
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  const referenceRows = { Pengampu: assignments || [], Kelas: classes || [], Mapel: [] };
  const dataRows = {
    KelompokMapelPilihan: groups || [],
    PesertaMapelPilihan: participants || []
  };
  const getReferenceRows = (sheet) => referenceRows[sheet] || [];
  const getRows = (sheet) => dataRows[sheet] || [];
  const toBoolean = (value) => value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
  const findById = new Function(
    'PRIMARY_KEYS', 'getReferenceRows_', 'apiError_',
    extractFunction('findByIdCached_') + '; return findByIdCached_;'
  )({ Kelas: 'classId', Mapel: 'subjectId' }, getReferenceRows, apiError);
  const electiveGroupById = new Function(
    'getRows_', 'toBoolean_', 'apiError_',
    extractFunction('electiveGroupById_') + '; return electiveGroupById_;'
  )(getRows, toBoolean, apiError);
  const isElectiveParticipant = new Function(
    'getRows_', 'apiError_',
    extractFunction('isElectiveParticipant_') + '; return isElectiveParticipant_;'
  )(getRows, apiError);
  return new Function(
    'getReferenceRows_', 'electiveGroupById_', 'isElectiveParticipant_',
    'findByIdCached_', 'toBoolean_', 'apiError_',
    extractFunction('requireTeacherAssignment_') + '; return requireTeacherAssignment_;'
  )(getReferenceRows, electiveGroupById, isElectiveParticipant, findById, toBoolean, apiError);
}

function createHomeroomStudentValidator(classes, students) {
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  const getReferenceRows = (sheet) => sheet === 'Kelas' ? (classes || []) : [];
  const getRows = (sheet) => sheet === 'Siswa' ? (students || []) : [];
  const toBoolean = (value) => value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
  const findStudent = (sheet, id) => {
    const matches = getRows(sheet).filter((row) => String(row.studentId) === String(id));
    if (matches.length > 1) throw apiError('DATA_INCONSISTENT', 'duplicate student');
    return matches[0] || null;
  };
  const getClasses = new Function(
    'getReferenceRows_', 'toBoolean_', 'apiError_',
    extractFunction('getHomeroomClassRecords_') + '; return getHomeroomClassRecords_;'
  )(getReferenceRows, toBoolean, apiError);
  return new Function(
    'getHomeroomClassRecords_', 'findUniqueEntityById_', 'toBoolean_', 'apiError_',
    extractFunction('requireHomeroomStudent_') + '; return requireHomeroomStudent_;'
  )(getClasses, findStudent, toBoolean, apiError);
}

function createHomeroomDashboardFixture(dataRows, classes, completeness) {
  const rowsBySheet = dataRows || {};
  return new Function(
    'getActiveTerm_', 'getHomeroomClassRecords_', 'getGradeCompleteness_',
    'getRows_', 'roundNumber_', 'toBoolean_',
    extractFunction('isHomeroomRecordForCurrentStudent_') +
      extractFunction('getHomeroomDashboard_') +
      '; return getHomeroomDashboard_;'
  )(
    () => ({ academicYear: '2026/2027', semester: 'GANJIL' }),
    (user) => (classes || []).filter((item) => String(item.homeroomTeacherId) === String(user.userId)),
    () => completeness || { classes: [], locked: false },
    (sheet) => rowsBySheet[sheet] || [],
    (value, decimals) => {
      const factor = Math.pow(10, decimals);
      return Math.round((value + Number.EPSILON) * factor) / factor;
    },
    (value) => value === true || String(value).toLowerCase() === 'true' || String(value) === '1'
  );
}

function createAttendanceListRows() {
  const records = [
    { id: 'R-STU-OWN', personType: 'SISWA', personId: 'S-1', target: 'SISWA', classId: 'C-1' },
    { id: 'R-STU-CLASS', personType: 'SISWA', personId: 'S-2', target: 'SISWA', classId: 'C-1' },
    { id: 'R-STU-OTHER', personType: 'SISWA', personId: 'S-3', target: 'SISWA', classId: 'C-2' },
    { id: 'R-PKL-OTHER', personType: 'SISWA', personId: 'S-3', target: 'PKL', classId: 'C-2' },
    { id: 'R-EMP-OTHER', personType: 'GURU', personId: 'U-2', target: 'GURU' },
    { id: 'R-DINAS-OTHER', personType: 'DINAS', personId: 'U-3', target: 'DINAS' },
    { id: 'R-EMP-OWN', personType: 'GURU', personId: 'U-1', target: 'GURU' }
  ];
  const requests = [
    { id: 'Q-STU-OWN', personType: 'SISWA', personId: 'S-1', target: 'SISWA', classId: 'C-1', type: 'Izin' },
    { id: 'Q-STU-CLASS', personType: 'SISWA', personId: 'S-2', target: 'SISWA', classId: 'C-1', type: 'Izin' },
    { id: 'Q-STU-OTHER', personType: 'SISWA', personId: 'S-3', target: 'SISWA', classId: 'C-2', type: 'Izin' },
    { id: 'Q-PKL', personType: 'SISWA', personId: 'S-3', target: 'PKL', classId: 'C-2', type: 'Verifikasi PKL' },
    { id: 'Q-EMP-OTHER', personType: 'PEGAWAI', personId: 'U-2', target: 'PEGAWAI', type: 'Izin' },
    { id: 'Q-EMP-OWN', personType: 'PEGAWAI', personId: 'U-1', target: 'PEGAWAI', type: 'Izin' }
  ];
  return {
    records: records.map((payload) => ({ moduleKey: 'presensi.records', payloadJson: JSON.stringify(payload) })),
    requests: requests.map((payload) => ({ moduleKey: 'presensi.requests', payloadJson: JSON.stringify(payload) }))
  };
}





test('data Nilai dan NilaiAsesmen hanya dapat dibaca Guru pemilik penugasan', () => {
  const assertOwned = new Function(
    'apiError_', extractFunction('assertTeacherOwnsGradeRows_') +
    '; return assertTeacherOwnsGradeRows_;'
  )((code, message) => Object.assign(new Error(message), { code }));
  const owned = [
    { studentId: 'S-1', teacherId: 'U-GURU-1' },
    { studentId: 'S-2', teacherId: 'U-GURU-1' }
  ];
  assert.equal(assertOwned(owned, 'U-GURU-1', 'nilai').length, 2);
  assert.deepEqual(assertOwned([], 'U-GURU-1', 'nilai'), []);
  for (const invalidRows of [
    [{ studentId: 'S-1', teacherId: 'U-GURU-2' }],
    [{ studentId: 'S-1', teacherId: '' }],
    [{ studentId: 'S-1' }],
    [{ studentId: 'S-1', teacherId: 'U-GURU-1' }, { studentId: 'S-2', teacherId: 'U-GURU-2' }]
  ]) {
    assert.throws(
      () => assertOwned(invalidRows, 'U-GURU-1', 'nilai'),
      (error) => error && error.code === 'DATA_INCONSISTENT'
    );
  }
  assert.throws(
    () => assertOwned(owned, '', 'nilai'),
    (error) => error && error.code === 'FORBIDDEN'
  );
});

test('daftar nilai Guru memvalidasi pemilik Nilai dan NilaiAsesmen sebelum menampilkan data', () => {
  const listing = extractFunction('getTeacherGradeList_');
  assert.match(listing, /assertTeacherOwnsGradeRows_\(assessmentRows, user\.userId, 'asesmen ASTS\/ASAS'\)/);
  assert.match(listing, /assertTeacherOwnsGradeRows_\(gradeRows, user\.userId, 'nilai'\)/);
  assert.ok(listing.indexOf('assertTeacherOwnsGradeRows_(assessmentRows') < listing.indexOf('assessmentRows.forEach'));
  assert.ok(listing.indexOf('assertTeacherOwnsGradeRows_(gradeRows') < listing.indexOf('gradeRows.forEach'));
});

test('sumber nilai Formatif TP dan pratinjau rapor Guru juga memeriksa guru pemilik', () => {
  const formative = extractFunction('getStudentTpFormativeScores_');
  const report = extractFunction('buildStudentReport_');
  assert.match(formative, /assertTeacherOwnsGradeRows_\(grades, assignment\.teacherId, 'nilai Formatif'\)/);
  assert.match(report, /assertTeacherOwnsGradeRows_\(allStudentTermGrades, teacherPreviewOptions\.teacherId, 'nilai pratinjau rapor'\)/);
});

test('Guru Mapel hanya dapat memakai penugasan milik sendiri untuk kelas, mapel, dan semester yang tepat', () => {
  const assignments = [{
    assignmentId: 'A-1', teacherId: 'U-GURU-1', classId: 'C-1', subjectId: 'M-1',
    academicYear: '2026/2027', semester: 'GANJIL'
  }];
  const classes = [{ classId: 'C-1', isActive: true }];
  const requireAssignment = createTeacherAssignmentValidator(assignments, classes, [], []);
  const term = { academicYear: '2026/2027', semester: 'GANJIL' };
  const teacher = { userId: 'U-GURU-1', roles: ['GURU_MAPEL'] };
  assert.equal(requireAssignment(teacher, 'C-1', 'M-1', term).assignmentId, 'A-1');
  for (const request of [
    [{ userId: 'U-GURU-2', roles: ['GURU_MAPEL'] }, 'C-1', 'M-1', term],
    [teacher, 'C-2', 'M-1', term],
    [teacher, 'C-1', 'M-2', term],
    [teacher, 'C-1', 'M-1', { academicYear: '2025/2026', semester: 'GANJIL' }],
    [teacher, 'C-1', 'M-1', { academicYear: '2026/2027', semester: 'GENAP' }]
  ]) {
    assert.throws(
      () => requireAssignment(request[0], request[1], request[2], request[3]),
      (error) => error && error.code === 'FORBIDDEN'
    );
  }
});

test('Guru Mapel menolak kelas tidak aktif dan penugasan ganda yang ambigu', () => {
  const assignment = {
    assignmentId: 'A-1', teacherId: 'U-GURU-1', classId: 'C-1', subjectId: 'M-1',
    academicYear: '2026/2027', semester: 'GANJIL'
  };
  const term = { academicYear: '2026/2027', semester: 'GANJIL' };
  const teacher = { userId: 'U-GURU-1' };
  const inactive = createTeacherAssignmentValidator([assignment], [{ classId: 'C-1', isActive: false }], [], []);
  assert.throws(
    () => inactive(teacher, 'C-1', 'M-1', term),
    (error) => error && error.code === 'FORBIDDEN'
  );
  const duplicate = createTeacherAssignmentValidator(
    [assignment, { ...assignment, assignmentId: 'A-2' }],
    [{ classId: 'C-1', isActive: true }], [], []
  );
  assert.throws(
    () => duplicate(teacher, 'C-1', 'M-1', term),
    (error) => error && error.code === 'DATA_INCONSISTENT'
  );
});

test('penugasan Guru Mapel kelompok pilihan hanya berlaku untuk peserta kelompok yang benar', () => {
  const assignment = {
    assignmentId: 'A-ELECTIVE', teacherId: 'U-GURU-1', classId: 'G-1', subjectId: 'M-PILIHAN',
    academicYear: '2026/2027', semester: 'GANJIL'
  };
  const group = {
    groupId: 'G-1', teacherId: 'U-GURU-1', subjectId: 'M-PILIHAN',
    academicYear: '2026/2027', semester: 'GANJIL', isActive: true
  };
  const requireAssignment = createTeacherAssignmentValidator(
    [assignment], [], [group],
    [{ groupId: 'G-1', studentId: 'S-PESERTA' }]
  );
  const term = { academicYear: '2026/2027', semester: 'GANJIL' };
  const teacher = { userId: 'U-GURU-1' };
  assert.equal(
    requireAssignment(teacher, 'G-1', 'M-PILIHAN', term, 'S-PESERTA').assignmentId,
    'A-ELECTIVE'
  );
  assert.throws(
    () => requireAssignment(teacher, 'G-1', 'M-PILIHAN', term, 'S-BUKAN-PESERTA'),
    (error) => error && error.code === 'FORBIDDEN'
  );
});

test('Wali Kelas hanya dapat membuka siswa aktif dari kelas yang ditugaskan kepadanya', () => {
  const classes = [
    { classId: 'C-1', homeroomTeacherId: 'U-WALI-1', isActive: true },
    { classId: 'C-2', homeroomTeacherId: 'U-WALI-1', isActive: true },
    { classId: 'C-3', homeroomTeacherId: 'U-WALI-2', isActive: true },
    { classId: 'C-4', homeroomTeacherId: 'U-WALI-1', isActive: false }
  ];
  const students = [
    { studentId: 'S-1', classId: 'C-1', isActive: true },
    { studentId: 'S-2', classId: 'C-2', isActive: true },
    { studentId: 'S-3', classId: 'C-3', isActive: true },
    { studentId: 'S-4', classId: 'C-1', isActive: false }
  ];
  const requireStudent = createHomeroomStudentValidator(classes, students);
  const wali = { userId: 'U-WALI-1', roles: ['WALI_KELAS', 'GURU_MAPEL'] };
  assert.equal(requireStudent(wali, 'S-1', 'C-1').student.studentId, 'S-1');
  assert.equal(requireStudent(wali, 'S-2', 'C-2').student.studentId, 'S-2');
  for (const [studentId, classId] of [
    ['S-3', 'C-3'],
    ['S-1', 'C-3'],
    ['S-4', 'C-1'],
    ['S-2', 'C-1']
  ]) {
    assert.throws(
      () => requireStudent(wali, studentId, classId),
      (error) => error && error.code === 'FORBIDDEN'
    );
  }
});

test('tambahan role Guru Mapel tidak memperluas daftar kelas binaan Wali Kelas', () => {
  const classes = [
    { classId: 'C-1', homeroomTeacherId: 'U-WALI-1', isActive: true },
    { classId: 'C-2', homeroomTeacherId: 'U-WALI-2', isActive: true }
  ];
  const students = [
    { studentId: 'S-1', classId: 'C-1', isActive: true },
    { studentId: 'S-2', classId: 'C-2', isActive: true }
  ];
  const requireStudent = createHomeroomStudentValidator(classes, students);
  assert.throws(
    () => requireStudent({ userId: 'U-WALI-1', roles: ['WALI_KELAS', 'GURU_MAPEL'] }, 'S-2', 'C-2'),
    (error) => error && error.code === 'FORBIDDEN'
  );
});

test('Ringkasan Wali Kelas hanya menghitung catatan yang classId-nya cocok dengan kelas siswa saat ini', () => {
  const rows = {
    Siswa: [
      { studentId: 'S-MOVE', fullName: 'Siswa Pindah', classId: 'C-2', isActive: true },
      { studentId: 'S-CURRENT', fullName: 'Siswa Tetap', classId: 'C-2', isActive: true },
      { studentId: 'S-OTHER-CLASS', fullName: 'Siswa Kelas Lain', classId: 'C-3', isActive: true }
    ],
    Nilai: [
      { studentId: 'S-MOVE', classId: 'C-1', academicYear: '2026/2027', semester: 'GANJIL', status: 'FINAL', finalScore: 100 },
      { studentId: 'S-MOVE', classId: 'C-2', academicYear: '2026/2027', semester: 'GANJIL', status: 'FINAL', finalScore: 80 },
      { studentId: 'S-CURRENT', classId: 'C-2', academicYear: '2026/2027', semester: 'GANJIL', status: 'FINAL', finalScore: 60 },
      { studentId: 'S-OTHER-CLASS', classId: 'C-3', academicYear: '2026/2027', semester: 'GANJIL', status: 'FINAL', finalScore: 100 }
    ],
    Absensi: [
      { studentId: 'S-MOVE', classId: 'C-1', academicYear: '2026/2027', semester: 'GANJIL', alphaDays: 9 },
      { studentId: 'S-MOVE', classId: 'C-2', academicYear: '2026/2027', semester: 'GANJIL', sakitDays: 2, alphaDays: 1 },
      { studentId: 'S-CURRENT', classId: 'C-2', academicYear: '2026/2027', semester: 'GANJIL', izinDays: 3, alphaDays: 0 },
      { studentId: 'S-OTHER-CLASS', classId: 'C-3', academicYear: '2026/2027', semester: 'GANJIL', alphaDays: 7 }
    ],
    Ekskul: [
      { studentId: 'S-MOVE', classId: 'C-1', academicYear: '2026/2027', semester: 'GANJIL' },
      { studentId: 'S-MOVE', classId: 'C-2', academicYear: '2026/2027', semester: 'GANJIL' },
      { studentId: 'S-CURRENT', classId: 'C-2', academicYear: '2026/2027', semester: 'GANJIL' },
      { studentId: 'S-OTHER-CLASS', classId: 'C-3', academicYear: '2026/2027', semester: 'GANJIL' }
    ],
    P5: [
      { studentId: 'S-MOVE', classId: 'C-1', academicYear: '2026/2027', semester: 'GANJIL', achievementLevel: 'Sangat Baik', dimension: '{"finalScore":100}' },
      { studentId: 'S-MOVE', classId: 'C-2', academicYear: '2026/2027', semester: 'GANJIL', achievementLevel: 'Baik', dimension: '{"finalScore":80}' },
      { studentId: 'S-CURRENT', classId: 'C-2', academicYear: '2026/2027', semester: 'GANJIL', achievementLevel: 'Sangat Baik', dimension: '{"finalScore":90}' },
      { studentId: 'S-OTHER-CLASS', classId: 'C-3', academicYear: '2026/2027', semester: 'GANJIL', achievementLevel: 'Sangat Baik', dimension: '{"finalScore":100}' }
    ]
  };
  const completeness = {
    locked: false,
    classes: [{
      classId: 'C-2', className: 'XI-RPL.1',
      expected: 4, finalized: 2, drafts: 0, missing: 2,
      subjectCount: 2, completionPercent: 50
    }]
  };
  const classes = [
    { classId: 'C-2', className: 'XI-RPL.1', isActive: true, homeroomTeacherId: 'U-WALI' },
    { classId: 'C-3', className: 'XI-TKR.1', isActive: true, homeroomTeacherId: 'U-OTHER' }
  ];
  const dashboard = createHomeroomDashboardFixture(rows, classes, completeness);
  const result = dashboard({}, { userId: 'U-WALI', roles: ['WALI_KELAS', 'GURU_MAPEL'] });

  assert.equal(result.summary.studentCount, 2);
  assert.equal(result.summary.finalGradeCount, 2);
  assert.equal(result.summary.averageFinalScore, 70);
  assert.equal(result.summary.highestFinalScore, 80);
  assert.equal(result.summary.lowestFinalScore, 60);
  assert.equal(result.attendance.sakitDays, 2);
  assert.equal(result.attendance.izinDays, 3);
  assert.equal(result.attendance.alphaDays, 1);
  assert.equal(result.summary.extracurricularCount, 2);
  assert.equal(result.summary.kokurikulerCount, 2);
  assert.equal(result.summary.kokurikulerAverage, 85);
  assert.equal(result.classes.length, 1);
  assert.equal(result.classes[0].average, 70);
  assert.equal(result.classes[0].highest, 80);
  assert.equal(result.classes[0].lowest, 60);
});

test('filter kelas Wali Kelas menolak catatan siswa yang belum memiliki classId cocok', () => {
  const filter = new Function(
    extractFunction('isHomeroomRecordForCurrentStudent_') +
    '; return isHomeroomRecordForCurrentStudent_;'
  )();
  const students = { 'S-1': { studentId: 'S-1', classId: 'C-2' } };
  assert.equal(filter({ studentId: 'S-1', classId: 'C-2' }, students), true);
  assert.equal(filter({ studentId: 'S-1', classId: 'C-1' }, students), false);
  assert.equal(filter({ studentId: 'S-1', classId: '' }, students), false);
  assert.equal(filter({ studentId: 'S-2', classId: 'C-2' }, students), false);
});

test('daftar modul Kaprog dibatasi pada semua Program Keahlian aktif yang ditetapkan Admin', () => {
  const programs = [
    { jurusanId: 'J-RPL', code: 'RPL', isActive: true },
    { jurusanId: 'J-TKR', code: 'TKR', isActive: true },
    { jurusanId: 'J-TPM', code: 'TPM', isActive: true },
    { jurusanId: 'J-OLD', code: 'OLD', isActive: false }
  ];
  const rows = ['RPL', 'TKR', 'TPM', 'OLD', '', 'UNKNOWN'].map((program) => ({
    moduleKey: 'kaprog.workshopAssets',
    recordId: 'kaprog.workshopAssets::' + (program || 'NO-PROGRAM'),
    payloadJson: JSON.stringify({ id: program || 'NO-PROGRAM', program })
  }));
  const list = createSIAKADListFixture(rows, programs);
  const kaprog = {
    userId: 'U-KAPROG',
    roles: ['KAPROG'],
    jurusanIds: JSON.stringify(['J-RPL', 'J-TKR'])
  };
  assert.deepEqual(
    list({ moduleKey: 'kaprog.workshopAssets' }, kaprog).records.map((item) => item.program).sort(),
    ['RPL', 'TKR']
  );
  assert.deepEqual(
    list({ moduleKey: 'kaprog.workshopAssets' }, { ...kaprog, jurusanIds: '[]' }).records,
    []
  );
});


test('Kaprog create dan update tetap memeriksa program baru serta program asli yang sedang diubah', () => {
  const save = extractFunction('saveSIAKADRecord_');
  assert.match(save, /const kaprogWritableModules = \['hubin\.placements', 'hubin\.proposals'\]/);
  assert.match(save, /allowedCodes\.indexOf\(String\(record\.program \|\| ''\)\.trim\(\)\.toUpperCase\(\)\) === -1/);
  assert.match(save, /const previousProgram = String\(parseSIAKADPayload_\(existing\)\.program \|\| ''\)\.trim\(\)\.toUpperCase\(\)/);
  assert.match(save, /allowedCodes\.indexOf\(previousProgram\) === -1/);
  for (const moduleKey of [
    'kaprog.workshopAssets', 'kaprog.procurements', 'kaprog.sops',
    'kaprog.maintenance', 'kaprog.orders', 'hubin.placements', 'hubin.proposals'
  ]) {
    assert.throws(
      () => check(moduleKey, { roles: ['KAPROG'] }, 'delete'),
      (error) => error && error.code === 'FORBIDDEN',
      moduleKey + ' tidak memberikan hak hapus kepada Kaprog'
    );
  }
});

test('kombinasi role Guru Mapel tidak memperlebar cakupan Kaprog ke jurusan lain', () => {
  const majors = [
    { jurusanId: 'J-RPL', code: 'RPL', isActive: true },
    { jurusanId: 'J-TKR', code: 'TKR', isActive: true }
  ];
  const rows = ['RPL', 'TKR'].map((program) => ({
    moduleKey: 'hubin.placements',
    recordId: 'hubin.placements::' + program,
    payloadJson: JSON.stringify({ id: program, program })
  }));
  const list = createSIAKADListFixture(rows, majors);
  const user = {
    userId: 'U-MULTI',
    roles: ['KAPROG', 'GURU_MAPEL'],
    jurusanIds: JSON.stringify(['J-RPL'])
  };
  assert.deepEqual(
    list({ moduleKey: 'hubin.placements' }, user).records.map((item) => item.program),
    ['RPL']
  );
});

test('akses lintas program Kaprog hanya terbuka saat role tambahan memang berhak pada modul yang sama', () => {
  const majors = [
    { jurusanId: 'J-RPL', code: 'RPL', isActive: true },
    { jurusanId: 'J-TKR', code: 'TKR', isActive: true }
  ];
  const rows = ['RPL', 'TKR'].map((program) => ({
    moduleKey: 'hubin.placements',
    recordId: 'hubin.placements::' + program,
    payloadJson: JSON.stringify({ id: program, program })
  }));
  const list = createSIAKADListFixture(rows, majors);
  const user = {
    userId: 'U-HUBIN-KAPROG',
    roles: ['KAPROG', 'WAKASEK_HUBIN'],
    jurusanIds: JSON.stringify(['J-RPL'])
  };
  assert.deepEqual(
    list({ moduleKey: 'hubin.placements' }, user).records.map((item) => item.program).sort(),
    ['RPL', 'TKR']
  );
});

test('Waka Kesiswaan multi-role tetap tidak dapat membaca data bimbingan dan konseling pribadi', () => {
  const rows = ['bk.guidance', 'bk.counseling', 'bk.points', 'bk.warnings'].map((moduleKey) => ({
    moduleKey,
    recordId: moduleKey + '::S-1',
    payloadJson: JSON.stringify({ id: 'S-1', studentId: 'S-1', note: 'Catatan siswa' })
  }));
  const list = createSIAKADListFixture(rows, []);
  const user = { userId: 'U-WAKA', roles: ['WAKA_KESISWAAN', 'SISWA'], username: '1001' };
  for (const moduleKey of ['bk.guidance', 'bk.counseling']) {
    assert.throws(
      () => list({ moduleKey }, user),
      (error) => error && error.code === 'FORBIDDEN',
      moduleKey + ' harus tetap privat meski akun memiliki role siswa'
    );
  }
  for (const moduleKey of ['bk.points', 'bk.warnings']) {
    assert.deepEqual(list({ moduleKey }, user).records.map((item) => item.id), ['S-1']);
  }
});

test('hak Guru BK untuk konseling tidak ikut diberikan kepada Guru Mapel atau Waka Kesiswaan', () => {
  const list = createSIAKADListFixture([{
    moduleKey: 'bk.counseling',
    recordId: 'bk.counseling::COUNSEL-1',
    payloadJson: JSON.stringify({ id: 'COUNSEL-1', studentId: 'S-8', note: 'Rahasia konseling' })
  }], []);
  const guruBk = { userId: 'U-BK', roles: ['GURU_BK'] };
  assert.deepEqual(list({ moduleKey: 'bk.counseling' }, guruBk).records.map((item) => item.id), ['COUNSEL-1']);
  for (const roles of [
    ['GURU_MAPEL'],
    ['WAKA_KESISWAAN'],
    ['GURU_MAPEL', 'WAKA_KESISWAAN'],
    ['SISWA', 'WAKA_KESISWAAN']
  ]) {
    assert.throws(
      () => list({ moduleKey: 'bk.counseling' }, { userId: 'U-NOT-BK', roles, username: '1001' }),
      (error) => error && error.code === 'FORBIDDEN',
      roles.join('+') + ' tidak boleh membaca catatan konseling'
    );
  }
});

test('Waka Kesiswaan mendapat akses poin dan peringatan, tetapi tidak modul bimbingan atau konseling', () => {
  for (const moduleKey of ['bk.guidance', 'bk.counseling']) {
    assert.throws(
      () => check(moduleKey, { roles: ['WAKA_KESISWAAN'] }, 'read'),
      (error) => error && error.code === 'FORBIDDEN'
    );
  }
  for (const moduleKey of ['bk.points', 'bk.warnings']) {
    assert.doesNotThrow(() => check(moduleKey, { roles: ['WAKA_KESISWAAN'] }, 'read'));
    assert.doesNotThrow(() => check(moduleKey, { roles: ['WAKA_KESISWAAN'] }, 'write'));
  }
});

test('list riwayat presensi siswa hanya menampilkan identitas miliknya sendiri', () => {
  const rows = createAttendanceListRows();
  const list = createAttendanceListFixture(rows.records.concat(rows.requests), []);
  const user = { userId: 'S-1-USER', username: '1001', studentId: 'S-1', roles: ['SISWA'] };

  const attendance = list({ moduleKey: 'presensi.records' }, user).records.map((item) => item.id);
  const requests = list({ moduleKey: 'presensi.requests' }, user).records.map((item) => item.id);

  assert.deepEqual(attendance, ['R-STU-OWN']);
  assert.deepEqual(requests, ['Q-STU-OWN']);
});

test('Wali Kelas hanya melihat catatan dan pengajuan siswa pada kelas binaannya serta miliknya sendiri', () => {
  const rows = createAttendanceListRows();
  const classes = [{ classId: 'C-1', className: 'X-RPL.1', homeroomTeacherId: 'U-1' }];
  const list = createAttendanceListFixture(rows.records.concat(rows.requests), classes);
  const user = { userId: 'U-1', username: 'wali', roles: ['WALI_KELAS'] };

  assert.deepEqual(
    list({ moduleKey: 'presensi.records' }, user).records.map((item) => item.id).sort(),
    ['R-EMP-OWN', 'R-STU-CLASS', 'R-STU-OWN'].sort()
  );
  assert.deepEqual(
    list({ moduleKey: 'presensi.requests' }, user).records.map((item) => item.id).sort(),
    ['Q-EMP-OWN', 'Q-STU-CLASS', 'Q-STU-OWN'].sort()
  );
});

test('akun multi-role Siswa dan Wali Kelas hanya melihat presensi sendiri serta kelas binaannya', () => {
  const rows = createAttendanceListRows();
  const classes = [{ classId: 'C-1', className: 'X-RPL.1', homeroomTeacherId: 'U-1' }];
  const list = createAttendanceListFixture(rows.records.concat(rows.requests), classes);
  const user = {
    userId: 'U-1', username: 'multi', studentId: 'S-1', nis: '1001',
    roles: ['SISWA', 'WALI_KELAS']
  };

  assert.deepEqual(
    list({ moduleKey: 'presensi.records' }, user).records.map((item) => item.id).sort(),
    ['R-EMP-OWN', 'R-STU-CLASS', 'R-STU-OWN'].sort()
  );
  assert.deepEqual(
    list({ moduleKey: 'presensi.requests' }, user).records.map((item) => item.id).sort(),
    ['Q-EMP-OWN', 'Q-STU-CLASS', 'Q-STU-OWN'].sort()
  );
});

test('akun multi-role Siswa dan Kaprog tidak memperluas riwayat presensi di luar identitas sendiri', () => {
  const rows = createAttendanceListRows();
  const list = createAttendanceListFixture(rows.records.concat(rows.requests), []);
  const user = {
    userId: 'U-KAPROG-SISWA', username: 'multi', studentId: 'S-1', nis: '1001',
    roles: ['SISWA', 'KAPROG']
  };
  assert.deepEqual(
    list({ moduleKey: 'presensi.records' }, user).records.map((item) => item.id),
    ['R-STU-OWN']
  );
  assert.deepEqual(
    list({ moduleKey: 'presensi.requests' }, user).records.map((item) => item.id),
    ['Q-STU-OWN']
  );
});

test('akun multi-role Siswa dan Waka Kesiswaan mendapat cakupan siswa tanpa membuka presensi pegawai', () => {
  const rows = createAttendanceListRows();
  const list = createAttendanceListFixture(rows.records.concat(rows.requests), []);
  const user = {
    userId: 'U-WAKA-SISWA', username: 'multi', studentId: 'S-1', nis: '1001',
    roles: ['SISWA', 'WAKA_KESISWAAN']
  };
  assert.deepEqual(
    list({ moduleKey: 'presensi.records' }, user).records.map((item) => item.id).sort(),
    ['R-STU-OWN', 'R-STU-CLASS', 'R-STU-OTHER', 'R-PKL-OTHER'].sort()
  );
  assert.deepEqual(
    list({ moduleKey: 'presensi.requests' }, user).records.map((item) => item.id).sort(),
    ['Q-STU-OWN', 'Q-STU-CLASS', 'Q-STU-OTHER'].sort()
  );
});

test('Waka Kesiswaan melihat kehadiran siswa dan PKL, sedangkan Hubin hanya lingkup PKL', () => {
  const rows = createAttendanceListRows();
  const list = createAttendanceListFixture(rows.records.concat(rows.requests), []);
  const studentAffairs = { userId: 'U-4', username: 'kesiswaan', roles: ['WAKA_KESISWAAN'] };
  const hubin = { userId: 'U-5', username: 'hubin', roles: ['WAKASEK_HUBIN'] };

  assert.deepEqual(
    list({ moduleKey: 'presensi.records' }, studentAffairs).records.map((item) => item.id).sort(),
    ['R-STU-CLASS', 'R-STU-OTHER', 'R-STU-OWN', 'R-PKL-OTHER'].sort()
  );
  assert.deepEqual(
    list({ moduleKey: 'presensi.requests' }, studentAffairs).records.map((item) => item.id).sort(),
    ['Q-STU-CLASS', 'Q-STU-OTHER', 'Q-STU-OWN'].sort()
  );
  assert.deepEqual(list({ moduleKey: 'presensi.records' }, hubin).records.map((item) => item.id), ['R-PKL-OTHER']);
  assert.deepEqual(list({ moduleKey: 'presensi.requests' }, hubin).records.map((item) => item.id), ['Q-PKL']);
});

test('Bendahara hanya melihat presensi pegawai pada catatan kehadiran dan pengajuannya sendiri', () => {
  const rows = createAttendanceListRows();
  const list = createAttendanceListFixture(rows.records.concat(rows.requests), []);
  const user = { userId: 'U-1', username: 'bendahara', roles: ['BENDAHARA'] };

  assert.deepEqual(
    list({ moduleKey: 'presensi.records' }, user).records.map((item) => item.id).sort(),
    ['R-EMP-OTHER', 'R-DINAS-OTHER', 'R-EMP-OWN'].sort()
  );
  assert.deepEqual(
    list({ moduleKey: 'presensi.requests' }, user).records.map((item) => item.id),
    ['Q-EMP-OWN']
  );
});

test('Bendahara hanya menerima catatan kehadiran dengan identitas pegawai yang konsisten', () => {
  const isEmployee = new Function(
    extractFunction('isBendaharaEmployeeAttendanceRecord_') + '; return isBendaharaEmployeeAttendanceRecord_;'
  )();
  assert.equal(isEmployee({ personType: 'GURU', target: 'GURU' }), true);
  assert.equal(isEmployee({ personType: 'DINAS', target: 'DINAS' }), true);
  assert.equal(isEmployee({ personType: 'PEGAWAI', target: '' }), true);
  assert.equal(isEmployee({ personType: '', target: 'GURU' }), true, 'legacy pegawai eksplisit tetap terbaca');
  assert.equal(isEmployee({ personType: 'SISWA', target: 'DINAS' }), false);
  assert.equal(isEmployee({ personType: 'MYSTERY', target: 'GURU' }), false);
  assert.equal(isEmployee({ personType: '', target: 'SISWA' }), false);
  assert.equal(isEmployee({ personType: 'SISWA', target: 'SISWA' }), false);
});

test('gabungan Bendahara dan Wali Kelas menggabungkan cakupan pegawai dan kelas binaan tanpa lintas kelas', () => {
  const rows = createAttendanceListRows();
  const extraRecords = [
    { id: 'R-EMP-LEGACY', personType: '', target: 'GURU' },
    { id: 'R-EMP-MISMATCH', personType: 'SISWA', target: 'DINAS' },
    { id: 'R-EMP-UNKNOWN', personType: 'MYSTERY', target: 'GURU' }
  ].map((record) => ({
    moduleKey: 'presensi.records',
    recordId: 'presensi.records::' + record.id,
    payloadJson: JSON.stringify(record)
  }));
  const list = createAttendanceListFixture(rows.records.concat(extraRecords, rows.requests), [
    { classId: 'C-1', className: 'X-RPL.1', homeroomTeacherId: 'U-1' }
  ]);
  const combined = { userId: 'U-1', username: 'wali-bendahara', roles: ['BENDAHARA', 'WALI_KELAS'] };

  assert.deepEqual(
    list({ moduleKey: 'presensi.records' }, combined).records.map((item) => item.id).sort(),
    ['R-EMP-OTHER', 'R-DINAS-OTHER', 'R-EMP-OWN', 'R-EMP-LEGACY', 'R-STU-OWN', 'R-STU-CLASS'].sort()
  );
  assert.deepEqual(
    list({ moduleKey: 'presensi.requests' }, combined).records.map((item) => item.id).sort(),
    ['Q-EMP-OWN', 'Q-STU-OWN', 'Q-STU-CLASS'].sort()
  );
});

test('Waka Kurikulum dan role administrasi mendapat cakupan baca sesuai kebijakan, tidak bercampur dengan scope siswa', () => {
  const rows = createAttendanceListRows();
  const list = createAttendanceListFixture(rows.records.concat(rows.requests), []);
  const curriculum = { userId: 'U-1', username: 'waka', roles: ['WAKA_KURIKULUM'] };
  const combinedStudent = { userId: 'S-1-USER', username: '1001', studentId: 'S-1', roles: ['SISWA', 'WAKA_KURIKULUM'] };
  const staffTu = { userId: 'U-9', username: 'tu', roles: ['STAF_TU'] };

  assert.deepEqual(
    list({ moduleKey: 'presensi.records' }, curriculum).records.map((item) => item.id).sort(),
    ['R-EMP-OTHER', 'R-DINAS-OTHER', 'R-EMP-OWN'].sort()
  );
  assert.deepEqual(
    list({ moduleKey: 'presensi.records' }, combinedStudent).records.map((item) => item.id).sort(),
    ['R-EMP-OTHER', 'R-DINAS-OTHER', 'R-EMP-OWN', 'R-STU-OWN'].sort()
  );
  assert.equal(list({ moduleKey: 'presensi.records' }, staffTu).records.length, rows.records.length);
});


test('Kepala TU dan Kepala Sekolah memperoleh cakupan baca monitoring tanpa hak verifikasi otomatis', () => {
  const rows = createAttendanceListRows();
  const list = createAttendanceListFixture(rows.records.concat(rows.requests), []);
  const headTu = { userId: 'U-TU', username: 'kepalatu', roles: ['KEPALA_TU'] };
  const headTuStudent = {
    userId: 'U-TU', username: 'kepalatu', studentId: 'S-1', nis: '1001',
    roles: ['KEPALA_TU', 'SISWA']
  };
  const principal = { userId: 'U-PRINCIPAL', username: 'kepsek', roles: ['KEPALA_SEKOLAH'] };
  const staffTu = { userId: 'U-STAFF', username: 'staf', roles: ['STAF_TU'] };
  const allRecordIds = rows.records.map((row) => JSON.parse(row.payloadJson).id).sort();
  const allRequestIds = rows.requests.map((row) => JSON.parse(row.payloadJson).id).sort();

  for (const user of [headTu, headTuStudent, principal, staffTu]) {
    assert.deepEqual(
      list({ moduleKey: 'presensi.records' }, user).records.map((item) => item.id).sort(),
      allRecordIds
    );
    assert.deepEqual(
      list({ moduleKey: 'presensi.requests' }, user).records.map((item) => item.id).sort(),
      allRequestIds
    );
  }

  const allowed = createPresensiRequestReviewPolicy();
  assert.equal(allowed({ personType: 'SISWA', type: 'Izin' }, ['KEPALA_TU'], [], []), false);
  assert.equal(allowed({ personType: 'PEGAWAI', type: 'Izin' }, ['KEPALA_TU'], [], []), false);
  assert.equal(allowed({ personType: 'SISWA', type: 'Izin' }, ['KEPALA_SEKOLAH'], [], []), false);
});

test('backend membatasi log audit sesuai lingkup role Waka Kurikulum dan Hubin', () => {
  const auditRows = [
    { id: 'A-EMP', action: 'Koreksi presensi', target: 'GURU', personType: 'GURU', detail: 'SAKIT → HADIR' },
    { id: 'A-STUDENT', action: 'Koreksi presensi', target: 'SISWA', personType: 'SISWA', detail: 'ALPA → HADIR' },
    { id: 'A-PKL', action: 'Koreksi presensi', target: 'PKL', personType: 'SISWA', detail: 'IZIN → HADIR' },
    { id: 'A-STAFF-REQUEST', action: 'Verifikasi pengajuan presensi', target: 'GURU', personType: 'PEGAWAI', type: 'Izin', detail: 'Pegawai · Izin · Disetujui' },
    { id: 'A-PKL-REQUEST', action: 'Verifikasi pengajuan presensi', target: 'PKL', personType: 'SISWA', type: 'Verifikasi PKL', detail: 'Siswa · Verifikasi PKL · Disetujui' },
    { id: 'A-PIKET', action: 'Perubahan jadwal', target: 'SISWA', detail: 'Penugasan Guru Piket harian' }
  ].map((record) => ({
    moduleKey: 'presensi.audit',
    recordId: 'presensi.audit::' + record.id,
    payloadJson: JSON.stringify(record)
  }));
  const list = createAttendanceListFixture(auditRows, []);
  const ids = (roles) => list({ moduleKey: 'presensi.audit' }, { roles }).records.map((item) => item.id).sort();

  assert.deepEqual(ids(['WAKA_KURIKULUM']), ['A-EMP', 'A-PIKET', 'A-STAFF-REQUEST'].sort());
  assert.deepEqual(ids(['WAKASEK_HUBIN']), ['A-PKL', 'A-PKL-REQUEST'].sort());
  assert.deepEqual(ids(['WAKA_KURIKULUM', 'WAKASEK_HUBIN']),
    ['A-EMP', 'A-PIKET', 'A-STAFF-REQUEST', 'A-PKL', 'A-PKL-REQUEST'].sort());
  assert.deepEqual(ids(['WAKA_KESISWAAN']), auditRows.map((row) => JSON.parse(row.payloadJson).id).sort());
  assert.deepEqual(ids(['STAF_TU']), auditRows.map((row) => JSON.parse(row.payloadJson).id).sort());
});

test('Waka Kurikulum tidak menerima pengajuan dengan identitas ambigu atau tidak valid', () => {
  const rows = createAttendanceListRows();
  const legacyAndAmbiguous = [
    { id: 'Q-LEGACY-EMP', personType: '', target: 'GURU', type: 'Izin' },
    { id: 'Q-LEGACY-STUDENT', personType: '', target: 'SISWA', type: 'Izin' },
    { id: 'Q-AMBIGUOUS', personType: '', target: '', type: 'Izin' },
    { id: 'Q-INVALID-TYPE', personType: 'MYSTERY', target: 'GURU', type: 'Izin' },
    { id: 'Q-MISMATCH-STUDENT', personType: 'SISWA', target: 'DINAS', type: 'Izin' }
  ].map((record) => ({
    moduleKey: 'presensi.requests',
    recordId: 'presensi.requests::' + record.id,
    payloadJson: JSON.stringify(record)
  }));
  const list = createAttendanceListFixture(rows.requests.concat(legacyAndAmbiguous), []);
  const visible = list(
    { moduleKey: 'presensi.requests' },
    { userId: 'U-KUR', username: 'kurikulum', roles: ['WAKA_KURIKULUM'] }
  ).records.map((item) => item.id).sort();

  assert.deepEqual(visible, ['Q-EMP-OTHER', 'Q-EMP-OWN', 'Q-LEGACY-EMP'].sort());
});

test('koreksi riwayat presensi selalu dibatasi untuk Waka Kurikulum termasuk akun multi-role Admin', () => {
  const save = extractFunction('saveSIAKADRecord_');
  assert.match(save, /if \(access\.key === 'presensi\.records'\)\s*\{[\s\S]*?if \(roles\.indexOf\('WAKA_KURIKULUM'\) === -1\)/);
  assert.doesNotMatch(save, /if \(access\.key === 'presensi\.records' && !isAdmin\)/);
  assert.match(save, /if \(!existing\)\s*\{\s*throw apiError_\('FORBIDDEN', 'Koreksi tidak dapat membuat catatan presensi baru\.'/);
  assert.match(save, /const editableFields = \['status', 'correctedBy', 'correctionReason', 'correctedAt', 'previousStatus'\]/);
  assert.match(save, /const allowedCorrectionStatuses = \['HADIR', 'TERLAMBAT', 'SAKIT', 'IZIN', 'ALPA', 'DISPENSASI', 'PULANG_AWAL'\]/);
  assert.match(save, /record\.previousStatus = String\(previousAttendance\.status \|\| ''\)/);
  assert.match(save, /record\.correctionReason = requiredString_\(record\.correctionReason, 'Alasan koreksi', 1000\)/);
  const adminWithWaka = { roles: ['ADMIN', 'WAKA_KURIKULUM'] };
  assert.throws(
    () => check('presensi.records', adminWithWaka, 'update'),
    (error) => error && error.code === 'FORBIDDEN'
  );
  const waka = { roles: ['WAKA_KURIKULUM'] };
  assert.doesNotThrow(() => check('presensi.audit', waka, 'create'));
  assert.match(save, /if \(access\.key === 'presensi\.audit'\)\s*\{\s*throw apiError_\('FORBIDDEN'/);
  assert.doesNotMatch(save, /if \(access\.key === 'presensi\.audit' && !isAdmin\)/);
});


test('monitoring presensi tidak menampilkan hak Admin yang ditolak backend', () => {
  assert.match(attendancePageSource, /if \(has\('ADMIN'\)\) return \[\]/);
  assert.match(attendancePageSource, /useSheetCollection\('presensi\.records', token, !isAdmin\)/);
  assert.match(attendancePageSource, /useSheetCollection\('presensi\.requests', token, !isAdmin\)/);
  assert.match(attendancePageSource, /const canReadAttendanceAudit = !isAdmin && roles\.some/);
  assert.match(attendancePageSource, /if \(isAdmin\) return false;/);
  assert.match(attendancePageSource, /const showRequests = !isAdmin && \(isPrincipal \|\| isStaffTu \|\|/);
  assert.match(attendancePageSource, /if \(isPrincipal \|\| isKurikulum \|\| isStaffTu\) return true/);
  assert.match(attendancePageSource, /const showAudit = !isAdmin &&/);
  assert.match(attendancePageSource, /const showCorrections = !isAdmin && isKurikulum/);
  assert.match(attendancePageSource, /const canSeeAllEvents = !isAdmin && isPrincipal/);
  assert.match(attendancePageSource, /if \(isAdmin \|\| isOwnRequest\) return false/);
  assert.doesNotMatch(attendancePageSource, /return isAdmin \|\|/);
  assert.match(attendancePageSource, /isHomeroom && request\.personType === 'SISWA' && !isPklVerification/);
});

test('write lock menolak koreksi bersamaan dan selalu dilepas setelah transaksi', () => {
  const withWriteLock = new Function(
    'LockService', 'apiError_',
    extractFunction('withWriteLock_') + '; return withWriteLock_;'
  );
  let released = 0;
  const acquired = withWriteLock({
    getScriptLock: () => ({
      tryLock: (timeout) => timeout === 15000,
      releaseLock: () => { released += 1; }
    })
  }, (code, message) => Object.assign(new Error(message), { code }));

  assert.equal(acquired(() => 'saved'), 'saved');
  assert.equal(released, 1);

  const busy = withWriteLock({
    getScriptLock: () => ({
      tryLock: () => false,
      releaseLock: () => { released += 1; }
    })
  }, (code, message) => Object.assign(new Error(message), { code }));

  assert.throws(
    () => busy(() => 'must not run'),
    (error) => error && error.code === 'BUSY'
  );
  assert.equal(released, 1, 'lock yang tidak didapat tidak boleh dilepas');
});

test('koreksi presensi dan jejak audit disimpan atomik di bawah satu write lock', () => {
  const save = extractFunction('saveSIAKADRecord_');
  assert.match(save, /return withWriteLock_\(function \(\) \{/);
  assert.match(save, /let presensiCorrectionAudit = null/);
  assert.match(save, /presensiCorrectionAudit = \{/);
  assert.match(save, /action: 'Koreksi presensi'/);
  assert.match(save, /recordId: String\(record\.id\)/);
  assert.match(save, /writeRecord_\('DataSIAKAD', existing\._rowNumber, next\)/);
  assert.match(save, /if \(presensiCorrectionAudit\)\s*\{\s*const auditPayloadJson = JSON\.stringify\(presensiCorrectionAudit\);\s*try\s*\{\s*appendRecords_\('DataSIAKAD'/);
  assert.match(save, /recordId: 'presensi\.audit::' \+ presensiCorrectionAudit\.id/);
  assert.match(save, /catch \(auditError\) \{\s*const recovery = recoverPresensiCorrectionAuditFailure_/);
  assert.match(save, /if \(recovery\.status === 'persisted'\)/);
  assert.match(save, /recovery\.status === 'rolled_back'[\s\S]*?throw apiError_\('AUDIT_LOG_FAILED'/);
  assert.match(save, /throw apiError_\('AUDIT_ROLLBACK_FAILED'/);
  const recover = extractFunction('recoverPresensiCorrectionAuditFailure_');
  assert.match(recover, /moduleKey \|\| ''\) === 'presensi\.audit'/);
  assert.match(recover, /payloadJson \|\| ''\) === expectedPayloadJson/);
  assert.match(save, /Jejak audit koreksi dibuat otomatis bersama penyimpanan riwayat presensi/);
});


function createCorrectionAuditRecoveryFixture(initialRows, options) {
  const rows = initialRows.map((row, index) => ({ ...row, _rowNumber: row._rowNumber || index + 2 }));
  const writes = [];
  const deletes = [];
  const getRows = (sheet) => {
    if (options && options.failRead) throw new Error('sheet read unavailable');
    return sheet === 'DataSIAKAD' ? rows.map((row) => ({ ...row })) : [];
  };
  const writeRecord = (sheet, rowNumber, record) => {
    if (options && options.failRollback) throw new Error('rollback unavailable');
    const index = rows.findIndex((row) => row._rowNumber === rowNumber);
    if (index < 0) throw new Error('attendance row missing');
    rows[index] = { ...record, _rowNumber: rowNumber };
    writes.push(rowNumber);
  };
  const deleteRecord = (sheet, rowNumber) => {
    if (options && options.failDelete) throw new Error('audit cleanup unavailable');
    const index = rows.findIndex((row) => row._rowNumber === rowNumber);
    if (index >= 0) rows.splice(index, 1);
    rows.forEach((row, index) => { row._rowNumber = index + 2; });
    deletes.push(rowNumber);
  };
  const recover = new Function('getRows_', 'writeRecord_', 'deleteRecord_',
    extractFunction('recoverPresensiCorrectionAuditFailure_') +
    '; return recoverPresensiCorrectionAuditFailure_;'
  )(getRows, writeRecord, deleteRecord);
  return { recover, rows, writes, deletes };
}

test('kegagalan cache tidak mengubah hasil tulis sheet yang sudah berhasil', () => {
  const invalidate = extractFunction('invalidateReferenceCache_');
  assert.match(invalidate, /try\s*\{[\s\S]*?cache\.remove\('ref:' \+ sheetName\)[\s\S]*?catch \(cacheError\)/);
  assert.match(invalidate, /data utama tetap tersimpan/);
});

test('audit koreksi yang sebenarnya sudah tersimpan tetap dianggap berhasil setelah error pasca-tulis', () => {
  const existing = { recordId: 'presensi.records::R-1', moduleKey: 'presensi.records', payloadJson: '{"id":"R-1","status":"SAKIT"}', _rowNumber: 2 };
  const audit = { id: 'A-1' };
  const payload = JSON.stringify({ id: 'A-1', action: 'Koreksi presensi' });
  const fixture = createCorrectionAuditRecoveryFixture([
    existing,
    { recordId: 'presensi.audit::A-1', moduleKey: 'presensi.audit', payloadJson: payload, _rowNumber: 3 }
  ]);
  const result = fixture.recover(existing, audit, payload);
  assert.equal(result.status, 'persisted');
  assert.equal(fixture.writes.length, 0);
  assert.equal(fixture.deletes.length, 0);
});

test('audit yang tidak tersimpan memulihkan presensi; audit parsial dibersihkan sebelum rollback', () => {
  const existing = { recordId: 'presensi.records::R-1', moduleKey: 'presensi.records', payloadJson: '{"id":"R-1","status":"SAKIT"}', _rowNumber: 2 };
  const audit = { id: 'A-2' };
  const payload = JSON.stringify({ id: 'A-2', action: 'Koreksi presensi' });
  const absent = createCorrectionAuditRecoveryFixture([existing]);
  assert.equal(absent.recover(existing, audit, payload).status, 'rolled_back');
  assert.deepEqual(absent.writes, [2]);

  const partial = createCorrectionAuditRecoveryFixture([
    existing,
    { recordId: 'presensi.audit::A-2', moduleKey: 'presensi.audit', payloadJson: '{"partial":true}', _rowNumber: 3 }
  ]);
  assert.equal(partial.recover(existing, audit, payload).status, 'rolled_back');
  assert.deepEqual(partial.deletes, [3]);
  assert.deepEqual(partial.writes, [2]);
  assert.equal(partial.rows.some((row) => row.moduleKey === 'presensi.audit'), false);
});

test('jika audit tidak dapat diverifikasi, pemulihan presensi tetap dicoba dan status dinyatakan tidak pasti', () => {
  const existing = { recordId: 'presensi.records::R-1', moduleKey: 'presensi.records', payloadJson: '{"id":"R-1","status":"SAKIT"}', _rowNumber: 2 };
  const fixture = createCorrectionAuditRecoveryFixture([existing], { failRead: true });
  const result = fixture.recover(existing, { id: 'A-3' }, '{}');
  assert.equal(result.status, 'unverified');
  assert.equal(result.attendanceRestored, true);
  assert.deepEqual(fixture.writes, [2]);
});

test('koreksi berulang memakai status terkini dari sheet dan menolak submit koreksi identik yang terlambat', () => {
  const save = extractFunction('saveSIAKADRecord_');
  assert.match(save, /if \(String\(previousAttendance\.status \|\| ''\)\.trim\(\)\.toUpperCase\(\) === record\.status\)\s*\{\s*throw apiError_\('CONFLICT'/);
  assert.match(save, /record\.previousStatus = String\(previousAttendance\.status \|\| ''\)/);
  assert.match(save, /return withWriteLock_\(function \(\) \{[\s\S]*?const previousAttendance = parseSIAKADPayload_\(existing\)/);
});


test('audit role Waka Kurikulum dan Hubin membaca jenis orang dan target, bukan hanya teks detail', () => {
  const filter = new Function(
    extractFrontendFunction('filterVisibleAttendanceAudit') + '; return filterVisibleAttendanceAudit;'
  )();
  const rows = [
    { id: 'A-EMP', action: 'Koreksi presensi', target: 'GURU', personType: 'GURU', detail: 'SAKIT → HADIR' },
    { id: 'A-STUDENT', action: 'Koreksi presensi', target: 'SISWA', personType: 'SISWA', detail: 'ALPA → HADIR' },
    { id: 'A-PKL', action: 'Koreksi presensi', target: 'PKL', personType: 'SISWA', detail: 'IZIN → HADIR' },
    { id: 'A-STAFF-REQUEST', action: 'Verifikasi pengajuan presensi', target: 'GURU', personType: 'PEGAWAI', type: 'Izin', detail: 'Dewi · Izin · Disetujui' },
    { id: 'A-PKL-REQUEST', action: 'Verifikasi pengajuan presensi', target: 'PKL', personType: 'SISWA', type: 'Verifikasi PKL', detail: 'Rina · Verifikasi PKL · Disetujui' },
    { id: 'A-PIKET', action: 'Perubahan jadwal', target: 'SISWA', detail: 'Penugasan Guru Piket harian' }
  ];

  assert.deepEqual(filter(rows, ['WAKA_KURIKULUM']).map((item) => item.id).sort(),
    ['A-EMP', 'A-PIKET', 'A-STAFF-REQUEST'].sort());
  assert.deepEqual(filter(rows, ['WAKASEK_HUBIN']).map((item) => item.id).sort(),
    ['A-PKL', 'A-PKL-REQUEST'].sort());
  assert.deepEqual(filter(rows, ['WAKA_KURIKULUM', 'WAKASEK_HUBIN']).map((item) => item.id).sort(),
    ['A-EMP', 'A-PIKET', 'A-STAFF-REQUEST', 'A-PKL', 'A-PKL-REQUEST'].sort());
});

test('Staf TU dapat melihat rekap presensi yang memang diizinkan oleh backend', () => {
  const filter = new Function(
    extractFrontendFunction('filterVisibleAttendanceEvents') + '; return filterVisibleAttendanceEvents;'
  )();
  const rows = [{ id: 'E1', personType: 'SISWA', target: 'SISWA' }, { id: 'E2', personType: 'GURU', target: 'GURU' }];
  assert.deepEqual(filter(rows, ['STAF_TU']), rows);
  assert.deepEqual(filter(rows, ['KEPALA_TU']), rows);
  assert.deepEqual(filter(rows, ['WAKA_KURIKULUM']), rows);
});

test('audit verifikasi pengajuan menyimpan metadata pemilik untuk penyaringan role', () => {
  const review = extractFunction('reviewPresensiRequest_');
  assert.match(review, /personType: String\(request\.personType \|\| ''\)\.trim\(\)\.toUpperCase\(\)/);
  assert.match(review, /target: String\(request\.type \|\| ''\) === 'Verifikasi PKL'[\s\S]*?'PKL'[\s\S]*?'GURU' : 'SISWA'/);
  assert.match(review, /type: String\(request\.type \|\| ''\)/);
  const save = extractFunction('saveSIAKADRecord_');
  assert.match(save, /personType: String\(record\.personType \|\| ''\)\.trim\(\)\.toUpperCase\(\)/);
});

test('tampilan audit memakai fallback nama pemeriksa dan waktu untuk audit koreksi baru', () => {
  assert.match(attendancePageSource, /item\.actor \|\| item\.performedBy \|\| item\.actorUserId/);
  assert.match(attendancePageSource, /fmtTime\(item\.at \|\| item\.createdAt\)/);
});

test('layar koreksi tidak mengirim perubahan riwayat dan audit melalui dua permintaan terpisah', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'AttendanceMonitoringPage.jsx'), 'utf8');
  const start = page.indexOf('async function saveCorrection(');
  const end = page.indexOf('\n  function handleExport(', start);
  const submit = page.slice(start, end);
  assert.match(submit, /await setEvents\(/);
  assert.match(submit, /Promise\.all\(\[refreshEvents\(\), refreshAudit\(\)\]\)/);
  assert.doesNotMatch(submit, /setAudit\(/);
  assert.doesNotMatch(submit, /api\.siakadRecordsSave\('presensi\.audit'/);
});

test('riwayat presensi dan audit tidak dapat dihapus melalui kebijakan modul maupun endpoint delete', () => {
  const waka = { roles: ['WAKA_KURIKULUM'] };
  assert.throws(() => check('presensi.records', waka, 'delete'), (error) => error && error.code === 'FORBIDDEN');
  assert.throws(() => check('presensi.audit', waka, 'delete'), (error) => error && error.code === 'FORBIDDEN');
  const remove = extractFunction('deleteSIAKADRecord_');
  assert.match(remove, /if \(access\.key === 'presensi\.records' && roles\.indexOf\('ADMIN'\) === -1\)/);
  assert.match(remove, /if \(access\.key === 'presensi\.audit'\)\s*\{\s*throw apiError_\('FORBIDDEN', 'Catatan audit presensi bersifat permanen/);
});


test('Admin can display student QR without receiving Guru Piket assignment controls', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'StudentAttendanceQrPage.jsx'), 'utf8');
  assert.match(page, /const canManage = roles\.includes\('WAKA_KURIKULUM'\);/);
  assert.match(page, /const canAlwaysDisplay = canManage \|\| roles\.includes\('ADMIN'\);/);
  assert.match(page, /\{canManage && <section[^>]*>[\s\S]*?Jadwal Guru Piket/);
});


test('QR camera startup failure releases acquired media tracks', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'EmployeeAttendancePage.jsx'), 'utf8');
  assert.match(page, /if \(!video\) \{\s*stream\.getTracks\(\)\.forEach\(\(track\) => track\.stop\(\)\);\s*stream = null;/);
  assert.match(page, /catch \(cameraError\) \{\s*stream\?\.getTracks\(\)\.forEach\(\(track\) => track\.stop\(\)\);\s*stream = null;\s*if \(videoRef\.current\) videoRef\.current\.srcObject = null;/);
});


test('failed PKL attendance cleanup trashes only an unused selfie owned by the same student account', () => {
  const cleanupSource = extractFunction('cleanupUnusedPresensiSelfie_');
  function resolve(rows, description) {
    const state = { trashed: false };
    const file = {
      isTrashed: () => state.trashed,
      getDescription: () => description,
      setTrashed: (value) => { state.trashed = Boolean(value); }
    };
    let lockRuns = 0;
    const cleanup = new Function(
      'getPresensiModuleRows_', 'withWriteLock_', 'DriveApp', 'console',
      cleanupSource + '; return cleanupUnusedPresensiSelfie_;'
    )(
      () => rows,
      (callback) => { lockRuns += 1; return callback(); },
      { getFileById: () => file },
      { warn: () => {} }
    );
    return { cleanup, state, getLockRuns: () => lockRuns };
  }

  const ownerDescription = 'TH_PRESENSI_PKL_SELFIE|user=student-user|person=student-12|created=2026-12-28T00:00:00.000Z';
  const unused = resolve([], ownerDescription);
  assert.equal(unused.cleanup('selfie-1', { userId: 'student-user' }, 'student-12'), true);
  assert.equal(unused.state.trashed, true);
  assert.equal(unused.getLockRuns(), 1);

  const referenced = resolve([{ selfieFileId: 'selfie-2' }], ownerDescription);
  assert.equal(referenced.cleanup('selfie-2', { userId: 'student-user' }, 'student-12'), false);
  assert.equal(referenced.state.trashed, false);
  assert.equal(referenced.getLockRuns(), 1);

  const wrongOwner = resolve([], ownerDescription);
  assert.equal(wrongOwner.cleanup('selfie-3', { userId: 'other-user' }, 'student-12'), false);
  assert.equal(wrongOwner.state.trashed, false);
});

test('PKL selfie availability is rechecked while the attendance write lock is held', () => {
  const save = extractFunction('savePresensiRecord_');
  const pklGuard = save.indexOf("if (qrTarget === 'PKL' && selfieFileId)");
  const duplicateGuard = save.indexOf("if (selfieFileId && attendanceRows.some");
  assert.ok(pklGuard >= 0 && duplicateGuard > pklGuard);
  const guard = save.slice(pklGuard, duplicateGuard);
  assert.match(guard, /DriveApp\.getFileById\(selfieFileId\)/);
  assert.match(guard, /if \(selfie\.isTrashed\(\)\)/);
  assert.match(save, /return withWriteLock_\(function \(\) \{/);
});

test('PKL submission preserves the original save error after attempting safe selfie cleanup', () => {
  const submit = extractFunction('submitPklPresensi_');
  assert.match(submit, /try\s*\{\s*return savePresensiRecord_\(record, user\);\s*\} catch \(saveError\) \{[\s\S]*?cleanupUnusedPresensiSelfie_\(selfieFileId, user, person\.personId\);[\s\S]*?throw saveError;/);
});

test('Employee QR scanner uses signed-payload parsing and leaves clock freshness to server', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'EmployeeAttendancePage.jsx'), 'utf8');
  assert.match(page, /const payload = parseQr\(scanValue\.trim\(\)\)/);
  assert.match(page, /!payload\.sessionId \|\| !payload\.nonce \|\| !payload\.signature/);
  assert.match(page, /Number\.isSafeInteger\(slot\)/);
  assert.doesNotMatch(page, /currentSlot - slot > 1/);
  assert.match(page, /api\.presensiQrSubmit\(scanValue\.trim\(\)/);
});


test('pengajuan Verifikasi PKL hanya terlihat oleh Hubin, bukan Waka Kesiswaan', () => {
  const rows = createAttendanceListRows();
  const list = createAttendanceListFixture(rows.records.concat(rows.requests), []);
  const studentAffairs = { userId: 'U-4', username: 'kesiswaan', roles: ['WAKA_KESISWAAN'] };
  const hubin = { userId: 'U-5', username: 'hubin', roles: ['WAKASEK_HUBIN'] };
  assert.equal(list({ moduleKey: 'presensi.requests' }, studentAffairs).records.some((item) => item.type === 'Verifikasi PKL'), false);
  assert.equal(list({ moduleKey: 'presensi.requests' }, hubin).records.some((item) => item.type === 'Verifikasi PKL'), true);
  const page = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'AttendanceMonitoringPage.jsx'), 'utf8');
  assert.match(page, /const belongsToKesiswaan = isKesiswaan && item\.personType === 'SISWA' && item\.type !== 'Verifikasi PKL'/);
});

test('presensi PKL tidak mengubah status masuk atau pulang presensi sekolah siswa', () => {
  const page = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'EmployeeAttendancePage.jsx'), 'utf8');
  assert.match(page, /const schoolRecord = todayRecords\.find\(\(item\) => \{[\s\S]*?target !== 'PKL'/);
  assert.match(page, /const leaveRecord = todayRecords\.find\(\(item\) => \{[\s\S]*?target !== 'PKL'/);
  assert.match(page, /const pklRecord = studentTodayRecords\.find\(\(item\) => String\(item\.target \|\| ''\)\.toUpperCase\(\) === 'PKL'\)/);
});


test('multi-role siswa dan pegawai hanya melihat riwayat berdasarkan identitas yang dipilih', () => {
  const filter = new Function(
    extractEmployeeAttendanceFunction('filterAttendanceEventsForIdentity') +
    '; return filterAttendanceEventsForIdentity;'
  )();
  const user = { userId: 'U-7', username: 'multi' };
  const student = { studentId: 'S-7', nis: '1007' };
  const rows = [
    { id: 'S-OWN', target: 'SISWA', personType: 'SISWA', personId: 'S-7', username: 'multi' },
    { id: 'PKL-OWN', target: 'PKL', personType: 'SISWA', personId: 'S-7', username: 'multi' },
    { id: 'S-OTHER', target: 'SISWA', personType: 'SISWA', personId: 'S-8', username: 'multi' },
    { id: 'G-OWN', target: 'GURU', personType: 'GURU', personId: 'U-7', username: 'multi' },
    { id: 'D-OWN', target: 'DINAS', personType: 'DINAS', personId: 'U-7', username: 'multi' },
    { id: 'G-OTHER', target: 'GURU', personType: 'GURU', personId: 'U-8', username: 'multi' }
  ];
  assert.deepEqual(filter(rows, 'SISWA', user, student).map((item) => item.id), ['S-OWN', 'PKL-OWN']);
  assert.deepEqual(filter(rows, 'GURU', user, student).map((item) => item.id), ['G-OWN', 'D-OWN']);
});

test('riwayat Verifikasi PKL siswa tetap terhubung meskipun identitas presensi sedang Pegawai', () => {
  const filter = new Function(
    extractEmployeeAttendanceFunction('filterStudentPklRequests') +
    '; return filterStudentPklRequests;'
  )();
  const rows = [
    { id: 'PKL-OWN', type: 'Verifikasi PKL', personType: 'SISWA', personId: 'S-7', username: 'multi' },
    { id: 'PKL-OTHER', type: 'Verifikasi PKL', personType: 'SISWA', personId: 'S-8', username: 'multi' },
    { id: 'EMP-OWN', type: 'Izin', personType: 'PEGAWAI', personId: 'U-7', username: 'multi' },
    { id: 'PKL-LEGACY', type: 'Verifikasi PKL', username: 'multi' }
  ];
  assert.deepEqual(filter(rows, { studentId: 'S-7' }, { userId: 'U-7', username: 'multi' }).map((item) => item.id),
    ['PKL-OWN', 'PKL-LEGACY']);
});

test('riwayat pengajuan umum mengikuti identitas pengajuan, sedangkan PKL selalu mengikuti identitas siswa', () => {
  assert.match(employeeAttendancePageSource, /const requestIdentityTarget = hasDualAttendanceIdentity \? requestPersonType/);
  assert.match(employeeAttendancePageSource, /const myPklRequests = filterStudentPklRequests\(requestRecords, studentProfile, user\)/);
  assert.match(employeeAttendancePageSource, /myPklRequests(?:\.slice\(0,5\))?\.map\(/);
  assert.match(employeeAttendancePageSource, /!myPklRequests\.length/);
});


test('riwayat pengajuan umum multi-role mengikuti identitas Ajukan sebagai dan menolak legacy ambigu', () => {
  const filter = new Function(
    extractEmployeeAttendanceFunction('filterAttendanceRequestsForIdentity') +
    '; return filterAttendanceRequestsForIdentity;'
  )();
  const user = { userId: 'U-7', username: 'multi' };
  const student = { studentId: 'S-7', nis: '1007' };
  const rows = [
    { id: 'S-OWN', personType: 'SISWA', personId: 'S-7', username: 'multi' },
    { id: 'S-LEGACY', personType: 'SISWA', username: 'multi' },
    { id: 'E-OWN', personType: 'PEGAWAI', personId: 'U-7', username: 'multi' },
    { id: 'E-LEGACY', personType: 'PEGAWAI', username: 'multi' },
    { id: 'OTHER', personType: 'SISWA', personId: 'S-8', username: 'multi' },
    { id: 'AMBIGUOUS', username: 'multi' }
  ];
  assert.deepEqual(filter(rows, 'SISWA', user, student, true).map((item) => item.id), ['S-OWN', 'S-LEGACY']);
  assert.deepEqual(filter(rows, 'PEGAWAI', user, student, true).map((item) => item.id), ['E-OWN', 'E-LEGACY']);
  assert.deepEqual(filter(rows, 'SISWA', user, student, false).map((item) => item.id), ['S-OWN', 'S-LEGACY', 'AMBIGUOUS']);
});

test('form Verifikasi PKL memiliki alasan, tanggal, dan lampiran terpisah dari izin biasa', () => {
  assert.match(employeeAttendancePageSource, /\[pklRequestDateFrom, setPklRequestDateFrom\] = useState/);
  assert.match(employeeAttendancePageSource, /\[pklRequestDateTo, setPklRequestDateTo\] = useState/);
  assert.match(employeeAttendancePageSource, /\[pklRequestReason, setPklRequestReason\] = useState/);
  assert.match(employeeAttendancePageSource, /\[pklRequestAttachment, setPklRequestAttachment\] = useState/);
  assert.match(employeeAttendancePageSource, /const selectedReason = isPklVerification \? pklRequestReason : requestReason/);
  const pklSectionStart = employeeAttendancePageSource.indexOf('<h2 className="text-sm font-bold text-ink">Verifikasi PKL</h2>');
  const pklSectionEnd = employeeAttendancePageSource.indexOf('</section>', pklSectionStart);
  const pklSection = employeeAttendancePageSource.slice(pklSectionStart, pklSectionEnd);
  assert.match(pklSection, /value=\{pklRequestReason\}/);
  assert.doesNotMatch(pklSection, /value=\{requestReason\}/);
  assert.match(pklSection, /setPklRequestDateFrom/);
  assert.match(pklSection, /setPklRequestDateTo/);
});


test('backend QR multi-role memilih identitas berdasarkan target, bukan urutan role akun', () => {
  const normalizeRoles = (value) => Array.isArray(value) ? value : JSON.parse(value || '[]');
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  const student = { studentId: 'S-7', fullName: 'Siswa Multi', nis: '1007', classId: 'C-7' };
  const employee = { userId: 'U-7', fullName: 'Pegawai Multi', username: 'multi', roles: '["SISWA","GURU_MAPEL"]' };
  const getRows = (sheet) => sheet === 'Users' ? [employee]
    : sheet === 'Kelas' ? [{ classId: 'C-7', className: 'XII-RPL.1' }]
      : sheet === 'Siswa' ? [student] : [];
  const resolve = new Function(
    'normalizeRoleList_', 'apiError_', 'getRows_', 'getStudentRecordForAccount_',
    'parseJsonArray_', 'requiredString_',
    extractFunction('getAttendancePerson_') + '; return getAttendancePerson_;'
  )(
    normalizeRoles, apiError, getRows, () => student,
    (value) => JSON.parse(value || '[]'),
    (value, label) => { if (!String(value || '').trim()) throw apiError('VALIDATION_ERROR', label); return String(value).trim(); }
  );
  const user = { userId: 'U-7', username: 'multi', fullName: 'Pegawai Multi', roles: ['SISWA', 'GURU_MAPEL'] };

  const studentIdentity = resolve({}, user, 'SISWA', true);
  const employeeIdentity = resolve({}, user, 'GURU', true);
  const dinasIdentity = resolve({ personId: 'U-7' }, user, 'DINAS', true);
  assert.equal(studentIdentity.personType, 'SISWA');
  assert.equal(studentIdentity.personId, 'S-7');
  assert.equal(employeeIdentity.personType, 'GURU');
  assert.equal(employeeIdentity.personId, 'U-7');
  assert.equal(dinasIdentity.personType, 'GURU');
  assert.equal(dinasIdentity.target, 'DINAS');

  assert.throws(
    () => resolve({ personId: 'S-7' }, user, 'GURU', true),
    (error) => error && error.code === 'FORBIDDEN'
  );
  assert.throws(
    () => resolve({ personId: 'U-7' }, user, 'SISWA', true),
    (error) => error && error.code === 'FORBIDDEN'
  );
});


test('backend membuat pengajuan multi-role sebagai Siswa atau Pegawai berdasarkan pilihan identitas', () => {
  const actor = { userId: 'U-7', username: 'multi', fullName: 'Pegawai Multi', roles: ['SISWA', 'GURU_MAPEL'] };
  const student = { studentId: 'S-7', fullName: 'Siswa Multi', nis: '1007', classId: 'C-7' };
  const studentHarness = createPresensiRequestSaveHarness([], actor, student);
  const studentResult = studentHarness.save({
    id: 'REQ-S', personType: 'SISWA', personId: 'S-7', type: 'Izin',
    dateFrom: '2026-12-29', dateTo: '2026-12-29', reason: 'Keperluan keluarga',
    status: 'Disetujui', reviewedAt: 'forged', reviewedBy: 'forged', reviewNote: 'forged'
  }).record;
  assert.equal(studentResult.personType, 'SISWA');
  assert.equal(studentResult.personId, 'S-7');
  assert.equal(studentResult.classId, 'C-7');
  assert.equal(studentResult.status, 'Menunggu Verifikasi');
  assert.equal(studentResult.reviewedAt, '');
  assert.equal(studentResult.reviewedBy, '');
  assert.equal(studentResult.reviewNote, '');
  assert.equal(studentResult.submittedAt, studentResult.createdAt);

  const employeeHarness = createPresensiRequestSaveHarness([], actor, student);
  const employeeResult = employeeHarness.save({
    id: 'REQ-E', personType: 'PEGAWAI', personId: 'U-7', type: 'Sakit',
    dateFrom: '2026-12-29', dateTo: '2026-12-29', reason: 'Sedang kurang sehat',
    classId: 'FORGED', nis: 'FORGED'
  }).record;
  assert.equal(employeeResult.personType, 'PEGAWAI');
  assert.equal(employeeResult.personId, 'U-7');
  assert.equal(employeeResult.classId, undefined);
  assert.equal(employeeResult.nis, undefined);
  assert.equal(employeeResult.status, 'Menunggu Verifikasi');
});

test('backend hanya mengizinkan pemilik mengirim ulang pengajuan Perlu Dilengkapi', () => {
  const actor = { userId: 'U-7', username: 'multi', fullName: 'Pegawai Multi', roles: ['SISWA', 'GURU_MAPEL'] };
  const student = { studentId: 'S-7', fullName: 'Siswa Multi', nis: '1007', classId: 'C-7' };
  const original = {
    id: 'REQ-RETURNED', personType: 'SISWA', personId: 'S-7', personName: 'Siswa Multi',
    username: 'multi', nis: '1007', classId: 'C-7', className: 'XII-RPL.1',
    type: 'Izin', dateFrom: '2026-12-29', dateTo: '2026-12-29',
    reason: 'Alasan awal kurang jelas', status: 'Perlu Dilengkapi',
    reviewNote: 'Mohon lengkapi alasan', reviewedAt: '2026-12-27T08:00:00.000Z',
    reviewedBy: 'Pemeriksa', createdAt: '2026-12-26T08:00:00.000Z',
    submittedAt: '2026-12-27T07:00:00.000Z'
  };
  const row = { moduleKey: 'presensi.requests', recordId: 'presensi.requests::REQ-RETURNED',
    payloadJson: JSON.stringify(original), createdBy: 'U-7', _rowNumber: 2 };
  const harness = createPresensiRequestSaveHarness([row], actor, student);
  const saved = harness.save({
    ...original, reason: 'Alasan sudah diperjelas dan dilengkapi',
    status: 'Perlu Dilengkapi', reviewNote: 'Mohon lengkapi alasan',
    reviewedAt: original.reviewedAt, reviewedBy: original.reviewedBy
  }).record;
  assert.equal(saved.status, 'Menunggu Verifikasi');
  assert.equal(saved.reason, 'Alasan sudah diperjelas dan dilengkapi');
  assert.equal(saved.reviewNote, '');
  assert.equal(saved.reviewedAt, '');
  assert.equal(saved.reviewedBy, '');
  assert.equal(saved.createdAt, original.createdAt);
  assert.notEqual(saved.submittedAt, original.submittedAt);
});

test('backend menolak pergantian identitas atau pemilik saat memperbarui pengajuan', () => {
  const actor = { userId: 'U-7', username: 'multi', fullName: 'Pegawai Multi', roles: ['SISWA', 'GURU_MAPEL'] };
  const student = { studentId: 'S-7', fullName: 'Siswa Multi', nis: '1007', classId: 'C-7' };
  const original = {
    id: 'REQ-OWN', personType: 'SISWA', personId: 'S-7', personName: 'Siswa Multi',
    username: 'multi', nis: '1007', classId: 'C-7', className: 'XII-RPL.1',
    type: 'Izin', dateFrom: '2026-12-29', dateTo: '2026-12-29',
    reason: 'Keperluan keluarga', status: 'Menunggu Verifikasi',
    reviewNote: '', reviewedAt: '', reviewedBy: '', createdAt: '2026-12-26T08:00:00.000Z',
    submittedAt: '2026-12-27T07:00:00.000Z'
  };
  const row = { moduleKey: 'presensi.requests', recordId: 'presensi.requests::REQ-OWN',
    payloadJson: JSON.stringify(original), createdBy: 'U-7', _rowNumber: 2 };
  const switched = createPresensiRequestSaveHarness([row], actor, student);
  assert.throws(() => switched.save({
    ...original, personType: 'PEGAWAI', personId: 'U-7', personName: 'Pegawai Multi'
  }), (error) => error && error.code === 'FORBIDDEN');

  const someoneElsesRow = { ...row, payloadJson: JSON.stringify({ ...original, personId: 'S-8', personName: 'Siswa Lain' }) };
  const takeover = createPresensiRequestSaveHarness([someoneElsesRow], actor, student);
  assert.throws(() => takeover.save({
    ...original, personId: 'S-7', personName: 'Siswa Multi'
  }), (error) => error && error.code === 'FORBIDDEN');
});

test('backend menolak perubahan pengajuan yang sudah Disetujui atau Ditolak', () => {
  const actor = { userId: 'U-7', username: 'multi', fullName: 'Pegawai Multi', roles: ['SISWA', 'GURU_MAPEL'] };
  const student = { studentId: 'S-7', fullName: 'Siswa Multi', nis: '1007', classId: 'C-7' };
  for (const status of ['Disetujui', 'Ditolak']) {
    const original = {
      id: 'REQ-FINAL-' + status, personType: 'SISWA', personId: 'S-7', personName: 'Siswa Multi',
      username: 'multi', nis: '1007', classId: 'C-7', className: 'XII-RPL.1',
      type: 'Izin', dateFrom: '2026-12-29', dateTo: '2026-12-29',
      reason: 'Keperluan keluarga', status, reviewNote: '', reviewedAt: '2026-12-27T08:00:00.000Z',
      reviewedBy: 'Pemeriksa', createdAt: '2026-12-26T08:00:00.000Z', submittedAt: '2026-12-27T07:00:00.000Z'
    };
    const row = { moduleKey: 'presensi.requests', recordId: 'presensi.requests::' + original.id,
      payloadJson: JSON.stringify(original), createdBy: 'U-7', _rowNumber: 2 };
    const harness = createPresensiRequestSaveHarness([row], actor, student);
    assert.throws(() => harness.save({ ...original, reason: 'Coba ubah keputusan akhir' }),
      (error) => error && error.code === 'FORBIDDEN');
  }
});


test('review endpoint menolak pemilik multi-role yang mencoba memeriksa pengajuan PKL miliknya sendiri', () => {
  const request = {
    id: 'REQ-SELF-PKL', username: 'pemilik', personType: 'SISWA', personId: 'S-7',
    personName: 'Siswa Multi', classId: 'C-7', className: 'XII-RPL.1',
    type: 'Verifikasi PKL', status: 'Menunggu Verifikasi',
    createdAt: '2026-12-26T08:00:00.000Z', submittedAt: '2026-12-27T08:00:00.000Z'
  };
  const reviewer = { userId: 'U-7', username: 'akun-petugas', fullName: 'Pegawai Multi',
    roles: ['SISWA', 'WAKASEK_HUBIN'] };
  const harness = createPresensiRequestReviewHarness(request, reviewer, {
    requestCreatedBy: 'U-OTHER',
    reviewerStudent: { studentId: 'S-7', nis: '1007', classId: 'C-7' }
  });
  assert.throws(
    () => harness.review({ id: request.id, status: 'Disetujui', expectedSubmittedAt: request.submittedAt }),
    (error) => error && error.code === 'FORBIDDEN'
  );
  assert.equal(JSON.parse(harness.rows[0].payloadJson).status, 'Menunggu Verifikasi');
  assert.equal(harness.rows.length, 1, 'audit tidak boleh dibuat untuk keputusan yang ditolak');
});

test('review Hubin dapat memutuskan Verifikasi PKL milik siswa lain dan menulis audit PKL', () => {
  const request = {
    id: 'REQ-PKL-OTHER', username: 'siswa-lain', personType: 'SISWA', personId: 'S-8',
    personName: 'Siswa Lain', classId: 'C-8', className: 'XII-TKR.1',
    type: 'Verifikasi PKL', status: 'Menunggu Verifikasi',
    createdAt: '2026-12-26T08:00:00.000Z', submittedAt: '2026-12-27T08:00:00.000Z'
  };
  const reviewer = { userId: 'U-HUBIN', username: 'hubin', fullName: 'Petugas Hubin', roles: ['WAKASEK_HUBIN'] };
  const harness = createPresensiRequestReviewHarness(request, reviewer);
  const result = harness.review({
    id: request.id, status: 'Disetujui', note: 'Bukti lokasi sudah diperiksa.',
    expectedSubmittedAt: request.submittedAt
  });
  const saved = JSON.parse(harness.rows[0].payloadJson);
  const audit = JSON.parse(harness.rows[1].payloadJson);
  assert.equal(result.request.status, 'Disetujui');
  assert.equal(saved.reviewedBy, 'Petugas Hubin');
  assert.equal(saved.reviewNote, 'Bukti lokasi sudah diperiksa.');
  assert.equal(audit.target, 'PKL');
  assert.equal(audit.personType, 'SISWA');
  assert.equal(audit.status, 'Disetujui');
  assert.equal(harness.rows[1].moduleKey, 'presensi.audit');
});

test('review endpoint membatasi keputusan berdasarkan peran dan identitas pengajuan', () => {
  const studentRequest = {
    id: 'REQ-STUDENT', username: 'siswa', personType: 'SISWA', personId: 'S-8',
    personName: 'Siswa', classId: 'C-8', className: 'X-RPL.1', type: 'Izin',
    status: 'Menunggu Verifikasi', createdAt: '2026-12-26T08:00:00.000Z',
    submittedAt: '2026-12-27T08:00:00.000Z'
  };
  const hubin = { userId: 'U-H', username: 'hubin', fullName: 'Hubin', roles: ['WAKASEK_HUBIN'] };
  const kesiswaan = { userId: 'U-K', username: 'kesiswaan', fullName: 'Kesiswaan', roles: ['WAKA_KESISWAAN'] };
  const hubinHarness = createPresensiRequestReviewHarness(studentRequest, hubin);
  assert.throws(
    () => hubinHarness.review({ id: studentRequest.id, status: 'Disetujui', expectedSubmittedAt: studentRequest.submittedAt }),
    (error) => error && error.code === 'FORBIDDEN'
  );
  const kesiswaanHarness = createPresensiRequestReviewHarness(studentRequest, kesiswaan);
  assert.equal(kesiswaanHarness.review({
    id: studentRequest.id, status: 'Disetujui', expectedSubmittedAt: studentRequest.submittedAt
  }).request.status, 'Disetujui');

  const employeeRequest = {
    ...studentRequest, id: 'REQ-EMP', username: 'pegawai', personType: 'PEGAWAI',
    personId: 'U-EMP', classId: undefined, className: undefined
  };
  const kesiswaanEmployee = createPresensiRequestReviewHarness(employeeRequest, kesiswaan);
  assert.throws(
    () => kesiswaanEmployee.review({ id: employeeRequest.id, status: 'Disetujui', expectedSubmittedAt: employeeRequest.submittedAt }),
    (error) => error && error.code === 'FORBIDDEN'
  );
  const kurikulum = { userId: 'U-KUR', username: 'kurikulum', fullName: 'Kurikulum', roles: ['WAKA_KURIKULUM'] };
  const kurikulumEmployee = createPresensiRequestReviewHarness(employeeRequest, kurikulum);
  assert.equal(kurikulumEmployee.review({
    id: employeeRequest.id, status: 'Disetujui', expectedSubmittedAt: employeeRequest.submittedAt
  }).request.status, 'Disetujui');
});

test('review endpoint menolak versi usang, status yang sudah dikembalikan, dan catatan pengembalian kosong', () => {
  const base = {
    id: 'REQ-VERSION', username: 'siswa', personType: 'SISWA', personId: 'S-8',
    personName: 'Siswa', classId: 'C-8', className: 'X-RPL.1', type: 'Izin',
    status: 'Menunggu Verifikasi', createdAt: '2026-12-26T08:00:00.000Z',
    submittedAt: '2026-12-27T08:00:00.000Z'
  };
  const reviewer = { userId: 'U-K', username: 'kesiswaan', fullName: 'Kesiswaan', roles: ['WAKA_KESISWAAN'] };
  const stale = createPresensiRequestReviewHarness(base, reviewer);
  assert.throws(
    () => stale.review({ id: base.id, status: 'Disetujui', expectedSubmittedAt: '2026-12-26T08:00:00.000Z' }),
    (error) => error && error.code === 'CONFLICT'
  );
  const returned = createPresensiRequestReviewHarness({ ...base, status: 'Perlu Dilengkapi' }, reviewer);
  assert.throws(
    () => returned.review({ id: base.id, status: 'Disetujui', expectedSubmittedAt: base.submittedAt }),
    (error) => error && error.code === 'CONFLICT'
  );
  const noNote = createPresensiRequestReviewHarness(base, reviewer);
  assert.throws(
    () => noNote.review({ id: base.id, status: 'Perlu Dilengkapi', expectedSubmittedAt: base.submittedAt }),
    (error) => error && error.code === 'VALIDATION_ERROR'
  );
});


test('siklus lengkap pengajuan Perlu Dilengkapi, dikirim ulang pemilik, lalu diputuskan pemeriksa', () => {
  const owner = { userId: 'U-7', username: 'multi', fullName: 'Siswa Multi', roles: ['SISWA', 'GURU_MAPEL'] };
  const student = { studentId: 'S-7', fullName: 'Siswa Multi', nis: '1007', classId: 'C-7' };
  const original = {
    id: 'REQ-FULL-CYCLE', personType: 'SISWA', personId: 'S-7',
    personName: 'Siswa Multi', username: 'multi', nis: '1007',
    classId: 'C-7', className: 'XII-RPL.1', type: 'Izin',
    dateFrom: '2026-12-29', dateTo: '2026-12-29',
    reason: 'Alasan awal belum lengkap', status: 'Perlu Dilengkapi',
    reviewNote: 'Mohon perjelas alasan dan lampiran.',
    reviewedAt: '2026-12-27T08:00:00.000Z', reviewedBy: 'Pemeriksa Awal',
    createdAt: '2026-12-26T08:00:00.000Z', submittedAt: '2026-12-27T07:00:00.000Z'
  };
  const originalRow = {
    moduleKey: 'presensi.requests',
    recordId: 'presensi.requests::REQ-FULL-CYCLE',
    payloadJson: JSON.stringify(original),
    createdBy: 'U-7', updatedBy: 'U-REVIEWER', _rowNumber: 2
  };
  const ownerHarness = createPresensiRequestSaveHarness([originalRow], owner, student);
  const resubmitted = ownerHarness.save({
    ...original, reason: 'Keperluan keluarga, dengan keterangan lengkap.',
    status: 'Perlu Dilengkapi'
  }).record;
  assert.equal(resubmitted.status, 'Menunggu Verifikasi');
  assert.notEqual(resubmitted.submittedAt, original.submittedAt);
  assert.equal(resubmitted.reviewNote, '');
  assert.equal(resubmitted.reviewedAt, '');
  assert.equal(resubmitted.reviewedBy, '');

  const reviewer = {
    userId: 'U-KESISWAAN', username: 'kesiswaan',
    fullName: 'Waka Kesiswaan', roles: ['WAKA_KESISWAAN']
  };
  const reviewHarness = createPresensiRequestReviewHarness(resubmitted, reviewer, {
    requestCreatedBy: 'U-7'
  });
  const decision = reviewHarness.review({
    id: resubmitted.id, status: 'Disetujui',
    note: 'Keterangan sudah lengkap dan dapat diterima.',
    expectedSubmittedAt: resubmitted.submittedAt
  });
  const saved = JSON.parse(reviewHarness.rows[0].payloadJson);
  const audit = JSON.parse(reviewHarness.rows[1].payloadJson);
  assert.equal(decision.request.status, 'Disetujui');
  assert.equal(saved.reviewedBy, 'Waka Kesiswaan');
  assert.equal(saved.reviewNote, 'Keterangan sudah lengkap dan dapat diterima.');
  assert.equal(audit.requestId, original.id);
  assert.equal(audit.submittedAt, resubmitted.submittedAt);
  assert.equal(audit.status, 'Disetujui');
  assert.equal(reviewHarness.rows[1].moduleKey, 'presensi.audit');
});

test('portal Siswa mengikat akun ke satu identitas Master Siswa dan menolak tautan ganda', () => {
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  const resolve = (students, user) => new Function(
    'getRows_', 'apiError_', extractFunction('getStudentRecordForAccount_') +
    '; return getStudentRecordForAccount_;'
  )((sheet) => sheet === 'Siswa' ? students : [], apiError)(user);

  const own = { studentId: 'S-7', nis: '1007', fullName: 'Siswa A' };
  assert.equal(resolve([own], { username: '1007', studentId: 'S-7' }).studentId, 'S-7');
  assert.equal(resolve([own], { username: '1007' }).studentId, 'S-7');
  assert.equal(resolve([own], { username: 'unknown' }), null);
  assert.throws(
    () => resolve([own, { studentId: 'S-8', nis: '1008' }], { username: '1007', studentId: 'S-8' }),
    (error) => error && error.code === 'DATA_INCONSISTENT'
  );
});

test('portal Siswa hanya mengambil nilai berdasarkan studentId akun dan tagihan berdasarkan NIS akun', () => {
  const portal = extractFunction('buildStudentPortalData_');
  assert.match(portal, /String\(item\.studentId\) === String\(student\.studentId\)/);
  assert.match(portal, /String\(item\.nis \|\| ''\)\.trim\(\) === studentNis/);
  assert.match(portal, /String\(item\.classId\) === String\(student\.classId\)/);
  assert.match(portal, /assignments\.some\(function \(assignment\) \{ return String\(assignment\.assignmentId\) === String\(item\.assignmentId\); \}\)/);
});

test('pratinjau portal siswa hanya dapat dipanggil Admin; akun Siswa selalu memakai identitas sesi', () => {
  const dispatcher = extractFunction('dispatchAuthenticated_');
  assert.match(dispatcher, /case 'student\.portal\.data':\s*requireRole_\(user, \['ADMIN', 'SISWA'\]\);\s*return getStudentPortalData_\(user\);/);
  assert.match(dispatcher, /case 'student\.portal\.preview':\s*requireRole_\(user, \['ADMIN'\]\);\s*return getStudentPortalPreviewData_\(data, user\);/);
  const selfPortal = extractFunction('getStudentPortalData_');
  assert.match(selfPortal, /getStudentRecordForAccount_\(user\)/);
  assert.doesNotMatch(selfPortal, /data\.studentId/);
});

test('presensi QR mandiri tidak dapat memilih siswa atau pegawai lain', () => {
  const attendancePerson = extractFunction('getAttendancePerson_');
  assert.match(attendancePerson, /const mayManageOthers = !selfOnly/);
  assert.match(attendancePerson, /if \(!data\.personId \|\| String\(data\.personId\) === String\(student\.studentId\)\)/);
  assert.match(attendancePerson, /Akun siswa hanya dapat mengisi presensi dirinya sendiri/);
  const qrSubmit = extractFunction('submitPresensiQr_');
  assert.match(qrSubmit, /getAttendancePerson_\(data, user, target, true\)/);
  assert.match(qrSubmit, /if \(target === 'PKL'\) throw apiError_\('USE_PKL_CHECKIN'/);
});

test('presensi PKL hanya untuk identitas akun siswa kelas XII', () => {
  const selfPkl = extractFunction('getSelfPklStudent_');
  assert.match(selfPkl, /roles\.indexOf\('SISWA'\) === -1 \|\| roles\.indexOf\('ADMIN'\) !== -1/);
  assert.match(selfPkl, /getStudentRecordForAccount_\(user\)/);
  assert.match(selfPkl, /data\.personId && String\(data\.personId\) !== String\(student\.studentId\)/);
  assert.match(selfPkl, /isGradeTwelveStudent_\(\{ classId: student\.classId \}\)/);
});

test('unggahan selfie PKL harus dimiliki akun dan identitas siswa yang sama serta masih berlaku', () => {
  const upload = extractFunction('uploadPresensiSelfie_');
  const submit = extractFunction('submitPklPresensi_');
  assert.match(upload, /getSelfPklStudent_\(data, user\)/);
  assert.match(upload, /TH_PRESENSI_PKL_SELFIE\|user=' \+ String\(user\.userId\) \+ '\|person=' \+ String\(student\.studentId\)/);
  assert.match(submit, /getSelfPklStudent_\(data, user\)/);
  assert.match(submit, /getActivePklPlacementsForNis_\(studentNis\)/);
  assert.match(submit, /assignedCompany !== String\(site\.name \|\| ''\)\.trim\(\)\.toLowerCase\(\)/);
  assert.match(submit, /expectedDescription = 'TH_PRESENSI_PKL_SELFIE\|user='/);
  assert.match(submit, /selfieAgeMs > 30 \* 60 \* 1000/);
  assert.match(submit, /hasPklAttendanceForDate_\(/);
});

test('daftar presensi siswa dibatasi ke identitas sesi, bukan personId dari browser', () => {
  const owner = extractFunction('getAttendanceOwnerScope_');
  const owned = extractFunction('isAttendanceRecordOwnedByUser_');
  assert.match(owner, /getStudentRecordForAccount_\(user\)/);
  assert.match(owned, /personType === 'SISWA'.*owner\.studentId.*personId === owner\.studentId/);
  const listing = extractFunction('listSIAKADRecords_');
  assert.match(listing, /isAttendanceRecordOwnedByUser_\(record, attendanceOwnerScope\)/);
});



test('cakupan baca audit presensi dipisah menurut jenis kejadian dan role pemeriksa', () => {
  const visible = new Function(
    extractFunction('isPresensiAuditRecordVisibleToRoles_') + '; return isPresensiAuditRecordVisibleToRoles_;'
  )();
  const studentAudit = { target: 'SISWA', personType: 'SISWA', type: 'Verifikasi Kehadiran' };
  const employeeAudit = { target: 'GURU', personType: 'PEGAWAI', type: 'Presensi Pegawai' };
  const pklAudit = { target: 'PKL', personType: 'SISWA', type: 'Verifikasi PKL' };

  for (const role of ['STAF_TU', 'KEPALA_TU', 'KEPALA_SEKOLAH', 'WAKA_KESISWAAN']) {
    assert.equal(visible(studentAudit, [role]), true, role + ' dapat membaca audit siswa');
    assert.equal(visible(employeeAudit, [role]), true, role + ' dapat membaca audit pegawai');
    assert.equal(visible(pklAudit, [role]), true, role + ' dapat membaca audit PKL');
  }
  assert.equal(visible(studentAudit, ['WAKA_KURIKULUM']), false);
  assert.equal(visible(employeeAudit, ['WAKA_KURIKULUM']), true);
  assert.equal(visible(pklAudit, ['WAKA_KURIKULUM']), false);
  assert.equal(visible(studentAudit, ['WAKASEK_HUBIN']), false);
  assert.equal(visible(employeeAudit, ['WAKASEK_HUBIN']), false);
  assert.equal(visible(pklAudit, ['WAKASEK_HUBIN']), true);
  for (const role of ['ADMIN', 'GURU_MAPEL', 'WALI_KELAS', 'KAPROG', 'GURU_BK', 'SISWA', 'BENDAHARA']) {
    assert.equal(visible(studentAudit, [role]), false, role + ' tidak mendapat audit siswa secara otomatis');
  }
});

test('koreksi presensi hanya dapat dilakukan Waka Kurikulum dan audit tidak dapat ditulis atau dihapus manual', () => {
  const save = extractFunction('saveSIAKADRecord_');
  const remove = extractFunction('deleteSIAKADRecord_');
  const policy = source.match(/'presensi\.records': \{[^\n]+\}/);
  assert.ok(policy);
  assert.match(policy[0], /write: \['WAKA_KURIKULUM', 'STAF_TU'\]/);
  assert.match(save, /if \(access\.key === 'presensi\.records'\)\s*\{[\s\S]*?if \(roles\.indexOf\('WAKA_KURIKULUM'\) === -1\)/);
  assert.match(save, /if \(access\.key === 'presensi\.audit'\)\s*\{\s*throw apiError_\('FORBIDDEN'/);
  assert.match(remove, /if \(access\.key === 'presensi\.audit'\)\s*\{\s*throw apiError_\('FORBIDDEN'/);
  assert.match(remove, /if \(access\.key === 'presensi\.records' && roles\.indexOf\('ADMIN'\) === -1\)/);
});


test('riwayat presensi Wali Kelas dibatasi ke siswa pada kelas binaannya', () => {
  const list = extractFunction('listSIAKADRecords_');
  assert.match(list, /homeroomClasses = roles\.indexOf\('WALI_KELAS'\)[\s\S]*?homeroomTeacherId/);
  assert.match(list, /roles\.indexOf\('WALI_KELAS'\) !== -1 && personType === 'SISWA'[\s\S]*?homeroomClassIds\.indexOf\(String\(record\.classId \|\| ''\)\)/);
  assert.match(list, /access\.key === 'presensi\.requests'[\s\S]*?homeroomClassNames\.indexOf/);
  assert.match(list, /access\.key === 'presensi\.records'[\s\S]*?homeroomClassNames\.indexOf/);
});

test('KaproG dan Guru BK tidak otomatis memperoleh riwayat presensi seluruh siswa atau pegawai', () => {
  const list = extractFunction('listSIAKADRecords_');
  const policy = source.match(/'presensi\.records': \{[^\n]+\}/);
  assert.ok(policy);
  assert.match(policy[0], /'KAPROG'/);
  assert.match(policy[0], /'GURU_BK'/);
  assert.match(list, /const privileged = roles\.some\(function \(role\) \{[\s\S]*?return \['ADMIN', 'STAF_TU', 'KEPALA_TU', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM'\]/);
  assert.match(list, /if \(!privileged && \(access\.key === 'presensi\.records'[\s\S]*?const own = isAttendanceRecordOwnedByUser_\(record, attendanceOwnerScope\)/);
  assert.match(list, /return false;\s*\}\);/);
});


test('akun multi-role Siswa dan Guru Mapel tetap dibatasi pemilik materi serta pengumpulan tugas', () => {
  const save = extractFunction('saveSIAKADRecord_');
  const remove = extractFunction('deleteSIAKADRecord_');
  const policy = source.match(/'siswa\.learningMaterials': \{[^\n]+\}/);
  const submissionPolicy = source.match(/'siswa\.learningSubmissions': \{[^\n]+\}/);
  assert.ok(policy);
  assert.ok(submissionPolicy);
  assert.match(policy[0], /write: \['ADMIN', 'GURU_MAPEL'\]/);
  assert.match(policy[0], /delete: \['ADMIN', 'GURU_MAPEL'\]/);
  assert.match(submissionPolicy[0], /write: \['ADMIN', 'SISWA'\]/);
  assert.match(submissionPolicy[0], /delete: \['ADMIN'\]/);
  assert.match(save, /if \(access\.key === 'siswa\.learningSubmissions' && roles\.indexOf\('SISWA'\) !== -1 && !isAdmin\)/);
  assert.match(save, /if \(access\.key === 'siswa\.learningMaterials' && roles\.indexOf\('GURU_MAPEL'\) !== -1 && !isAdmin\)/);
  assert.match(save, /assignmentId.*teacherId.*user\.userId/);
  assert.match(remove, /access\.key === 'siswa\.learningSubmissions'\) \{[\s\S]*?roles\.indexOf\('SISWA'\) === -1/);
  assert.match(remove, /access\.key === 'siswa\.learningMaterials'\) \{[\s\S]*?roles\.indexOf\('GURU_MAPEL'\) === -1/);
});

test('akun multi-role Guru Mapel dan Kaprog tetap mengikuti cakupan program pada penempatan PKL', () => {
  const save = extractFunction('saveSIAKADRecord_');
  const remove = extractFunction('deleteSIAKADRecord_');
  const list = extractFunction('listSIAKADRecords_');
  assert.match(save, /kaprogWritableModules = \['hubin\.placements', 'hubin\.proposals'\]/);
  assert.match(save, /hasUnscopedKaprogModuleAccess_\(access\.key, access\.roles, 'write'\)/);
  assert.match(save, /allowedCodes\.indexOf\(String\(record\.program/);
  assert.match(remove, /kaprogDeleteModules = \['hubin\.placements', 'hubin\.proposals'\]/);
  assert.match(remove, /allowedCodes\.indexOf\(String\(record\.program/);
  assert.match(list, /kaprogScopedModules = \['hubin\.placements', 'hubin\.proposals'\]/);
  assert.match(list, /allowedCodes\.indexOf\(String\(record\.program/);
});



test('shared ISO date validator accepts real calendar dates and rejects malformed or impossible dates', () => {
  const isValidIsoDateOnly = new Function(
    extractFunction('isValidIsoDateOnly_') + '; return isValidIsoDateOnly_;'
  )();

  assert.equal(isValidIsoDateOnly('2026-12-29'), true);
  assert.equal(isValidIsoDateOnly('2024-02-29'), true);
  assert.equal(isValidIsoDateOnly(' 2026-12-29 '), true);
  for (const value of ['', '2026-2-09', '2026-02-30', '2025-02-29',
    '2026-13-01', '2026-12-29T10:00:00Z', '29-12-2026']) {
    assert.equal(isValidIsoDateOnly(value), false, 'must reject ' + value);
  }

  assert.match(source, /isValidIsoDateOnly_\(record\.mouUntil\)/);
  assert.match(source, /isValidIsoDateOnly_\(monitoringDate\)/);
});





test('every operational role keeps Ringkasan then Presensi Online in desktop and mobile navigation', () => {
  const iconMapStart = appShellSource.indexOf('const iconMap = {');
  const iconMapEnd = appShellSource.indexOf('\n};', iconMapStart);
  assert.notEqual(iconMapStart, -1);
  assert.notEqual(iconMapEnd, -1);
  const iconMap = appShellSource.slice(iconMapStart, iconMapEnd);

  for (const role of roles.filter((value) => value !== 'ADMIN')) {
    const roleEntry = iconMap.match(new RegExp('\\b' + role + ':\\s*\\[([\\s\\S]*?)\\n\\s*\\](?:,|$)'));
    assert.ok(roleEntry, 'Missing navigation entry for ' + role);
    const firstTwoEntries = roleEntry[1].split('\n').map((line) => line.trim()).filter(Boolean);
    assert.ok(firstTwoEntries[0].startsWith("{ to: '/dashboard', label: 'Ringkasan'"),
      role + ' must start with Ringkasan');
    assert.ok(firstTwoEntries[1].startsWith("{ to: '/presensi-online', label: 'Presensi Online'"),
      role + ' must place Presensi Online immediately after Ringkasan');
  }

  const adminNavigation = appShellSource.slice(
    appShellSource.indexOf('const adminMenuGroups = ['),
    appShellSource.indexOf('const adminPreviewPaths = {')
  );
  assert.ok(adminNavigation.includes("{ label: 'Ringkasan', items: ["),
    'Admin navigation must begin with Ringkasan.');
  assert.ok(!adminNavigation.includes("label: 'Presensi Online'"),
    'Admin must not receive the Presensi Online menu.');
  assert.ok(appShellSource.includes("const presence = navItems.find((item) => item.to === '/presensi-online')"));
  assert.ok(appShellSource.includes('return [home, presence, ...primary]'),
    'Mobile shortcuts must place Presensi Online immediately after the home item');
  assert.ok(appSource.includes("roles={['STAF_TU', 'KEPALA_TU', 'BENDAHARA', 'KEPALA_SEKOLAH', 'WAKA_KURIKULUM', 'WAKA_KESISWAAN', 'WAKASEK_HUBIN', 'KAPROG', 'GURU_MAPEL', 'WALI_KELAS', 'GURU_BK', 'SISWA']} denyAdmin"),
    'The Presensi Online route must include every operational role and exclude Admin');
});



test('student account provisioning invalidates cached Users before the new credentials are returned', () => {
  const provision = extractFunction('provisionStudentAccounts_');
  const accountLookup = extractFunction('findUniqueUserByField_');
  const cacheInvalidation = extractFunction('invalidateReferenceCache_');
  const appendIndex = provision.indexOf("appendRecords_('Users', records)");
  const invalidateIndex = provision.indexOf("invalidateReferenceCache_('Users')", appendIndex);
  const auditIndex = provision.indexOf("addLog_(actor, 'PROVISION_STUDENT_ACCOUNTS'", invalidateIndex);

  assert.ok(appendIndex >= 0, 'Student accounts must be persisted.');
  assert.ok(invalidateIndex > appendIndex, 'Users cache must be cleared after persistence.');
  assert.ok(auditIndex > invalidateIndex, 'Cache must be cleared before the request reports completion.');
  assert.match(accountLookup, /getCachedUserRows_\(\)/);
  assert.match(cacheInvalidation, /sheetName === 'Users'.*users:rows:v1/);
});



function createBatchRollbackHarness(initialRows, options = {}) {
  let rows = initialRows.map((row) => ({ ...row }));
  const deleted = [];
  const invalidated = [];
  const apiError = (code, message) => Object.assign(new Error(message), { apiCode: code });
  const deleteRecord = (sheetName, rowNumber) => {
    if (options.failDeleteAt === rowNumber) throw new Error('simulated delete failure');
    const index = rows.findIndex((row) => row._rowNumber === rowNumber);
    if (index === -1) throw new Error('row not found');
    deleted.push({ sheetName, rowNumber });
    rows.splice(index, 1);
  };
  const invalidate = (sheetName) => invalidated.push(sheetName);
  const rollback = new Function(
    'apiError_', 'getRows_', 'deleteRecord_', 'invalidateReferenceCache_',
    extractFunction('rollbackAppendedRecordsAfterAuditFailure_') +
      '; return rollbackAppendedRecordsAfterAuditFailure_;'
  )(
    apiError,
    (sheetName) => rows.map((row) => ({ ...row })),
    deleteRecord,
    invalidate
  );
  return {
    rollback,
    getRows: () => rows.map((row) => ({ ...row })),
    deleted,
    invalidated
  };
}

test('student batch audit failure rolls back only the newly created Users rows', () => {
  const harness = createBatchRollbackHarness([
    { _rowNumber: 2, userId: 'existing', username: 'admin' },
    { _rowNumber: 3, userId: 'new-a', username: '1001' },
    { _rowNumber: 4, userId: 'existing-2', username: 'guru' },
    { _rowNumber: 5, userId: 'new-b', username: '1002' }
  ]);
  assert.throws(
    () => harness.rollback('Users', 'userId', [{ userId: 'new-a' }, { userId: 'new-b' }], new Error('audit offline'), 'Provisioning siswa'),
    (error) => error && error.apiCode === 'AUDIT_LOG_FAILED'
  );
  assert.deepEqual(harness.getRows().map((row) => row.userId), ['existing', 'existing-2']);
  assert.deepEqual(harness.deleted.map((item) => item.rowNumber), [5, 3]);
  assert.deepEqual(harness.invalidated, ['Users']);
});

test('student batch audit failure reports inconsistent state when a new row is missing', () => {
  const harness = createBatchRollbackHarness([
    { _rowNumber: 2, userId: 'new-a', username: '1001' }
  ]);
  assert.throws(
    () => harness.rollback('Users', 'userId', [{ userId: 'new-a' }, { userId: 'new-b' }], new Error('audit offline'), 'Provisioning siswa'),
    (error) => error && error.apiCode === 'SAVE_INCONSISTENT'
  );
  assert.deepEqual(harness.getRows().map((row) => row.userId), ['new-a']);
  assert.deepEqual(harness.deleted, []);
});

test('student batch audit failure reports partial rollback instead of claiming success', () => {
  const harness = createBatchRollbackHarness([
    { _rowNumber: 2, userId: 'new-a', username: '1001' },
    { _rowNumber: 3, userId: 'new-b', username: '1002' }
  ], { failDeleteAt: 2 });
  assert.throws(
    () => harness.rollback('Users', 'userId', [{ userId: 'new-a' }, { userId: 'new-b' }], new Error('audit offline'), 'Provisioning siswa'),
    (error) => error && error.apiCode === 'SAVE_INCONSISTENT' && error.message.includes('simulated delete failure')
  );
  assert.deepEqual(harness.getRows().map((row) => row.userId), ['new-a']);
});

test('student provisioning routes audit failure through the batch rollback helper', () => {
  const provision = extractFunction('provisionStudentAccounts_');
  assert.match(provision, /try\s*\{\s*addLog_/);
  assert.match(provision, /rollbackAppendedRecordsAfterAuditFailure_\(\s*'Users',\s*'userId',\s*records/);
});




test('Admin switch PIN setup stores salted hash parameters and deletes plaintext setup properties', () => {
  const setup = extractFunction('configureAdminSwitchTokenFromProperties');
  assert.ok(setup.includes("if (!/^\\d{6}$/.test(accessToken))"));
  assert.match(setup, /const hash = hashPassword_\(accessToken, salt, iterations\)/);
  assert.match(setup, /ADMIN_SWITCH_PIN_SALT:\s*salt/);
  assert.match(setup, /ADMIN_SWITCH_PIN_HASH:\s*hash/);
  assert.match(setup, /ADMIN_SWITCH_PIN_ITERATIONS:\s*String\(iterations\)/);
  assert.match(setup, /deleteProperty\('ADMIN_SWITCH_TOKEN_SETUP'\)/);
  assert.match(setup, /deleteProperty\('ADMIN_SWITCH_PIN_SETUP'\)/);
  assert.doesNotMatch(setup, /setProperty\([^,]+,\s*accessToken\s*\)/);
});

test('Admin switch PIN locks after five failed attempts and unlocks after fifteen minutes', () => {
  const harness = createAdminSwitchPinExtraHarness({
    ADMIN_SWITCH_PIN_SALT: 'test-salt',
    ADMIN_SWITCH_PIN_HASH: 'test-hash:test-salt:10000:343832363139',
    ADMIN_SWITCH_PIN_ITERATIONS: '10000'
  });
  const failureKey = 'ADMIN_SWITCH_PIN_FAILURES_ADMIN-1';
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    assert.throws(() => harness.verify('000000', 'ADMIN-1'), (error) => error.code === 'INVALID_TOKEN');
    assert.equal(JSON.parse(harness.store[failureKey]).failedAttempts, attempt);
  }
  const lockedAt = 1_798_500_000_000;
  assert.throws(
    () => harness.verify('000000', 'ADMIN-1'),
    (error) => error.code === 'TOKEN_LOCKED' && error.message.includes('15 menit')
  );
  const lock = JSON.parse(harness.store[failureKey]);
  assert.equal(lock.failedAttempts, 0);
  assert.equal(lock.lockUntil, lockedAt + 15 * 60 * 1000);
  assert.throws(() => harness.verify('482619', 'ADMIN-1'), (error) => error.code === 'TOKEN_LOCKED');
  harness.advance(15 * 60 * 1000);
  assert.doesNotThrow(() => harness.verify('482619', 'ADMIN-1'));
  assert.equal(Object.hasOwn(harness.store, failureKey), false);
});

test('Admin switch PIN failure counters are isolated per Admin account', () => {
  const harness = createAdminSwitchPinExtraHarness({
    ADMIN_SWITCH_PIN_SALT: 'test-salt',
    ADMIN_SWITCH_PIN_HASH: 'test-hash:test-salt:10000:343832363139',
    ADMIN_SWITCH_PIN_ITERATIONS: '10000'
  });
  assert.throws(() => harness.verify('000000', 'ADMIN-1'), (error) => error.code === 'INVALID_TOKEN');
  assert.doesNotThrow(() => harness.verify('482619', 'ADMIN-2'));
  assert.equal(JSON.parse(harness.store['ADMIN_SWITCH_PIN_FAILURES_ADMIN-1']).failedAttempts, 1);
  assert.equal(Object.hasOwn(harness.store, 'ADMIN_SWITCH_PIN_FAILURES_ADMIN-2'), false);
});


test('Admin switch-access dropdown exposes only active Guru Mapel and Wali Kelas targets', () => {
  assert.match(adminPageSource, /\['GURU_MAPEL', 'WALI_KELAS'\]\.includes\(role\)/);
  assert.doesNotMatch(adminPageSource, /\['GURU_MAPEL', 'WALI_KELAS', 'STAF_TU', 'BENDAHARA'\]/);
  assert.match(adminPageSource, /Hanya akun aktif Guru Mapel atau Wali Kelas yang dapat dipilih/);
});

test('returning from Admin switch access trusts and validates the Admin identity returned with the newly issued token', () => {
  const authContextSource = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'AuthContext.jsx'), 'utf8');
  assert.match(authContextSource, /const restoredAdmin = result\.user/);
  assert.match(authContextSource, /restoredAdmin\?\.roles\?\.includes\('ADMIN'\)/);
  assert.match(authContextSource, /setUser\(restoredAdmin\)/);
  const returnBlock = authContextSource.slice(authContextSource.indexOf('const returnToAdmin'), authContextSource.indexOf('const changePassword'));
  assert.doesNotMatch(returnBlock.slice(0, returnBlock.indexOf('} catch (switchError)')), /api\.me\(result\.token\)/);
});

test('returning from Admin switch access trusts and validates the Admin identity returned with the newly issued token', () => {
  const authContextSource = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'AuthContext.jsx'), 'utf8');
  assert.match(authContextSource, /const restoredAdmin = result\.user/);
  assert.match(authContextSource, /restoredAdmin\?\.roles\?\.includes\('ADMIN'\)/);
  assert.match(authContextSource, /setUser\(restoredAdmin\)/);
  const returnBlock = authContextSource.slice(authContextSource.indexOf('const returnToAdmin'), authContextSource.indexOf('const changePassword'));
  assert.doesNotMatch(returnBlock.slice(0, returnBlock.indexOf('} catch (switchError)')), /api\.me\(result\.token\)/);
});

test('Admin switch-access sessions retain target roles and are revoked when either account changes', () => {
  const requireRole = extractFunction('requireRole_');
  const authenticate = extractFunction('authenticate_');
  const startSwitch = extractFunction('startAdminSwitchAccess_');
  const endSwitch = extractFunction('endAdminSwitchAccess_');
  const dispatcher = source.slice(source.indexOf('function dispatchAuthenticated_'), source.indexOf('\nfunction ', source.indexOf('function dispatchAuthenticated_') + 10));

  assert.match(requireRole, /normalizeRoleList_\(user\.roles\)/,
    'Authorization must use the active target user roles, not the acting Admin roles.');
  assert.match(startSwitch, /adminUser\._isSwitchedAccess/,
    'A switched session must not start another nested switch.');
  assert.match(startSwitch, /targetRoles\.indexOf\('ADMIN'\) !== -1/,
    'An Admin account must never be accepted as a switch target.');
  assert.match(startSwitch, /role === 'GURU_MAPEL' \|\| role === 'WALI_KELAS'/,
    'Switch targets must remain limited to Guru Mapel or Wali Kelas.');
  assert.match(startSwitch, /isSwitchedAccess: true/);
  assert.match(startSwitch, /actingAdminUserId: adminUser\.userId/);
  assert.match(startSwitch, /actingAdminUpdatedAt: String\(adminUser\.updatedAt \|\| ''\)/);
  assert.match(authenticate, /session\.userUpdatedAt[\s\S]*user\.updatedAt/,
    'Changing the target account must invalidate its switched session.');
  assert.match(authenticate, /session\.actingAdminUserId/);
  assert.match(authenticate, /adminUser\.isActive/);
  assert.match(authenticate, /parseJsonArray_\(adminUser\.roles\)\.indexOf\('ADMIN'\)/);
  assert.match(authenticate, /session\.actingAdminUpdatedAt[\s\S]*adminUser\.updatedAt/,
    'Changing or disabling the acting Admin must invalidate the switched session.');
  assert.match(endSwitch, /originalAdminUpdatedAt[\s\S]*admin\.updatedAt/);
  assert.match(endSwitch, /CacheService\.getScriptCache\(\)\.remove\(sessionCacheKey_\(switchedToken\)\)/);
  assert.match(dispatcher, /case 'admin\.switchAccess\.start':[\s\S]*?requireRole_\(user, \['ADMIN'\]\)/);
});


function createPresensiQrTokenHarness(session, user, creatorAllowed = true) {
  const apiError = (code, message) => Object.assign(new Error(message), { apiCode: code });
  const requiredString = (value, label) => {
    const result = String(value || '').trim();
    if (!result) throw apiError('VALIDATION_ERROR', label + ' wajib diisi.');
    return result;
  };
  const getRows = () => [session];
  const normalizeRoles = (value) => Array.isArray(value) ? value : [];
  const signature = (_session, slot) => 'signed-slot-' + slot;
  return new Function(
    'requiredString_', 'getPresensiModuleRows_', 'apiError_', 'normalizeRoleList_',
    'isPresensiQrSessionCreatorAllowed_', 'createPresensiQrSignature_', 'hasActivePiketAssignment_',
    extractFunction('issuePresensiQrToken_') + '; return issuePresensiQrToken_;'
  )(requiredString, getRows, apiError, normalizeRoles, () => creatorAllowed, signature, () => true);
}

test('QR token issuance enforces creator scope and reserves employee QR for Admin or Waka Kurikulum', () => {
  const future = Date.now() + 60_000;
  const makeSession = (target, createdBy = 'teacher-1') => ({
    id: 'SESSION-1', target, createdBy, status: 'AKTIF', expiresAt: future
  });
  const teacher = { userId: 'teacher-1', roles: ['GURU_MAPEL'] };
  const admin = { userId: 'admin-1', roles: ['ADMIN'] };
  const waka = { userId: 'waka-1', roles: ['WAKA_KURIKULUM'] };

  const studentToken = createPresensiQrTokenHarness(makeSession('SISWA'), teacher)({ sessionId: 'SESSION-1' }, teacher);
  assert.equal(studentToken.sessionId, 'SESSION-1');
  assert.match(studentToken.signature, /^signed-slot-/);

  assert.doesNotThrow(() => createPresensiQrTokenHarness(makeSession('GURU', 'other-user'), admin)({ sessionId: 'SESSION-1' }, admin));
  assert.doesNotThrow(() => createPresensiQrTokenHarness(makeSession('GURU', 'other-user'), waka)({ sessionId: 'SESSION-1' }, waka));
  assert.throws(
    () => createPresensiQrTokenHarness(makeSession('GURU'), teacher)({ sessionId: 'SESSION-1' }, teacher),
    (error) => error && error.apiCode === 'FORBIDDEN'
  );
  assert.doesNotThrow(
    () => createPresensiQrTokenHarness(makeSession('SISWA', 'other-user'), teacher)({ sessionId: 'SESSION-1' }, teacher)
  );
  assert.throws(
    () => createPresensiQrTokenHarness(makeSession('PKL'), admin)({ sessionId: 'SESSION-1' }, admin),
    (error) => error && error.apiCode === 'FORBIDDEN'
  );
  assert.throws(
    () => createPresensiQrTokenHarness({ ...makeSession('SISWA'), expiresAt: Date.now() - 1 }, teacher)({ sessionId: 'SESSION-1' }, teacher),
    (error) => error && error.apiCode === 'SESSION_NOT_FOUND'
  );
  assert.throws(
    () => createPresensiQrTokenHarness(makeSession('SISWA'), teacher, false)({ sessionId: 'SESSION-1' }, teacher),
    (error) => error && error.apiCode === 'SESSION_NOT_ALLOWED'
  );
});


function createAdminSwitchPinConfigurationTestHarness(initialProperties = {}) {
  const properties = { ...initialProperties };
  const apiError = (code, message) => Object.assign(new Error(message), { apiCode: code });
  const store = {
    getProperty: (key) => Object.prototype.hasOwnProperty.call(properties, key) ? properties[key] : null,
    setProperty: (key, value) => { properties[key] = String(value); },
    setProperties: (values) => Object.keys(values).forEach((key) => { properties[key] = String(values[key]); }),
    deleteProperty: (key) => { delete properties[key]; }
  };
  const hashPassword = (password, salt, iterations) => 'hash:' + String(password) + ':' + salt + ':' + iterations;
  const randomHex = () => 'a'.repeat(32);
  const constantTimeEquals = (left, right) => left === right;
  const propertiesService = { getScriptProperties: () => store };
  const configure = () => {
    const accessToken = String(store.getProperty('ADMIN_SWITCH_TOKEN_SETUP') || '');
    if (!/^\d{6}$/.test(accessToken)) {
      throw new Error('ADMIN_SWITCH_TOKEN_SETUP wajib berisi kode angka tepat 6 digit.');
    }
    const salt = randomHex(16);
    const iterations = 10000;
    const hash = hashPassword(accessToken, salt, iterations);
    store.setProperties({
      ADMIN_SWITCH_PIN_SALT: salt,
      ADMIN_SWITCH_PIN_HASH: hash,
      ADMIN_SWITCH_PIN_ITERATIONS: String(iterations)
    });
    store.deleteProperty('ADMIN_SWITCH_TOKEN_SETUP');
    store.deleteProperty('ADMIN_SWITCH_PIN_SETUP');
    store.deleteProperty('ADMIN_SWITCH_PIN_FAILURES');
    return { configured: true };
  };
  const verify = new Function(
    'PropertiesService', 'apiError_', 'hashPassword_', 'constantTimeEquals_',
    extractFunction('verifyAdminSwitchPin_') + '; return verifyAdminSwitchPin_;'
  )(propertiesService, apiError, hashPassword, constantTimeEquals);
  return { properties, configure, verify };
}

test('Admin switch PIN setup stores only salted hash and removes the plaintext setup property', () => {
  const harness = createAdminSwitchPinConfigurationTestHarness({ ADMIN_SWITCH_TOKEN_SETUP: '123456' });
  assert.deepEqual(harness.configure(), { configured: true });
  assert.equal(harness.properties.ADMIN_SWITCH_PIN_SALT, 'a'.repeat(32));
  assert.equal(harness.properties.ADMIN_SWITCH_PIN_HASH, 'hash:123456:' + 'a'.repeat(32) + ':10000');
  assert.equal(harness.properties.ADMIN_SWITCH_PIN_ITERATIONS, '10000');
  assert.equal(Object.hasOwn(harness.properties, 'ADMIN_SWITCH_TOKEN_SETUP'), false);
  assert.equal(Object.hasOwn(harness.properties, 'ADMIN_SWITCH_PIN_SETUP'), false);
});

test('Admin switch PIN locks after five failures and blocks even the correct PIN during lockout', () => {
  const harness = createAdminSwitchPinConfigurationTestHarness({
    ADMIN_SWITCH_PIN_SALT: 'salt',
    ADMIN_SWITCH_PIN_HASH: 'hash:123456:salt:10000',
    ADMIN_SWITCH_PIN_ITERATIONS: '10000'
  });
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    assert.throws(() => harness.verify('000000', 'admin-1'), (error) => error && error.apiCode === 'INVALID_TOKEN');
  }
  assert.throws(
    () => harness.verify('000000', 'admin-1'),
    (error) => error && error.apiCode === 'TOKEN_LOCKED'
  );
  const state = JSON.parse(harness.properties['ADMIN_SWITCH_PIN_FAILURES_admin-1'] || '{}');
  assert.equal(state.failedAttempts, 0);
  assert.ok(state.lockUntil > Date.now());
  assert.throws(
    () => harness.verify('123456', 'admin-1'),
    (error) => error && error.apiCode === 'TOKEN_LOCKED'
  );
});

test('Admin switch PIN success clears the per-admin failed-attempt counter', () => {
  const harness = createAdminSwitchPinConfigurationTestHarness({
    ADMIN_SWITCH_PIN_SALT: 'salt',
    ADMIN_SWITCH_PIN_HASH: 'hash:123456:salt:10000',
    ADMIN_SWITCH_PIN_ITERATIONS: '10000',
    'ADMIN_SWITCH_PIN_FAILURES_admin-1': JSON.stringify({ failedAttempts: 3, lockUntil: 0 })
  });
  assert.equal(harness.verify('123456', 'admin-1'), undefined);
  assert.equal(Object.hasOwn(harness.properties, 'ADMIN_SWITCH_PIN_FAILURES_admin-1'), false);
});
