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
    'getPresensiModuleRows_', 'apiError_',
    extractFunction('isPklSiteReferencedByAttendance_') + '; return isPklSiteReferencedByAttendance_;'
  )((key) => key === 'presensi.records' ? attendance : [],
    (code, message) => Object.assign(new Error(message), { code }));

  assert.equal(isReferenced('site-1'), true);
  assert.equal(isReferenced('site-2'), false);
  assert.equal(isReferenced('site-3'), true);
  assert.equal(isReferenced('unknown-site'), false);
  assert.throws(() => isReferenced(''), (error) => error.code === 'DATA_INCONSISTENT');
});

test('delete API blocks removal of PKL sites referenced by attendance history', () => {
  const start = source.indexOf('function deleteSIAKADRecord_(');
  const end = source.indexOf('\nfunction ', start + 10);
  const deletion = source.slice(start, end === -1 ? source.length : end);

  assert.match(deletion, /access\.key === 'presensi\.pklSites' && isPklSiteReferencedByAttendance_\(id\)/);
  assert.match(deletion, /Nonaktifkan lokasi ini; jangan hapus/);
});

test('PKL placement deletion guard preserves placements linked to attendance by student identity', () => {
  const student = { studentId: 'student-9', nis: 'NIS-009' };
  const attendance = [
    { target: 'PKL', personId: ' student-9 ' },
    { target: 'SISWA', personId: 'student-9' },
    { target: 'PKL', personId: 'student-10' }
  ];
  const findUniqueStudentByNis = (nis) => String(nis).trim() === 'NIS-009' ? student : null;
  const isReferenced = new Function(
    'findUniqueStudentByNis_', 'getPresensiModuleRows_', 'apiError_',
    extractFunction('isPklPlacementReferencedByAttendance_') + '; return isPklPlacementReferencedByAttendance_;'
  )(findUniqueStudentByNis, (key) => key === 'presensi.records' ? attendance : [], (code, message) => new Error(message));
  assert.equal(isReferenced({ nis: 'NIS-009' }), true);
  assert.throws(() => isReferenced({ nis: 'NIS-010' }), /Penempatan PKL merujuk NIS yang tidak ditemukan/);
  assert.throws(() => isReferenced({ nis: '' }), /Penempatan PKL tidak memiliki NIS siswa/);
});

test('DUDI partner deletion guard detects historical placement and site references', () => {
  const placements = [{ company: 'PT Industri Jaya' }];
  const sites = [{ name: 'CV Mitra Teknik' }];
  const isReferenced = new Function(
    'getPresensiModuleRows_', 'apiError_',
    extractFunction('isPklPartnerReferenced_') + '; return isPklPartnerReferenced_;'
  )(
    (key) => key === 'hubin.placements' ? placements : key === 'presensi.pklSites' ? sites : [],
    (code, message) => Object.assign(new Error(message), { code })
  );
  assert.equal(isReferenced('pt industri jaya'), true);
  assert.equal(isReferenced('CV Mitra Teknik'), true);
  assert.equal(isReferenced('Mitra Baru'), false);
  assert.throws(() => isReferenced(''), /Nama mitra DUDI kosong/);
});

test('delete API protects PKL placements and DUDI partners with linked records', () => {
  const start = source.indexOf('function deleteSIAKADRecord_(');
  const end = source.indexOf('\nfunction ', start + 10);
  const deletion = source.slice(start, end === -1 ? source.length : end);
  assert.match(deletion, /access\.key === 'hubin\.placements' && isPklPlacementReferencedByAttendance_\(record\)/);
  assert.match(deletion, /access\.key === 'hubin\.partners' && isPklPartnerReferenced_\(record\.name\)/);
});

