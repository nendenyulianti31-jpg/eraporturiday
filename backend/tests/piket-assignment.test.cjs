'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const backendPath = path.join(__dirname, '..', 'Code.gs');
const backendSource = fs.readFileSync(backendPath, 'utf8');

function extractFunction(name) {
  const start = backendSource.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'Backend function ' + name + ' must exist.');
  const end = backendSource.indexOf('\nfunction ', start + 10);
  return backendSource.slice(start, end === -1 ? backendSource.length : end);
}

function createPiketFixture({ dutyStatus = 'Aktif', accountActive = true, accountRoles = ['GURU_MAPEL'] } = {}) {
  const account = {
    userId: 'teacher-17',
    username: 'guru.piket',
    fullName: 'Guru Piket',
    roles: JSON.stringify(accountRoles),
    isActive: accountActive
  };
  const assignment = {
    moduleKey: 'presensi.piketAssignments',
    recordId: 'presensi.piketAssignments::duty-1',
    payloadJson: JSON.stringify({
      id: 'duty-1',
      username: 'guru.piket',
      teacherUserId: 'teacher-17',
      status: dutyStatus,
      date: '2026-12-26',
      startTime: '06:30',
      endTime: '15:30'
    })
  };
  const getRows = (sheet) => sheet === 'Users' ? [account] : [assignment];
  const toBoolean = (value) => value === true ||
    String(value).toLowerCase() === 'true' || String(value) === '1';
  const normalizeRoleList = (value) => Array.isArray(value)
    ? value
    : JSON.parse(value || '[]');
  const parsePayload = (row) => JSON.parse(row.payloadJson);
  const utilities = {
    formatDate: (date, timezone, format) => {
      if (format === 'yyyy-MM-dd') return '2026-12-26';
      if (format === 'H') return '14';
      if (format === 'm') return '13';
      throw new Error('Unexpected Utilities.formatDate format: ' + format);
    }
  };
  const session = { getScriptTimeZone: () => 'Asia/Jakarta' };
  const hasActivePiketAssignment = new Function(
    'getRows_', 'toBoolean_', 'normalizeRoleList_', 'Utilities',
    'Session', 'parseSIAKADPayload_',
    extractFunction('hasActivePiketAssignment_') +
      '; return hasActivePiketAssignment_;'
  )(getRows, toBoolean, normalizeRoleList, utilities, session, parsePayload);

  return {
    account,
    getRows,
    toBoolean,
    normalizeRoleList,
    parsePayload,
    hasActivePiketAssignment
  };
}

function createSessionLookup(fixture, sessionOverrides = {}) {
  const activeSession = Object.assign({
    id: 'session-1',
    sessionId: 'session-1',
    nonce: 'a'.repeat(32),
    target: 'SISWA',
    action: 'MASUK',
    status: 'AKTIF',
    createdBy: fixture.account.userId,
    expiresAt: Date.now() + 60_000
  }, sessionOverrides);
  const getPresensiModuleRows = (key) =>
    key === 'presensi.sessions' ? [activeSession] : [];
  const apiError = (code, message) => Object.assign(new Error(message), { code });

  const qrUtilities = {
    computeHmacSha256Signature: (message, secret) => secret + '|' + message,
    base64EncodeWebSafe: (value) => String(value)
  };
  const signatureHelpers = [
    'buildPresensiQrSignatureMessage_',
    'createPresensiQrSignature_',
    'securePresensiQrStringEquals_',
    'isPresensiQrSignatureValid_'
  ].map(extractFunction).join('\n');
  const signatureTools = new Function(
    'Utilities', 'getPresensiQrSigningSecret_',
    signatureHelpers + '; return { createPresensiQrSignature_, isPresensiQrSignatureValid_ };'
  )(qrUtilities, () => 'fixture-secret');
  const payload = {
    sessionId: activeSession.sessionId,
    nonce: activeSession.nonce,
    target: activeSession.target,
    action: activeSession.action,
    slot: Math.floor(Date.now() / 15_000)
  };
  payload.signature = signatureTools.createPresensiQrSignature_(activeSession, payload.slot);

  const creatorAllowed = new Function(
    'getRows_', 'toBoolean_', 'normalizeRoleList_', 'hasActivePiketAssignment_',
    extractFunction('isPresensiQrSessionCreatorAllowed_') +
      '; return isPresensiQrSessionCreatorAllowed_;'
  )(
    fixture.getRows,
    fixture.toBoolean,
    fixture.normalizeRoleList,
    fixture.hasActivePiketAssignment
  );
  const findActivePresensiSession = new Function(
    'getPresensiModuleRows_', 'apiError_', 'isPresensiQrSignatureValid_', 'isPresensiQrSessionCreatorAllowed_',
    extractFunction('findActivePresensiSession_') +
      '; return findActivePresensiSession_;'
  )(
    getPresensiModuleRows,
    apiError,
    signatureTools.isPresensiQrSignatureValid_,
    creatorAllowed
  );

  return {
    activeSession,
    findActivePresensiSession,
    payload
  };
}

