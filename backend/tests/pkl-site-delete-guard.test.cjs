'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');

function extractFunction(name) {
  const start = source.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'Backend function ' + name + ' must exist.');
  const end = source.indexOf('\nfunction ', start + 10);
  return source.slice(start, end === -1 ? source.length : end);
}

test('PKL site deletion guard detects historical PKL attendance references', () => {
  const attendance = [
    { target: 'PKL', siteId: 'site-1' },
    { target: 'SISWA', siteId: 'site-2' },
    { target: 'PKL', siteId: 'site-3' }
  ];
  const isReferenced = new Function(
    'getPresensiModuleRows_',
    extractFunction('isPklSiteReferencedByAttendance_') + '; return isPklSiteReferencedByAttendance_;'
  )((key) => key === 'presensi.records' ? attendance : []);

  assert.equal(isReferenced('site-1'), true);
  assert.equal(isReferenced('site-2'), false);
  assert.equal(isReferenced('site-3'), true);
  assert.equal(isReferenced('unknown-site'), false);
  assert.equal(isReferenced(''), false);
});

test('delete API blocks removal of PKL sites referenced by attendance history', () => {
  const start = source.indexOf('function deleteSIAKADRecord_(');
  const end = source.indexOf('\nfunction ', start + 10);
  const deletion = source.slice(start, end === -1 ? source.length : end);

  assert.match(deletion, /access\.key === 'presensi\.pklSites' && isPklSiteReferencedByAttendance_\(id\)/);
  assert.match(deletion, /Nonaktifkan lokasi ini; jangan hapus/);
});