test('save API prevents changing PKL identities already referenced by attendance history', () => {
  const start = source.indexOf('function saveSIAKADRecord_(');
  const end = source.indexOf('\nfunction ', start + 10);
  const save = source.slice(start);
  assert.match(save, /access\.key === 'presensi\.pklSites'[\s\S]*?isPklSiteReferencedByAttendance_\(record\.id\)/);
  assert.match(save, /access\.key === 'hubin\.partners'[\s\S]*?isPklPartnerReferenced_\(previousRecord\.name\)/);
  assert.match(save, /access\.key === 'hubin\.placements'[\s\S]*?isPklPlacementReferencedByAttendance_\(previousRecord\)/);
  assert.match(save, /\['student', 'nis', 'className', 'program', 'company'\]\.some\(function \(field\)/);
  assert.match(save, /Pertahankan identitas tersebut; perbarui status penempatan saja/);
});

test('PKL attendance write lock revalidates active placement, site and partner', () => {
  const start = source.indexOf('function savePresensiRecord_(');
  const end = source.indexOf('\nfunction ', start + 10);
  const save = source.slice(start);
  assert.match(save, /withWriteLock_\(function \(\) \{/);
  assert.match(save, /getActivePklPlacementsForNis_\(record\.nis\)/);
  assert.match(save, /String\(site\.id \|\| ''\) === String\(record\.siteId \|\| ''\)/);
  assert.match(save, /isActivePklPartnerCompany_\(currentSite\.name\)/);
  assert.match(save, /Penempatan, mitra, atau konfigurasi lokasi PKL berubah saat presensi diproses/);
});

test('PKL attendance snapshots geofence settings and rejects concurrent site changes', () => {
  const submitStart = source.indexOf('function submitPklPresensi_(');
  const submitEnd = source.indexOf('\nfunction ', submitStart + 10);
  const submit = source.slice(submitStart, submitEnd === -1 ? source.length : submitEnd);
  assert.match(submit, /siteLatitude: siteLat, siteLongitude: siteLng, siteGeofenceRadius: radius/);
  const saveStart = source.indexOf('function savePresensiRecord_(');
  const saveEnd = source.indexOf('\nfunction ', saveStart + 10);
  const save = source.slice(saveStart);
  assert.match(save, /Number\(currentSite\.latitude\) === Number\(record\.siteLatitude\)/);
  assert.match(save, /Number\(currentSite\.longitude\) === Number\(record\.siteLongitude\)/);
  assert.match(save, /currentRadius === Number\(record\.siteGeofenceRadius\)/);
});

test('PKL attendance requires an active placement within its start and end dates', () => {
  const helperStart = source.indexOf('function isPklPlacementWithinDateRange_(');
  const helperEnd = source.indexOf('\nfunction ', helperStart + 10);
  const helper = source.slice(helperStart, helperEnd === -1 ? source.length : helperEnd);
  assert.match(helper, /startDate <= targetDate && targetDate <= endDate/);
  const submitStart = source.indexOf('function submitPklPresensi_(');
  const submitEnd = source.indexOf('\nfunction ', submitStart + 10);
  const submit = source.slice(submitStart, submitEnd === -1 ? source.length : submitEnd);
  assert.match(submit, /isPklPlacementWithinDateRange_\(activePlacements\[0\], date\)/);
  const saveStart = source.indexOf('function savePresensiRecord_(');
  const saveEnd = source.indexOf('\nfunction ', saveStart + 10);
  const save = source.slice(saveStart, saveEnd === -1 ? source.length : saveEnd);
  assert.match(save, /isPklPlacementWithinDateRange_\(currentPlacement\[0\], record\.date\)/);
});

test('PKL placement dates cannot be changed after attendance history exists', () => {
  const guard = source.slice(source.indexOf('function saveSIAKADRecord_('));
  assert.match(guard, /String\(previousRecord\.startDate \|\| ''\) !== String\(record\.startDate \|\| ''\)/);
  assert.match(guard, /String\(previousRecord\.endDate \|\| ''\) !== String\(record\.endDate \|\| ''\)/);
  assert.match(guard, /isPklPlacementReferencedByAttendance_\(previousRecord\)/);
  assert.match(guard, /Periode tanggal penempatan sudah memiliki riwayat presensi PKL/);
});


test('PKL daily duplicate lookup normalizes historical identity and target values', () => {
  const hasAttendance = new Function(
    'personId', 'date', 'records',
    extractFunction('hasPklAttendanceForDate_') + '; return hasPklAttendanceForDate_;'
  )();
  const records = [
    { target: ' pkl ', personId: ' student-9 ', date: ' 2026-12-27 ' },
    { target: 'SISWA', personId: 'student-9', date: '2026-12-27' },
    { target: 'PKL', personId: 'student-10', date: '2026-12-27' }
  ];
  assert.equal(hasAttendance('student-9', '2026-12-27', records), true);
  assert.equal(hasAttendance('student-9', '2026-12-28', records), false);
  assert.equal(hasAttendance('student-10', '2026-12-27', records), true);
  assert.equal(hasAttendance('', '2026-12-27', records), false);
});

test('PKL student attendance reference rejects an empty student identity', () => {
  const isReferenced = new Function(
    'getPresensiModuleRows_', 'apiError_',
    extractFunction('isPklStudentReferencedByAttendance_') + '; return isPklStudentReferencedByAttendance_;'
  )(() => [], (code, message) => Object.assign(new Error(message), { code }));
  assert.throws(() => isReferenced(''), (error) => error.code === 'DATA_INCONSISTENT');
});

test('PKL student attendance reference lookup trims historical person IDs', () => {
  const attendance = [
    { target: 'PKL', personId: ' student-9 ' },
    { target: 'SISWA', personId: 'student-9' },
    { target: 'PKL', personId: 'student-10' }
  ];
  const isReferenced = new Function(
    'getPresensiModuleRows_', 'apiError_',
    extractFunction('isPklStudentReferencedByAttendance_') + '; return isPklStudentReferencedByAttendance_;'
  )((key) => key === 'presensi.records' ? attendance : [],
    (code, message) => Object.assign(new Error(message), { code }));

  assert.equal(isReferenced('student-9'), true);
  assert.equal(isReferenced('student-10'), true);
  assert.equal(isReferenced('student-11'), false);
});

test('student NIS and master record cannot be changed or deleted after PKL attendance history exists', () => {
  const helperStart = source.indexOf('function isPklStudentReferencedByAttendance_(');
  const helperEnd = source.indexOf('\nfunction ', helperStart + 10);
  const helper = source.slice(helperStart, helperEnd === -1 ? source.length : helperEnd);
  assert.match(helper, /record\.target \|\| ''\)\.trim\(\)\.toUpperCase\(\) === 'PKL'/);
  assert.match(helper, /record\.personId \|\| ''\)\.trim\(\) === id/);

  const placementStart = source.indexOf('function isPklStudentReferencedByPlacement_(');
  const placementEnd = source.indexOf('\nfunction ', placementStart + 10);
  const placement = source.slice(placementStart, placementEnd === -1 ? source.length : placementEnd);
  assert.match(placement, /findUniqueEntityById_\('Siswa', id\)/);
  assert.match(placement, /getPresensiModuleRows_\('hubin\.placements'\)/);
  assert.match(placement, /placement\.nis/);

  const classGuardStart = source.indexOf('function assertStudentClassChangeSafe_(');
  const classGuardEnd = source.indexOf('\nfunction ', classGuardStart + 10);
  const classGuard = source.slice(classGuardStart, classGuardEnd === -1 ? source.length : classGuardEnd);
  assert.match(classGuard, /isPklStudentReferencedByPlacement_\(studentId\)/);
  assert.match(classGuard, /usedIn\.push\('Penempatan PKL'\)/);

  const updateStart = source.indexOf('function adminUpdateEntity_(');
  const updateEnd = source.indexOf('\nfunction ', updateStart + 10);
  const update = source.slice(updateStart, updateEnd === -1 ? source.length : updateEnd);
  assert.match(update, /entity === 'Siswa'[\s\S]*?isPklStudentReferencedByAttendance_\(current\.studentId\)/);
  assert.match(update, /isPklStudentReferencedByPlacement_\(current\.studentId\)/);
  assert.match(update, /NIS siswa sudah terikat dengan data penempatan atau riwayat presensi PKL/);

  const deleteStart = source.indexOf('function assertCanDeleteEntity_(');
  const deleteEnd = source.indexOf('\nfunction ', deleteStart + 10);
  const deletion = source.slice(deleteStart, deleteEnd === -1 ? source.length : deleteEnd);
  assert.match(deletion, /entity === 'Siswa'[\s\S]*?isPklStudentReferencedByAttendance_\(id\)/);
  assert.match(deletion, /Siswa masih memiliki data penempatan atau riwayat presensi PKL/);
});

test('PKL monitoring updates are restricted to the existing record owner', () => {
  const start = source.indexOf('function saveSIAKADRecord_(');
  const end = source.indexOf('\nfunction ', start + 10);
  const save = source.slice(start, end === -1 ? source.length : end);
  assert.match(save, /previousTeacherUserId/);
  assert.match(save, /previousTeacherUsername/);
  assert.match(save, /belongsToCurrentTeacher/);
  assert.match(save, /Guru hanya dapat memperbarui monitoring yang dibuat atau menjadi tanggung jawab akunnya sendiri/);
});


test('PKL placement history referenced by monitoring cannot be edited or deleted', () => {
  const placement = {
    student: 'Siswa A', className: 'XII RPL 1', program: 'RPL',
    company: 'PT Industri Jaya', startDate: '2026-01-01', endDate: '2026-06-30'
  };
  const monitoring = [{
    student: 'siswa a', className: 'xii rpl 1', program: 'rpl',
    company: 'pt industri jaya', date: '2026-03-15'
  }];
  const rangeStart = source.indexOf('function isPklPlacementWithinDateRange_(');
  const rangeEnd = source.indexOf('\nfunction ', rangeStart + 10);
  const rangeFn = source.slice(rangeStart, rangeEnd === -1 ? source.length : rangeEnd);
  const helperStart = source.indexOf('function isPklPlacementReferencedByMonitoring_(');
  const helperEnd = source.indexOf('\nfunction ', helperStart + 10);
  const helperFn = source.slice(helperStart, helperEnd === -1 ? source.length : helperEnd);
  const isReferenced = new Function('getPresensiModuleRows_', rangeFn + ';' + helperFn + '; return isPklPlacementReferencedByMonitoring_;')(
    (key) => key === 'hubin.monitorings' ? monitoring : []
  );
  assert.equal(isReferenced(placement), true);
  assert.equal(isReferenced(Object.assign({}, placement, { company: 'Mitra Lain' })), false);
  assert.equal(isReferenced(Object.assign({}, placement, { endDate: '2026-03-01' })), false);

  const saveStart = source.indexOf('function saveSIAKADRecord_(');
  const saveEnd = source.indexOf('\nfunction ', saveStart + 10);
  const save = source.slice(saveStart, saveEnd === -1 ? source.length : saveEnd);
  assert.match(save, /isPklPlacementReferencedByMonitoring_\(previousRecord\)/);
  assert.match(save, /\['student', 'nis', 'className', 'program', 'company', 'startDate', 'endDate'\]\.some/);
  assert.match(save, /Identitas atau periode penempatan sudah digunakan dalam riwayat monitoring PKL/);

  const deleteStart = source.indexOf('function deleteSIAKADRecord_(');
  const deleteEnd = source.indexOf('\nfunction ', deleteStart + 10);
  const deletion = source.slice(deleteStart, deleteEnd === -1 ? source.length : deleteEnd);
  assert.match(deletion, /isPklPlacementReferencedByMonitoring_\(record\)/);
  assert.match(deletion, /Penempatan PKL sudah digunakan dalam riwayat monitoring/);
});


test('PKL monitoring requires exactly one matching placement', () => {
  const rangeStart = source.indexOf('function isPklPlacementWithinDateRange_(');
  const rangeEnd = source.indexOf('\nfunction ', rangeStart + 10);
  const rangeFn = source.slice(rangeStart, rangeEnd === -1 ? source.length : rangeEnd);
  const matchStart = source.indexOf('function getMatchingPklPlacementsForMonitoring_(');
  const matchEnd = source.indexOf('\nfunction ', matchStart + 10);
  const matchFn = source.slice(matchStart, matchEnd === -1 ? source.length : matchEnd);
  const rows = [
    { moduleKey: 'hubin.placements', payload: {
      student: 'Siswa A', className: 'XII RPL 1', program: 'RPL',
      company: 'PT Industri Jaya', status: 'Berjalan',
      startDate: '2026-01-01', endDate: '2026-06-30'
    }}
  ];
  const findMatches = new Function(
    'getRows_', 'parseSIAKADPayload_', 'isPklPlacementWithinDateRange_',
    rangeFn + ';' + matchFn + '; return getMatchingPklPlacementsForMonitoring_;'
  )(
    () => rows,
    (row) => row.payload,
    (placement, date) => placement.startDate <= date && date <= placement.endDate
  );
  const record = {
    student: 'siswa a', className: 'xii rpl 1', program: 'rpl',
    company: 'pt industri jaya'
  };
  assert.equal(findMatches(record, '2026-03-15').length, 1);
  rows.push(Object.assign({}, rows[0]));
  assert.equal(findMatches(record, '2026-03-15').length, 2);
  assert.equal(findMatches(record, '2026-07-01').length, 0);

  const start = source.indexOf('function saveSIAKADRecord_(');
  const end = source.indexOf('\nfunction ', start + 10);
  const save = source.slice(start, end === -1 ? source.length : end);
  assert.match(save, /matchingPlacements\.length > 1/);
  assert.match(save, /DATA_INCONSISTENT/);
  assert.match(save, /matchingPlacements\.length !== 1/);
});


test('mentor assignment history referenced by monitoring cannot be reassigned or deleted', () => {
  const assignment = {
    teacherUserId: 'teacher-7', username: 'guru.tujuh',
    className: 'XII RPL 1', program: 'RPL'
  };
  const monitoring = [{
    teacherUserId: 'teacher-7', teacherUsername: 'guru.tujuh',
    className: 'xii rpl 1', program: 'rpl'
  }];
  const helperStart = source.indexOf('function isHubinMentorAssignmentReferencedByMonitoring_(');
  const helperEnd = source.indexOf('\nfunction ', helperStart + 10);
  const helper = source.slice(helperStart, helperEnd === -1 ? source.length : helperEnd);
  const isReferenced = new Function(
    'getPresensiModuleRows_', 'apiError_', helper + '; return isHubinMentorAssignmentReferencedByMonitoring_;'
  )(
    (key) => key === 'hubin.monitorings' ? monitoring : [],
    (code, message) => Object.assign(new Error(message), { code })
  );
  assert.equal(isReferenced(assignment), true);
  assert.equal(isReferenced(Object.assign({}, assignment, { className: 'XII TKR 1' })), false);
  assert.equal(isReferenced(Object.assign({}, assignment, { teacherUserId: 'teacher-8' })), false);
  assert.throws(
    () => isReferenced(Object.assign({}, assignment, { className: '' })),
    /Identitas penugasan guru pembimbing PKL tidak lengkap/
  );
  assert.throws(
    () => isReferenced(Object.assign({}, assignment, { teacherUserId: '', username: '' })),
    /Identitas penugasan guru pembimbing PKL tidak lengkap/
  );

  const saveStart = source.indexOf('function saveSIAKADRecord_(');
  const saveEnd = source.indexOf('\nfunction ', saveStart + 10);
  const save = source.slice(saveStart, saveEnd === -1 ? source.length : saveEnd);
  assert.match(save, /assignmentIdentityChanged && isHubinMentorAssignmentReferencedByMonitoring_\(previousAssignment\)/);
  assert.match(save, /Pertahankan penugasan lama dan buat penugasan baru/);

  const deleteStart = source.indexOf('function deleteSIAKADRecord_(');
  const deleteEnd = source.indexOf('\nfunction ', deleteStart + 10);
  const deletion = source.slice(deleteStart, deleteEnd === -1 ? source.length : deleteEnd);
  assert.match(deletion, /access\.key === 'hubin\.mentorAssignments' && isHubinMentorAssignmentReferencedByMonitoring_\(record\)/);
  assert.match(deletion, /Ubah status menjadi Dicabut/);
});


test('former mentor retains read access to owned monitoring history without retaining edit rights', () => {
  const helperStart = source.indexOf('function isHubinMonitoringOwnedByTeacher_(');
  const helperEnd = source.indexOf('\nfunction ', helperStart + 10);
  const helper = source.slice(helperStart, helperEnd === -1 ? source.length : helperEnd);
  const owns = new Function(helper + '; return isHubinMonitoringOwnedByTeacher_;')();
  const oldRecord = { teacherUserId: 'teacher-old', teacherUsername: 'old.mentor' };
  assert.equal(owns(oldRecord, 'old.mentor', 'teacher-old'), true);
  assert.equal(owns(oldRecord, 'new.mentor', 'teacher-new'), false);
  assert.equal(owns({ teacherUsername: 'old.mentor' }, 'old.mentor', ''), true);
  assert.equal(owns({ teacherUsername: '' }, 'new.mentor', 'teacher-new'), false);

  const listStart = source.indexOf('function listSIAKADRecords_(');
  const listEnd = source.indexOf('\nfunction ', listStart + 10);
  const list = source.slice(listStart, listEnd === -1 ? source.length : listEnd);
  assert.match(list, /isHubinTeacherScopeMatch_\(record, teacherScopes\) \|\|\s*isHubinMonitoringOwnedByTeacher_\(record, teacherUsername, user\.userId\)/);

  const saveStart = source.indexOf('function saveSIAKADRecord_(');
  const saveEnd = source.indexOf('\nfunction ', saveStart + 10);
  const save = source.slice(saveStart, saveEnd === -1 ? source.length : saveEnd);
  assert.match(save, /Boolean\(previousTeacherUsername\) && previousTeacherUsername === teacherUsername/);
  assert.match(save, /Guru hanya dapat memperbarui monitoring yang dibuat atau menjadi tanggung jawab akunnya sendiri/);

  // Combined Guru Mapel + Kaprog accounts must use the same historical-owner
  // read rule; an earlier narrower filter must not discard former-mentor rows.
  assert.doesNotMatch(list, /roles\.indexOf\('GURU_MAPEL'\) !== -1 && roles\.indexOf\('KAPROG'\) !== -1[\s\S]*?access\.key === 'hubin\.monitorings'/);
});


test('account changes cannot orphan active Hubin assignments or legacy username references', () => {
  const start = source.indexOf('function updateUser_(');
  const end = source.indexOf('\nfunction ', start + 10);
  const update = source.slice(start, end === -1 ? source.length : end);
  assert.match(update, /activeHubinMentorAssignments/);
  assert.match(update, /disablingAccount \|\| removingTeacherRole/);
  assert.match(update, /Cabut penugasan Hubin terlebih dahulu/);
  assert.match(update, /legacyHubinIdentityReferences/);
  assert.match(update, /String\(record\.teacherUserId \|\| ''\)\.trim\(\)/);
  assert.match(update, /hubin\.mentorAssignments/);
  assert.match(update, /hubin\.monitorings/);
  assert.match(update, /presensi\.piketAssignments/);
  assert.match(update, /Username tidak dapat diubah karena masih menjadi identitas/);
});

test('PKL attendance write guard binds the attendance person ID to the matching master student NIS', () => {
  const start = source.indexOf('function savePresensiRecord_(');
  const end = source.indexOf('\nfunction ', start + 10);
  const save = source.slice(start, end === -1 ? source.length : end);
  assert.match(save, /findUniqueEntityById_\('Siswa', record\.personId\)/);
  assert.match(save, /pklStudent\.nis \|\| ''\)\.trim\(\)\.toLowerCase\(\) !== String\(record\.nis \|\| ''\)/);
  assert.match(save, /Identitas siswa dan NIS pada catatan presensi PKL tidak cocok dengan Master Siswa/);
});