test('PKL placement NIS lookup rejects duplicate master student identities', () => {
  const findUniqueStudentByNis = new Function(
    'getRows_', 'apiError_', extractFunction('findUniqueStudentByNis_') +
      '; return findUniqueStudentByNis_;'
  )(
    () => [
      { nis: 'NIS-001', fullName: 'Siswa Satu' },
      { nis: ' nis-001 ', fullName: 'Siswa Duplikat' }
    ],
    (code, message) => Object.assign(new Error(message), { code })
  );

  assert.throws(
    () => findUniqueStudentByNis('NIS-001'),
    (error) => error && error.code === 'DATA_INCONSISTENT'
  );
});

test('PKL placement duplicate guard recognizes legacy active statuses and excludes the current record', () => {
  const placements = [
    { id: 'legacy-active', nis: 'NIS-001', status: 'Aktif' },
    { id: 'legacy-placement', nis: 'NIS-002', status: 'Penempatan' },
    { id: 'same-record', nis: 'NIS-003', status: 'Berjalan' }
  ];
  const getPresensiModuleRows = (key) => key === 'hubin.placements' ? placements : [];
  const hasOtherActivePklPlacement = new Function(
    'getPresensiModuleRows_', extractFunction('hasOtherActivePklPlacement_') +
      '; return hasOtherActivePklPlacement_;'
  )(getPresensiModuleRows);

  assert.equal(hasOtherActivePklPlacement(' nis-001 ', 'new-record'), true);
  assert.equal(hasOtherActivePklPlacement('NIS-002', 'new-record'), true);
  assert.equal(hasOtherActivePklPlacement('NIS-003', 'same-record'), false);
  assert.equal(hasOtherActivePklPlacement('NIS-004', 'new-record'), false);
});

test('active Guru Piket assignment is recognized using username, userId, and date', () => {
  const fixture = createPiketFixture();
  const at = new Date('2026-12-26T07:13:00.000Z');

  assert.equal(
    fixture.hasActivePiketAssignment('guru.piket', 'teacher-17', at),
    true
  );

  // This is the old, incorrect call shape: the Date was passed as userId.
  assert.equal(fixture.hasActivePiketAssignment('guru.piket', at), false);
});

test('student QR accepts only server-signed current tokens for an actively assigned Guru Piket', () => {
  const fixture = createPiketFixture();
  const lookup = createSessionLookup(fixture);

  const resolved = lookup.findActivePresensiSession(lookup.payload);

  assert.equal(resolved.id, 'session-1');
  assert.equal(resolved.createdBy, 'teacher-17');
  assert.throws(
    () => lookup.findActivePresensiSession({ ...lookup.payload, signature: 'forged-signature' }),
    (error) => error && error.code === 'INVALID_QR'
  );
  assert.throws(
    () => lookup.findActivePresensiSession({ ...lookup.payload, signature: '' }),
    (error) => error && error.code === 'INVALID_QR'
  );
  assert.throws(
    () => lookup.findActivePresensiSession({ ...lookup.payload, slot: lookup.payload.slot - 1 }),
    (error) => error && error.code === 'INVALID_QR'
  );
});

test('student QR rejects a session when its creator no longer has active piket duty', () => {
  const fixture = createPiketFixture({ dutyStatus: 'Dicabut' });
  const lookup = createSessionLookup(fixture);

  assert.throws(
    () => lookup.findActivePresensiSession(lookup.payload),
    (error) => error && error.code === 'SESSION_NOT_ALLOWED'
  );
});

test('every production caller passes the Guru Piket userId before the timestamp', () => {
  const callLines = backendSource.split('\n')
    .map((line) => line.trim())
    .filter((line) =>
      line.includes('hasActivePiketAssignment_(') &&
      !line.startsWith('function ')
    );

  assert.equal(callLines.length, 5);
  assert.ok(callLines.some((line) =>
    line.includes('hasActivePiketAssignment_(String(user.username || \'\'), String(user.userId || \'\'), new Date())')
  ));
  assert.ok(callLines.some((line) =>
    line.includes('hasActivePiketAssignment_(creator.username, creator.userId, new Date())')
  ));
  assert.equal(callLines.filter((line) =>
    line.includes('hasActivePiketAssignment_(user && user.username, user && user.userId, new Date())')
  ).length, 2);
  assert.ok(callLines.some((line) =>
    line.includes('hasActivePiketAssignment_(user && user.username, user && user.userId, new Date())')
  ));
  assert.ok(callLines.some((line) =>
    line.includes('hasActivePiketAssignment_(assignedUsername, user.userId, new Date())')
  ));
});

test('general student QR attendance keeps the class from Master Siswa, not the QR payload', () => {
  const getQrAttendanceScope = new Function(
    extractFunction('getQrAttendanceScope_') + '; return getQrAttendanceScope_;'
  )();

  const student = {
    classId: 'class-master',
    className: 'X-RPL.1'
  };
  const untrustedSession = {
    classId: 'class-other',
    className: 'X-TKR.1',
    subjectId: 'subject-other',
    subjectName: 'Mapel lain'
  };

  assert.deepEqual(
    getQrAttendanceScope(untrustedSession, 'SISWA', student),
    {
      classId: 'class-master',
      className: 'X-RPL.1',
      subjectId: '',
      subjectName: ''
    }
  );
});

