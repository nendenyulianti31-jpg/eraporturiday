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

test('Kepala Sekolah may read finance but cannot write payroll', () => {
  const user = { roles: ['KEPALA_SEKOLAH'] };
  assert.doesNotThrow(() => check('bendahara.payroll', user, 'read'));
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