test('PKL placement guard prevents a student from holding two active placements', () => {
  const placements = [
    { id: 'placement-1', nis: 'NIS-009', status: 'Berjalan' },
    { id: 'placement-2', nis: 'NIS-010', status: 'Selesai' },
    { id: 'placement-3', nis: 'NIS-011', status: 'Menunggu Penempatan' }
  ];
  const hasOther = new Function(
    'getPresensiModuleRows_',
    extractFunction('hasOtherActivePklPlacement_') + '; return hasOtherActivePklPlacement_;'
  )((key) => key === 'hubin.placements' ? placements : []);

  assert.equal(hasOther('NIS-009', 'placement-2'), true);
  assert.equal(hasOther('NIS-009', 'placement-1'), false);
  assert.equal(hasOther('NIS-010', 'placement-1'), false);
  assert.equal(hasOther('NIS-011', 'placement-1'), false);
  assert.equal(hasOther('', 'placement-1'), false);
});

test('PKL placement save enforces a single active placement per student', () => {
  const start = source.indexOf("if (access.key === 'hubin.placements') {", source.indexOf('function saveSIAKADRecord_('));
  assert.notEqual(start, -1);
  const end = source.indexOf("\n    if (access.key === 'hubin.mentorAssignments')", start);
  const placementValidation = source.slice(start, end);
  assert.match(placementValidation, /placementStatus === 'Berjalan' && hasOtherActivePklPlacement_\(nis, record\.id\)/);
  assert.match(placementValidation, /Siswa sudah memiliki penempatan PKL yang sedang berjalan/);
});