test('subject QR attendance keeps its verified class and subject session scope', () => {
  const getQrAttendanceScope = new Function(
    extractFunction('getQrAttendanceScope_') + '; return getQrAttendanceScope_;'
  )();

  const student = {
    classId: 'class-master',
    className: 'X-RPL.1'
  };
  const subjectSession = {
    classId: 'class-master',
    className: 'X-RPL.1',
    subjectId: 'subject-rpl',
    subjectName: 'Pemrograman Dasar'
  };

  assert.deepEqual(
    getQrAttendanceScope(subjectSession, 'MAPEL', student),
    {
      classId: 'class-master',
      className: 'X-RPL.1',
      subjectId: 'subject-rpl',
      subjectName: 'Pemrograman Dasar'
    }
  );
});

test('assigned Guru Piket can see active student QR sessions; only Admin and Waka can see staff QR sessions', () => {
  const isVisible = new Function(
    'normalizeRoleList_', 'hasActivePiketAssignment_',
    extractFunction('isActiveStudentPiketSessionAllowed_') +
      '; return isActiveStudentPiketSessionAllowed_;'
  )(
    (value) => Array.isArray(value) ? value : JSON.parse(value || '[]'),
    (username, userId) => username === 'guru.piket' && userId === 'teacher-17'
  );

  const now = Date.now();
  const ownSession = {
    target: 'SISWA',
    status: 'AKTIF',
    expiresAt: now + 60_000,
    createdBy: 'teacher-17'
  };
  const otherSession = { ...ownSession, createdBy: 'teacher-22' };
  const assignedTeacher = {
    userId: 'teacher-17',
    username: 'guru.piket',
    roles: ['GURU_MAPEL']
  };

  assert.equal(isVisible(ownSession, assignedTeacher), true);
  assert.equal(isVisible(otherSession, assignedTeacher), true, 'an assigned Guru Piket may reload an active student QR session created by another authorized operator');
  assert.equal(isVisible(otherSession, {
    userId: 'teacher-22',
    username: 'guru.lain',
    roles: ['GURU_MAPEL']
  }), false, 'a teacher without active piket assignment must not see student QR sessions');
  assert.equal(isVisible(otherSession, {
    userId: 'admin-1',
    username: 'admin',
    roles: ['ADMIN']
  }), true);
  const waka = {
    userId: 'wakakur-1',
    username: 'wakakur',
    roles: ['WAKA_KURIKULUM']
  };
  assert.equal(isVisible(otherSession, waka), true);
  assert.equal(isVisible({
    ...ownSession,
    target: 'GURU',
    createdBy: 'admin-1'
  }, waka), true, 'Waka Kurikulum must be able to reload active Guru/Pegawai QR sessions');
  assert.equal(isVisible({
    ...ownSession,
    target: 'GURU',
    createdBy: 'admin-1'
  }, assignedTeacher), false, 'Guru Piket must not see staff QR sessions');
  assert.equal(isVisible({
    ...ownSession,
    target: 'GURU',
    createdBy: 'admin-1'
  }, {
    userId: 'admin-1',
    username: 'admin',
    roles: ['ADMIN']
  }), true, 'Admin must be able to reload active staff QR sessions');
});

test('HARIAN and MASUK share a duplicate key for school attendance; MAPEL uses HADIR', () => {
  const duplicateActionKey = new Function(
    extractFunction('getPresensiDuplicateActionKey_') +
      '; return getPresensiDuplicateActionKey_;'
  )();

  assert.equal(duplicateActionKey({ target: 'SISWA', action: 'HARIAN' }), 'MASUK');
  assert.equal(duplicateActionKey({ target: 'SISWA', action: 'MASUK' }), 'MASUK');
  assert.equal(duplicateActionKey({ target: 'MAPEL', action: 'HARIAN' }), 'HADIR');
  assert.equal(duplicateActionKey({ target: 'MAPEL', action: 'HADIR' }), 'HADIR');
  assert.equal(duplicateActionKey({ target: 'GURU', action: 'MASUK' }), 'MASUK');
  assert.equal(duplicateActionKey({ target: 'SISWA', action: 'PULANG' }), 'PULANG');
  assert.equal(duplicateActionKey({ target: 'DINAS', action: 'DINAS LUAR' }), 'DINAS LUAR');
});

test('duplicate checks scope MAPEL by class and subject while preserving school attendance rules', () => {
  const duplicateActionKey = new Function(
    extractFunction('getPresensiDuplicateActionKey_') +
      '; return getPresensiDuplicateActionKey_;'
  )();
  const isDuplicate = new Function(
    'getPresensiDuplicateActionKey_',
    extractFunction('isDuplicatePresensiRecord_') +
      '; return isDuplicatePresensiRecord_;'
  )(duplicateActionKey);

  const existingLesson = {
    personId: 'student-1',
    date: '2026-12-26',
    target: 'MAPEL',
    action: 'HADIR',
    classId: 'class-rpl',
    subjectId: 'subject-pemrograman'
  };

  assert.equal(isDuplicate(existingLesson, {
    ...existingLesson,
    action: 'HARIAN'
  }), true);
  assert.equal(isDuplicate(existingLesson, {
    ...existingLesson,
    subjectId: 'subject-sistem-komputer'
  }), false);
  assert.equal(isDuplicate(existingLesson, {
    ...existingLesson,
    classId: 'class-tkr'
  }), false);
  assert.equal(isDuplicate(existingLesson, {
    ...existingLesson,
    date: '2026-12-27'
  }), false);
  assert.equal(isDuplicate(existingLesson, {
    ...existingLesson,
    target: 'SISWA',
    action: 'MASUK'
  }), false);
});

