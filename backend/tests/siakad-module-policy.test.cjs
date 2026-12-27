'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');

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
    ownsAttendance: new Function(extractFunction('isAttendanceRecordOwnedByUser_') + '; return isAttendanceRecordOwnedByUser_;')()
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


test('Admin ditolak untuk seluruh modul Presensi Online termasuk akun multi-role', () => {
  for (const moduleKey of ['presensi.config', 'presensi.sessions', 'presensi.piketAssignments', 'presensi.pklSites', 'presensi.requests', 'presensi.audit', 'presensi.records']) {
    assert.throws(
      () => check(moduleKey, { roles: ['ADMIN'] }, 'read'),
      (error) => error && error.code === 'FORBIDDEN',
      moduleKey + ' harus menolak Admin'
    );
    assert.throws(
      () => check(moduleKey, { roles: ['ADMIN', 'WAKA_KURIKULUM'] }, 'read'),
      (error) => error && error.code === 'FORBIDDEN',
      moduleKey + ' harus menolak akun yang juga memiliki role Admin'
    );
  }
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