test('PKL placement monitoring reference matches identity and inclusive placement dates', () => {
  const monitoring = [
    { student: 'Siswa A', className: 'X-RPL.1', program: 'RPL', company: 'PT Maju', date: '2026-08-01' },
    { student: 'Siswa B', className: 'X-RPL.1', program: 'RPL', company: 'PT Maju', date: '2026-08-01' },
    { student: 'Siswa A', className: 'X-RPL.1', program: 'RPL', company: 'PT Lain', date: '2026-08-01' },
    { student: 'Siswa A', className: 'X-RPL.1', program: 'RPL', company: 'PT Maju', date: '2026-09-01' }
  ];
  const withinRange = new Function(
    extractFunction('isPklPlacementWithinDateRange_') + '; return isPklPlacementWithinDateRange_;'
  )();
  const isReferenced = new Function(
    'getPresensiModuleRows_', 'isPklPlacementWithinDateRange_', 'apiError_',
    extractFunction('isPklPlacementReferencedByMonitoring_') + '; return isPklPlacementReferencedByMonitoring_;'
  )(
    (key) => key === 'hubin.monitorings' ? monitoring : [],
    withinRange,
    (code, message) => Object.assign(new Error(message), { code })
  );
  const placement = {
    student: 'Siswa A', className: 'X-RPL.1', program: 'RPL',
    company: 'PT Maju', startDate: '2026-08-01', endDate: '2026-08-31'
  };

  assert.equal(isReferenced(placement), true);
  assert.equal(isReferenced(Object.assign({}, placement, { student: 'Siswa C' })), false);
  assert.equal(isReferenced(Object.assign({}, placement, { company: 'PT Tidak Cocok' })), false);
  assert.equal(isReferenced(Object.assign({}, placement, { startDate: '2026-08-02' })), false);
  assert.equal(isReferenced(Object.assign({}, placement, { endDate: '2026-07-31' })), false);
  assert.equal(isReferenced(Object.assign({}, placement, { student: '' })), true);
});