test('savePresensiRecord rejects manual HARIAN after QR MASUK but allows separate PULANG', () => {
  const storedRows = [{
    recordId: 'presensi.records::qr-in',
    moduleKey: 'presensi.records',
    payloadJson: JSON.stringify({
      id: 'qr-in',
      personId: 'student-1',
      date: '2026-12-26',
      target: 'SISWA',
      action: 'MASUK'
    })
  }];
  const appended = [];
  const duplicateActionKey = new Function(
    extractFunction('getPresensiDuplicateActionKey_') +
      '; return getPresensiDuplicateActionKey_;'
  )();
  const isDuplicate = new Function(
    'getPresensiDuplicateActionKey_',
    extractFunction('isDuplicatePresensiRecord_') +
      '; return isDuplicatePresensiRecord_;'
  )(duplicateActionKey);
  const saveRecord = new Function(
    'withWriteLock_', 'getRows_', 'parseSIAKADPayload_', 'apiError_',
    'isDuplicatePresensiRecord_', 'nowIso_', 'appendRecords_', 'addLog_',
    extractFunction('savePresensiRecord_') + '; return savePresensiRecord_;'
  )(
    (callback) => callback(),
    (sheet) => sheet === 'DataSIAKAD' ? storedRows : [],
    (row) => JSON.parse(row.payloadJson),
    (code, message) => Object.assign(new Error(message), { code }),
    isDuplicate,
    () => '2026-12-26T07:00:00.000Z',
    (sheet, rows) => appended.push(...rows),
    () => {}
  );

  assert.throws(
    () => saveRecord({
      id: 'manual-1',
      personId: 'student-1',
      date: '2026-12-26',
      target: 'SISWA',
      action: 'HARIAN',
      status: 'HADIR'
    }, { userId: 'staff-1', username: 'staff' }),
    (error) => error && error.code === 'DUPLICATE_ATTENDANCE'
  );
  assert.equal(appended.length, 0);

  const result = saveRecord({
    id: 'qr-out',
    personId: 'student-1',
    date: '2026-12-26',
    target: 'SISWA',
    action: 'PULANG',
    status: 'HADIR'
  }, { userId: 'student-1', username: 'student' });
  assert.equal(result.saved, true);
  assert.equal(appended.length, 1);
});

test('savePresensiRecord allows a different MAPEL subject but blocks repeat for the same subject', () => {
  const storedRows = [{
    recordId: 'presensi.records::mapel-in',
    moduleKey: 'presensi.records',
    payloadJson: JSON.stringify({
      id: 'mapel-in',
      personId: 'student-1',
      date: '2026-12-26',
      target: 'MAPEL',
      action: 'HADIR',
      classId: 'class-rpl',
      subjectId: 'subject-pemrograman'
    })
  }];
  const appended = [];
  const duplicateActionKey = new Function(
    extractFunction('getPresensiDuplicateActionKey_') +
      '; return getPresensiDuplicateActionKey_;'
  )();
  const isDuplicate = new Function(
    'getPresensiDuplicateActionKey_',
    extractFunction('isDuplicatePresensiRecord_') +
      '; return isDuplicatePresensiRecord_;'
  )(duplicateActionKey);
  const saveRecord = new Function(
    'withWriteLock_', 'getRows_', 'parseSIAKADPayload_', 'apiError_',
    'isDuplicatePresensiRecord_', 'nowIso_', 'appendRecords_', 'addLog_',
    extractFunction('savePresensiRecord_') + '; return savePresensiRecord_;'
  )(
    (callback) => callback(),
    (sheet) => sheet === 'DataSIAKAD' ? storedRows : [],
    (row) => JSON.parse(row.payloadJson),
    (code, message) => Object.assign(new Error(message), { code }),
    isDuplicate,
    () => '2026-12-26T07:00:00.000Z',
    (sheet, rows) => appended.push(...rows),
    () => {}
  );

  assert.throws(
    () => saveRecord({
      id: 'repeat-lesson',
      personId: 'student-1',
      date: '2026-12-26',
      target: 'MAPEL',
      action: 'HADIR',
      classId: 'class-rpl',
      subjectId: 'subject-pemrograman'
    }, { userId: 'student-1', username: 'student' }),
    (error) => error && error.code === 'DUPLICATE_ATTENDANCE'
  );
  assert.equal(appended.length, 0);

  const result = saveRecord({
    id: 'next-lesson',
    personId: 'student-1',
    date: '2026-12-26',
    target: 'MAPEL',
    action: 'HADIR',
    classId: 'class-rpl',
    subjectId: 'subject-sistem-komputer'
  }, { userId: 'student-1', username: 'student' });
  assert.equal(result.saved, true);
  assert.equal(appended.length, 1);
});


function createManualAttendanceSubmitter() {
  let savedRecord = null;
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  const requiredString = (value, label, maxLength) => {
    const result = String(value || '').trim();
    if (!result) throw apiError('VALIDATION_ERROR', label + ' wajib diisi.');
    if (result.length > maxLength) throw apiError('VALIDATION_ERROR', label + ' terlalu panjang.');
    return result;
  };
  const getAttendancePerson = () => ({
    personType: 'GURU', personId: 'staff-1', personName: 'Guru Tes', target: 'DINAS'
  });
  const getRows = () => [{ userId: 'operator-1', fullName: 'Operator' }];
  const nowIso = () => '2026-12-27T10:00:00.000Z';
  const makeId = () => 'manual-1';
  const save = (record) => { savedRecord = record; return { saved: true, record }; };
  const submit = new Function(
    'apiError_', 'requiredString_', 'getAttendancePerson_', 'getRows_', 'nowIso_',
    'makeId_', 'savePresensiRecord_',
    extractFunction('submitManualPresensi_') + '; return submitManualPresensi_;'
  )(apiError, requiredString, getAttendancePerson, getRows, nowIso, makeId, save);
  return { submit, getSaved: () => savedRecord };
}

test('manual attendance never claims GPS verification when coordinates are empty', () => {
  const fixture = createManualAttendanceSubmitter();
  fixture.submit({
    target: 'DINAS', date: '2026-12-27', status: 'HADIR',
    reason: 'Koreksi petugas', latitude: null, longitude: null, accuracy: null
  }, { userId: 'operator-1', username: 'operator', fullName: 'Operator' });
  const record = fixture.getSaved();
  assert.equal(record.latitude, null);
  assert.equal(record.longitude, null);
  assert.equal(record.locationAccuracy, null);
  assert.equal(record.locationVerified, false);
});

test('manual attendance keeps valid zero coordinates but still marks them unverified', () => {
  const fixture = createManualAttendanceSubmitter();
  fixture.submit({
    target: 'DINAS', date: '2026-12-27', status: 'HADIR',
    reason: 'Koreksi petugas', latitude: 0, longitude: 0, accuracy: 25
  }, { userId: 'operator-1', username: 'operator', fullName: 'Operator' });
  const record = fixture.getSaved();
  assert.equal(record.latitude, 0);
  assert.equal(record.longitude, 0);
  assert.equal(record.locationAccuracy, 25);
  assert.equal(record.locationVerified, false);
});


test('manual attendance rejects impossible calendar dates', () => {
  const fixture = createManualAttendanceSubmitter();
  assert.throws(() => fixture.submit({
    target: 'DINAS', date: '2026-02-30', status: 'HADIR', reason: 'Koreksi'
  }, { userId: 'operator-1', username: 'operator' }), (error) => error.code === 'VALIDATION_ERROR');
});

test('manual attendance rejects unsupported session actions', () => {
  const fixture = createManualAttendanceSubmitter();
  assert.throws(() => fixture.submit({
    target: 'DINAS', date: '2026-12-27', action: 'HAPUS', status: 'HADIR', reason: 'Koreksi'
  }, { userId: 'operator-1', username: 'operator' }), (error) => error.code === 'VALIDATION_ERROR');
});


test('owner resubmission resets only requests returned for completion', () => {
  const getUpdateState = new Function(
    extractFunction('getPresensiRequestOwnerUpdateState_') +
      '; return getPresensiRequestOwnerUpdateState_;'
  )();

  assert.deepEqual(getUpdateState({
    status: 'Perlu Dilengkapi',
    reviewNote: 'Lampirkan bukti pendukung',
    reviewedAt: '2026-12-27T08:00:00.000Z',
    reviewedBy: 'Waka Kurikulum',
    createdAt: '2026-12-26T08:00:00.000Z'
  }), {
    status: 'Menunggu Verifikasi',
    reviewNote: '',
    reviewedAt: '',
    reviewedBy: '',
    createdAt: '2026-12-26T08:00:00.000Z'
  });

  assert.deepEqual(getUpdateState({
    status: 'Menunggu Verifikasi',
    reviewNote: '',
    reviewedAt: '',
    reviewedBy: '',
    createdAt: '2026-12-26T08:00:00.000Z'
  }), {
    status: 'Menunggu Verifikasi',
    reviewNote: '',
    reviewedAt: '',
    reviewedBy: '',
    createdAt: '2026-12-26T08:00:00.000Z'
  });
});

test('leave request reviewer scope accepts only canonical person types and assigned roles', () => {
  const canReview = new Function(
    extractFunction('isPresensiRequestReviewAllowed_') + '; return isPresensiRequestReviewAllowed_;'
  )();

  const classIds = ['class-10'];
  const classNames = ['x-rpl.1'];
  assert.equal(canReview({ personType: 'SISWA', classId: 'class-10' }, ['WALI_KELAS'], classIds, classNames), true);
  assert.equal(canReview({ personType: 'SISWA', classId: 'class-11' }, ['WALI_KELAS'], classIds, classNames), false);
  assert.equal(canReview({ personType: 'SISWA' }, ['WAKA_KESISWAAN'], [], []), true);
  assert.equal(canReview({ personType: 'PEGAWAI' }, ['WAKA_KURIKULUM'], [], []), true);
  assert.equal(canReview({ personType: 'PEGAWAI' }, ['WAKA_KESISWAAN'], [], []), false);
  assert.equal(canReview({ personType: 'OTHER' }, ['WAKA_KURIKULUM'], [], []), false);
});