test('student placement reference fails closed for incomplete student identity', () => {
  const studentRows = [
    { studentId: 'student-1', nis: 'NIS-001' },
    { studentId: 'student-no-nis', nis: '' }
  ];
  const placements = [
    { nis: 'nis-001', status: 'Selesai' },
    { nis: 'NIS-002', status: 'Berjalan' }
  ];
  const apiError_ = (code, message) => Object.assign(new Error(message), { code });
  const isReferenced = new Function(
    'findUniqueEntityById_', 'getPresensiModuleRows_', 'apiError_',
    extractFunction('isPklStudentReferencedByPlacement_') + '; return isPklStudentReferencedByPlacement_;'
  )((entity, id) => entity === 'Siswa' ? studentRows.find((row) => row.studentId === id) || null : null,
    (key) => key === 'hubin.placements' ? placements : [], apiError_);

  assert.equal(isReferenced('student-1'), true);
  assert.throws(() => isReferenced('student-unknown'), (error) => error.code === 'DATA_INCONSISTENT');
  assert.throws(() => isReferenced('student-no-nis'), (error) => error.code === 'DATA_INCONSISTENT');
  assert.throws(() => isReferenced(''), (error) => error.code === 'DATA_INCONSISTENT');
});

test('student master cannot change NIS or be deleted while linked to PKL placement', () => {
  const updateStart = source.indexOf('function adminUpdateEntity_(');
  const updateEnd = source.indexOf('\nfunction ', updateStart + 10);
  const update = source.slice(updateStart, updateEnd === -1 ? source.length : updateEnd);
  assert.match(update, /entity === 'Siswa'[\s\S]*?isPklStudentReferencedByAttendance_\(current\.studentId\) \|\| isPklStudentReferencedByPlacement_\(current\.studentId\)/);
  assert.match(update, /NIS siswa sudah terikat dengan data penempatan atau riwayat presensi PKL/);

  const deleteStart = source.indexOf('function assertCanDeleteEntity_(');
  const deleteEnd = source.indexOf('\nfunction ', deleteStart + 10);
  const deletion = source.slice(deleteStart, deleteEnd === -1 ? source.length : deleteEnd);
  assert.match(deletion, /entity === 'Siswa'[\s\S]*?isPklStudentReferencedByAttendance_\(id\) \|\| isPklStudentReferencedByPlacement_\(id\)/);
  assert.match(deletion, /Siswa masih memiliki data penempatan atau riwayat presensi PKL/);
});

test('PKL placement with incomplete identity still protects matching monitoring history', () => {
  const monitoring = [
    { student: 'Siswa A', className: 'X-RPL.1', program: 'RPL', company: 'PT Maju', date: '2026-08-10' },
    { student: 'Siswa B', className: 'X-RPL.1', program: 'RPL', company: 'PT Maju', date: '2026-08-10' }
  ];
  const withinRange = new Function(
    extractFunction('isPklPlacementWithinDateRange_') + '; return isPklPlacementWithinDateRange_;'
  )();
  const isReferenced = new Function(
    'getPresensiModuleRows_', 'isPklPlacementWithinDateRange_', 'apiError_',
    extractFunction('isPklPlacementReferencedByMonitoring_') + '; return isPklPlacementReferencedByMonitoring_;'
  )(
    (key) => key === 'hubin.monitorings' ? monitoring : [],
    withinRange,
    (code, message) => Object.assign(new Error(message), { code })
  );
  const incompletePlacement = {
    student: 'Siswa A', className: 'X-RPL.1', program: 'RPL',
    startDate: '2026-08-01', endDate: '2026-08-31'
  };

  assert.equal(isReferenced(incompletePlacement), true);
  assert.equal(isReferenced(Object.assign({}, incompletePlacement, { student: 'Siswa C' })), false);
  assert.throws(
    () => isReferenced({ student: 'Siswa A', startDate: '2026-08-01', endDate: '2026-08-31' }),
    /Identitas penempatan PKL terlalu tidak lengkap/
  );
});