test('PKL leave verification is restricted to Hubin and student-owned requests', () => {
  const canReview = new Function(
    extractFunction('isPresensiRequestReviewAllowed_') + '; return isPresensiRequestReviewAllowed_;'
  )();

  const pklRequest = { personType: 'SISWA', type: 'Verifikasi PKL' };
  assert.equal(canReview(pklRequest, ['WAKASEK_HUBIN'], [], []), true);
  assert.equal(canReview(pklRequest, ['WAKA_KESISWAAN', 'WAKA_KURIKULUM'], [], []), false);
  assert.equal(canReview({ ...pklRequest, personType: 'PEGAWAI' }, ['WAKASEK_HUBIN'], [], []), false);
});


test('PKL geofence radius uses a safe default and rejects invalid configuration', () => {
  const getRadius = new Function(
    'apiError_', extractFunction('getPresensiPklGeofenceRadius_') + '; return getPresensiPklGeofenceRadius_;'
  )((code, message) => Object.assign(new Error(message), { code }));

  assert.equal(getRadius({}), 120);
  assert.equal(getRadius({ radius: '' }), 120);
  assert.equal(getRadius({ radius: '250' }), 250);
  for (const radius of [0, -1, 'not-a-number', 5001]) {
    assert.throws(() => getRadius({ radius }), (error) => error.code === 'DATA_INCONSISTENT');
  }
});

test('PKL GPS coordinates reject missing values instead of coercing them to zero', () => {
  const parseCoordinate = new Function(
    'apiError_', extractFunction('requiredPresensiCoordinate_') + '; return requiredPresensiCoordinate_;'
  )((code, message) => Object.assign(new Error(message), { code }));

  assert.equal(parseCoordinate('0', -90, 90), 0);
  assert.equal(parseCoordinate('0', -180, 180), 0);
  for (const missing of [null, undefined, '']) {
    assert.throws(() => parseCoordinate(missing, -90, 90), (error) => error.code === 'LOCATION_REQUIRED');
  }
  assert.throws(() => parseCoordinate('91', -90, 90), (error) => error.code === 'LOCATION_REQUIRED');
  assert.throws(() => parseCoordinate('181', -180, 180), (error) => error.code === 'LOCATION_REQUIRED');
});


test('presensi request validation rejects impossible and reversed date ranges', () => {
  const validate = new Function(
    'apiError_', extractFunction('validatePresensiRequestFields_') + '; return validatePresensiRequestFields_;'
  )((code, message) => Object.assign(new Error(message), { code }));

  const valid = { type: 'Izin', dateFrom: '2026-12-27', dateTo: '2026-12-28', reason: 'Ada keperluan keluarga' };
  assert.equal(validate({ ...valid }).dateFrom, '2026-12-27');
  for (const dates of [
    { dateFrom: '2026-02-30', dateTo: '2026-03-01' },
    { dateFrom: '2026-12-29', dateTo: '2026-12-28' },
    { dateFrom: '', dateTo: '2026-12-28' }
  ]) {
    assert.throws(() => validate({ ...valid, ...dates }), (error) => error.code === 'VALIDATION_ERROR');
  }
});

test('presensi request validation enforces known types and meaningful reasons', () => {
  const validate = new Function(
    'apiError_', extractFunction('validatePresensiRequestFields_') + '; return validatePresensiRequestFields_;'
  )((code, message) => Object.assign(new Error(message), { code }));

  const valid = { type: 'Sakit', dateFrom: '2026-12-27', dateTo: '2026-12-27', reason: 'Sedang sakit' };
  assert.equal(validate({ ...valid }).type, 'Sakit');
  assert.throws(() => validate({ ...valid, type: 'Cuti Tahunan' }), (error) => error.code === 'VALIDATION_ERROR');
  assert.throws(() => validate({ ...valid, reason: 'No' }), (error) => error.code === 'VALIDATION_ERROR');
});


test('school geofence validation rejects empty coordinates instead of treating them as zero', () => {
  const apiError = (code, message) => Object.assign(new Error(message), { code });
  const validate = new Function(
    'apiError_', 'requiredPresensiCoordinate_', 'haversineMeters_',
    extractFunction('assertInsideSchoolFence_') + '; return assertInsideSchoolFence_;'
  )(apiError,
    new Function('apiError_', extractFunction('requiredPresensiCoordinate_') + '; return requiredPresensiCoordinate_;')(apiError),
    () => 0
  );
  const config = { schoolFence: { latitude: 0, longitude: 0, radius: 120 }, rules: { pklGpsMaxAccuracy: 100 } };
  assert.doesNotThrow(() => validate({ latitude: '0', longitude: '0', accuracy: 5 }, config));
  assert.throws(() => validate({ latitude: '', longitude: '0', accuracy: 5 }, config), (error) => error.code === 'LOCATION_REQUIRED');
  assert.throws(() => validate({ latitude: '0', longitude: null, accuracy: 5 }, config), (error) => error.code === 'LOCATION_REQUIRED');
});