test('PKL duplicate guard normalizes identity, date and target inside the write lock', () => {
  const duplicateCheck = new Function(
    'existing', 'incoming',
    extractFunction('getPresensiDuplicateActionKey_') + '\n' +
    extractFunction('isDuplicatePresensiRecord_') + '; return isDuplicatePresensiRecord_;'
  )();
  assert.equal(duplicateCheck(
    { target: ' pkl ', personId: ' student-9 ', date: ' 2026-12-27 ', action: 'HARIAN' },
    { target: 'PKL', personId: 'student-9', date: '2026-12-27', action: 'HARIAN' }
  ), true);
  assert.equal(duplicateCheck(
    { target: 'PKL', personId: 'student-9', date: '2026-12-27', action: 'HARIAN' },
    { target: 'PKL', personId: 'student-9', date: '2026-12-28', action: 'HARIAN' }
  ), false);
  assert.equal(duplicateCheck(
    { target: 'PKL', personId: 'student-9', date: '2026-12-27', action: 'HARIAN' },
    { target: 'SISWA', personId: 'student-9', date: '2026-12-27', action: 'HARIAN' }
  ), false);
});

test('PKL placement date range rejects impossible calendar dates', () => {
  const withinRange = new Function(
    extractFunction('isPklPlacementWithinDateRange_') + '; return isPklPlacementWithinDateRange_;'
  )();
  const placement = { startDate: '2026-02-01', endDate: '2026-03-31' };
  assert.equal(withinRange(placement, '2026-02-28'), true);
  assert.equal(withinRange(placement, '2026-02-30'), false);
  assert.equal(withinRange({ startDate: '2026-02-29', endDate: '2026-03-31' }, '2026-03-01'), false);
  assert.equal(withinRange({ startDate: '2024-02-29', endDate: '2024-03-31' }, '2024-02-29'), true);
  assert.equal(withinRange({ startDate: '2026-04-31', endDate: '2026-05-31' }, '2026-05-01'), false);
});


test('PKL account binding rejects ambiguous master student identities', () => {
  const resolve = new Function(
    'getRows_', 'apiError_',
    extractFunction('getStudentRecordForAccount_') + '; return getStudentRecordForAccount_;'
  )(
    () => [
      { studentId: 'student-1', nis: 'NIS-001' },
      { studentId: 'student-2', nis: 'nis-001' }
    ],
    (code, message) => Object.assign(new Error(message), { code })
  );
  assert.throws(
    () => resolve({ username: 'NIS-001', studentId: 'student-1' }),
    (error) => error.code === 'DATA_INCONSISTENT'
  );
});

test('PKL account binding matches NIS case-insensitively and supports stable student ID', () => {
  const rows = [
    { studentId: 'student-1', nis: 'NIS-001' },
    { studentId: 'student-2', nis: 'NIS-002' }
  ];
  const resolve = new Function(
    'getRows_', 'apiError_',
    extractFunction('getStudentRecordForAccount_') + '; return getStudentRecordForAccount_;'
  )(() => rows, (code, message) => Object.assign(new Error(message), { code }));
  assert.equal(resolve({ username: ' nis-001 ' }).studentId, 'student-1');
  assert.equal(resolve({ studentId: 'student-2' }).studentId, 'student-2');
  assert.equal(resolve({ username: 'unknown' }), null);
});


test('DUDI partner save rejects duplicate names case-insensitively but permits its own record', () => {
  const partners = [
    { id: 'partner-1', name: 'PT Industri Jaya' },
    { id: 'partner-2', name: 'CV Mitra Teknik' }
  ];
  const hasDuplicate = new Function(
    'getPresensiModuleRows_',
    extractFunction('hasDuplicatePklPartnerName_') + '; return hasDuplicatePklPartnerName_;'
  )((key) => key === 'hubin.partners' ? partners : []);
  assert.equal(hasDuplicate(' pt industri jaya ', ''), true);
  assert.equal(hasDuplicate('PT INDUSTRI JAYA', 'partner-1'), false);
  assert.equal(hasDuplicate('cv mitra teknik', 'partner-1'), true);
  assert.equal(hasDuplicate('Mitra Baru', ''), false);
  assert.equal(hasDuplicate('', ''), false);

  const start = source.indexOf("if (access.key === 'hubin.partners') {", source.indexOf('function saveSIAKADRecord_('));
  const end = source.indexOf("\n    if (access.key === 'hubin.placements')", start);
  const validation = source.slice(start, end);
  assert.match(validation, /hasDuplicatePklPartnerName_\(record\.name, record\.id\)/);
  assert.match(validation, /Nama mitra DUDI sudah terdaftar/);
});


test('PKL geofence radius enforcement matches the site configuration limits', () => {
  const getRadius = new Function(
    'apiError_',
    extractFunction('getPresensiPklGeofenceRadius_') + '; return getPresensiPklGeofenceRadius_;'
  )((code, message) => Object.assign(new Error(message), { code }));
  assert.equal(getRadius({ radius: '' }), 120);
  assert.equal(getRadius({ radius: 20 }), 20);
  assert.equal(getRadius({ radius: '1000' }), 1000);
  assert.throws(() => getRadius({ radius: 19 }), (error) => error.code === 'DATA_INCONSISTENT');
  assert.throws(() => getRadius({ radius: 1001 }), (error) => error.code === 'DATA_INCONSISTENT');
  assert.throws(() => getRadius({ radius: 'not-a-number' }), (error) => error.code === 'DATA_INCONSISTENT');
});


test('dynamic QR signature binds session identity, target, action, nonce, expiry and 15-second slot', () => {
  const helpers = [
    'buildPresensiQrSignatureMessage_',
    'createPresensiQrSignature_',
    'securePresensiQrStringEquals_',
    'isPresensiQrSignatureValid_'
  ].map(extractFunction).join('\n');
  const functions = new Function(
    'Utilities', 'getPresensiQrSigningSecret_',
    helpers + '; return { createPresensiQrSignature_, isPresensiQrSignatureValid_ };'
  )({
    computeHmacSha256Signature: (message, secret) => secret + '|' + message,
    base64EncodeWebSafe: (value) => String(value)
  }, () => 'test-secret');
  const session = {
    id: 'session-1', nonce: 'a'.repeat(32), target: 'SISWA', action: 'MASUK', expiresAt: 1800000000000
  };
  const payload = {
    slot: 12345,
    signature: functions.createPresensiQrSignature_(session, 12345)
  };
  assert.equal(functions.isPresensiQrSignatureValid_(session, payload), true);
  assert.equal(functions.isPresensiQrSignatureValid_(session, { ...payload, slot: 12346 }), false);
  assert.equal(functions.isPresensiQrSignatureValid_(session, {
    ...payload, signature: functions.createPresensiQrSignature_({ ...session, nonce: 'b'.repeat(32) }, 12345)
  }), false);
  assert.equal(functions.isPresensiQrSignatureValid_({ ...session, target: 'GURU' }, payload), false);
  assert.equal(functions.isPresensiQrSignatureValid_({ ...session, expiresAt: session.expiresAt + 60000 }, payload), false);
  assert.equal(functions.isPresensiQrSignatureValid_(session, { slot: 12345 }), false);
});

test('QR scan endpoint requires a server signature and token issuance checks session ownership', () => {
  const findStart = source.indexOf('function findActivePresensiSession_(');
  const findEnd = source.indexOf('\nfunction ', findStart + 10);
  const finder = source.slice(findStart, findEnd === -1 ? source.length : findEnd);
  assert.match(finder, /isPresensiQrSignatureValid_\(session, payload\)/);
  assert.match(finder, /Tanda tangan QR tidak valid/);

  const issueStart = source.indexOf('function issuePresensiQrToken_(');
  const issueEnd = source.indexOf('\nfunction ', issueStart + 10);
  const issuer = source.slice(issueStart, issueEnd === -1 ? source.length : issueEnd);
  assert.match(issuer, /session\.createdBy/);
  assert.match(issuer, /canManageAll/);
  assert.match(issuer, /isPresensiQrSessionCreatorAllowed_\(session\)/);
  assert.match(issuer, /Math\.floor\(Date\.now\(\) \/ 15000\)/);
});


test('QR scan rejects missing or expired session expiry and rechecks creator authorization', () => {
  const find = extractFunction('findActivePresensiSession_');
  assert.match(find, /!Number\.isFinite\(expiresAt\) \|\| expiresAt <= 0 \|\| Date\.now\(\) >= expiresAt/);
  assert.match(find, /isPresensiQrSessionCreatorAllowed_\(session\)/);
  const save = extractFunction('savePresensiRecord_');
  assert.match(save, /const matchingSessions = getPresensiModuleRows_\('presensi\.sessions'\)/);
  assert.match(save, /matchingSessions\.length !== 1/);
});