test('PKL selfie upload validates actual JPEG, PNG, and WebP signatures', () => {
  const validate = new Function(
    'return ' + extractFunction('isValidPresensiImageSignature_').replace(/^function isValidPresensiImageSignature_/, 'function')
  )();
  const jpeg = [-1, -40, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const png = [-119, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0];
  const webp = [82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80];
  assert.equal(validate(jpeg, 'image/jpeg'), true);
  assert.equal(validate(png, 'image/png'), true);
  assert.equal(validate(webp, 'image/webp'), true);
  assert.equal(validate(jpeg, 'image/png'), false);
  assert.equal(validate(png, 'image/webp'), false);
  assert.equal(validate(webp, 'image/jpeg'), false);
  assert.equal(validate([1, 2, 3], 'image/jpeg'), false);
  assert.equal(validate(jpeg, 'text/plain'), false);
});


test('active PKL placements are matched by normalized NIS and status', () => {
  const rows = [
    { nis: ' 00123 ', status: 'Berjalan', company: 'Mitra A' },
    { nis: '00123', status: 'Selesai', company: 'Mitra Lama' },
    { nis: '00999', status: 'Aktif', company: 'Mitra Lain' },
    { nis: '00123', status: 'Penempatan', company: 'Mitra B' }
  ];
  const getActive = new Function('getPresensiModuleRows_', 
    extractFunction('getActivePklPlacementsForNis_') + '; return getActivePklPlacementsForNis_;'
  )((key) => key === 'hubin.placements' ? rows : []);
  assert.deepEqual(getActive('00123').map((item) => item.company), ['Mitra A', 'Mitra B']);
  assert.deepEqual(getActive('  '), []);
  assert.deepEqual(getActive('00999').map((item) => item.company), ['Mitra Lain']);
});


test('PKL attendance requires one uniquely registered active DUDI partner', () => {
  let partners = [{ id: 'partner-1', name: 'PT Contoh Industri', status: 'Aktif' }];
  const getRows = (sheet) => sheet === 'DataSIAKAD'
    ? partners.map((partner) => ({
        moduleKey: 'hubin.partners',
        recordId: 'hubin.partners::' + partner.id,
        payloadJson: JSON.stringify(partner)
      }))
    : [];
  const getPresensiModuleRows = new Function(
    'getRows_', 'parseSIAKADPayload_',
    extractFunction('getPresensiModuleRows_') + '; return getPresensiModuleRows_;'
  )(getRows, (row) => JSON.parse(row.payloadJson));
  const isActivePartner = new Function(
    'getPresensiModuleRows_',
    extractFunction('isActivePklPartnerCompany_') + '; return isActivePklPartnerCompany_;'
  )(getPresensiModuleRows);

  assert.equal(isActivePartner(' PT Contoh Industri '), true);
  assert.equal(isActivePartner('PT Tidak Terdaftar'), false);
  assert.equal(isActivePartner(''), false);

  partners = [{ id: 'partner-1', name: 'PT Contoh Industri', status: 'Perlu Perpanjangan' }];
  assert.equal(isActivePartner('PT Contoh Industri'), false);

  partners = [
    { id: 'partner-1', name: 'PT Contoh Industri', status: 'Aktif' },
    { id: 'partner-2', name: 'PT Contoh Industri', status: 'Aktif' }
  ];
  assert.equal(isActivePartner('PT Contoh Industri'), false);
});

test('PKL site listing filters inactive sites and requires an active DUDI partner', () => {
  assert.match(
    extractFunction('listSIAKADRecords_'),
    /isActivePklPartnerCompany_\(assignedCompany\)[\s\S]*?String\(site\.status \|\| 'Aktif'\)\.trim\(\) === 'Aktif'/
  );
  assert.match(
    extractFunction('submitPklPresensi_'),
    /isActivePklPartnerCompany_\(assignedCompany\)/
  );
});


test('PKL site validation enforces real coordinates, bounded radius and known status', () => {
  const validateSite = new Function(
    'requiredString_', 'requiredPresensiCoordinate_', 'apiError_',
    extractFunction('validatePklSiteRecord_') + '; return validatePklSiteRecord_;'
  )(
    (value, label, max) => {
      const text = String(value || '').trim();
      if (!text || text.length > max) throw new Error(label + ' invalid');
      return text;
    },
    (value, min, max) => {
      if (value === null || value === undefined || String(value).trim() === '') throw new Error('coordinate required');
      const number = Number(value);
      if (!Number.isFinite(number) || number < min || number > max) throw new Error('coordinate invalid');
      return number;
    },
    (code, message) => { throw new Error(code + ': ' + message); }
  );

  assert.deepEqual(
    validateSite({ name: 'PT Contoh', latitude: '-6.9', longitude: '107.6', radius: 120, status: 'Aktif' }),
    { name: 'PT Contoh', address: '', latitude: -6.9, longitude: 107.6, radius: 120, status: 'Aktif' }
  );
  assert.throws(() => validateSite({ name: 'PT Contoh', latitude: '', longitude: 107.6, radius: 120 }), /coordinate required/);
  assert.throws(() => validateSite({ name: 'PT Contoh', latitude: -6.9, longitude: 107.6, radius: 19 }), /Radius geofence/);
  assert.throws(() => validateSite({ name: 'PT Contoh', latitude: -6.9, longitude: 107.6, radius: 1001 }), /Radius geofence/);
  assert.throws(() => validateSite({ name: 'PT Contoh', latitude: -6.9, longitude: 107.6, radius: 120, status: 'Terbuka' }), /Status lokasi/);
});


test('QR menolak sesi tanpa masa berlaku yang valid dan menandatangani masa berlaku sesi', () => {
  const fixture = createPiketFixture();
  for (const expiresAt of [undefined, null, 0, Date.now() - 1]) {
    const lookup = createSessionLookup(fixture, { expiresAt });
    assert.throws(
      () => lookup.findActivePresensiSession(lookup.payload),
      (error) => error && error.code === 'SESSION_EXPIRED'
    );
  }

  const tampered = createSessionLookup(fixture);
  tampered.activeSession.expiresAt += 60_000;
  assert.throws(
    () => tampered.findActivePresensiSession(tampered.payload),
    (error) => error && error.code === 'INVALID_QR'
  );
});

test('sesi QR siswa tidak bisa dipakai setelah akun pembuat dinonaktifkan atau kehilangan kewenangan', () => {
  const inactive = createSessionLookup(createPiketFixture({ accountActive: false }));
  assert.throws(
    () => inactive.findActivePresensiSession(inactive.payload),
    (error) => error && error.code === 'SESSION_NOT_ALLOWED'
  );

  const roleRemoved = createSessionLookup(createPiketFixture({ accountRoles: ['STAF_TU'] }));
  assert.throws(
    () => roleRemoved.findActivePresensiSession(roleRemoved.payload),
    (error) => error && error.code === 'SESSION_NOT_ALLOWED'
  );
});

test('creator QR Guru wajib Admin atau Waka Kurikulum aktif; MAPEL historis perlu role pembelajaran aktif', () => {
  const isAllowed = (users, hasDuty) => new Function(
    'getRows_', 'toBoolean_', 'normalizeRoleList_', 'hasActivePiketAssignment_',
    extractFunction('isPresensiQrSessionCreatorAllowed_') +
      '; return isPresensiQrSessionCreatorAllowed_;'
  )(
    (sheet) => sheet === 'Users' ? users : [],
    (value) => value === true || String(value).toLowerCase() === 'true' || String(value) === '1',
    (value) => Array.isArray(value) ? value : JSON.parse(value || '[]'),
    hasDuty
  );
  const waka = {
    userId: 'waka-1', username: 'waka', roles: JSON.stringify(['WAKA_KURIKULUM']), isActive: true
  };
  const teacher = {
    userId: 'guru-1', username: 'guru', roles: JSON.stringify(['GURU_MAPEL']), isActive: true
  };

  assert.equal(isAllowed([waka], () => false)({ target: 'GURU', createdBy: 'waka-1' }), true);
  assert.equal(isAllowed([teacher], () => true)({ target: 'GURU', createdBy: 'guru-1' }), false);
  assert.equal(isAllowed([{ ...waka, isActive: false }], () => false)({ target: 'GURU', createdBy: 'waka-1' }), false);
  assert.equal(isAllowed([teacher], () => true)({ target: 'SISWA', createdBy: 'guru-1' }), true);
  assert.equal(isAllowed([teacher], () => false)({ target: 'SISWA', createdBy: 'guru-1' }), false);
  assert.equal(isAllowed([teacher], () => false)({ target: 'MAPEL', createdBy: 'guru-1' }), true);
});

test('penyimpanan QR mengikat ulang nonce, signature, dan slot terbaru di dalam write lock', () => {
  const save = extractFunction('savePresensiRecord_');
  assert.match(save, /function savePresensiRecord_\(record, user, qrPayload\)/);
  assert.match(save, /const qrSlot = Number\(qrPayload && qrPayload\.slot\)/);
  assert.match(save, /currentQrSlot - qrSlot < 0 \|\| currentQrSlot - qrSlot > 1/);
  assert.match(save, /String\(qrPayload\.nonce \|\| ''\) !== String\(activeSession\.nonce \|\| ''\)/);
  assert.match(save, /isPresensiQrSignatureValid_\(activeSession, qrPayload\)/);
  assert.ok(save.indexOf('isPresensiQrSignatureValid_(activeSession, qrPayload)') < save.indexOf("appendRecords_('DataSIAKAD'"));
  const submit = extractFunction('submitPresensiQr_');
  assert.match(submit, /savePresensiRecord_\(record, user, payload\)/);
});

test('penerbitan token QR menolak expiresAt yang kosong, tidak valid, atau lewat', () => {
  const issue = extractFunction('issuePresensiQrToken_');
  assert.match(issue, /const sessionExpiresAt = Number\(session && session\.expiresAt\)/);
  assert.match(issue, /!Number\.isFinite\(sessionExpiresAt\) \|\| sessionExpiresAt <= 0 \|\| sessionExpiresAt <= Date\.now\(\)/);
});

test('penyimpanan QR memeriksa ulang status dan kedaluwarsa sesi di dalam write lock', () => {
  const save = extractFunction('savePresensiRecord_');
  assert.match(save, /return withWriteLock_\(function \(\) \{[\s\S]*?const matchingSessions = getPresensiModuleRows_\('presensi\.sessions'\)/);
  assert.match(save, /matchingSessions\.length !== 1/);
  assert.match(save, /String\(activeSession\.status \|\| ''\)\.toUpperCase\(\) !== 'AKTIF'/);
  assert.match(save, /!Number\.isFinite\(expiresAt\) \|\| expiresAt <= 0 \|\| Date\.now\(\) >= expiresAt/);
  assert.match(save, /isPresensiQrSessionCreatorAllowed_\(activeSession\)/);
  assert.ok(save.indexOf('const matchingSessions') < save.indexOf("appendRecords_('DataSIAKAD'"));
});
