/**
 * e-Rapor SMK Tutwuri Handayani
 * Backend Google Apps Script + Google Sheets.
 * Seluruh otorisasi dilakukan di server. Jangan mengirim atau menyimpan password plaintext.
 */

const APP = Object.freeze({
  NAME: 'e-Rapor SMK Tutwuri Handayani',
  SESSION_TTL_SECONDS: 21600,
  SWITCH_ACCESS_TTL_SECONDS: 3600,
  REFERENCE_CACHE_SECONDS: 300,
  USER_CACHE_SECONDS: 60,
  DEFAULT_PASSWORD_ITERATIONS: 120000,
  MAX_REQUEST_BYTES: 900000,
  ROLES: Object.freeze(['ADMIN', 'GURU_MAPEL', 'WALI_KELAS']),
  SEMESTERS: Object.freeze(['GANJIL', 'GENAP']),
  SUBJECT_GROUPS: Object.freeze(['UMUM', 'DASAR_PROGRAM_KEAHLIAN', 'KONSENTRASI_KEAHLIAN'])
});

/** Kolom sheet adalah kontrak database. Urutan kolom tidak boleh diubah tanpa migrasi. */
const SCHEMAS = Object.freeze({
  Pengaturan: ['settingKey', 'settingValue', 'settingType', 'updatedAt', 'updatedBy'],
  Users: ['userId', 'username', 'fullName', 'roles', 'passwordSalt', 'passwordHash', 'passwordAlgorithm', 'isActive', 'mustChangePassword', 'createdAt', 'updatedAt'],
  Jurusan: ['jurusanId', 'code', 'name', 'isActive', 'createdAt', 'updatedAt'],
  Kelas: ['classId', 'className', 'jurusanId', 'tingkat', 'academicYear', 'homeroomTeacherId', 'isActive', 'createdAt', 'updatedAt'],
  Siswa: ['studentId', 'nis', 'nisn', 'fullName', 'gender', 'birthPlace', 'birthDate', 'address', 'classId', 'enrollmentYear', 'isActive', 'createdAt', 'updatedAt'],
  Mapel: ['subjectId', 'code', 'subjectName', 'subjectGroup', 'jurusanId', 'formativeWeight', 'summativeWeight', 'isActive', 'createdAt', 'updatedAt'],
  Pengampu: ['assignmentId', 'teacherId', 'subjectId', 'classId', 'academicYear', 'semester', 'createdAt', 'createdBy'],
  Nilai: ['gradeId', 'studentId', 'subjectId', 'classId', 'teacherId', 'academicYear', 'semester', 'formativeScores', 'summativeScores', 'formativeAverage', 'summativeAverage', 'finalScore', 'achievementDescription', 'descriptionSource', 'status', 'finalizedAt', 'finalizedBy', 'createdAt', 'updatedAt', 'updatedBy'],
  TemplateCP: ['templateId', 'subjectId', 'subjectGroup', 'minScore', 'maxScore', 'description', 'isActive', 'createdAt', 'updatedAt'],
  Absensi: ['attendanceId', 'studentId', 'classId', 'academicYear', 'semester', 'sakitDays', 'izinDays', 'alphaDays', 'updatedAt', 'updatedBy'],
  Ekskul: ['extracurricularId', 'studentId', 'classId', 'academicYear', 'semester', 'activityName', 'achievement', 'description', 'createdAt', 'updatedAt', 'createdBy'],
  P5: ['p5Id', 'studentId', 'classId', 'academicYear', 'semester', 'theme', 'dimension', 'achievementLevel', 'description', 'createdAt', 'updatedAt', 'createdBy'],
  CatatanWali: ['noteId', 'studentId', 'classId', 'academicYear', 'semester', 'homeroomTeacherId', 'note', 'createdAt', 'updatedAt'],
  Log: ['logId', 'actorUserId', 'action', 'entity', 'entityId', 'detailsJson', 'createdAt']
});

const PRIMARY_KEYS = Object.freeze({
  Pengaturan: 'settingKey', Users: 'userId', Jurusan: 'jurusanId', Kelas: 'classId',
  Siswa: 'studentId', Mapel: 'subjectId', Pengampu: 'assignmentId', Nilai: 'gradeId',
  TemplateCP: 'templateId', Absensi: 'attendanceId', Ekskul: 'extracurricularId',
  P5: 'p5Id', CatatanWali: 'noteId', Log: 'logId'
});

const ADMIN_CRUD_ENTITIES = Object.freeze(['Jurusan', 'Kelas', 'Siswa', 'Mapel', 'Pengampu', 'TemplateCP']);
const REFERENCE_SHEETS = Object.freeze(['Pengaturan', 'Jurusan', 'Kelas', 'Mapel', 'Pengampu', 'TemplateCP']);

/** Endpoint publik: auth.challenge, auth.loginProof, dan auth.login (fallback kompatibilitas). Aksi lain wajib memiliki token sesi valid. */
function doPost(e) {
  try {
    const request = parseRequest_(e);
    const action = String(request.action || '').trim();
    if (!action) throw apiError_('BAD_REQUEST', 'Aksi API wajib diisi.');

    let data;
    if (action === 'auth.challenge') {
      data = createLoginChallenge_(request.data || {});
    } else if (action === 'auth.loginProof') {
      data = loginWithProof_(request.data || {});
    } else if (action === 'auth.login') {
      data = login_(request.data || {}); // kompatibilitas sementara untuk frontend versi lama
    } else {
      const user = authenticate_(request.token);
      if (action === 'auth.me') {
        data = { user: publicUser_(user) };
      } else if (action === 'auth.logout') {
        logout_(request.token);
        data = { loggedOut: true };
      } else if (action === 'auth.changePassword.challenge') {
        data = createPasswordChangeChallenge_(user);
      } else if (action === 'auth.changePassword.proof') {
        data = changeOwnPasswordWithProof_(request.data || {}, user);
      } else if (action === 'auth.changePassword') {
        data = changeOwnPassword_(request.data || {}, user); // fallback kompatibilitas
      } else if (action === 'auth.switchAccess.end') {
        data = endAdminSwitchAccess_(user, request.token);
      } else {
        data = dispatchAuthenticated_(action, request.data || {}, user);
      }
    }
    return jsonResponse_({ ok: true, data: data, error: null });
  } catch (error) {
    const normalized = normalizeError_(error);
    return jsonResponse_({ ok: false, data: null, error: normalized });
  }
}

function parseRequest_(e) {
  if (!e || !e.postData || typeof e.postData.contents !== 'string') {
    throw apiError_('BAD_REQUEST', 'Kirim permintaan melalui POST dengan body JSON bertipe text/plain.');
  }
  if (e.postData.contents.length > APP.MAX_REQUEST_BYTES) {
    throw apiError_('PAYLOAD_TOO_LARGE', 'Ukuran permintaan melebihi batas.');
  }
  try {
    return JSON.parse(e.postData.contents);
  } catch (error) {
    throw apiError_('BAD_JSON', 'Body permintaan bukan JSON yang valid.');
  }
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function normalizeError_(error) {
  if (error && error.apiCode) {
    return { code: error.apiCode, message: error.message || 'Permintaan tidak dapat diproses.' };
  }
  console.error(error && error.stack ? error.stack : error);
  return { code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server. Periksa log Apps Script.' };
}

function apiError_(code, message) {
  const error = new Error(message);
  error.apiCode = code;
  return error;
}

function dispatchAuthenticated_(action, data, user) {
  switch (action) {
    case 'settings.get':
      return { settings: getSettingsObject_() };
    case 'admin.settings.update':
      requireRole_(user, ['ADMIN']);
      return updateSchoolSettings_(data, user);
    case 'admin.users.list':
      requireRole_(user, ['ADMIN']);
      return listUsers_();
    case 'admin.users.create':
      requireRole_(user, ['ADMIN']);
      return createUser_(data, user);
    case 'admin.users.update':
      requireRole_(user, ['ADMIN']);
      return updateUser_(data, user);
    case 'admin.users.resetPassword':
      requireRole_(user, ['ADMIN']);
      return resetUserPassword_(data, user);
    case 'admin.switchAccess.start':
      requireRole_(user, ['ADMIN']);
      return startAdminSwitchAccess_(data, user);
    case 'admin.crud.list':
      requireRole_(user, ['ADMIN']);
      return adminListEntity_(data);
    case 'admin.crud.create':
      requireRole_(user, ['ADMIN']);
      return adminCreateEntity_(data, user);
    case 'admin.crud.update':
      requireRole_(user, ['ADMIN']);
      return adminUpdateEntity_(data, user);
    case 'admin.crud.delete':
      requireRole_(user, ['ADMIN']);
      return adminDeleteEntity_(data, user);
    case 'admin.students.importCsv':
      requireRole_(user, ['ADMIN']);
      return importStudents_(data, user);
    case 'admin.semester.setLock':
      requireRole_(user, ['ADMIN']);
      return setSemesterLock_(data, user);
    case 'admin.grade.completeness':
      requireRole_(user, ['ADMIN']);
      return getGradeCompleteness_(data, null);
    case 'teacher.assignments':
      requireRole_(user, ['GURU_MAPEL']);
      return getTeacherAssignments_(data, user);
    case 'teacher.grade.list':
      requireRole_(user, ['GURU_MAPEL']);
      return getTeacherGradeList_(data, user);
    case 'teacher.grade.save':
      requireRole_(user, ['GURU_MAPEL']);
      return saveTeacherGrade_(data, user);
    case 'teacher.grade.finalize':
      requireRole_(user, ['GURU_MAPEL']);
      return finalizeTeacherGrade_(data, user);
    case 'homeroom.classes':
      requireRole_(user, ['WALI_KELAS']);
      return getHomeroomClasses_(user);
    case 'homeroom.students':
      requireRole_(user, ['WALI_KELAS']);
      return getHomeroomStudents_(data, user);
    case 'homeroom.completeness':
      requireRole_(user, ['WALI_KELAS']);
      return getGradeCompleteness_(data, user);
    case 'homeroom.attendance.save':
      requireRole_(user, ['WALI_KELAS']);
      return saveAttendance_(data, user);
    case 'homeroom.extracurricular.save':
      requireRole_(user, ['WALI_KELAS']);
      return saveExtracurricular_(data, user);
    case 'homeroom.p5.save':
      requireRole_(user, ['WALI_KELAS']);
      return saveP5_(data, user);
    case 'homeroom.note.save':
      requireRole_(user, ['WALI_KELAS']);
      return saveHomeroomNote_(data, user);
    case 'homeroom.report.get':
      requireRole_(user, ['WALI_KELAS']);
      return getStudentReport_(data, user);
    default:
      throw apiError_('NOT_FOUND', 'Aksi API tidak dikenal.');
  }
}

/* -------------------------------------------------------------------------- */
/* Autentikasi, sesi, dan otorisasi                                            */
/* -------------------------------------------------------------------------- */

/**
 * Tahap 1 login: kirim salt + nonce acak. Password dan hash tidak pernah dikirim.
 * PBKDF2 dikerjakan browser melalui Web Crypto, bukan oleh waktu eksekusi Apps Script.
 */
function createLoginChallenge_(data) {
  const username = String(data.username || '').trim().toLowerCase();
  if (!username || username.length > 60) {
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }
  assertLoginNotLocked_(username);

  const user = findByField_('Users', 'username', username, false);
  if (!user || !toBoolean_(user.isActive)) {
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  const parts = String(user.passwordAlgorithm || '').split('$');
  const iterations = Number(parts[1]);
  if (parts.length !== 3 || ['PBKDF2-HMAC-SHA256', 'SCRAM-PBKDF2-HMAC-SHA256'].indexOf(parts[0]) === -1 ||
      !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000 ||
      parts[2] !== '32' || !/^[0-9a-f]{32}$/i.test(String(user.passwordSalt || ''))) {
    throw apiError_('AUTH_CONFIG_ERROR', 'Konfigurasi autentikasi akun tidak valid. Hubungi administrator.');
  }

  const challengeId = randomToken_();
  const nonce = randomHex_(32);
  const cacheKey = loginChallengeCacheKey_(challengeId);
  CacheService.getScriptCache().put(cacheKey, JSON.stringify({
    userId: String(user.userId),
    username: username,
    nonce: nonce,
    salt: String(user.passwordSalt),
    iterations: iterations,
    issuedAt: Date.now()
  }), 120);

  return {
    challengeId: challengeId,
    nonce: nonce,
    salt: String(user.passwordSalt),
    iterations: iterations,
    algorithm: 'SCRAM-PBKDF2-HMAC-SHA256'
  };
}

/**
 * Tahap 2 login: browser mengirim SCRAM-style client proof yang terikat pada nonce.
 * Server merekonstruksi ClientKey dan membandingkan StoredKey; tidak menjalankan PBKDF2.
 */
function loginWithProof_(data) {
  const challengeId = String(data.challengeId || '');
  const proof = String(data.proof || '');
  if (challengeId.length < 40 || challengeId.length > 100 || !/^[A-Za-z0-9+/]{43}=$/.test(proof)) {
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  const cache = CacheService.getScriptCache();
  const key = loginChallengeCacheKey_(challengeId);
  const raw = cache.get(key);
  if (!raw) throw apiError_('CHALLENGE_EXPIRED', 'Permintaan login kedaluwarsa. Silakan coba masuk kembali.');
  cache.remove(key); // setiap challenge hanya boleh dipakai sekali

  let challenge;
  try {
    challenge = JSON.parse(raw);
  } catch (error) {
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  const username = String(challenge.username || '');
  assertLoginNotLocked_(username);
  const user = findByField_('Users', 'username', username, false);
  if (!user || !toBoolean_(user.isActive) || String(user.userId) !== String(challenge.userId)) {
    recordLoginFailure_(username);
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  // Batalkan challenge bila password/salt akun berubah setelah challenge diterbitkan.
  const parts = String(user.passwordAlgorithm || '').split('$');
  const iterations = Number(parts[1]);
  const isLegacy = parts[0] === 'PBKDF2-HMAC-SHA256';
  const isScram = parts[0] === 'SCRAM-PBKDF2-HMAC-SHA256';
  if ((!isLegacy && !isScram) || !Number.isInteger(iterations) ||
      iterations < 10000 || iterations > 1000000 || iterations !== Number(challenge.iterations) ||
      String(user.passwordSalt) !== String(challenge.salt)) {
    throw apiError_('CHALLENGE_EXPIRED', 'Data login berubah. Silakan coba masuk kembali.');
  }

  // Untuk akun lama, ubah salted-password menjadi StoredKey di memori sebelum verifikasi.
  // Akun SCRAM baru sudah menyimpan StoredKey, bukan salted-password yang bisa dipakai ulang.
  let storedKeyBytes;
  if (isLegacy) {
    const legacySaltedPassword = Utilities.base64Decode(String(user.passwordHash || ''));
    const legacyClientKey = Utilities.computeHmacSha256Signature(
      Utilities.newBlob('Client Key', 'text/plain').getBytes(),
      legacySaltedPassword
    );
    storedKeyBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, legacyClientKey);
  } else {
    storedKeyBytes = Utilities.base64Decode(String(user.passwordHash || ''));
  }

  const authMessage = challengeId + '|' + String(challenge.nonce) + '|' + username;
  const serverSignature = Utilities.computeHmacSha256Signature(
    Utilities.newBlob(authMessage, 'text/plain').getBytes(),
    storedKeyBytes
  );
  const clientProof = Utilities.base64Decode(proof);
  if (clientProof.length !== 32 || serverSignature.length !== 32) {
    recordLoginFailure_(username);
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }
  const recoveredClientKey = clientProof.map(function (byte, index) {
    return byte ^ serverSignature[index];
  });
  const recoveredStoredKey = Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, recoveredClientKey)
  );
  const expectedStoredKey = Utilities.base64Encode(storedKeyBytes);
  if (!constantTimeEquals_(recoveredStoredKey, expectedStoredKey)) {
    recordLoginFailure_(username);
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  let effectiveUser = user;
  if (isLegacy) {
    effectiveUser = withWriteLock_(function () {
      const current = getRows_('Users').find(function (row) {
        return String(row.userId) === String(user.userId);
      });
      if (!current) throw apiError_('UNAUTHENTICATED', 'Akun tidak aktif atau tidak ditemukan.');
      if (String(current.passwordHash) === String(user.passwordHash) &&
          String(current.passwordAlgorithm) === String(user.passwordAlgorithm)) {
        const next = Object.assign({}, current, {
          passwordHash: expectedStoredKey,
          passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32',
          updatedAt: nowIso_()
        });
        writeRecord_('Users', current._rowNumber, next);
        return next;
      }
      if (String(current.passwordHash) === expectedStoredKey &&
          String(current.passwordAlgorithm || '').indexOf('SCRAM-PBKDF2-HMAC-SHA256$') === 0) {
        return current; // login paralel sudah menyelesaikan migrasi
      }
      throw apiError_('CHALLENGE_EXPIRED', 'Password akun berubah. Silakan coba masuk kembali.');
    });
  }
  cache.remove(loginFailureCacheKey_(username));
  return createLoginSession_(effectiveUser);
}

function loginChallengeCacheKey_(challengeId) {
  return 'auth:challenge:' + sha256Base64_(challengeId);
}

function loginFailureCacheKey_(username) {
  return 'auth:failures:' + sha256Base64_(String(username || '').toLowerCase());
}

function assertLoginNotLocked_(username) {
  const raw = CacheService.getScriptCache().get(loginFailureCacheKey_(username));
  if (!raw) return;
  let state = {};
  try { state = JSON.parse(raw); } catch (error) { state = {}; }
  const lockUntil = Number(state.lockUntil || 0);
  if (lockUntil > Date.now()) {
    const seconds = Math.ceil((lockUntil - Date.now()) / 1000);
    throw apiError_('LOGIN_LOCKED', 'Terlalu banyak percobaan login. Coba kembali dalam ' + seconds + ' detik.');
  }
}

function recordLoginFailure_(username) {
  const cache = CacheService.getScriptCache();
  const key = loginFailureCacheKey_(username);
  let state = {};
  try { state = JSON.parse(cache.get(key) || '{}'); } catch (error) { state = {}; }
  const now = Date.now();
  const attempts = Number(state.failedAttempts || 0) + 1;
  const next = attempts >= 5
    ? { failedAttempts: 0, lockUntil: now + (15 * 60 * 1000) }
    : { failedAttempts: attempts, lockUntil: 0 };
  cache.put(key, JSON.stringify(next), 900);
}

function createLoginSession_(user) {
  const token = randomToken_();
  const session = {
    userId: user.userId,
    issuedAt: Date.now(),
    expiresAt: Date.now() + (APP.SESSION_TTL_SECONDS * 1000)
  };
  CacheService.getScriptCache().put(sessionCacheKey_(token), JSON.stringify(session), APP.SESSION_TTL_SECONDS);
  return { token: token, expiresIn: APP.SESSION_TTL_SECONDS, user: publicUser_(user) };
}

/** Login password langsung dipertahankan sementara untuk kompatibilitas versi frontend lama. */
function login_(data) {
  const loginStartedAt = Date.now();
  const username = String(data.username || '').trim().toLowerCase();
  const password = String(data.password || '');
  if (!username || !password || password.length > 128) {
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }
  assertLoginNotLocked_(username);

  const lookupStartedAt = Date.now();
  const user = findByField_('Users', 'username', username, false);
  const lookupMs = Date.now() - lookupStartedAt;
  if (!user || !toBoolean_(user.isActive)) {
    recordLoginFailure_(username);
    console.log('[AUTH_TIMING] lookup=' + lookupMs + 'ms verify=0ms total=' + (Date.now() - loginStartedAt) + 'ms result=rejected');
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  const verifyStartedAt = Date.now();
  const passwordValid = verifyPassword_(password, user);
  const verifyMs = Date.now() - verifyStartedAt;
  if (!passwordValid) {
    recordLoginFailure_(username);
    console.log('[AUTH_TIMING] lookup=' + lookupMs + 'ms verify=' + verifyMs + 'ms total=' + (Date.now() - loginStartedAt) + 'ms result=rejected');
    throw apiError_('INVALID_CREDENTIALS', 'Username atau password salah.');
  }

  CacheService.getScriptCache().remove(loginFailureCacheKey_(username));
  console.log('[AUTH_TIMING] lookup=' + lookupMs + 'ms verify=' + verifyMs + 'ms total=' + (Date.now() - loginStartedAt) + 'ms result=accepted legacy=true');
  return createLoginSession_(user);
}

function authenticate_(token) {
  if (typeof token !== 'string' || token.length < 40 || token.length > 200) {
    throw apiError_('UNAUTHENTICATED', 'Sesi tidak valid. Silakan masuk kembali.');
  }
  const cache = CacheService.getScriptCache();
  const raw = cache.get(sessionCacheKey_(token));
  if (!raw) throw apiError_('SESSION_EXPIRED', 'Sesi berakhir atau tidak ditemukan. Silakan masuk kembali.');
  let session;
  try {
    session = JSON.parse(raw);
  } catch (error) {
    cache.remove(sessionCacheKey_(token));
    throw apiError_('SESSION_EXPIRED', 'Sesi tidak valid. Silakan masuk kembali.');
  }
  if (!session.expiresAt || Date.now() > Number(session.expiresAt)) {
    cache.remove(sessionCacheKey_(token));
    throw apiError_('SESSION_EXPIRED', 'Sesi berakhir. Silakan masuk kembali.');
  }
  const user = findByField_('Users', 'userId', session.userId, false);
  if (!user || !toBoolean_(user.isActive)) {
    cache.remove(sessionCacheKey_(token));
    throw apiError_('UNAUTHENTICATED', 'Akun tidak aktif atau tidak ditemukan.');
  }

  if (session.isSwitchedAccess) {
    const adminUser = findByField_('Users', 'userId', session.actingAdminUserId, false);
    if (!adminUser || !toBoolean_(adminUser.isActive) || parseJsonArray_(adminUser.roles).indexOf('ADMIN') === -1) {
      cache.remove(sessionCacheKey_(token));
      throw apiError_('UNAUTHENTICATED', 'Sesi Tukar Akses dibatalkan karena akun Admin asal tidak aktif.');
    }
    const effectiveUser = Object.assign({}, user, {
      _isSwitchedAccess: true,
      _actingAdminUserId: adminUser.userId,
      _actingAdminName: adminUser.fullName,
      _switchExpiresAt: session.expiresAt,
      _session: session
    });
    const remainingSeconds = Math.max(1, Math.ceil((Number(session.expiresAt) - Date.now()) / 1000));
    cache.put(sessionCacheKey_(token), JSON.stringify(session), remainingSeconds);
    return effectiveUser;
  }

  // Sesi normal diperpanjang bergulir hingga 6 jam sejak aktivitas terakhir.
  session.expiresAt = Date.now() + (APP.SESSION_TTL_SECONDS * 1000);
  cache.put(sessionCacheKey_(token), JSON.stringify(session), APP.SESSION_TTL_SECONDS);
  return Object.assign({}, user, { _session: session });
}

function logout_(token) {
  CacheService.getScriptCache().remove(sessionCacheKey_(token));
}

/**
 * Ganti password dengan proof SCRAM. PBKDF2 dilakukan di browser,
 * Apps Script hanya memverifikasi proof dan menyimpan StoredKey.
 */
function createPasswordChangeChallenge_(user) {
  if (user._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Perubahan password tidak tersedia selama Tukar Akses.');
  const challengeId = randomToken_();
  const nonce = randomHex_(32);
  const iterations = getPasswordIterations_();
  CacheService.getScriptCache().put('password-change:' + sha256Base64_(challengeId), JSON.stringify({
    userId: String(user.userId),
    username: String(user.username).toLowerCase(),
    nonce: nonce,
    salt: String(user.passwordSalt || ''),
    iterations: Number(String(user.passwordAlgorithm || '').split('
  if (user._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Perubahan password tidak tersedia selama Tukar Akses. Kembali ke Admin atau masuk sebagai pemilik akun.');
  const currentPassword = String(data.currentPassword || '');
  const newPassword = String(data.newPassword || '');
  if (!verifyPassword_(currentPassword, user)) throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  const credentials = createPasswordCredentials_(newPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', user.userId);
    if (!current || !toBoolean_(current.isActive)) throw apiError_('UNAUTHENTICATED', 'Akun tidak aktif.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: false, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(user, 'CHANGE_PASSWORD', 'Users', user.userId, {});
    return { changed: true };
  });
}

function sessionCacheKey_(token) {
  return 'session:' + sha256Base64_(token);
}

function requireRole_(user, allowedRoles) {
  const roles = parseJsonArray_(user.roles);
  const permitted = allowedRoles.some(function (role) { return roles.indexOf(role) !== -1; });
  if (!permitted) throw apiError_('FORBIDDEN', 'Akun tidak memiliki hak untuk menjalankan aksi ini.');
}

function publicUser_(user) {
  return {
    userId: user.userId,
    username: user.username,
    fullName: user.fullName,
    roles: parseJsonArray_(user.roles),
    isActive: toBoolean_(user.isActive),
    mustChangePassword: toBoolean_(user.mustChangePassword),
    isSwitchedAccess: Boolean(user._isSwitchedAccess),
    actingAdminName: user._isSwitchedAccess ? String(user._actingAdminName || '') : '',
    switchExpiresAt: user._isSwitchedAccess ? Number(user._switchExpiresAt || 0) : null
  };
}

/**
 * Konfigurasi PIN Tukar Akses.
 * Isi Script Property ADMIN_SWITCH_PIN_SETUP dengan PIN angka 8-12 digit,
 * jalankan fungsi ini sekali dari editor, lalu property plaintext dihapus.
 * Hanya hash + salt + parameter yang tersimpan setelah fungsi selesai.
 */
function configureAdminSwitchPinFromProperties() {
  const properties = PropertiesService.getScriptProperties();
  const pin = String(properties.getProperty('ADMIN_SWITCH_PIN_SETUP') || '');
  if (!/^\d{8,12}$/.test(pin)) {
    throw new Error('ADMIN_SWITCH_PIN_SETUP wajib berisi PIN angka 8 sampai 12 digit.');
  }
  const salt = randomHex_(16);
  // PIN adalah faktor autentikasi tambahan dengan format numerik 8-12 digit,
  // rate limit server-side (5 gagal / 15 menit), dan tidak pernah disimpan plaintext.
  // PIN memakai verifikasi ringan; password akun memakai PBKDF2 120.000 iterasi yang dihitung di browser saat login.
  const iterations = 10000;
  const hash = hashPassword_(pin, salt, iterations);
  properties.setProperties({
    ADMIN_SWITCH_PIN_SALT: salt,
    ADMIN_SWITCH_PIN_HASH: hash,
    ADMIN_SWITCH_PIN_ITERATIONS: String(iterations)
  });
  properties.deleteProperty('ADMIN_SWITCH_PIN_SETUP');
  properties.deleteProperty('ADMIN_SWITCH_PIN_FAILURES');
  console.log('PIN Tukar Akses berhasil disimpan sebagai hash + salt. PIN plaintext telah dihapus.');
  return { configured: true };
}

function verifyAdminSwitchPin_(pin, adminUserId) {
  const properties = PropertiesService.getScriptProperties();
  const salt = String(properties.getProperty('ADMIN_SWITCH_PIN_SALT') || '');
  const expectedHash = String(properties.getProperty('ADMIN_SWITCH_PIN_HASH') || '');
  const iterations = Number(properties.getProperty('ADMIN_SWITCH_PIN_ITERATIONS') || 0);
  if (!salt || !expectedHash || !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) {
    throw apiError_('PIN_NOT_CONFIGURED', 'PIN Tukar Akses belum dikonfigurasi di Apps Script.');
  }

  const now = Date.now();
  const failureKey = 'ADMIN_SWITCH_PIN_FAILURES_' + String(adminUserId);
  let state = {};
  try { state = JSON.parse(properties.getProperty(failureKey) || '{}'); } catch (error) { state = {}; }
  if (Number(state.lockUntil || 0) > now) {
    const waitSeconds = Math.ceil((Number(state.lockUntil) - now) / 1000);
    throw apiError_('PIN_LOCKED', 'Terlalu banyak PIN salah. Coba kembali dalam ' + waitSeconds + ' detik.');
  }

  const verifyStartedAt = Date.now();
  const suppliedPin = String(pin || '');
  const validFormat = /^\d{8,12}$/.test(suppliedPin);
  const actualHash = validFormat ? hashPassword_(suppliedPin, salt, iterations) : '';
  const pinVerifyMs = Date.now() - verifyStartedAt;
  console.log('[SWITCH_PIN_TIMING] verify=' + pinVerifyMs + 'ms iterations=' + iterations);
  if (!validFormat || !constantTimeEquals_(actualHash, expectedHash)) {
    const failedAttempts = Number(state.failedAttempts || 0) + 1;
    const nextState = failedAttempts >= 5
      ? { failedAttempts: 0, lockUntil: now + (15 * 60 * 1000) }
      : { failedAttempts: failedAttempts, lockUntil: 0 };
    properties.setProperty(failureKey, JSON.stringify(nextState));
    if (failedAttempts >= 5) {
      throw apiError_('PIN_LOCKED', 'PIN salah 5 kali. Tukar Akses dikunci selama 15 menit.');
    }
    throw apiError_('INVALID_PIN', 'PIN autentikasi salah.');
  }
  properties.deleteProperty(failureKey);
}

function startAdminSwitchAccess_(data, adminUser) {
  if (adminUser._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Tidak dapat memulai Tukar Akses dari sesi yang sedang dialihkan.');
  verifyAdminSwitchPin_(data.pin, adminUser.userId);

  const targetUserId = requiredString_(data.targetUserId, 'Akun tujuan', 100);
  const targetUser = findByField_('Users', 'userId', targetUserId, false);
  if (!targetUser || !toBoolean_(targetUser.isActive)) {
    throw apiError_('NOT_FOUND', 'Akun tujuan tidak ditemukan atau tidak aktif.');
  }
  if (toBoolean_(targetUser.mustChangePassword)) {
    throw apiError_('CONFLICT', 'Akun tujuan masih wajib mengganti password. Selesaikan login normal akun tersebut sebelum menggunakan Tukar Akses.');
  }
  const targetRoles = parseJsonArray_(targetUser.roles);
  if (targetRoles.indexOf('ADMIN') !== -1 || !targetRoles.some(function (role) {
    return role === 'GURU_MAPEL' || role === 'WALI_KELAS';
  })) {
    throw apiError_('VALIDATION_ERROR', 'Tukar Akses hanya tersedia untuk akun Guru Mapel atau Wali Kelas yang aktif.');
  }
  if (String(targetUser.userId) === String(adminUser.userId)) {
    throw apiError_('VALIDATION_ERROR', 'Pilih akun selain akun Admin yang sedang digunakan.');
  }

  const token = randomToken_();
  const now = Date.now();
  const expiresAt = now + (APP.SWITCH_ACCESS_TTL_SECONDS * 1000);
  const session = {
    userId: targetUser.userId,
    isSwitchedAccess: true,
    actingAdminUserId: adminUser.userId,
    issuedAt: now,
    expiresAt: expiresAt
  };
  CacheService.getScriptCache().put(sessionCacheKey_(token), JSON.stringify(session), APP.SWITCH_ACCESS_TTL_SECONDS);

  addLog_(adminUser, 'START_SWITCH_ACCESS', 'Users', targetUser.userId, {
    targetUsername: targetUser.username,
    targetRoles: targetRoles,
    expiresAt: new Date(expiresAt).toISOString()
  });

  const switchedUser = Object.assign({}, targetUser, {
    _isSwitchedAccess: true,
    _actingAdminUserId: adminUser.userId,
    _actingAdminName: adminUser.fullName,
    _switchExpiresAt: expiresAt
  });
  return {
    token: token,
    expiresIn: APP.SWITCH_ACCESS_TTL_SECONDS,
    user: publicUser_(switchedUser)
  };
}

function endAdminSwitchAccess_(switchedUser, switchedToken) {
  if (!switchedUser._isSwitchedAccess || !switchedUser._actingAdminUserId) {
    throw apiError_('FORBIDDEN', 'Sesi ini tidak sedang menggunakan Tukar Akses.');
  }
  const admin = findByField_('Users', 'userId', switchedUser._actingAdminUserId, false);
  if (!admin || !toBoolean_(admin.isActive) || parseJsonArray_(admin.roles).indexOf('ADMIN') === -1) {
    CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
    throw apiError_('UNAUTHENTICATED', 'Akun Admin asal tidak aktif. Silakan login kembali dengan akun Admin lain.');
  }

  const adminToken = randomToken_();
  const now = Date.now();
  const adminSession = {
    userId: admin.userId,
    issuedAt: now,
    expiresAt: now + (APP.SESSION_TTL_SECONDS * 1000)
  };
  CacheService.getScriptCache().put(sessionCacheKey_(adminToken), JSON.stringify(adminSession), APP.SESSION_TTL_SECONDS);
  CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
  addLog_(switchedUser, 'END_SWITCH_ACCESS', 'Users', switchedUser.userId, {
    returnedToAdminUserId: admin.userId,
    returnedToAdminUsername: admin.username
  });
  return { token: adminToken, expiresIn: APP.SESSION_TTL_SECONDS, user: publicUser_(admin) };
}

function hashPassword_(password, saltHex, iterations) {
  const passwordBytes = Utilities.newBlob(String(password), 'text/plain').getBytes();
  const saltBytes = hexToBytes_(saltHex);
  const blockBytes = saltBytes.concat([0, 0, 0, 1]);
  let u = Utilities.computeHmacSha256Signature(blockBytes, passwordBytes);
  const derived = u.slice();
  for (let round = 1; round < iterations; round += 1) {
    u = Utilities.computeHmacSha256Signature(u, passwordBytes);
    for (let index = 0; index < derived.length; index += 1) {
      derived[index] = derived[index] ^ u[index];
    }
  }
  return Utilities.base64Encode(derived);
}

function verifyPassword_(password, user) {
  const algorithmParts = String(user.passwordAlgorithm || '').split('$');
  if (algorithmParts.length !== 3) return false;
  const algorithm = algorithmParts[0];
  const iterations = Number(algorithmParts[1]);
  if (!['PBKDF2-HMAC-SHA256', 'SCRAM-PBKDF2-HMAC-SHA256'].includes(algorithm) ||
      !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) return false;

  const saltedPassword = hashPassword_(password, String(user.passwordSalt || ''), iterations);
  if (algorithm === 'PBKDF2-HMAC-SHA256') {
    return constantTimeEquals_(saltedPassword, String(user.passwordHash || ''));
  }
  return constantTimeEquals_(createStoredPasswordKey_(saltedPassword), String(user.passwordHash || ''));
}

function createStoredPasswordKey_(saltedPasswordBase64) {
  const saltedPasswordBytes = Utilities.base64Decode(String(saltedPasswordBase64));
  const clientKey = Utilities.computeHmacSha256Signature(
    Utilities.newBlob('Client Key', 'text/plain').getBytes(),
    saltedPasswordBytes
  );
  const storedKey = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clientKey);
  return Utilities.base64Encode(storedKey);
}
function createPasswordCredentials_(password) {
  validatePassword_(password);
  const saltHex = randomHex_(16);
  const iterations = getPasswordIterations_();
  const saltedPassword = hashPassword_(password, saltHex, iterations);
  return {
    passwordSalt: saltHex,
    passwordHash: createStoredPasswordKey_(saltedPassword),
    passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32'
  };
}
function validatePassword_(password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    throw apiError_('VALIDATION_ERROR', 'Password harus memiliki 10 sampai 128 karakter.');
  }
}

function getPasswordIterations_() {
  return APP.DEFAULT_PASSWORD_ITERATIONS;
}

function constantTimeEquals_(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/* -------------------------------------------------------------------------- */
/* Setup spreadsheet, skema, dan pembacaan batch                              */
/* -------------------------------------------------------------------------- */

function setupApp() {
  const spreadsheet = getSpreadsheet_();
  ensureSheets_();
  ensureDefaultSettings_();
  console.log('Setup selesai untuk spreadsheet: ' + spreadsheet.getName());
  return { spreadsheetName: spreadsheet.getName(), sheets: Object.keys(SCHEMAS) };
}

function getSpreadsheet_() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (!active) {
      throw new Error('Script Property SPREADSHEET_ID belum diisi dan tidak ada spreadsheet aktif.');
    }
    spreadsheetId = active.getId();
    properties.setProperty('SPREADSHEET_ID', spreadsheetId);
  }
  return SpreadsheetApp.openById(spreadsheetId);
}

function ensureSheets_() {
  const spreadsheet = getSpreadsheet_();
  Object.keys(SCHEMAS).forEach(function (sheetName) {
    let sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) sheet = spreadsheet.insertSheet(sheetName);
    const expected = SCHEMAS[sheetName];
    const lastColumn = sheet.getLastColumn();
    if (sheet.getLastRow() === 0 || lastColumn === 0) {
      sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
      sheet.setFrozenRows(1);
      return;
    }
    const actual = sheet.getRange(1, 1, 1, Math.max(lastColumn, expected.length)).getValues()[0]
      .slice(0, expected.length).map(String);
    if (actual.join('|') !== expected.join('|')) {
      throw new Error('Header sheet ' + sheetName + ' tidak sesuai skema. Jangan mengubah urutan kolom secara manual.');
    }
    sheet.setFrozenRows(1);
  });
}

function ensureDefaultSettings_() {
  const defaults = {
    activeAcademicYear: { value: '2026/2027', type: 'STRING' },
    activeSemester: { value: 'GANJIL', type: 'STRING' },
    academicYears: { value: ['2026/2027'], type: 'JSON' },
    schoolName: { value: 'SMK Tutwuri Handayani', type: 'STRING' },
    schoolAddress: { value: '', type: 'STRING' },
    principalName: { value: '', type: 'STRING' },
    principalNip: { value: '', type: 'STRING' },
    schoolLogoUrl: { value: '', type: 'STRING' }
  };
  withWriteLock_(function () {
    Object.keys(defaults).forEach(function (key) {
      if (!findByField_('Pengaturan', 'settingKey', key, false)) {
        putSetting_(key, defaults[key].value, defaults[key].type, 'SYSTEM');
      }
    });
  });
}

function getSheet_(sheetName) {
  if (!SCHEMAS[sheetName]) throw new Error('Nama sheet tidak terdaftar: ' + sheetName);
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet ' + sheetName + ' belum dibuat. Jalankan setupApp().');
  return sheet;
}

/** Satu pembacaan getValues untuk satu sheet, lalu bentuk objek di memori. */
function getRows_(sheetName) {
  const sheet = getSheet_(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, SCHEMAS[sheetName].length).getValues();
  const headers = SCHEMAS[sheetName];
  return values.map(function (row, index) {
    const record = { _rowNumber: index + 2 };
    headers.forEach(function (header, column) {
      record[header] = normalizeCell_(row[column]);
    });
    return record;
  }).filter(function (record) {
    return Boolean(record[PRIMARY_KEYS[sheetName]]);
  });
}

function getReferenceRows_(sheetName) {
  if (REFERENCE_SHEETS.indexOf(sheetName) === -1) return getRows_(sheetName);
  const cache = CacheService.getScriptCache();
  const key = 'ref:' + sheetName;
  const cached = cache.get(key);
  if (cached) {
    try { return JSON.parse(cached); } catch (error) { cache.remove(key); }
  }
  const rows = getRows_(sheetName);
  cache.put(key, JSON.stringify(rows), APP.REFERENCE_CACHE_SECONDS);
  return rows;
}

function invalidateReferenceCache_(sheetName) {
  const cache = CacheService.getScriptCache();
  cache.remove('ref:' + sheetName);
  if (sheetName === 'Users') cache.remove('users:rows:v1');
}

function findByField_(sheetName, fieldName, value, useCache) {
  // Cache akun singkat agar setiap request tidak membaca ulang seluruh sheet Users.
  const rows = sheetName === 'Users'
    ? getCachedUserRows_()
    : (useCache ? getReferenceRows_(sheetName) : getRows_(sheetName));
  const target = String(value);
  return rows.find(function (row) { return String(row[fieldName]) === target; }) || null;
}

function getCachedUserRows_() {
  const cache = CacheService.getScriptCache();
  const key = 'users:rows:v1';
  const cached = cache.get(key);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (error) {
      cache.remove(key);
    }
  }

  const rows = getRows_('Users');
  // CacheService memiliki batas ukuran per item; kegagalan cache tidak boleh menggagalkan login.
  try {
    cache.put(key, JSON.stringify(rows), APP.USER_CACHE_SECONDS);
  } catch (error) {
    console.warn('Cache akun tidak dapat disimpan; menggunakan data langsung dari sheet Users.');
  }
  return rows;
}

function findById_(sheetName, id) {
  return findByField_(sheetName, PRIMARY_KEYS[sheetName], id, false);
}

function normalizeCell_(value) {
  if (value instanceof Date) return value.toISOString();
  return value;
}

function recordValues_(sheetName, record) {
  return SCHEMAS[sheetName].map(function (field) {
    const value = record[field];
    if (value === undefined || value === null) return '';
    return value;
  });
}

function appendRecords_(sheetName, records) {
  if (!records.length) return;
  const sheet = getSheet_(sheetName);
  const startRow = Math.max(sheet.getLastRow(), 1) + 1;
  const rows = records.map(function (record) { return recordValues_(sheetName, record); });
  sheet.getRange(startRow, 1, rows.length, SCHEMAS[sheetName].length).setValues(rows);
  invalidateReferenceCache_(sheetName);
}

function writeRecord_(sheetName, rowNumber, record) {
  getSheet_(sheetName).getRange(rowNumber, 1, 1, SCHEMAS[sheetName].length)
    .setValues([recordValues_(sheetName, record)]);
  invalidateReferenceCache_(sheetName);
}

function withWriteLock_(callback) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw apiError_('BUSY', 'Server sedang memproses perubahan lain. Coba kembali.');
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function nowIso_() {
  return new Date().toISOString();
}

function makeId_() {
  return Utilities.getUuid();
}

function randomToken_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function randomHex_(byteCount) {
  const compact = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
  return compact.slice(0, byteCount * 2);
}

function hexToBytes_(hex) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) throw new Error('Format salt tidak valid.');
  const bytes = [];
  for (let index = 0; index < hex.length; index += 2) bytes.push(parseInt(hex.slice(index, index + 2), 16));
  return bytes;
}

function sha256Base64_(value) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(digest).replace(/=+$/g, '');
}

function toBoolean_(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
}

function parseJsonArray_(value) {
  try {
    const result = JSON.parse(String(value || '[]'));
    return Array.isArray(result) ? result : [];
  } catch (error) {
    return [];
  }
}

function parseJsonValue_(value) {
  try { return JSON.parse(String(value)); } catch (error) { return value; }
}

function asFiniteNumber_(value, label, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw apiError_('VALIDATION_ERROR', label + ' harus berupa angka ' + min + ' sampai ' + max + '.');
  }
  return number;
}

function requiredString_(value, label, maxLength) {
  const text = String(value === undefined || value === null ? '' : value).trim();
  if (!text) throw apiError_('VALIDATION_ERROR', label + ' wajib diisi.');
  if (text.length > maxLength) throw apiError_('VALIDATION_ERROR', label + ' maksimal ' + maxLength + ' karakter.');
  return text;
}

function addLog_(user, action, entity, entityId, details) {
  const actorUserId = user ? (user._actingAdminUserId || user.userId) : 'SYSTEM';
  const auditDetails = Object.assign({}, details || {});
  if (user && user._isSwitchedAccess) {
    auditDetails.accessMode = 'ADMIN_SWITCH_ACCESS';
    auditDetails.accessedAsUserId = user.userId;
    auditDetails.accessedAsUsername = user.username;
  }
  appendRecords_('Log', [{
    logId: makeId_(), actorUserId: actorUserId, action: action,
    entity: entity || '', entityId: entityId || '', detailsJson: JSON.stringify(auditDetails), createdAt: nowIso_()
  }]);
}

/* -------------------------------------------------------------------------- */
/* Pengaturan sekolah dan tahun ajaran                                         */
/* -------------------------------------------------------------------------- */

function getSettingsObject_() {
  const rows = getReferenceRows_('Pengaturan');
  const settings = {};
  rows.forEach(function (row) { settings[row.settingKey] = parseJsonValue_(row.settingValue); });
  return settings;
}

function putSetting_(key, value, type, userId) {
  const current = findByField_('Pengaturan', 'settingKey', key, false);
  const record = {
    settingKey: key, settingValue: JSON.stringify(value), settingType: type || typeof value,
    updatedAt: nowIso_(), updatedBy: userId || 'SYSTEM'
  };
  if (current) writeRecord_('Pengaturan', current._rowNumber, record);
  else appendRecords_('Pengaturan', [record]);
  invalidateReferenceCache_('Pengaturan');
}

function updateSchoolSettings_(data, user) {
  const allowed = ['schoolName', 'schoolAddress', 'principalName', 'principalNip', 'schoolLogoUrl', 'academicYears', 'activeAcademicYear', 'activeSemester'];
  const updates = data.settings || {};
  const keys = Object.keys(updates);
  if (!keys.length || keys.some(function (key) { return allowed.indexOf(key) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Pengaturan yang dikirim tidak valid.');
  }
  return withWriteLock_(function () {
    keys.forEach(function (key) {
      let value = updates[key];
      if (key === 'activeSemester' && APP.SEMESTERS.indexOf(String(value)) === -1) {
        throw apiError_('VALIDATION_ERROR', 'Semester aktif harus GANJIL atau GENAP.');
      }
      if (key === 'activeAcademicYear') {
        value = requiredString_(value, 'Tahun ajaran aktif', 20);
        const settingsNow = getSettingsObject_();
        const yearsNow = Array.isArray(settingsNow.academicYears) ? settingsNow.academicYears.slice() : [];
        if (yearsNow.indexOf(value) === -1) yearsNow.push(value);
        putSetting_('academicYears', yearsNow, 'JSON', user.userId);
      }
      if (key === 'academicYears') {
        if (!Array.isArray(value) || value.length < 1 || value.length > 20) throw apiError_('VALIDATION_ERROR', 'Daftar tahun ajaran harus berisi 1 sampai 20 item.');
        value = Array.from(new Set(value.map(function (year) { return requiredString_(year, 'Tahun ajaran', 20); })));
        const currentActive = String(getSettingsObject_().activeAcademicYear || '');
        if (currentActive && value.indexOf(currentActive) === -1) value.push(currentActive);
      }
      if (key === 'schoolName') value = requiredString_(value, 'Nama sekolah', 150);
      if (typeof value === 'string' && value.length > 500) throw apiError_('VALIDATION_ERROR', 'Nilai pengaturan terlalu panjang.');
      putSetting_(key, value, typeof value === 'string' ? 'STRING' : 'JSON', user.userId);
    });
    addLog_(user, 'UPDATE_SETTINGS', 'Pengaturan', '', { keys: keys });
    return { settings: getSettingsObject_() };
  });
}

function getActiveTerm_(data) {
  const settings = getSettingsObject_();
  const academicYear = requiredString_(data.academicYear || settings.activeAcademicYear, 'Tahun ajaran', 20);
  const semester = String(data.semester || settings.activeSemester || '').toUpperCase();
  if (APP.SEMESTERS.indexOf(semester) === -1) throw apiError_('VALIDATION_ERROR', 'Semester harus GANJIL atau GENAP.');
  return { academicYear: academicYear, semester: semester };
}

function semesterLockKey_(academicYear, semester) {
  return 'lock:' + academicYear + ':' + semester;
}

function isSemesterLocked_(academicYear, semester) {
  const row = findByField_('Pengaturan', 'settingKey', semesterLockKey_(academicYear, semester), true);
  return row ? toBoolean_(parseJsonValue_(row.settingValue)) : false;
}

function assertSemesterOpen_(academicYear, semester) {
  if (isSemesterLocked_(academicYear, semester)) {
    throw apiError_('SEMESTER_LOCKED', 'Input nilai untuk semester ini sedang dikunci oleh admin.');
  }
}

function setSemesterLock_(data, user) {
  const term = getActiveTerm_(data);
  if (typeof data.locked !== 'boolean') throw apiError_('VALIDATION_ERROR', 'Status locked harus true atau false.');
  return withWriteLock_(function () {
    putSetting_(semesterLockKey_(term.academicYear, term.semester), data.locked, 'BOOLEAN', user.userId);
    addLog_(user, data.locked ? 'LOCK_SEMESTER' : 'UNLOCK_SEMESTER', 'Pengaturan', semesterLockKey_(term.academicYear, term.semester), term);
    return { academicYear: term.academicYear, semester: term.semester, locked: data.locked };
  });
}

/* -------------------------------------------------------------------------- */
/* Administrasi pengguna                                                       */
/* -------------------------------------------------------------------------- */

function listUsers_() {
  return { users: getRows_('Users').map(publicUser_) };
}

function normalizeRoles_(roles) {
  if (!Array.isArray(roles) || !roles.length) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu role.');
  const unique = Array.from(new Set(roles.map(function (role) { return String(role).toUpperCase(); })));
  if (unique.some(function (role) { return APP.ROLES.indexOf(role) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Role pengguna tidak dikenal.');
  }
  return unique;
}

function createUser_(data, actor) {
  const username = requiredString_(data.username, 'Username', 60).toLowerCase();
  const fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
  const roles = normalizeRoles_(data.roles);
  const password = String(data.password || '');
  const credentials = createPasswordCredentials_(password);
  return withWriteLock_(function () {
    if (findByField_('Users', 'username', username, false)) throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
      isActive: true, mustChangePassword: toBoolean_(data.mustChangePassword), createdAt: now, updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(actor, 'CREATE', 'Users', record.userId, { username: username, roles: roles });
    return { user: publicUser_(record) };
  });
}

function updateUser_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current);
    if (data.username !== undefined) next.username = requiredString_(data.username, 'Username', 60).toLowerCase();
    if (data.fullName !== undefined) next.fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
    if (data.roles !== undefined) next.roles = JSON.stringify(normalizeRoles_(data.roles));
    if (data.isActive !== undefined) next.isActive = data.isActive === true || String(data.isActive).toLowerCase() === 'true';
    const currentRoles = parseJsonArray_(current.roles);
    const nextRoles = parseJsonArray_(next.roles);
    if (currentRoles.indexOf('ADMIN') !== -1 && (!toBoolean_(next.isActive) || nextRoles.indexOf('ADMIN') === -1)) {
      const activeAdminCount = getRows_('Users').filter(function (row) { return toBoolean_(row.isActive) && parseJsonArray_(row.roles).indexOf('ADMIN') !== -1; }).length;
      if (activeAdminCount <= 1) throw apiError_('CONFLICT', 'Tidak dapat menonaktifkan atau menghapus role ADMIN terakhir.');
    }
    if (next.username !== current.username && findByField_('Users', 'username', next.username, false)) {
      throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    }
    next.updatedAt = nowIso_();
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'UPDATE', 'Users', userId, { fields: ['username', 'fullName', 'roles', 'isActive'].filter(function (field) { return data[field] !== undefined; }) });
    return { user: publicUser_(next) };
  });
}

function resetUserPassword_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  const temporaryPassword = randomToken_().slice(0, 18) + 'aA7!';
  const credentials = createPasswordCredentials_(temporaryPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: true, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'RESET_PASSWORD', 'Users', userId, {});
    return { userId: userId, temporaryPassword: temporaryPassword, mustChangePassword: true };
  });
}

/* -------------------------------------------------------------------------- */
/* CRUD master data khusus admin                                               */
/* -------------------------------------------------------------------------- */

function assertAdminEntity_(entity) {
  if (ADMIN_CRUD_ENTITIES.indexOf(entity) === -1) throw apiError_('BAD_REQUEST', 'Entitas tidak tersedia pada CRUD admin.');
}

function adminListEntity_(data) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const rows = getRows_(entity).map(function (row) { delete row._rowNumber; return row; });
  return { entity: entity, primaryKey: PRIMARY_KEYS[entity], records: rows };
}

function adminCreateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const input = data.record || {};
  return withWriteLock_(function () {
    const now = nowIso_();
    const record = Object.assign({}, input);
    const pk = PRIMARY_KEYS[entity];
    record[pk] = makeId_();
    if (SCHEMAS[entity].indexOf('createdAt') !== -1) record.createdAt = now;
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) record.updatedAt = now;
    normalizeEntityDefaults_(entity, record);
    validateEntityRecord_(entity, record, null);
    assertUniqueEntity_(entity, record, null);
    appendRecords_(entity, [record]);
    addLog_(user, 'CREATE', entity, record[pk], {});
    delete record._rowNumber;
    return { entity: entity, record: record };
  });
}

function adminUpdateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  const changes = data.record || {};
  const pk = PRIMARY_KEYS[entity];
  const writableFields = SCHEMAS[entity].filter(function (field) {
    return field !== pk && field !== 'createdAt' && field !== 'createdBy';
  });
  Object.keys(changes).forEach(function (field) {
    if (writableFields.indexOf(field) === -1) throw apiError_('VALIDATION_ERROR', 'Kolom ' + field + ' tidak boleh diubah.');
  });
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    const next = Object.assign({}, current, changes);
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) next.updatedAt = nowIso_();
    normalizeEntityDefaults_(entity, next);
    validateEntityRecord_(entity, next, id);
    assertUniqueEntity_(entity, next, id);
    writeRecord_(entity, current._rowNumber, next);
    addLog_(user, 'UPDATE', entity, id, { fields: Object.keys(changes) });
    delete next._rowNumber;
    return { entity: entity, record: next };
  });
}

function adminDeleteEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    assertCanDeleteEntity_(entity, id);
    getSheet_(entity).deleteRow(current._rowNumber);
    invalidateReferenceCache_(entity);
    addLog_(user, 'DELETE', entity, id, {});
    return { deleted: true, entity: entity, id: id };
  });
}

function normalizeEntityDefaults_(entity, record) {
  if (entity === 'Jurusan') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Kelas') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Siswa') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Mapel') {
    record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
    record.formativeWeight = record.formativeWeight === undefined || record.formativeWeight === '' ? 40 : Number(record.formativeWeight);
    record.summativeWeight = record.summativeWeight === undefined || record.summativeWeight === '' ? 60 : Number(record.summativeWeight);
  }
  if (entity === 'Pengampu') record.semester = String(record.semester || '').toUpperCase();
  if (entity === 'TemplateCP') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
}

function validateEntityRecord_(entity, record, existingId) {
  if (entity === 'Jurusan') {
    requiredString_(record.code, 'Kode jurusan', 20);
    requiredString_(record.name, 'Nama jurusan', 100);
  } else if (entity === 'Kelas') {
    requiredString_(record.className, 'Nama kelas', 80);
    if (!findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan kelas tidak ditemukan.');
    if (['X', 'XI', 'XII'].indexOf(String(record.tingkat)) === -1) throw apiError_('VALIDATION_ERROR', 'Tingkat kelas harus X, XI, atau XII.');
    requiredString_(record.academicYear, 'Tahun ajaran kelas', 20);
    if (record.homeroomTeacherId && !userHasRole_(record.homeroomTeacherId, 'WALI_KELAS')) {
      throw apiError_('VALIDATION_ERROR', 'Wali kelas harus merupakan pengguna dengan role WALI_KELAS.');
    }
  } else if (entity === 'Siswa') {
    requiredString_(record.nis, 'NIS', 30);
    requiredString_(record.fullName, 'Nama siswa', 150);
    if (['L', 'P'].indexOf(String(record.gender || '').toUpperCase()) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis kelamin harus L atau P.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas siswa tidak ditemukan.');
  } else if (entity === 'Mapel') {
    requiredString_(record.code, 'Kode mapel', 30);
    requiredString_(record.subjectName, 'Nama mapel', 150);
    if (APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1) throw apiError_('VALIDATION_ERROR', 'Kelompok mapel tidak valid.');
    const formative = asFiniteNumber_(record.formativeWeight, 'Bobot formatif', 0, 100);
    const summative = asFiniteNumber_(record.summativeWeight, 'Bobot sumatif', 0, 100);
    if (Math.abs(formative + summative - 100) > 0.001) throw apiError_('VALIDATION_ERROR', 'Bobot formatif dan sumatif harus berjumlah 100%.');
    if (record.jurusanId && !findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan mapel tidak ditemukan.');
  } else if (entity === 'Pengampu') {
    if (!userHasRole_(record.teacherId, 'GURU_MAPEL')) throw apiError_('VALIDATION_ERROR', 'Guru pengampu harus memiliki role GURU_MAPEL.');
    if (!findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mata pelajaran tidak ditemukan.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas tidak ditemukan.');
    requiredString_(record.academicYear, 'Tahun ajaran pengampu', 20);
    if (APP.SEMESTERS.indexOf(String(record.semester)) === -1) throw apiError_('VALIDATION_ERROR', 'Semester pengampu tidak valid.');
  } else if (entity === 'TemplateCP') {
    if (record.subjectId && !findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mapel pada template tidak ditemukan.');
    const min = asFiniteNumber_(record.minScore, 'Nilai minimum', 0, 100);
    const max = asFiniteNumber_(record.maxScore, 'Nilai maksimum', 0, 100);
    if (min > max) throw apiError_('VALIDATION_ERROR', 'Nilai minimum tidak boleh lebih besar dari maksimum.');
    requiredString_(record.description, 'Deskripsi capaian', 1000);
    if (!record.subjectId && APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1 && record.subjectGroup !== 'ALL') {
      throw apiError_('VALIDATION_ERROR', 'Template umum harus menggunakan ALL atau kelompok mapel yang valid.');
    }
  }
}

function assertUniqueEntity_(entity, record, existingId) {
  const fields = entity === 'Jurusan' ? ['code'] :
    entity === 'Mapel' ? ['code'] : entity === 'Siswa' ? ['nis'] : [];
  fields.forEach(function (field) {
    const duplicate = getRows_(entity).find(function (row) {
      return String(row[field]).toLowerCase() === String(record[field]).toLowerCase() &&
        String(row[PRIMARY_KEYS[entity]]) !== String(existingId || '');
    });
    if (duplicate) throw apiError_('DUPLICATE', field + ' sudah digunakan.');
  });
  if (entity === 'Pengampu') {
    const duplicateAssignment = getRows_('Pengampu').find(function (row) {
      return String(row.subjectId) === String(record.subjectId) && String(row.classId) === String(record.classId) &&
        String(row.academicYear) === String(record.academicYear) && String(row.semester) === String(record.semester) &&
        String(row.assignmentId) !== String(existingId || '');
    });
    if (duplicateAssignment) throw apiError_('DUPLICATE', 'Penugasan guru, mapel, kelas, tahun ajaran, dan semester sudah ada.');
  }
}

function assertCanDeleteEntity_(entity, id) {
  const references = {
    Jurusan: [['Kelas', 'jurusanId'], ['Mapel', 'jurusanId']],
    Kelas: [['Siswa', 'classId'], ['Pengampu', 'classId'], ['Absensi', 'classId'], ['Ekskul', 'classId'], ['P5', 'classId'], ['CatatanWali', 'classId']],
    Siswa: [['Nilai', 'studentId'], ['Absensi', 'studentId'], ['Ekskul', 'studentId'], ['P5', 'studentId'], ['CatatanWali', 'studentId']],
    Mapel: [['Pengampu', 'subjectId'], ['Nilai', 'subjectId'], ['TemplateCP', 'subjectId']]
  }[entity] || [];
  references.forEach(function (reference) {
    const inUse = getRows_(reference[0]).some(function (row) { return String(row[reference[1]]) === String(id); });
    if (inUse) throw apiError_('CONFLICT', 'Data masih digunakan pada sheet ' + reference[0] + '.');
  });
}

function userHasRole_(userId, role) {
  const user = findById_('Users', userId);
  return Boolean(user && toBoolean_(user.isActive) && parseJsonArray_(user.roles).indexOf(role) !== -1);
}

/* -------------------------------------------------------------------------- */
/* Impor siswa batch                                                           */
/* -------------------------------------------------------------------------- */

function importStudents_(data, actor) {
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 1000) {
    throw apiError_('VALIDATION_ERROR', 'rows harus berisi 1 sampai 1000 data siswa.');
  }
  return withWriteLock_(function () {
    const now = nowIso_();
    const seenNis = {};
    const records = data.rows.map(function (row, index) {
      const classId = row.classId || data.classId;
      const record = {
        studentId: makeId_(), nis: requiredString_(row.nis, 'NIS baris ' + (index + 1), 30),
        nisn: String(row.nisn || ''), fullName: requiredString_(row.fullName, 'Nama siswa baris ' + (index + 1), 150),
        gender: String(row.gender || '').toUpperCase(), birthPlace: String(row.birthPlace || ''),
        birthDate: String(row.birthDate || ''), address: String(row.address || ''), classId: classId,
        enrollmentYear: String(row.enrollmentYear || ''), isActive: true, createdAt: now, updatedAt: now
      };
      validateEntityRecord_('Siswa', record, null);
      const nisKey = record.nis.toLowerCase();
      if (seenNis[nisKey] || findByField_('Siswa', 'nis', record.nis, false)) {
        throw apiError_('DUPLICATE', 'NIS duplikat ditemukan pada impor: ' + record.nis);
      }
      seenNis[nisKey] = true;
      return record;
    });
    appendRecords_('Siswa', records);
    addLog_(actor, 'IMPORT_CSV', 'Siswa', '', { count: records.length });
    return { imported: records.length };
  });
}

/* -------------------------------------------------------------------------- */
/* Guru mata pelajaran: penugasan, nilai, deskripsi, finalisasi                 */
/* -------------------------------------------------------------------------- */

function getTeacherAssignments_(data, user) {
  const term = getActiveTerm_(data);
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), assignments: enrichAssignments_(assignments) };
}

function enrichAssignments_(assignments) {
  return assignments.map(function (assignment) {
    const classRecord = findByIdCached_('Kelas', assignment.classId);
    const subject = findByIdCached_('Mapel', assignment.subjectId);
    return {
      assignmentId: assignment.assignmentId,
      class: classRecord ? { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat } : null,
      subject: subject ? { subjectId: subject.subjectId, subjectName: subject.subjectName, subjectGroup: subject.subjectGroup, formativeWeight: Number(subject.formativeWeight), summativeWeight: Number(subject.summativeWeight) } : null,
      academicYear: assignment.academicYear,
      semester: assignment.semester
    };
  });
}

function findByIdCached_(sheetName, id) {
  return getReferenceRows_(sheetName).find(function (row) { return String(row[PRIMARY_KEYS[sheetName]]) === String(id); }) || null;
}

function requireTeacherAssignment_(user, classId, subjectId, term) {
  const assignment = getReferenceRows_('Pengampu').find(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.classId) === String(classId) &&
      String(row.subjectId) === String(subjectId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  if (!assignment) throw apiError_('FORBIDDEN', 'Guru tidak ditugaskan pada mapel, kelas, atau semester tersebut.');
  return assignment;
}

function getTeacherGradeList_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  requireTeacherAssignment_(user, classId, subjectId, term);
  const classRecord = findById_('Kelas', classId);
  const subject = findById_('Mapel', subjectId);
  const students = getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); });
  const gradeMap = {};
  getRows_('Nilai').filter(function (row) {
    return String(row.classId) === classId && String(row.subjectId) === subjectId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }).forEach(function (grade) { gradeMap[String(grade.studentId)] = publicGrade_(grade); });
  return {
    term: term, locked: isSemesterLocked_(term.academicYear, term.semester),
    class: classRecord, subject: subject,
    students: students.map(function (student) { return { student: student, grade: gradeMap[String(student.studentId)] || null }; })
  };
}

function publicGrade_(grade) {
  const copy = Object.assign({}, grade);
  copy.formativeScores = parseJsonArray_(grade.formativeScores);
  copy.summativeScores = parseJsonArray_(grade.summativeScores);
  delete copy._rowNumber;  return copy;
}

function averageScores_(scores, label) {
  if (!Array.isArray(scores) || scores.length > 50) throw apiError_('VALIDATION_ERROR', label + ' harus berupa daftar maksimal 50 nilai.');
  if (scores.length === 0) return null;
  const values = scores.map(function (score) { return asFiniteNumber_(score, label, 0, 100); });
  return roundNumber_(values.reduce(function (sum, value) { return sum + value; }, 0) / values.length, 2);
}

function roundNumber_(value, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function calculateFinalScore_(formativeAverage, summativeAverage, subject) {
  if (formativeAverage === null || summativeAverage === null) return null;
  const formativeWeight = Number(subject.formativeWeight);
  const summativeWeight = Number(subject.summativeWeight);
  if (!Number.isFinite(formativeWeight) || !Number.isFinite(summativeWeight) || Math.abs(formativeWeight + summativeWeight - 100) > 0.001) {
    throw apiError_('CONFIGURATION_ERROR', 'Bobot nilai mapel harus berjumlah 100%.');
  }
  return roundNumber_((formativeAverage * formativeWeight / 100) + (summativeAverage * summativeWeight / 100), 2);
}

function createAchievementDescription_(score, subject) {
  if (score === null || score === undefined) return '';
  const templates = getReferenceRows_('TemplateCP').filter(function (template) {
    if (!toBoolean_(template.isActive)) return false;
    const matchesSubject = template.subjectId && String(template.subjectId) === String(subject.subjectId);
    const matchesGroup = !template.subjectId && (template.subjectGroup === 'ALL' || template.subjectGroup === subject.subjectGroup);
    return (matchesSubject || matchesGroup) && Number(score) >= Number(template.minScore) && Number(score) <= Number(template.maxScore);
  });
  templates.sort(function (left, right) {
    const leftSpecific = left.subjectId ? 1 : 0;
    const rightSpecific = right.subjectId ? 1 : 0;
    return rightSpecific - leftSpecific;
  });
  if (!templates.length) return 'Capaian pembelajaran pada ' + subject.subjectName + ' memperoleh nilai ' + score + '.';
  return String(templates[0].description)
    .replace(/\{subjectName\}/g, String(subject.subjectName))
    .replace(/\{score\}/g, String(score));
}

function saveTeacherGrade_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mapel', 100);
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const formativeScores = data.formativeScores || [];
  const summativeScores = data.summativeScores || [];
  const descriptionSource = String(data.descriptionSource || 'AUTO').toUpperCase();
  if (['AUTO', 'MANUAL'].indexOf(descriptionSource) === -1) throw apiError_('VALIDATION_ERROR', 'Sumber deskripsi harus AUTO atau MANUAL.');
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, classId, subjectId, term);
    const student = findById_('Siswa', studentId);
    if (!student || String(student.classId) !== classId || !toBoolean_(student.isActive)) {
      throw apiError_('FORBIDDEN', 'Siswa tidak terdaftar aktif pada kelas yang ditugaskan.');
    }
    const subject = findById_('Mapel', subjectId);
    if (!subject || !toBoolean_(subject.isActive)) throw apiError_('NOT_FOUND', 'Mata pelajaran tidak ditemukan atau tidak aktif.');
    const current = getRows_('Nilai').find(function (row) {
      return String(row.studentId) === studentId && String(row.subjectId) === subjectId && String(row.classId) === classId &&
        String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
    });
    if (current && current.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi dan tidak dapat diubah.');
    if (current && String(current.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Draft nilai ini dibuat oleh guru lain.');

    const formativeAverage = averageScores_(formativeScores, 'Nilai formatif');
    const summativeAverage = averageScores_(summativeScores, 'Nilai sumatif');
    const finalScore = calculateFinalScore_(formativeAverage, summativeAverage, subject);
    const description = descriptionSource === 'MANUAL'
      ? requiredString_(data.achievementDescription, 'Deskripsi capaian', 1000)
      : createAchievementDescription_(finalScore, subject);
    const now = nowIso_();
    const record = {
      gradeId: current ? current.gradeId : makeId_(), studentId: studentId, subjectId: subjectId,
      classId: classId, teacherId: user.userId, academicYear: term.academicYear, semester: term.semester,
      formativeScores: JSON.stringify(formativeScores), summativeScores: JSON.stringify(summativeScores),
      formativeAverage: formativeAverage === null ? '' : formativeAverage,
      summativeAverage: summativeAverage === null ? '' : summativeAverage,
      finalScore: finalScore === null ? '' : finalScore,
      achievementDescription: description, descriptionSource: descriptionSource,
      status: 'DRAFT', finalizedAt: '', finalizedBy: '',
      createdAt: current ? current.createdAt : now, updatedAt: now, updatedBy: user.userId
    };
    if (current) writeRecord_('Nilai', current._rowNumber, record);
    else appendRecords_('Nilai', [record]);
    addLog_(user, current ? 'UPDATE_GRADE_DRAFT' : 'CREATE_GRADE_DRAFT', 'Nilai', record.gradeId, { studentId: studentId, subjectId: subjectId, classId: classId });
    delete record._rowNumber;
    record.formativeScores = formativeScores;
    record.summativeScores = summativeScores;
    return { grade: record };
  });
}

function finalizeTeacherGrade_(data, user) {
  const gradeId = requiredString_(data.gradeId, 'ID nilai', 100);
  return withWriteLock_(function () {
    const grade = findById_('Nilai', gradeId);
    if (!grade) throw apiError_('NOT_FOUND', 'Draft nilai tidak ditemukan.');
    const term = { academicYear: String(grade.academicYear), semester: String(grade.semester) };
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, grade.classId, grade.subjectId, term);
    if (String(grade.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Hanya guru pembuat draft yang dapat melakukan finalisasi.');
    if (grade.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi.');
    if (grade.finalScore === '' || grade.finalScore === null || grade.finalScore === undefined) {
      throw apiError_('VALIDATION_ERROR', 'Nilai formatif dan sumatif harus terisi sebelum finalisasi.');
    }
    const next = Object.assign({}, grade, { status: 'FINAL', finalizedAt: nowIso_(), finalizedBy: user.userId, updatedAt: nowIso_(), updatedBy: user.userId });
    writeRecord_('Nilai', grade._rowNumber, next);
    addLog_(user, 'FINALIZE_GRADE', 'Nilai', gradeId, { studentId: grade.studentId, subjectId: grade.subjectId });
    return { grade: publicGrade_(next) };
  });
}

/* -------------------------------------------------------------------------- */
/* Wali kelas: daftar kelas, kelengkapan, absensi, ekskul, P5, catatan, rapor   */
/* -------------------------------------------------------------------------- */

function getHomeroomClassRecords_(user) {
  return getReferenceRows_('Kelas').filter(function (row) {
    return String(row.homeroomTeacherId) === String(user.userId) && toBoolean_(row.isActive);
  });
}

function getHomeroomClasses_(user) {
  const classes = getHomeroomClassRecords_(user).map(function (classRecord) {
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat,
      academicYear: classRecord.academicYear, jurusan: major ? major.name : '' };
  });
  return { classes: classes };
}

function requireHomeroomStudent_(user, studentId, classId) {
  const classRecord = getHomeroomClassRecords_(user).find(function (row) { return String(row.classId) === String(classId); });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Wali kelas tidak ditetapkan pada kelas ini.');
  const student = findById_('Siswa', studentId);
  if (!student || String(student.classId) !== String(classId)) throw apiError_('FORBIDDEN', 'Siswa tidak berada di kelas wali tersebut.');
  return { student: student, classRecord: classRecord };
}

function getHomeroomStudents_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  if (!getHomeroomClassRecords_(user).some(function (row) { return String(row.classId) === classId; })) {
    throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  }
  return { students: getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); }) };
}

function getGradeCompleteness_(data, homeroomUser) {
  const term = getActiveTerm_(data);
  const allowedClasses = homeroomUser ? getHomeroomClassRecords_(homeroomUser) : getReferenceRows_('Kelas').filter(function (row) { return toBoolean_(row.isActive); });
  const classIds = allowedClasses.map(function (row) { return String(row.classId); });
  const students = getRows_('Siswa').filter(function (row) { return classIds.indexOf(String(row.classId)) !== -1 && toBoolean_(row.isActive); });
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return classIds.indexOf(String(row.classId)) !== -1 && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const gradeByKey = {};
  grades.forEach(function (grade) {
    gradeByKey[[grade.classId, grade.studentId, grade.subjectId].join('|')] = grade;
  });
  const result = allowedClasses.map(function (classRecord) {
    const classStudents = students.filter(function (student) { return String(student.classId) === String(classRecord.classId); });
    const classAssignments = assignments.filter(function (assignment) { return String(assignment.classId) === String(classRecord.classId); });
    let expected = 0;
    let finalized = 0;
    let drafts = 0;
    classAssignments.forEach(function (assignment) {
      classStudents.forEach(function (student) {
        expected += 1;
        const grade = gradeByKey[[classRecord.classId, student.studentId, assignment.subjectId].join('|')];
        if (grade && grade.status === 'FINAL') finalized += 1;
        else if (grade && grade.status === 'DRAFT') drafts += 1;
      });
    });
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, jurusan: major ? major.name : '',
      studentCount: classStudents.length, subjectCount: classAssignments.length, expected: expected,
      finalized: finalized, drafts: drafts, missing: expected - finalized - drafts,
      completionPercent: expected ? roundNumber_(finalized * 100 / expected, 1) : 0 };
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), classes: result };
}

function upsertStudentRecord_(sheetName, primaryKey, uniqueFields, record) {
  const existing = getRows_(sheetName).find(function (row) {
    return uniqueFields.every(function (field) { return String(row[field]) === String(record[field]); });
  });
  if (existing) {
    record[primaryKey] = existing[primaryKey];
    record.createdAt = existing.createdAt;
    writeRecord_(sheetName, existing._rowNumber, record);
    return record;
  }
  record[primaryKey] = record[primaryKey] || makeId_();
  appendRecords_(sheetName, [record]);
  return record;
}

function saveAttendance_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    sakitDays: asFiniteNumber_(data.sakitDays, 'Jumlah sakit', 0, 366),
    izinDays: asFiniteNumber_(data.izinDays, 'Jumlah izin', 0, 366),
    alphaDays: asFiniteNumber_(data.alphaDays, 'Jumlah alpa', 0, 366),
    updatedAt: nowIso_(), updatedBy: user.userId
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('Absensi', 'attendanceId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_ATTENDANCE', 'Absensi', saved.attendanceId, { studentId: studentId });
    return { attendance: saved };
  });
}

function saveExtracurricular_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const activityName = requiredString_(data.activityName, 'Nama ekstrakurikuler', 150);
  const now = nowIso_();
  return withWriteLock_(function () {
    let record;
    if (data.extracurricularId) {
      const current = findById_('Ekskul', data.extracurricularId);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data ekstrakurikuler tidak dapat diubah.');
      record = Object.assign({}, current, { activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''), updatedAt: now });
      writeRecord_('Ekskul', current._rowNumber, record);
    } else {
      record = { extracurricularId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
        semester: term.semester, activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''),
        createdAt: now, updatedAt: now, createdBy: user.userId };
      appendRecords_('Ekskul', [record]);
    }
    addLog_(user, 'SAVE_EXTRACURRICULAR', 'Ekskul', record.extracurricularId, { studentId: studentId });
    return { extracurricular: record };
  });
}

function saveP5_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    p5Id: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    theme: requiredString_(data.theme, 'Tema projek', 150), dimension: requiredString_(data.dimension, 'Dimensi', 150),
    achievementLevel: requiredString_(data.achievementLevel, 'Tingkat capaian', 50), description: String(data.description || ''),
    createdAt: nowIso_(), updatedAt: nowIso_(), createdBy: user.userId
  };
  return withWriteLock_(function () {
    if (data.p5Id) {
      const current = findById_('P5', data.p5Id);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data P5 tidak dapat diubah.');
      record.p5Id = current.p5Id;
      record.createdAt = current.createdAt;
      record.createdBy = current.createdBy;
      writeRecord_('P5', current._rowNumber, record);
    } else {
      appendRecords_('P5', [record]);
    }
    addLog_(user, 'SAVE_P5', 'P5', record.p5Id, { studentId: studentId });
    return { p5: record };
  });
}

function saveHomeroomNote_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const note = requiredString_(data.note, 'Catatan wali kelas', 2000);
  const record = {
    noteId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
    semester: term.semester, homeroomTeacherId: user.userId, note: note, createdAt: nowIso_(), updatedAt: nowIso_()
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('CatatanWali', 'noteId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_HOMEROOM_NOTE', 'CatatanWali', saved.noteId, { studentId: studentId });
    return { note: saved };
  });
}

function getStudentReport_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const owned = requireHomeroomStudent_(user, studentId, classId);
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester && row.status === 'FINAL';
  }).map(function (grade) {
    const subject = findByIdCached_('Mapel', grade.subjectId);
    return { grade: publicGrade_(grade), subject: subject };
  }).sort(function (left, right) {
    const groupOrder = APP.SUBJECT_GROUPS;
    const leftGroup = left.subject ? groupOrder.indexOf(left.subject.subjectGroup) : 99;
    const rightGroup = right.subject ? groupOrder.indexOf(right.subject.subjectGroup) : 99;
    if (leftGroup !== rightGroup) return leftGroup - rightGroup;
    return String(left.subject ? left.subject.subjectName : '').localeCompare(String(right.subject ? right.subject.subjectName : ''));
  });
  const attendance = getRows_('Absensi').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || { sakitDays: 0, izinDays: 0, alphaDays: 0 };
  const extracurriculars = getRows_('Ekskul').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const p5Records = getRows_('P5').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const note = getRows_('CatatanWali').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || null;
  const major = findByIdCached_('Jurusan', owned.classRecord.jurusanId);
  const reportSettings = getSettingsObject_();
  return {
    term: term,
    school: {
      schoolName: reportSettings.schoolName || APP.NAME,
      schoolAddress: reportSettings.schoolAddress || '',
      principalName: reportSettings.principalName || '',
      principalNip: reportSettings.principalNip || '',
      schoolLogoUrl: reportSettings.schoolLogoUrl || ''
    },
    student: owned.student,
    class: Object.assign({}, owned.classRecord, { jurusanName: major ? major.name : '' }),
    grades: grades,
    attendance: attendance,
    extracurriculars: extracurriculars,
    p5: p5Records,
    homeroomNote: note ? note.note : '',
    homeroomTeacher: publicUser_(user)
  };
}

/* -------------------------------------------------------------------------- */
/* Seed data dummy                                                             */
/* -------------------------------------------------------------------------- */

/** Jalankan manual sekali. Password awal ditampilkan satu kali lewat dialog spreadsheet dan hasil eksekusi fungsi. */
function seedDummyData() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) throw new Error('Seed dibatalkan: sheet Users sudah berisi akun.');

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now);
    const teacher = createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now);
    const homeroom = createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now);
    appendRecords_('Users', [admin, teacher, homeroom]);

    const majorRpl = { jurusanId: makeId_(), code: 'RPL', name: 'Rekayasa Perangkat Lunak', isActive: true, createdAt: now, updatedAt: now };
    const majorTkr = { jurusanId: makeId_(), code: 'TKR', name: 'Teknik Kendaraan Ringan', isActive: true, createdAt: now, updatedAt: now };
    const majorTpm = { jurusanId: makeId_(), code: 'TPM', name: 'Teknik Pemesinan', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Jurusan', [majorRpl, majorTkr, majorTpm]);

    const classRpl = { classId: makeId_(), className: 'X RPL 1', jurusanId: majorRpl.jurusanId, tingkat: 'X', academicYear: '2026/2027', homeroomTeacherId: homeroom.userId, isActive: true, createdAt: now, updatedAt: now };
    const classTkr = { classId: makeId_(), className: 'XI TKR 1', jurusanId: majorTkr.jurusanId, tingkat: 'XI', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    const classTpm = { classId: makeId_(), className: 'XII TPM 1', jurusanId: majorTpm.jurusanId, tingkat: 'XII', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Kelas', [classRpl, classTkr, classTpm]);

    const students = [
      seedStudent_('DUMMY-001', 'Siswa Contoh Satu', classRpl.classId, now),
      seedStudent_('DUMMY-002', 'Siswa Contoh Dua', classRpl.classId, now),
      seedStudent_('DUMMY-003', 'Siswa Contoh Tiga', classRpl.classId, now),
      seedStudent_('DUMMY-004', 'Siswa Contoh Empat', classTkr.classId, now),
      seedStudent_('DUMMY-005', 'Siswa Contoh Lima', classTpm.classId, now)
    ];
    appendRecords_('Siswa', students);

    const subjectGeneral = { subjectId: makeId_(), code: 'INF-UM', subjectName: 'Informatika', subjectGroup: 'UMUM', jurusanId: '', formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectBase = { subjectId: makeId_(), code: 'DP-RPL', subjectName: 'Dasar Pemrograman', subjectGroup: 'DASAR_PROGRAM_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectFocus = { subjectId: makeId_(), code: 'PW-RPL', subjectName: 'Pemrograman Web', subjectGroup: 'KONSENTRASI_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Mapel', [subjectGeneral, subjectBase, subjectFocus]);

    appendRecords_('Pengampu', [{ assignmentId: makeId_(), teacherId: teacher.userId, subjectId: subjectFocus.subjectId,
      classId: classRpl.classId, academicYear: '2026/2027', semester: 'GANJIL', createdAt: now, createdBy: admin.userId }]);

    const templates = [
      { minScore: 0, maxScore: 59, description: 'Memerlukan pendampingan untuk memahami konsep dasar {subjectName} dan menerapkannya dalam tugas pembelajaran.' },
      { minScore: 60, maxScore: 74, description: 'Mulai memahami konsep {subjectName}; perlu meningkatkan ketepatan dan kemandirian dalam penerapannya.' },
      { minScore: 75, maxScore: 89, description: 'Menunjukkan pemahaman yang baik pada {subjectName} dan mampu menerapkannya dalam sebagian besar tugas.' },
      { minScore: 90, maxScore: 100, description: 'Menunjukkan penguasaan sangat baik pada {subjectName} serta mampu menerapkan konsep secara mandiri dan konsisten.' }
    ].map(function (item) {
      return { templateId: makeId_(), subjectId: '', subjectGroup: 'ALL', minScore: item.minScore, maxScore: item.maxScore,
        description: item.description, isActive: true, createdAt: now, updatedAt: now };
    });
    appendRecords_('TemplateCP', templates);

    addLog_(null, 'SEED_DUMMY_DATA', 'SYSTEM', '', { accountCount: 3, studentCount: students.length });
    const credentials = [
      { username: 'admin', password: adminPassword, role: 'ADMIN' },
      { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
      { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
    ];
    return { seeded: true, userCount: 3, studentCount: students.length, credentials: credentials };
  });
  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dummy dibuat. Simpan password ini sekarang; password tidak disimpan plaintext di sheet.\n\n' + credentialLines);
  } catch (error) {
    console.log('Akun dummy dibuat. Ambil password dari hasil eksekusi fungsi seedDummyData sekarang.');
  }
  return result;
}

/**
 * Buat akun Admin pertama tanpa menambahkan data dummy.
 * Isi Script Properties INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_NAME (opsional),
 * dan INITIAL_ADMIN_PASSWORD, lalu jalankan fungsi ini manual dari editor.
 * Password property dihapus setelah akun berhasil dibuat.
 */
function createInitialAdminFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('INITIAL_ADMIN_USERNAME') || 'admin').trim().toLowerCase();
  const fullName = String(properties.getProperty('INITIAL_ADMIN_NAME') || 'Administrator Sekolah').trim();
  const password = String(properties.getProperty('INITIAL_ADMIN_PASSWORD') || '');

  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username Admin harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const hasActiveAdmin = users.some(function (item) {
      return toBoolean_(item.isActive) && parseJsonArray_(item.roles).indexOf('ADMIN') !== -1;
    });
    if (hasActiveAdmin) {
      throw new Error('Akun Admin aktif sudah ada. Pembuatan Admin awal dibatalkan.');
    }
    if (users.some(function (item) { return String(item.username || '').toLowerCase() === username; })) {
      throw new Error('Username sudah digunakan. Ubah INITIAL_ADMIN_USERNAME di Script Properties.');
    }

    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: fullName || 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now
    }, createPasswordCredentials_(password));

    appendRecords_('Users', [record]);
    addLog_(null, 'BOOTSTRAP_ADMIN', 'Users', record.userId, { username: username });
    return { created: true, username: username, role: 'ADMIN', mustChangePassword: true };
  });

  // Hapus rahasia setelah sukses; password tidak dikembalikan atau dicatat ke log.
  properties.deleteProperty('INITIAL_ADMIN_PASSWORD');
  properties.deleteProperty('INITIAL_ADMIN_USERNAME');
  properties.deleteProperty('INITIAL_ADMIN_NAME');
  return result;
}

/**
 * Seed satu akun Admin saja (tanpa siswa/kelas/mapel dummy).
 * Password dibuat acak, ditampilkan satu kali lewat dialog spreadsheet
 * atau Execution log. Sheet Users harus kosong.
 */
function seedAdminOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    if (users.length > 0) {
      throw new Error('Seed Admin dibatalkan: sheet Users tidak kosong. Jangan menimpa akun yang sudah ada.');
    }
    const password = randomToken_().slice(0, 20) + 'aA7!';
    const now = nowIso_();
    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], password, now);
    appendRecords_('Users', [admin]);
    addLog_(null, 'SEED_INITIAL_ADMIN', 'Users', admin.userId, { username: 'admin' });
    return { username: 'admin', password: password, role: 'ADMIN' };
  });

  const message = 'Akun Admin berhasil dibuat. Simpan password ini sekarang; password tidak disimpan dalam bentuk asli di Google Sheets.\\n\\nUsername: ' +
    result.username + '\\nPassword: ' + result.password;
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (error) {
    console.log(message);
  }
  return { created: true, username: result.username, role: result.role, note: 'Ambil password satu kali dari dialog atau Execution log.' };
}

/**
 * Seed akun saja: hanya menulis ke sheet Users.
 * Tidak membuat/mengubah data Jurusan, Kelas, Siswa, Mapel, Pengampu, atau sheet lain.
 * Jalankan manual satu kali dari editor Apps Script. Password acak ditampilkan satu kali.
 */
function seedUsersOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) {
      throw new Error('Seed dibatalkan: sheet Users sudah berisi akun. Kosongkan hanya jika yakin ini database uji, atau gunakan reset password.');
    }

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const accounts = [
      createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now),
      createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now),
      createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now)
    ];

    appendRecords_('Users', accounts);
    addLog_(null, 'SEED_USERS_ONLY', 'Users', '', { accountCount: accounts.length });

    return {
      seeded: true,
      userCount: accounts.length,
      credentials: [
        { username: 'admin', password: adminPassword, role: 'ADMIN' },
        { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
        { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
      ]
    };
  });

  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dibuat hanya pada sheet Users. Simpan password berikut sekarang; password tidak disimpan plaintext di sheet.\\n\\n' + credentialLines);
  } catch (error) {
    console.log('Akun Users dibuat. Ambil password dari hasil eksekusi seedUsersOnly sekarang.');
  }
  return result;
}

/**
 * Pemulihan akses Admin: buat atau atur ulang akun pada sheet Users saja.
 * Set Script Properties ADMIN_RECOVERY_USERNAME (opsional, default: admin)
 * dan ADMIN_RECOVERY_PASSWORD (password pilihan pengguna, 10-128 karakter).
 * Password di-hash sebelum disimpan dan property rahasia dihapus setelah berhasil.
 */
function setAdminPasswordFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('ADMIN_RECOVERY_USERNAME') || 'admin').trim().toLowerCase();
  const password = String(properties.getProperty('ADMIN_RECOVERY_PASSWORD') || '');
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const existing = users.find(function (item) { return String(item.username || '').toLowerCase() === username; });
    const credentials = createPasswordCredentials_(password);
    const now = nowIso_();

    if (existing) {
      const next = Object.assign({}, existing, credentials, {
        roles: JSON.stringify(['ADMIN']),
        isActive: true,
        updatedAt: now
      });
      writeRecord_('Users', existing._rowNumber, next);
      addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', existing.userId, { username: username, action: 'RESET_EXISTING' });
      return { success: true, username: username, action: 'password-reset' };
    }

    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', record.userId, { username: username, action: 'CREATED' });
    return { success: true, username: username, action: 'created' };
  });

  properties.deleteProperty('ADMIN_RECOVERY_PASSWORD');
  properties.deleteProperty('ADMIN_RECOVERY_USERNAME');
  return result;
}

function createSeedUser_(username, fullName, roles, password, now) {
  return Object.assign({ userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
    isActive: true, mustChangePassword: true, createdAt: now, updatedAt: now }, createPasswordCredentials_(password));
}

function seedStudent_(nis, fullName, classId, now) {
  return { studentId: makeId_(), nis: nis, nisn: '', fullName: fullName, gender: 'L', birthPlace: '', birthDate: '',
    address: 'Data dummy untuk pengujian', classId: classId, enrollmentYear: '2026', isActive: true, createdAt: now, updatedAt: now };
})[1]) || iterations,
    issuedAt: Date.now()
  }), 120);
  return {
    challengeId: challengeId,
    nonce: nonce,
    salt: String(user.passwordSalt || ''),
    iterations: Number(String(user.passwordAlgorithm || '').split('
  if (user._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Perubahan password tidak tersedia selama Tukar Akses. Kembali ke Admin atau masuk sebagai pemilik akun.');
  const currentPassword = String(data.currentPassword || '');
  const newPassword = String(data.newPassword || '');
  if (!verifyPassword_(currentPassword, user)) throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  const credentials = createPasswordCredentials_(newPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', user.userId);
    if (!current || !toBoolean_(current.isActive)) throw apiError_('UNAUTHENTICATED', 'Akun tidak aktif.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: false, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(user, 'CHANGE_PASSWORD', 'Users', user.userId, {});
    return { changed: true };
  });
}

function sessionCacheKey_(token) {
  return 'session:' + sha256Base64_(token);
}

function requireRole_(user, allowedRoles) {
  const roles = parseJsonArray_(user.roles);
  const permitted = allowedRoles.some(function (role) { return roles.indexOf(role) !== -1; });
  if (!permitted) throw apiError_('FORBIDDEN', 'Akun tidak memiliki hak untuk menjalankan aksi ini.');
}

function publicUser_(user) {
  return {
    userId: user.userId,
    username: user.username,
    fullName: user.fullName,
    roles: parseJsonArray_(user.roles),
    isActive: toBoolean_(user.isActive),
    mustChangePassword: toBoolean_(user.mustChangePassword),
    isSwitchedAccess: Boolean(user._isSwitchedAccess),
    actingAdminName: user._isSwitchedAccess ? String(user._actingAdminName || '') : '',
    switchExpiresAt: user._isSwitchedAccess ? Number(user._switchExpiresAt || 0) : null
  };
}

/**
 * Konfigurasi PIN Tukar Akses.
 * Isi Script Property ADMIN_SWITCH_PIN_SETUP dengan PIN angka 8-12 digit,
 * jalankan fungsi ini sekali dari editor, lalu property plaintext dihapus.
 * Hanya hash + salt + parameter yang tersimpan setelah fungsi selesai.
 */
function configureAdminSwitchPinFromProperties() {
  const properties = PropertiesService.getScriptProperties();
  const pin = String(properties.getProperty('ADMIN_SWITCH_PIN_SETUP') || '');
  if (!/^\d{8,12}$/.test(pin)) {
    throw new Error('ADMIN_SWITCH_PIN_SETUP wajib berisi PIN angka 8 sampai 12 digit.');
  }
  const salt = randomHex_(16);
  // PIN adalah faktor autentikasi tambahan dengan format numerik 8-12 digit,
  // rate limit server-side (5 gagal / 15 menit), dan tidak pernah disimpan plaintext.
  // PIN memakai verifikasi ringan; password akun memakai PBKDF2 120.000 iterasi yang dihitung di browser saat login.
  const iterations = 10000;
  const hash = hashPassword_(pin, salt, iterations);
  properties.setProperties({
    ADMIN_SWITCH_PIN_SALT: salt,
    ADMIN_SWITCH_PIN_HASH: hash,
    ADMIN_SWITCH_PIN_ITERATIONS: String(iterations)
  });
  properties.deleteProperty('ADMIN_SWITCH_PIN_SETUP');
  properties.deleteProperty('ADMIN_SWITCH_PIN_FAILURES');
  console.log('PIN Tukar Akses berhasil disimpan sebagai hash + salt. PIN plaintext telah dihapus.');
  return { configured: true };
}

function verifyAdminSwitchPin_(pin, adminUserId) {
  const properties = PropertiesService.getScriptProperties();
  const salt = String(properties.getProperty('ADMIN_SWITCH_PIN_SALT') || '');
  const expectedHash = String(properties.getProperty('ADMIN_SWITCH_PIN_HASH') || '');
  const iterations = Number(properties.getProperty('ADMIN_SWITCH_PIN_ITERATIONS') || 0);
  if (!salt || !expectedHash || !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) {
    throw apiError_('PIN_NOT_CONFIGURED', 'PIN Tukar Akses belum dikonfigurasi di Apps Script.');
  }

  const now = Date.now();
  const failureKey = 'ADMIN_SWITCH_PIN_FAILURES_' + String(adminUserId);
  let state = {};
  try { state = JSON.parse(properties.getProperty(failureKey) || '{}'); } catch (error) { state = {}; }
  if (Number(state.lockUntil || 0) > now) {
    const waitSeconds = Math.ceil((Number(state.lockUntil) - now) / 1000);
    throw apiError_('PIN_LOCKED', 'Terlalu banyak PIN salah. Coba kembali dalam ' + waitSeconds + ' detik.');
  }

  const verifyStartedAt = Date.now();
  const suppliedPin = String(pin || '');
  const validFormat = /^\d{8,12}$/.test(suppliedPin);
  const actualHash = validFormat ? hashPassword_(suppliedPin, salt, iterations) : '';
  const pinVerifyMs = Date.now() - verifyStartedAt;
  console.log('[SWITCH_PIN_TIMING] verify=' + pinVerifyMs + 'ms iterations=' + iterations);
  if (!validFormat || !constantTimeEquals_(actualHash, expectedHash)) {
    const failedAttempts = Number(state.failedAttempts || 0) + 1;
    const nextState = failedAttempts >= 5
      ? { failedAttempts: 0, lockUntil: now + (15 * 60 * 1000) }
      : { failedAttempts: failedAttempts, lockUntil: 0 };
    properties.setProperty(failureKey, JSON.stringify(nextState));
    if (failedAttempts >= 5) {
      throw apiError_('PIN_LOCKED', 'PIN salah 5 kali. Tukar Akses dikunci selama 15 menit.');
    }
    throw apiError_('INVALID_PIN', 'PIN autentikasi salah.');
  }
  properties.deleteProperty(failureKey);
}

function startAdminSwitchAccess_(data, adminUser) {
  if (adminUser._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Tidak dapat memulai Tukar Akses dari sesi yang sedang dialihkan.');
  verifyAdminSwitchPin_(data.pin, adminUser.userId);

  const targetUserId = requiredString_(data.targetUserId, 'Akun tujuan', 100);
  const targetUser = findByField_('Users', 'userId', targetUserId, false);
  if (!targetUser || !toBoolean_(targetUser.isActive)) {
    throw apiError_('NOT_FOUND', 'Akun tujuan tidak ditemukan atau tidak aktif.');
  }
  if (toBoolean_(targetUser.mustChangePassword)) {
    throw apiError_('CONFLICT', 'Akun tujuan masih wajib mengganti password. Selesaikan login normal akun tersebut sebelum menggunakan Tukar Akses.');
  }
  const targetRoles = parseJsonArray_(targetUser.roles);
  if (targetRoles.indexOf('ADMIN') !== -1 || !targetRoles.some(function (role) {
    return role === 'GURU_MAPEL' || role === 'WALI_KELAS';
  })) {
    throw apiError_('VALIDATION_ERROR', 'Tukar Akses hanya tersedia untuk akun Guru Mapel atau Wali Kelas yang aktif.');
  }
  if (String(targetUser.userId) === String(adminUser.userId)) {
    throw apiError_('VALIDATION_ERROR', 'Pilih akun selain akun Admin yang sedang digunakan.');
  }

  const token = randomToken_();
  const now = Date.now();
  const expiresAt = now + (APP.SWITCH_ACCESS_TTL_SECONDS * 1000);
  const session = {
    userId: targetUser.userId,
    isSwitchedAccess: true,
    actingAdminUserId: adminUser.userId,
    issuedAt: now,
    expiresAt: expiresAt
  };
  CacheService.getScriptCache().put(sessionCacheKey_(token), JSON.stringify(session), APP.SWITCH_ACCESS_TTL_SECONDS);

  addLog_(adminUser, 'START_SWITCH_ACCESS', 'Users', targetUser.userId, {
    targetUsername: targetUser.username,
    targetRoles: targetRoles,
    expiresAt: new Date(expiresAt).toISOString()
  });

  const switchedUser = Object.assign({}, targetUser, {
    _isSwitchedAccess: true,
    _actingAdminUserId: adminUser.userId,
    _actingAdminName: adminUser.fullName,
    _switchExpiresAt: expiresAt
  });
  return {
    token: token,
    expiresIn: APP.SWITCH_ACCESS_TTL_SECONDS,
    user: publicUser_(switchedUser)
  };
}

function endAdminSwitchAccess_(switchedUser, switchedToken) {
  if (!switchedUser._isSwitchedAccess || !switchedUser._actingAdminUserId) {
    throw apiError_('FORBIDDEN', 'Sesi ini tidak sedang menggunakan Tukar Akses.');
  }
  const admin = findByField_('Users', 'userId', switchedUser._actingAdminUserId, false);
  if (!admin || !toBoolean_(admin.isActive) || parseJsonArray_(admin.roles).indexOf('ADMIN') === -1) {
    CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
    throw apiError_('UNAUTHENTICATED', 'Akun Admin asal tidak aktif. Silakan login kembali dengan akun Admin lain.');
  }

  const adminToken = randomToken_();
  const now = Date.now();
  const adminSession = {
    userId: admin.userId,
    issuedAt: now,
    expiresAt: now + (APP.SESSION_TTL_SECONDS * 1000)
  };
  CacheService.getScriptCache().put(sessionCacheKey_(adminToken), JSON.stringify(adminSession), APP.SESSION_TTL_SECONDS);
  CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
  addLog_(switchedUser, 'END_SWITCH_ACCESS', 'Users', switchedUser.userId, {
    returnedToAdminUserId: admin.userId,
    returnedToAdminUsername: admin.username
  });
  return { token: adminToken, expiresIn: APP.SESSION_TTL_SECONDS, user: publicUser_(admin) };
}

function hashPassword_(password, saltHex, iterations) {
  const passwordBytes = Utilities.newBlob(String(password), 'text/plain').getBytes();
  const saltBytes = hexToBytes_(saltHex);
  const blockBytes = saltBytes.concat([0, 0, 0, 1]);
  let u = Utilities.computeHmacSha256Signature(blockBytes, passwordBytes);
  const derived = u.slice();
  for (let round = 1; round < iterations; round += 1) {
    u = Utilities.computeHmacSha256Signature(u, passwordBytes);
    for (let index = 0; index < derived.length; index += 1) {
      derived[index] = derived[index] ^ u[index];
    }
  }
  return Utilities.base64Encode(derived);
}

function verifyPassword_(password, user) {
  const algorithmParts = String(user.passwordAlgorithm || '').split('$');
  if (algorithmParts.length !== 3) return false;
  const algorithm = algorithmParts[0];
  const iterations = Number(algorithmParts[1]);
  if (!['PBKDF2-HMAC-SHA256', 'SCRAM-PBKDF2-HMAC-SHA256'].includes(algorithm) ||
      !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) return false;

  const saltedPassword = hashPassword_(password, String(user.passwordSalt || ''), iterations);
  if (algorithm === 'PBKDF2-HMAC-SHA256') {
    return constantTimeEquals_(saltedPassword, String(user.passwordHash || ''));
  }
  return constantTimeEquals_(createStoredPasswordKey_(saltedPassword), String(user.passwordHash || ''));
}

function createStoredPasswordKey_(saltedPasswordBase64) {
  const saltedPasswordBytes = Utilities.base64Decode(String(saltedPasswordBase64));
  const clientKey = Utilities.computeHmacSha256Signature(
    Utilities.newBlob('Client Key', 'text/plain').getBytes(),
    saltedPasswordBytes
  );
  const storedKey = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clientKey);
  return Utilities.base64Encode(storedKey);
}
function createPasswordCredentials_(password) {
  validatePassword_(password);
  const saltHex = randomHex_(16);
  const iterations = getPasswordIterations_();
  const saltedPassword = hashPassword_(password, saltHex, iterations);
  return {
    passwordSalt: saltHex,
    passwordHash: createStoredPasswordKey_(saltedPassword),
    passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32'
  };
}
function validatePassword_(password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    throw apiError_('VALIDATION_ERROR', 'Password harus memiliki 10 sampai 128 karakter.');
  }
}

function getPasswordIterations_() {
  return APP.DEFAULT_PASSWORD_ITERATIONS;
}

function constantTimeEquals_(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/* -------------------------------------------------------------------------- */
/* Setup spreadsheet, skema, dan pembacaan batch                              */
/* -------------------------------------------------------------------------- */

function setupApp() {
  const spreadsheet = getSpreadsheet_();
  ensureSheets_();
  ensureDefaultSettings_();
  console.log('Setup selesai untuk spreadsheet: ' + spreadsheet.getName());
  return { spreadsheetName: spreadsheet.getName(), sheets: Object.keys(SCHEMAS) };
}

function getSpreadsheet_() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (!active) {
      throw new Error('Script Property SPREADSHEET_ID belum diisi dan tidak ada spreadsheet aktif.');
    }
    spreadsheetId = active.getId();
    properties.setProperty('SPREADSHEET_ID', spreadsheetId);
  }
  return SpreadsheetApp.openById(spreadsheetId);
}

function ensureSheets_() {
  const spreadsheet = getSpreadsheet_();
  Object.keys(SCHEMAS).forEach(function (sheetName) {
    let sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) sheet = spreadsheet.insertSheet(sheetName);
    const expected = SCHEMAS[sheetName];
    const lastColumn = sheet.getLastColumn();
    if (sheet.getLastRow() === 0 || lastColumn === 0) {
      sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
      sheet.setFrozenRows(1);
      return;
    }
    const actual = sheet.getRange(1, 1, 1, Math.max(lastColumn, expected.length)).getValues()[0]
      .slice(0, expected.length).map(String);
    if (actual.join('|') !== expected.join('|')) {
      throw new Error('Header sheet ' + sheetName + ' tidak sesuai skema. Jangan mengubah urutan kolom secara manual.');
    }
    sheet.setFrozenRows(1);
  });
}

function ensureDefaultSettings_() {
  const defaults = {
    activeAcademicYear: { value: '2026/2027', type: 'STRING' },
    activeSemester: { value: 'GANJIL', type: 'STRING' },
    academicYears: { value: ['2026/2027'], type: 'JSON' },
    schoolName: { value: 'SMK Tutwuri Handayani', type: 'STRING' },
    schoolAddress: { value: '', type: 'STRING' },
    principalName: { value: '', type: 'STRING' },
    principalNip: { value: '', type: 'STRING' },
    schoolLogoUrl: { value: '', type: 'STRING' }
  };
  withWriteLock_(function () {
    Object.keys(defaults).forEach(function (key) {
      if (!findByField_('Pengaturan', 'settingKey', key, false)) {
        putSetting_(key, defaults[key].value, defaults[key].type, 'SYSTEM');
      }
    });
  });
}

function getSheet_(sheetName) {
  if (!SCHEMAS[sheetName]) throw new Error('Nama sheet tidak terdaftar: ' + sheetName);
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet ' + sheetName + ' belum dibuat. Jalankan setupApp().');
  return sheet;
}

/** Satu pembacaan getValues untuk satu sheet, lalu bentuk objek di memori. */
function getRows_(sheetName) {
  const sheet = getSheet_(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, SCHEMAS[sheetName].length).getValues();
  const headers = SCHEMAS[sheetName];
  return values.map(function (row, index) {
    const record = { _rowNumber: index + 2 };
    headers.forEach(function (header, column) {
      record[header] = normalizeCell_(row[column]);
    });
    return record;
  }).filter(function (record) {
    return Boolean(record[PRIMARY_KEYS[sheetName]]);
  });
}

function getReferenceRows_(sheetName) {
  if (REFERENCE_SHEETS.indexOf(sheetName) === -1) return getRows_(sheetName);
  const cache = CacheService.getScriptCache();
  const key = 'ref:' + sheetName;
  const cached = cache.get(key);
  if (cached) {
    try { return JSON.parse(cached); } catch (error) { cache.remove(key); }
  }
  const rows = getRows_(sheetName);
  cache.put(key, JSON.stringify(rows), APP.REFERENCE_CACHE_SECONDS);
  return rows;
}

function invalidateReferenceCache_(sheetName) {
  const cache = CacheService.getScriptCache();
  cache.remove('ref:' + sheetName);
  if (sheetName === 'Users') cache.remove('users:rows:v1');
}

function findByField_(sheetName, fieldName, value, useCache) {
  // Cache akun singkat agar setiap request tidak membaca ulang seluruh sheet Users.
  const rows = sheetName === 'Users'
    ? getCachedUserRows_()
    : (useCache ? getReferenceRows_(sheetName) : getRows_(sheetName));
  const target = String(value);
  return rows.find(function (row) { return String(row[fieldName]) === target; }) || null;
}

function getCachedUserRows_() {
  const cache = CacheService.getScriptCache();
  const key = 'users:rows:v1';
  const cached = cache.get(key);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (error) {
      cache.remove(key);
    }
  }

  const rows = getRows_('Users');
  // CacheService memiliki batas ukuran per item; kegagalan cache tidak boleh menggagalkan login.
  try {
    cache.put(key, JSON.stringify(rows), APP.USER_CACHE_SECONDS);
  } catch (error) {
    console.warn('Cache akun tidak dapat disimpan; menggunakan data langsung dari sheet Users.');
  }
  return rows;
}

function findById_(sheetName, id) {
  return findByField_(sheetName, PRIMARY_KEYS[sheetName], id, false);
}

function normalizeCell_(value) {
  if (value instanceof Date) return value.toISOString();
  return value;
}

function recordValues_(sheetName, record) {
  return SCHEMAS[sheetName].map(function (field) {
    const value = record[field];
    if (value === undefined || value === null) return '';
    return value;
  });
}

function appendRecords_(sheetName, records) {
  if (!records.length) return;
  const sheet = getSheet_(sheetName);
  const startRow = Math.max(sheet.getLastRow(), 1) + 1;
  const rows = records.map(function (record) { return recordValues_(sheetName, record); });
  sheet.getRange(startRow, 1, rows.length, SCHEMAS[sheetName].length).setValues(rows);
  invalidateReferenceCache_(sheetName);
}

function writeRecord_(sheetName, rowNumber, record) {
  getSheet_(sheetName).getRange(rowNumber, 1, 1, SCHEMAS[sheetName].length)
    .setValues([recordValues_(sheetName, record)]);
  invalidateReferenceCache_(sheetName);
}

function withWriteLock_(callback) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw apiError_('BUSY', 'Server sedang memproses perubahan lain. Coba kembali.');
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function nowIso_() {
  return new Date().toISOString();
}

function makeId_() {
  return Utilities.getUuid();
}

function randomToken_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function randomHex_(byteCount) {
  const compact = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
  return compact.slice(0, byteCount * 2);
}

function hexToBytes_(hex) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) throw new Error('Format salt tidak valid.');
  const bytes = [];
  for (let index = 0; index < hex.length; index += 2) bytes.push(parseInt(hex.slice(index, index + 2), 16));
  return bytes;
}

function sha256Base64_(value) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(digest).replace(/=+$/g, '');
}

function toBoolean_(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
}

function parseJsonArray_(value) {
  try {
    const result = JSON.parse(String(value || '[]'));
    return Array.isArray(result) ? result : [];
  } catch (error) {
    return [];
  }
}

function parseJsonValue_(value) {
  try { return JSON.parse(String(value)); } catch (error) { return value; }
}

function asFiniteNumber_(value, label, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw apiError_('VALIDATION_ERROR', label + ' harus berupa angka ' + min + ' sampai ' + max + '.');
  }
  return number;
}

function requiredString_(value, label, maxLength) {
  const text = String(value === undefined || value === null ? '' : value).trim();
  if (!text) throw apiError_('VALIDATION_ERROR', label + ' wajib diisi.');
  if (text.length > maxLength) throw apiError_('VALIDATION_ERROR', label + ' maksimal ' + maxLength + ' karakter.');
  return text;
}

function addLog_(user, action, entity, entityId, details) {
  const actorUserId = user ? (user._actingAdminUserId || user.userId) : 'SYSTEM';
  const auditDetails = Object.assign({}, details || {});
  if (user && user._isSwitchedAccess) {
    auditDetails.accessMode = 'ADMIN_SWITCH_ACCESS';
    auditDetails.accessedAsUserId = user.userId;
    auditDetails.accessedAsUsername = user.username;
  }
  appendRecords_('Log', [{
    logId: makeId_(), actorUserId: actorUserId, action: action,
    entity: entity || '', entityId: entityId || '', detailsJson: JSON.stringify(auditDetails), createdAt: nowIso_()
  }]);
}

/* -------------------------------------------------------------------------- */
/* Pengaturan sekolah dan tahun ajaran                                         */
/* -------------------------------------------------------------------------- */

function getSettingsObject_() {
  const rows = getReferenceRows_('Pengaturan');
  const settings = {};
  rows.forEach(function (row) { settings[row.settingKey] = parseJsonValue_(row.settingValue); });
  return settings;
}

function putSetting_(key, value, type, userId) {
  const current = findByField_('Pengaturan', 'settingKey', key, false);
  const record = {
    settingKey: key, settingValue: JSON.stringify(value), settingType: type || typeof value,
    updatedAt: nowIso_(), updatedBy: userId || 'SYSTEM'
  };
  if (current) writeRecord_('Pengaturan', current._rowNumber, record);
  else appendRecords_('Pengaturan', [record]);
  invalidateReferenceCache_('Pengaturan');
}

function updateSchoolSettings_(data, user) {
  const allowed = ['schoolName', 'schoolAddress', 'principalName', 'principalNip', 'schoolLogoUrl', 'academicYears', 'activeAcademicYear', 'activeSemester'];
  const updates = data.settings || {};
  const keys = Object.keys(updates);
  if (!keys.length || keys.some(function (key) { return allowed.indexOf(key) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Pengaturan yang dikirim tidak valid.');
  }
  return withWriteLock_(function () {
    keys.forEach(function (key) {
      let value = updates[key];
      if (key === 'activeSemester' && APP.SEMESTERS.indexOf(String(value)) === -1) {
        throw apiError_('VALIDATION_ERROR', 'Semester aktif harus GANJIL atau GENAP.');
      }
      if (key === 'activeAcademicYear') {
        value = requiredString_(value, 'Tahun ajaran aktif', 20);
        const settingsNow = getSettingsObject_();
        const yearsNow = Array.isArray(settingsNow.academicYears) ? settingsNow.academicYears.slice() : [];
        if (yearsNow.indexOf(value) === -1) yearsNow.push(value);
        putSetting_('academicYears', yearsNow, 'JSON', user.userId);
      }
      if (key === 'academicYears') {
        if (!Array.isArray(value) || value.length < 1 || value.length > 20) throw apiError_('VALIDATION_ERROR', 'Daftar tahun ajaran harus berisi 1 sampai 20 item.');
        value = Array.from(new Set(value.map(function (year) { return requiredString_(year, 'Tahun ajaran', 20); })));
        const currentActive = String(getSettingsObject_().activeAcademicYear || '');
        if (currentActive && value.indexOf(currentActive) === -1) value.push(currentActive);
      }
      if (key === 'schoolName') value = requiredString_(value, 'Nama sekolah', 150);
      if (typeof value === 'string' && value.length > 500) throw apiError_('VALIDATION_ERROR', 'Nilai pengaturan terlalu panjang.');
      putSetting_(key, value, typeof value === 'string' ? 'STRING' : 'JSON', user.userId);
    });
    addLog_(user, 'UPDATE_SETTINGS', 'Pengaturan', '', { keys: keys });
    return { settings: getSettingsObject_() };
  });
}

function getActiveTerm_(data) {
  const settings = getSettingsObject_();
  const academicYear = requiredString_(data.academicYear || settings.activeAcademicYear, 'Tahun ajaran', 20);
  const semester = String(data.semester || settings.activeSemester || '').toUpperCase();
  if (APP.SEMESTERS.indexOf(semester) === -1) throw apiError_('VALIDATION_ERROR', 'Semester harus GANJIL atau GENAP.');
  return { academicYear: academicYear, semester: semester };
}

function semesterLockKey_(academicYear, semester) {
  return 'lock:' + academicYear + ':' + semester;
}

function isSemesterLocked_(academicYear, semester) {
  const row = findByField_('Pengaturan', 'settingKey', semesterLockKey_(academicYear, semester), true);
  return row ? toBoolean_(parseJsonValue_(row.settingValue)) : false;
}

function assertSemesterOpen_(academicYear, semester) {
  if (isSemesterLocked_(academicYear, semester)) {
    throw apiError_('SEMESTER_LOCKED', 'Input nilai untuk semester ini sedang dikunci oleh admin.');
  }
}

function setSemesterLock_(data, user) {
  const term = getActiveTerm_(data);
  if (typeof data.locked !== 'boolean') throw apiError_('VALIDATION_ERROR', 'Status locked harus true atau false.');
  return withWriteLock_(function () {
    putSetting_(semesterLockKey_(term.academicYear, term.semester), data.locked, 'BOOLEAN', user.userId);
    addLog_(user, data.locked ? 'LOCK_SEMESTER' : 'UNLOCK_SEMESTER', 'Pengaturan', semesterLockKey_(term.academicYear, term.semester), term);
    return { academicYear: term.academicYear, semester: term.semester, locked: data.locked };
  });
}

/* -------------------------------------------------------------------------- */
/* Administrasi pengguna                                                       */
/* -------------------------------------------------------------------------- */

function listUsers_() {
  return { users: getRows_('Users').map(publicUser_) };
}

function normalizeRoles_(roles) {
  if (!Array.isArray(roles) || !roles.length) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu role.');
  const unique = Array.from(new Set(roles.map(function (role) { return String(role).toUpperCase(); })));
  if (unique.some(function (role) { return APP.ROLES.indexOf(role) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Role pengguna tidak dikenal.');
  }
  return unique;
}

function createUser_(data, actor) {
  const username = requiredString_(data.username, 'Username', 60).toLowerCase();
  const fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
  const roles = normalizeRoles_(data.roles);
  const password = String(data.password || '');
  const credentials = createPasswordCredentials_(password);
  return withWriteLock_(function () {
    if (findByField_('Users', 'username', username, false)) throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
      isActive: true, mustChangePassword: toBoolean_(data.mustChangePassword), createdAt: now, updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(actor, 'CREATE', 'Users', record.userId, { username: username, roles: roles });
    return { user: publicUser_(record) };
  });
}

function updateUser_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current);
    if (data.username !== undefined) next.username = requiredString_(data.username, 'Username', 60).toLowerCase();
    if (data.fullName !== undefined) next.fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
    if (data.roles !== undefined) next.roles = JSON.stringify(normalizeRoles_(data.roles));
    if (data.isActive !== undefined) next.isActive = data.isActive === true || String(data.isActive).toLowerCase() === 'true';
    const currentRoles = parseJsonArray_(current.roles);
    const nextRoles = parseJsonArray_(next.roles);
    if (currentRoles.indexOf('ADMIN') !== -1 && (!toBoolean_(next.isActive) || nextRoles.indexOf('ADMIN') === -1)) {
      const activeAdminCount = getRows_('Users').filter(function (row) { return toBoolean_(row.isActive) && parseJsonArray_(row.roles).indexOf('ADMIN') !== -1; }).length;
      if (activeAdminCount <= 1) throw apiError_('CONFLICT', 'Tidak dapat menonaktifkan atau menghapus role ADMIN terakhir.');
    }
    if (next.username !== current.username && findByField_('Users', 'username', next.username, false)) {
      throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    }
    next.updatedAt = nowIso_();
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'UPDATE', 'Users', userId, { fields: ['username', 'fullName', 'roles', 'isActive'].filter(function (field) { return data[field] !== undefined; }) });
    return { user: publicUser_(next) };
  });
}

function resetUserPassword_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  const temporaryPassword = randomToken_().slice(0, 18) + 'aA7!';
  const credentials = createPasswordCredentials_(temporaryPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: true, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'RESET_PASSWORD', 'Users', userId, {});
    return { userId: userId, temporaryPassword: temporaryPassword, mustChangePassword: true };
  });
}

/* -------------------------------------------------------------------------- */
/* CRUD master data khusus admin                                               */
/* -------------------------------------------------------------------------- */

function assertAdminEntity_(entity) {
  if (ADMIN_CRUD_ENTITIES.indexOf(entity) === -1) throw apiError_('BAD_REQUEST', 'Entitas tidak tersedia pada CRUD admin.');
}

function adminListEntity_(data) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const rows = getRows_(entity).map(function (row) { delete row._rowNumber; return row; });
  return { entity: entity, primaryKey: PRIMARY_KEYS[entity], records: rows };
}

function adminCreateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const input = data.record || {};
  return withWriteLock_(function () {
    const now = nowIso_();
    const record = Object.assign({}, input);
    const pk = PRIMARY_KEYS[entity];
    record[pk] = makeId_();
    if (SCHEMAS[entity].indexOf('createdAt') !== -1) record.createdAt = now;
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) record.updatedAt = now;
    normalizeEntityDefaults_(entity, record);
    validateEntityRecord_(entity, record, null);
    assertUniqueEntity_(entity, record, null);
    appendRecords_(entity, [record]);
    addLog_(user, 'CREATE', entity, record[pk], {});
    delete record._rowNumber;
    return { entity: entity, record: record };
  });
}

function adminUpdateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  const changes = data.record || {};
  const pk = PRIMARY_KEYS[entity];
  const writableFields = SCHEMAS[entity].filter(function (field) {
    return field !== pk && field !== 'createdAt' && field !== 'createdBy';
  });
  Object.keys(changes).forEach(function (field) {
    if (writableFields.indexOf(field) === -1) throw apiError_('VALIDATION_ERROR', 'Kolom ' + field + ' tidak boleh diubah.');
  });
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    const next = Object.assign({}, current, changes);
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) next.updatedAt = nowIso_();
    normalizeEntityDefaults_(entity, next);
    validateEntityRecord_(entity, next, id);
    assertUniqueEntity_(entity, next, id);
    writeRecord_(entity, current._rowNumber, next);
    addLog_(user, 'UPDATE', entity, id, { fields: Object.keys(changes) });
    delete next._rowNumber;
    return { entity: entity, record: next };
  });
}

function adminDeleteEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    assertCanDeleteEntity_(entity, id);
    getSheet_(entity).deleteRow(current._rowNumber);
    invalidateReferenceCache_(entity);
    addLog_(user, 'DELETE', entity, id, {});
    return { deleted: true, entity: entity, id: id };
  });
}

function normalizeEntityDefaults_(entity, record) {
  if (entity === 'Jurusan') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Kelas') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Siswa') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Mapel') {
    record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
    record.formativeWeight = record.formativeWeight === undefined || record.formativeWeight === '' ? 40 : Number(record.formativeWeight);
    record.summativeWeight = record.summativeWeight === undefined || record.summativeWeight === '' ? 60 : Number(record.summativeWeight);
  }
  if (entity === 'Pengampu') record.semester = String(record.semester || '').toUpperCase();
  if (entity === 'TemplateCP') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
}

function validateEntityRecord_(entity, record, existingId) {
  if (entity === 'Jurusan') {
    requiredString_(record.code, 'Kode jurusan', 20);
    requiredString_(record.name, 'Nama jurusan', 100);
  } else if (entity === 'Kelas') {
    requiredString_(record.className, 'Nama kelas', 80);
    if (!findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan kelas tidak ditemukan.');
    if (['X', 'XI', 'XII'].indexOf(String(record.tingkat)) === -1) throw apiError_('VALIDATION_ERROR', 'Tingkat kelas harus X, XI, atau XII.');
    requiredString_(record.academicYear, 'Tahun ajaran kelas', 20);
    if (record.homeroomTeacherId && !userHasRole_(record.homeroomTeacherId, 'WALI_KELAS')) {
      throw apiError_('VALIDATION_ERROR', 'Wali kelas harus merupakan pengguna dengan role WALI_KELAS.');
    }
  } else if (entity === 'Siswa') {
    requiredString_(record.nis, 'NIS', 30);
    requiredString_(record.fullName, 'Nama siswa', 150);
    if (['L', 'P'].indexOf(String(record.gender || '').toUpperCase()) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis kelamin harus L atau P.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas siswa tidak ditemukan.');
  } else if (entity === 'Mapel') {
    requiredString_(record.code, 'Kode mapel', 30);
    requiredString_(record.subjectName, 'Nama mapel', 150);
    if (APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1) throw apiError_('VALIDATION_ERROR', 'Kelompok mapel tidak valid.');
    const formative = asFiniteNumber_(record.formativeWeight, 'Bobot formatif', 0, 100);
    const summative = asFiniteNumber_(record.summativeWeight, 'Bobot sumatif', 0, 100);
    if (Math.abs(formative + summative - 100) > 0.001) throw apiError_('VALIDATION_ERROR', 'Bobot formatif dan sumatif harus berjumlah 100%.');
    if (record.jurusanId && !findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan mapel tidak ditemukan.');
  } else if (entity === 'Pengampu') {
    if (!userHasRole_(record.teacherId, 'GURU_MAPEL')) throw apiError_('VALIDATION_ERROR', 'Guru pengampu harus memiliki role GURU_MAPEL.');
    if (!findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mata pelajaran tidak ditemukan.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas tidak ditemukan.');
    requiredString_(record.academicYear, 'Tahun ajaran pengampu', 20);
    if (APP.SEMESTERS.indexOf(String(record.semester)) === -1) throw apiError_('VALIDATION_ERROR', 'Semester pengampu tidak valid.');
  } else if (entity === 'TemplateCP') {
    if (record.subjectId && !findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mapel pada template tidak ditemukan.');
    const min = asFiniteNumber_(record.minScore, 'Nilai minimum', 0, 100);
    const max = asFiniteNumber_(record.maxScore, 'Nilai maksimum', 0, 100);
    if (min > max) throw apiError_('VALIDATION_ERROR', 'Nilai minimum tidak boleh lebih besar dari maksimum.');
    requiredString_(record.description, 'Deskripsi capaian', 1000);
    if (!record.subjectId && APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1 && record.subjectGroup !== 'ALL') {
      throw apiError_('VALIDATION_ERROR', 'Template umum harus menggunakan ALL atau kelompok mapel yang valid.');
    }
  }
}

function assertUniqueEntity_(entity, record, existingId) {
  const fields = entity === 'Jurusan' ? ['code'] :
    entity === 'Mapel' ? ['code'] : entity === 'Siswa' ? ['nis'] : [];
  fields.forEach(function (field) {
    const duplicate = getRows_(entity).find(function (row) {
      return String(row[field]).toLowerCase() === String(record[field]).toLowerCase() &&
        String(row[PRIMARY_KEYS[entity]]) !== String(existingId || '');
    });
    if (duplicate) throw apiError_('DUPLICATE', field + ' sudah digunakan.');
  });
  if (entity === 'Pengampu') {
    const duplicateAssignment = getRows_('Pengampu').find(function (row) {
      return String(row.subjectId) === String(record.subjectId) && String(row.classId) === String(record.classId) &&
        String(row.academicYear) === String(record.academicYear) && String(row.semester) === String(record.semester) &&
        String(row.assignmentId) !== String(existingId || '');
    });
    if (duplicateAssignment) throw apiError_('DUPLICATE', 'Penugasan guru, mapel, kelas, tahun ajaran, dan semester sudah ada.');
  }
}

function assertCanDeleteEntity_(entity, id) {
  const references = {
    Jurusan: [['Kelas', 'jurusanId'], ['Mapel', 'jurusanId']],
    Kelas: [['Siswa', 'classId'], ['Pengampu', 'classId'], ['Absensi', 'classId'], ['Ekskul', 'classId'], ['P5', 'classId'], ['CatatanWali', 'classId']],
    Siswa: [['Nilai', 'studentId'], ['Absensi', 'studentId'], ['Ekskul', 'studentId'], ['P5', 'studentId'], ['CatatanWali', 'studentId']],
    Mapel: [['Pengampu', 'subjectId'], ['Nilai', 'subjectId'], ['TemplateCP', 'subjectId']]
  }[entity] || [];
  references.forEach(function (reference) {
    const inUse = getRows_(reference[0]).some(function (row) { return String(row[reference[1]]) === String(id); });
    if (inUse) throw apiError_('CONFLICT', 'Data masih digunakan pada sheet ' + reference[0] + '.');
  });
}

function userHasRole_(userId, role) {
  const user = findById_('Users', userId);
  return Boolean(user && toBoolean_(user.isActive) && parseJsonArray_(user.roles).indexOf(role) !== -1);
}

/* -------------------------------------------------------------------------- */
/* Impor siswa batch                                                           */
/* -------------------------------------------------------------------------- */

function importStudents_(data, actor) {
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 1000) {
    throw apiError_('VALIDATION_ERROR', 'rows harus berisi 1 sampai 1000 data siswa.');
  }
  return withWriteLock_(function () {
    const now = nowIso_();
    const seenNis = {};
    const records = data.rows.map(function (row, index) {
      const classId = row.classId || data.classId;
      const record = {
        studentId: makeId_(), nis: requiredString_(row.nis, 'NIS baris ' + (index + 1), 30),
        nisn: String(row.nisn || ''), fullName: requiredString_(row.fullName, 'Nama siswa baris ' + (index + 1), 150),
        gender: String(row.gender || '').toUpperCase(), birthPlace: String(row.birthPlace || ''),
        birthDate: String(row.birthDate || ''), address: String(row.address || ''), classId: classId,
        enrollmentYear: String(row.enrollmentYear || ''), isActive: true, createdAt: now, updatedAt: now
      };
      validateEntityRecord_('Siswa', record, null);
      const nisKey = record.nis.toLowerCase();
      if (seenNis[nisKey] || findByField_('Siswa', 'nis', record.nis, false)) {
        throw apiError_('DUPLICATE', 'NIS duplikat ditemukan pada impor: ' + record.nis);
      }
      seenNis[nisKey] = true;
      return record;
    });
    appendRecords_('Siswa', records);
    addLog_(actor, 'IMPORT_CSV', 'Siswa', '', { count: records.length });
    return { imported: records.length };
  });
}

/* -------------------------------------------------------------------------- */
/* Guru mata pelajaran: penugasan, nilai, deskripsi, finalisasi                 */
/* -------------------------------------------------------------------------- */

function getTeacherAssignments_(data, user) {
  const term = getActiveTerm_(data);
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), assignments: enrichAssignments_(assignments) };
}

function enrichAssignments_(assignments) {
  return assignments.map(function (assignment) {
    const classRecord = findByIdCached_('Kelas', assignment.classId);
    const subject = findByIdCached_('Mapel', assignment.subjectId);
    return {
      assignmentId: assignment.assignmentId,
      class: classRecord ? { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat } : null,
      subject: subject ? { subjectId: subject.subjectId, subjectName: subject.subjectName, subjectGroup: subject.subjectGroup, formativeWeight: Number(subject.formativeWeight), summativeWeight: Number(subject.summativeWeight) } : null,
      academicYear: assignment.academicYear,
      semester: assignment.semester
    };
  });
}

function findByIdCached_(sheetName, id) {
  return getReferenceRows_(sheetName).find(function (row) { return String(row[PRIMARY_KEYS[sheetName]]) === String(id); }) || null;
}

function requireTeacherAssignment_(user, classId, subjectId, term) {
  const assignment = getReferenceRows_('Pengampu').find(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.classId) === String(classId) &&
      String(row.subjectId) === String(subjectId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  if (!assignment) throw apiError_('FORBIDDEN', 'Guru tidak ditugaskan pada mapel, kelas, atau semester tersebut.');
  return assignment;
}

function getTeacherGradeList_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  requireTeacherAssignment_(user, classId, subjectId, term);
  const classRecord = findById_('Kelas', classId);
  const subject = findById_('Mapel', subjectId);
  const students = getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); });
  const gradeMap = {};
  getRows_('Nilai').filter(function (row) {
    return String(row.classId) === classId && String(row.subjectId) === subjectId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }).forEach(function (grade) { gradeMap[String(grade.studentId)] = publicGrade_(grade); });
  return {
    term: term, locked: isSemesterLocked_(term.academicYear, term.semester),
    class: classRecord, subject: subject,
    students: students.map(function (student) { return { student: student, grade: gradeMap[String(student.studentId)] || null }; })
  };
}

function publicGrade_(grade) {
  const copy = Object.assign({}, grade);
  copy.formativeScores = parseJsonArray_(grade.formativeScores);
  copy.summativeScores = parseJsonArray_(grade.summativeScores);
  delete copy._rowNumber;  return copy;
}

function averageScores_(scores, label) {
  if (!Array.isArray(scores) || scores.length > 50) throw apiError_('VALIDATION_ERROR', label + ' harus berupa daftar maksimal 50 nilai.');
  if (scores.length === 0) return null;
  const values = scores.map(function (score) { return asFiniteNumber_(score, label, 0, 100); });
  return roundNumber_(values.reduce(function (sum, value) { return sum + value; }, 0) / values.length, 2);
}

function roundNumber_(value, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function calculateFinalScore_(formativeAverage, summativeAverage, subject) {
  if (formativeAverage === null || summativeAverage === null) return null;
  const formativeWeight = Number(subject.formativeWeight);
  const summativeWeight = Number(subject.summativeWeight);
  if (!Number.isFinite(formativeWeight) || !Number.isFinite(summativeWeight) || Math.abs(formativeWeight + summativeWeight - 100) > 0.001) {
    throw apiError_('CONFIGURATION_ERROR', 'Bobot nilai mapel harus berjumlah 100%.');
  }
  return roundNumber_((formativeAverage * formativeWeight / 100) + (summativeAverage * summativeWeight / 100), 2);
}

function createAchievementDescription_(score, subject) {
  if (score === null || score === undefined) return '';
  const templates = getReferenceRows_('TemplateCP').filter(function (template) {
    if (!toBoolean_(template.isActive)) return false;
    const matchesSubject = template.subjectId && String(template.subjectId) === String(subject.subjectId);
    const matchesGroup = !template.subjectId && (template.subjectGroup === 'ALL' || template.subjectGroup === subject.subjectGroup);
    return (matchesSubject || matchesGroup) && Number(score) >= Number(template.minScore) && Number(score) <= Number(template.maxScore);
  });
  templates.sort(function (left, right) {
    const leftSpecific = left.subjectId ? 1 : 0;
    const rightSpecific = right.subjectId ? 1 : 0;
    return rightSpecific - leftSpecific;
  });
  if (!templates.length) return 'Capaian pembelajaran pada ' + subject.subjectName + ' memperoleh nilai ' + score + '.';
  return String(templates[0].description)
    .replace(/\{subjectName\}/g, String(subject.subjectName))
    .replace(/\{score\}/g, String(score));
}

function saveTeacherGrade_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mapel', 100);
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const formativeScores = data.formativeScores || [];
  const summativeScores = data.summativeScores || [];
  const descriptionSource = String(data.descriptionSource || 'AUTO').toUpperCase();
  if (['AUTO', 'MANUAL'].indexOf(descriptionSource) === -1) throw apiError_('VALIDATION_ERROR', 'Sumber deskripsi harus AUTO atau MANUAL.');
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, classId, subjectId, term);
    const student = findById_('Siswa', studentId);
    if (!student || String(student.classId) !== classId || !toBoolean_(student.isActive)) {
      throw apiError_('FORBIDDEN', 'Siswa tidak terdaftar aktif pada kelas yang ditugaskan.');
    }
    const subject = findById_('Mapel', subjectId);
    if (!subject || !toBoolean_(subject.isActive)) throw apiError_('NOT_FOUND', 'Mata pelajaran tidak ditemukan atau tidak aktif.');
    const current = getRows_('Nilai').find(function (row) {
      return String(row.studentId) === studentId && String(row.subjectId) === subjectId && String(row.classId) === classId &&
        String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
    });
    if (current && current.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi dan tidak dapat diubah.');
    if (current && String(current.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Draft nilai ini dibuat oleh guru lain.');

    const formativeAverage = averageScores_(formativeScores, 'Nilai formatif');
    const summativeAverage = averageScores_(summativeScores, 'Nilai sumatif');
    const finalScore = calculateFinalScore_(formativeAverage, summativeAverage, subject);
    const description = descriptionSource === 'MANUAL'
      ? requiredString_(data.achievementDescription, 'Deskripsi capaian', 1000)
      : createAchievementDescription_(finalScore, subject);
    const now = nowIso_();
    const record = {
      gradeId: current ? current.gradeId : makeId_(), studentId: studentId, subjectId: subjectId,
      classId: classId, teacherId: user.userId, academicYear: term.academicYear, semester: term.semester,
      formativeScores: JSON.stringify(formativeScores), summativeScores: JSON.stringify(summativeScores),
      formativeAverage: formativeAverage === null ? '' : formativeAverage,
      summativeAverage: summativeAverage === null ? '' : summativeAverage,
      finalScore: finalScore === null ? '' : finalScore,
      achievementDescription: description, descriptionSource: descriptionSource,
      status: 'DRAFT', finalizedAt: '', finalizedBy: '',
      createdAt: current ? current.createdAt : now, updatedAt: now, updatedBy: user.userId
    };
    if (current) writeRecord_('Nilai', current._rowNumber, record);
    else appendRecords_('Nilai', [record]);
    addLog_(user, current ? 'UPDATE_GRADE_DRAFT' : 'CREATE_GRADE_DRAFT', 'Nilai', record.gradeId, { studentId: studentId, subjectId: subjectId, classId: classId });
    delete record._rowNumber;
    record.formativeScores = formativeScores;
    record.summativeScores = summativeScores;
    return { grade: record };
  });
}

function finalizeTeacherGrade_(data, user) {
  const gradeId = requiredString_(data.gradeId, 'ID nilai', 100);
  return withWriteLock_(function () {
    const grade = findById_('Nilai', gradeId);
    if (!grade) throw apiError_('NOT_FOUND', 'Draft nilai tidak ditemukan.');
    const term = { academicYear: String(grade.academicYear), semester: String(grade.semester) };
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, grade.classId, grade.subjectId, term);
    if (String(grade.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Hanya guru pembuat draft yang dapat melakukan finalisasi.');
    if (grade.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi.');
    if (grade.finalScore === '' || grade.finalScore === null || grade.finalScore === undefined) {
      throw apiError_('VALIDATION_ERROR', 'Nilai formatif dan sumatif harus terisi sebelum finalisasi.');
    }
    const next = Object.assign({}, grade, { status: 'FINAL', finalizedAt: nowIso_(), finalizedBy: user.userId, updatedAt: nowIso_(), updatedBy: user.userId });
    writeRecord_('Nilai', grade._rowNumber, next);
    addLog_(user, 'FINALIZE_GRADE', 'Nilai', gradeId, { studentId: grade.studentId, subjectId: grade.subjectId });
    return { grade: publicGrade_(next) };
  });
}

/* -------------------------------------------------------------------------- */
/* Wali kelas: daftar kelas, kelengkapan, absensi, ekskul, P5, catatan, rapor   */
/* -------------------------------------------------------------------------- */

function getHomeroomClassRecords_(user) {
  return getReferenceRows_('Kelas').filter(function (row) {
    return String(row.homeroomTeacherId) === String(user.userId) && toBoolean_(row.isActive);
  });
}

function getHomeroomClasses_(user) {
  const classes = getHomeroomClassRecords_(user).map(function (classRecord) {
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat,
      academicYear: classRecord.academicYear, jurusan: major ? major.name : '' };
  });
  return { classes: classes };
}

function requireHomeroomStudent_(user, studentId, classId) {
  const classRecord = getHomeroomClassRecords_(user).find(function (row) { return String(row.classId) === String(classId); });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Wali kelas tidak ditetapkan pada kelas ini.');
  const student = findById_('Siswa', studentId);
  if (!student || String(student.classId) !== String(classId)) throw apiError_('FORBIDDEN', 'Siswa tidak berada di kelas wali tersebut.');
  return { student: student, classRecord: classRecord };
}

function getHomeroomStudents_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  if (!getHomeroomClassRecords_(user).some(function (row) { return String(row.classId) === classId; })) {
    throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  }
  return { students: getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); }) };
}

function getGradeCompleteness_(data, homeroomUser) {
  const term = getActiveTerm_(data);
  const allowedClasses = homeroomUser ? getHomeroomClassRecords_(homeroomUser) : getReferenceRows_('Kelas').filter(function (row) { return toBoolean_(row.isActive); });
  const classIds = allowedClasses.map(function (row) { return String(row.classId); });
  const students = getRows_('Siswa').filter(function (row) { return classIds.indexOf(String(row.classId)) !== -1 && toBoolean_(row.isActive); });
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return classIds.indexOf(String(row.classId)) !== -1 && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const gradeByKey = {};
  grades.forEach(function (grade) {
    gradeByKey[[grade.classId, grade.studentId, grade.subjectId].join('|')] = grade;
  });
  const result = allowedClasses.map(function (classRecord) {
    const classStudents = students.filter(function (student) { return String(student.classId) === String(classRecord.classId); });
    const classAssignments = assignments.filter(function (assignment) { return String(assignment.classId) === String(classRecord.classId); });
    let expected = 0;
    let finalized = 0;
    let drafts = 0;
    classAssignments.forEach(function (assignment) {
      classStudents.forEach(function (student) {
        expected += 1;
        const grade = gradeByKey[[classRecord.classId, student.studentId, assignment.subjectId].join('|')];
        if (grade && grade.status === 'FINAL') finalized += 1;
        else if (grade && grade.status === 'DRAFT') drafts += 1;
      });
    });
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, jurusan: major ? major.name : '',
      studentCount: classStudents.length, subjectCount: classAssignments.length, expected: expected,
      finalized: finalized, drafts: drafts, missing: expected - finalized - drafts,
      completionPercent: expected ? roundNumber_(finalized * 100 / expected, 1) : 0 };
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), classes: result };
}

function upsertStudentRecord_(sheetName, primaryKey, uniqueFields, record) {
  const existing = getRows_(sheetName).find(function (row) {
    return uniqueFields.every(function (field) { return String(row[field]) === String(record[field]); });
  });
  if (existing) {
    record[primaryKey] = existing[primaryKey];
    record.createdAt = existing.createdAt;
    writeRecord_(sheetName, existing._rowNumber, record);
    return record;
  }
  record[primaryKey] = record[primaryKey] || makeId_();
  appendRecords_(sheetName, [record]);
  return record;
}

function saveAttendance_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    sakitDays: asFiniteNumber_(data.sakitDays, 'Jumlah sakit', 0, 366),
    izinDays: asFiniteNumber_(data.izinDays, 'Jumlah izin', 0, 366),
    alphaDays: asFiniteNumber_(data.alphaDays, 'Jumlah alpa', 0, 366),
    updatedAt: nowIso_(), updatedBy: user.userId
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('Absensi', 'attendanceId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_ATTENDANCE', 'Absensi', saved.attendanceId, { studentId: studentId });
    return { attendance: saved };
  });
}

function saveExtracurricular_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const activityName = requiredString_(data.activityName, 'Nama ekstrakurikuler', 150);
  const now = nowIso_();
  return withWriteLock_(function () {
    let record;
    if (data.extracurricularId) {
      const current = findById_('Ekskul', data.extracurricularId);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data ekstrakurikuler tidak dapat diubah.');
      record = Object.assign({}, current, { activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''), updatedAt: now });
      writeRecord_('Ekskul', current._rowNumber, record);
    } else {
      record = { extracurricularId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
        semester: term.semester, activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''),
        createdAt: now, updatedAt: now, createdBy: user.userId };
      appendRecords_('Ekskul', [record]);
    }
    addLog_(user, 'SAVE_EXTRACURRICULAR', 'Ekskul', record.extracurricularId, { studentId: studentId });
    return { extracurricular: record };
  });
}

function saveP5_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    p5Id: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    theme: requiredString_(data.theme, 'Tema projek', 150), dimension: requiredString_(data.dimension, 'Dimensi', 150),
    achievementLevel: requiredString_(data.achievementLevel, 'Tingkat capaian', 50), description: String(data.description || ''),
    createdAt: nowIso_(), updatedAt: nowIso_(), createdBy: user.userId
  };
  return withWriteLock_(function () {
    if (data.p5Id) {
      const current = findById_('P5', data.p5Id);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data P5 tidak dapat diubah.');
      record.p5Id = current.p5Id;
      record.createdAt = current.createdAt;
      record.createdBy = current.createdBy;
      writeRecord_('P5', current._rowNumber, record);
    } else {
      appendRecords_('P5', [record]);
    }
    addLog_(user, 'SAVE_P5', 'P5', record.p5Id, { studentId: studentId });
    return { p5: record };
  });
}

function saveHomeroomNote_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const note = requiredString_(data.note, 'Catatan wali kelas', 2000);
  const record = {
    noteId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
    semester: term.semester, homeroomTeacherId: user.userId, note: note, createdAt: nowIso_(), updatedAt: nowIso_()
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('CatatanWali', 'noteId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_HOMEROOM_NOTE', 'CatatanWali', saved.noteId, { studentId: studentId });
    return { note: saved };
  });
}

function getStudentReport_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const owned = requireHomeroomStudent_(user, studentId, classId);
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester && row.status === 'FINAL';
  }).map(function (grade) {
    const subject = findByIdCached_('Mapel', grade.subjectId);
    return { grade: publicGrade_(grade), subject: subject };
  }).sort(function (left, right) {
    const groupOrder = APP.SUBJECT_GROUPS;
    const leftGroup = left.subject ? groupOrder.indexOf(left.subject.subjectGroup) : 99;
    const rightGroup = right.subject ? groupOrder.indexOf(right.subject.subjectGroup) : 99;
    if (leftGroup !== rightGroup) return leftGroup - rightGroup;
    return String(left.subject ? left.subject.subjectName : '').localeCompare(String(right.subject ? right.subject.subjectName : ''));
  });
  const attendance = getRows_('Absensi').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || { sakitDays: 0, izinDays: 0, alphaDays: 0 };
  const extracurriculars = getRows_('Ekskul').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const p5Records = getRows_('P5').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const note = getRows_('CatatanWali').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || null;
  const major = findByIdCached_('Jurusan', owned.classRecord.jurusanId);
  const reportSettings = getSettingsObject_();
  return {
    term: term,
    school: {
      schoolName: reportSettings.schoolName || APP.NAME,
      schoolAddress: reportSettings.schoolAddress || '',
      principalName: reportSettings.principalName || '',
      principalNip: reportSettings.principalNip || '',
      schoolLogoUrl: reportSettings.schoolLogoUrl || ''
    },
    student: owned.student,
    class: Object.assign({}, owned.classRecord, { jurusanName: major ? major.name : '' }),
    grades: grades,
    attendance: attendance,
    extracurriculars: extracurriculars,
    p5: p5Records,
    homeroomNote: note ? note.note : '',
    homeroomTeacher: publicUser_(user)
  };
}

/* -------------------------------------------------------------------------- */
/* Seed data dummy                                                             */
/* -------------------------------------------------------------------------- */

/** Jalankan manual sekali. Password awal ditampilkan satu kali lewat dialog spreadsheet dan hasil eksekusi fungsi. */
function seedDummyData() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) throw new Error('Seed dibatalkan: sheet Users sudah berisi akun.');

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now);
    const teacher = createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now);
    const homeroom = createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now);
    appendRecords_('Users', [admin, teacher, homeroom]);

    const majorRpl = { jurusanId: makeId_(), code: 'RPL', name: 'Rekayasa Perangkat Lunak', isActive: true, createdAt: now, updatedAt: now };
    const majorTkr = { jurusanId: makeId_(), code: 'TKR', name: 'Teknik Kendaraan Ringan', isActive: true, createdAt: now, updatedAt: now };
    const majorTpm = { jurusanId: makeId_(), code: 'TPM', name: 'Teknik Pemesinan', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Jurusan', [majorRpl, majorTkr, majorTpm]);

    const classRpl = { classId: makeId_(), className: 'X RPL 1', jurusanId: majorRpl.jurusanId, tingkat: 'X', academicYear: '2026/2027', homeroomTeacherId: homeroom.userId, isActive: true, createdAt: now, updatedAt: now };
    const classTkr = { classId: makeId_(), className: 'XI TKR 1', jurusanId: majorTkr.jurusanId, tingkat: 'XI', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    const classTpm = { classId: makeId_(), className: 'XII TPM 1', jurusanId: majorTpm.jurusanId, tingkat: 'XII', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Kelas', [classRpl, classTkr, classTpm]);

    const students = [
      seedStudent_('DUMMY-001', 'Siswa Contoh Satu', classRpl.classId, now),
      seedStudent_('DUMMY-002', 'Siswa Contoh Dua', classRpl.classId, now),
      seedStudent_('DUMMY-003', 'Siswa Contoh Tiga', classRpl.classId, now),
      seedStudent_('DUMMY-004', 'Siswa Contoh Empat', classTkr.classId, now),
      seedStudent_('DUMMY-005', 'Siswa Contoh Lima', classTpm.classId, now)
    ];
    appendRecords_('Siswa', students);

    const subjectGeneral = { subjectId: makeId_(), code: 'INF-UM', subjectName: 'Informatika', subjectGroup: 'UMUM', jurusanId: '', formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectBase = { subjectId: makeId_(), code: 'DP-RPL', subjectName: 'Dasar Pemrograman', subjectGroup: 'DASAR_PROGRAM_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectFocus = { subjectId: makeId_(), code: 'PW-RPL', subjectName: 'Pemrograman Web', subjectGroup: 'KONSENTRASI_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Mapel', [subjectGeneral, subjectBase, subjectFocus]);

    appendRecords_('Pengampu', [{ assignmentId: makeId_(), teacherId: teacher.userId, subjectId: subjectFocus.subjectId,
      classId: classRpl.classId, academicYear: '2026/2027', semester: 'GANJIL', createdAt: now, createdBy: admin.userId }]);

    const templates = [
      { minScore: 0, maxScore: 59, description: 'Memerlukan pendampingan untuk memahami konsep dasar {subjectName} dan menerapkannya dalam tugas pembelajaran.' },
      { minScore: 60, maxScore: 74, description: 'Mulai memahami konsep {subjectName}; perlu meningkatkan ketepatan dan kemandirian dalam penerapannya.' },
      { minScore: 75, maxScore: 89, description: 'Menunjukkan pemahaman yang baik pada {subjectName} dan mampu menerapkannya dalam sebagian besar tugas.' },
      { minScore: 90, maxScore: 100, description: 'Menunjukkan penguasaan sangat baik pada {subjectName} serta mampu menerapkan konsep secara mandiri dan konsisten.' }
    ].map(function (item) {
      return { templateId: makeId_(), subjectId: '', subjectGroup: 'ALL', minScore: item.minScore, maxScore: item.maxScore,
        description: item.description, isActive: true, createdAt: now, updatedAt: now };
    });
    appendRecords_('TemplateCP', templates);

    addLog_(null, 'SEED_DUMMY_DATA', 'SYSTEM', '', { accountCount: 3, studentCount: students.length });
    const credentials = [
      { username: 'admin', password: adminPassword, role: 'ADMIN' },
      { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
      { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
    ];
    return { seeded: true, userCount: 3, studentCount: students.length, credentials: credentials };
  });
  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dummy dibuat. Simpan password ini sekarang; password tidak disimpan plaintext di sheet.\n\n' + credentialLines);
  } catch (error) {
    console.log('Akun dummy dibuat. Ambil password dari hasil eksekusi fungsi seedDummyData sekarang.');
  }
  return result;
}

/**
 * Buat akun Admin pertama tanpa menambahkan data dummy.
 * Isi Script Properties INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_NAME (opsional),
 * dan INITIAL_ADMIN_PASSWORD, lalu jalankan fungsi ini manual dari editor.
 * Password property dihapus setelah akun berhasil dibuat.
 */
function createInitialAdminFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('INITIAL_ADMIN_USERNAME') || 'admin').trim().toLowerCase();
  const fullName = String(properties.getProperty('INITIAL_ADMIN_NAME') || 'Administrator Sekolah').trim();
  const password = String(properties.getProperty('INITIAL_ADMIN_PASSWORD') || '');

  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username Admin harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const hasActiveAdmin = users.some(function (item) {
      return toBoolean_(item.isActive) && parseJsonArray_(item.roles).indexOf('ADMIN') !== -1;
    });
    if (hasActiveAdmin) {
      throw new Error('Akun Admin aktif sudah ada. Pembuatan Admin awal dibatalkan.');
    }
    if (users.some(function (item) { return String(item.username || '').toLowerCase() === username; })) {
      throw new Error('Username sudah digunakan. Ubah INITIAL_ADMIN_USERNAME di Script Properties.');
    }

    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: fullName || 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now
    }, createPasswordCredentials_(password));

    appendRecords_('Users', [record]);
    addLog_(null, 'BOOTSTRAP_ADMIN', 'Users', record.userId, { username: username });
    return { created: true, username: username, role: 'ADMIN', mustChangePassword: true };
  });

  // Hapus rahasia setelah sukses; password tidak dikembalikan atau dicatat ke log.
  properties.deleteProperty('INITIAL_ADMIN_PASSWORD');
  properties.deleteProperty('INITIAL_ADMIN_USERNAME');
  properties.deleteProperty('INITIAL_ADMIN_NAME');
  return result;
}

/**
 * Seed satu akun Admin saja (tanpa siswa/kelas/mapel dummy).
 * Password dibuat acak, ditampilkan satu kali lewat dialog spreadsheet
 * atau Execution log. Sheet Users harus kosong.
 */
function seedAdminOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    if (users.length > 0) {
      throw new Error('Seed Admin dibatalkan: sheet Users tidak kosong. Jangan menimpa akun yang sudah ada.');
    }
    const password = randomToken_().slice(0, 20) + 'aA7!';
    const now = nowIso_();
    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], password, now);
    appendRecords_('Users', [admin]);
    addLog_(null, 'SEED_INITIAL_ADMIN', 'Users', admin.userId, { username: 'admin' });
    return { username: 'admin', password: password, role: 'ADMIN' };
  });

  const message = 'Akun Admin berhasil dibuat. Simpan password ini sekarang; password tidak disimpan dalam bentuk asli di Google Sheets.\\n\\nUsername: ' +
    result.username + '\\nPassword: ' + result.password;
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (error) {
    console.log(message);
  }
  return { created: true, username: result.username, role: result.role, note: 'Ambil password satu kali dari dialog atau Execution log.' };
}

/**
 * Seed akun saja: hanya menulis ke sheet Users.
 * Tidak membuat/mengubah data Jurusan, Kelas, Siswa, Mapel, Pengampu, atau sheet lain.
 * Jalankan manual satu kali dari editor Apps Script. Password acak ditampilkan satu kali.
 */
function seedUsersOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) {
      throw new Error('Seed dibatalkan: sheet Users sudah berisi akun. Kosongkan hanya jika yakin ini database uji, atau gunakan reset password.');
    }

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const accounts = [
      createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now),
      createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now),
      createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now)
    ];

    appendRecords_('Users', accounts);
    addLog_(null, 'SEED_USERS_ONLY', 'Users', '', { accountCount: accounts.length });

    return {
      seeded: true,
      userCount: accounts.length,
      credentials: [
        { username: 'admin', password: adminPassword, role: 'ADMIN' },
        { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
        { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
      ]
    };
  });

  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dibuat hanya pada sheet Users. Simpan password berikut sekarang; password tidak disimpan plaintext di sheet.\\n\\n' + credentialLines);
  } catch (error) {
    console.log('Akun Users dibuat. Ambil password dari hasil eksekusi seedUsersOnly sekarang.');
  }
  return result;
}

/**
 * Pemulihan akses Admin: buat atau atur ulang akun pada sheet Users saja.
 * Set Script Properties ADMIN_RECOVERY_USERNAME (opsional, default: admin)
 * dan ADMIN_RECOVERY_PASSWORD (password pilihan pengguna, 10-128 karakter).
 * Password di-hash sebelum disimpan dan property rahasia dihapus setelah berhasil.
 */
function setAdminPasswordFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('ADMIN_RECOVERY_USERNAME') || 'admin').trim().toLowerCase();
  const password = String(properties.getProperty('ADMIN_RECOVERY_PASSWORD') || '');
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const existing = users.find(function (item) { return String(item.username || '').toLowerCase() === username; });
    const credentials = createPasswordCredentials_(password);
    const now = nowIso_();

    if (existing) {
      const next = Object.assign({}, existing, credentials, {
        roles: JSON.stringify(['ADMIN']),
        isActive: true,
        updatedAt: now
      });
      writeRecord_('Users', existing._rowNumber, next);
      addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', existing.userId, { username: username, action: 'RESET_EXISTING' });
      return { success: true, username: username, action: 'password-reset' };
    }

    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', record.userId, { username: username, action: 'CREATED' });
    return { success: true, username: username, action: 'created' };
  });

  properties.deleteProperty('ADMIN_RECOVERY_PASSWORD');
  properties.deleteProperty('ADMIN_RECOVERY_USERNAME');
  return result;
}

function createSeedUser_(username, fullName, roles, password, now) {
  return Object.assign({ userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
    isActive: true, mustChangePassword: true, createdAt: now, updatedAt: now }, createPasswordCredentials_(password));
}

function seedStudent_(nis, fullName, classId, now) {
  return { studentId: makeId_(), nis: nis, nisn: '', fullName: fullName, gender: 'L', birthPlace: '', birthDate: '',
    address: 'Data dummy untuk pengujian', classId: classId, enrollmentYear: '2026', isActive: true, createdAt: now, updatedAt: now };
})[1]) || iterations
  };
}

function changeOwnPasswordWithProof_(data, user) {
  if (user._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Perubahan password tidak tersedia selama Tukar Akses.');
  const challengeId = String(data.challengeId || '');
  const proof = String(data.currentProof || '');
  const newSalt = String(data.newSalt || '');
  const newStoredKey = String(data.newStoredKey || '');
  const newIterations = Number(data.newIterations);
  if (challengeId.length < 40 || challengeId.length > 100 ||
      !/^[A-Za-z0-9+/]{43}=$/.test(proof) ||
      !/^[0-9a-f]{32}$/i.test(newSalt) ||
      !/^[A-Za-z0-9+/]{43}=$/.test(newStoredKey) ||
      newIterations !== getPasswordIterations_()) {
    throw apiError_('VALIDATION_ERROR', 'Data perubahan password tidak valid. Silakan coba kembali.');
  }

  const cache = CacheService.getScriptCache();
  const cacheKey = 'password-change:' + sha256Base64_(challengeId);
  const raw = cache.get(cacheKey);
  if (!raw) throw apiError_('CHALLENGE_EXPIRED', 'Permintaan perubahan password kedaluwarsa. Silakan coba kembali.');
  cache.remove(cacheKey);

  let challenge;
  try { challenge = JSON.parse(raw); } catch (error) {
    throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  }
  if (String(challenge.userId) !== String(user.userId) ||
      String(challenge.username) !== String(user.username).toLowerCase() ||
      String(challenge.salt) !== String(user.passwordSalt) ||
      Number(challenge.iterations) !== Number(String(user.passwordAlgorithm || '').split('
  if (user._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Perubahan password tidak tersedia selama Tukar Akses. Kembali ke Admin atau masuk sebagai pemilik akun.');
  const currentPassword = String(data.currentPassword || '');
  const newPassword = String(data.newPassword || '');
  if (!verifyPassword_(currentPassword, user)) throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  const credentials = createPasswordCredentials_(newPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', user.userId);
    if (!current || !toBoolean_(current.isActive)) throw apiError_('UNAUTHENTICATED', 'Akun tidak aktif.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: false, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(user, 'CHANGE_PASSWORD', 'Users', user.userId, {});
    return { changed: true };
  });
}

function sessionCacheKey_(token) {
  return 'session:' + sha256Base64_(token);
}

function requireRole_(user, allowedRoles) {
  const roles = parseJsonArray_(user.roles);
  const permitted = allowedRoles.some(function (role) { return roles.indexOf(role) !== -1; });
  if (!permitted) throw apiError_('FORBIDDEN', 'Akun tidak memiliki hak untuk menjalankan aksi ini.');
}

function publicUser_(user) {
  return {
    userId: user.userId,
    username: user.username,
    fullName: user.fullName,
    roles: parseJsonArray_(user.roles),
    isActive: toBoolean_(user.isActive),
    mustChangePassword: toBoolean_(user.mustChangePassword),
    isSwitchedAccess: Boolean(user._isSwitchedAccess),
    actingAdminName: user._isSwitchedAccess ? String(user._actingAdminName || '') : '',
    switchExpiresAt: user._isSwitchedAccess ? Number(user._switchExpiresAt || 0) : null
  };
}

/**
 * Konfigurasi PIN Tukar Akses.
 * Isi Script Property ADMIN_SWITCH_PIN_SETUP dengan PIN angka 8-12 digit,
 * jalankan fungsi ini sekali dari editor, lalu property plaintext dihapus.
 * Hanya hash + salt + parameter yang tersimpan setelah fungsi selesai.
 */
function configureAdminSwitchPinFromProperties() {
  const properties = PropertiesService.getScriptProperties();
  const pin = String(properties.getProperty('ADMIN_SWITCH_PIN_SETUP') || '');
  if (!/^\d{8,12}$/.test(pin)) {
    throw new Error('ADMIN_SWITCH_PIN_SETUP wajib berisi PIN angka 8 sampai 12 digit.');
  }
  const salt = randomHex_(16);
  // PIN adalah faktor autentikasi tambahan dengan format numerik 8-12 digit,
  // rate limit server-side (5 gagal / 15 menit), dan tidak pernah disimpan plaintext.
  // PIN memakai verifikasi ringan; password akun memakai PBKDF2 120.000 iterasi yang dihitung di browser saat login.
  const iterations = 10000;
  const hash = hashPassword_(pin, salt, iterations);
  properties.setProperties({
    ADMIN_SWITCH_PIN_SALT: salt,
    ADMIN_SWITCH_PIN_HASH: hash,
    ADMIN_SWITCH_PIN_ITERATIONS: String(iterations)
  });
  properties.deleteProperty('ADMIN_SWITCH_PIN_SETUP');
  properties.deleteProperty('ADMIN_SWITCH_PIN_FAILURES');
  console.log('PIN Tukar Akses berhasil disimpan sebagai hash + salt. PIN plaintext telah dihapus.');
  return { configured: true };
}

function verifyAdminSwitchPin_(pin, adminUserId) {
  const properties = PropertiesService.getScriptProperties();
  const salt = String(properties.getProperty('ADMIN_SWITCH_PIN_SALT') || '');
  const expectedHash = String(properties.getProperty('ADMIN_SWITCH_PIN_HASH') || '');
  const iterations = Number(properties.getProperty('ADMIN_SWITCH_PIN_ITERATIONS') || 0);
  if (!salt || !expectedHash || !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) {
    throw apiError_('PIN_NOT_CONFIGURED', 'PIN Tukar Akses belum dikonfigurasi di Apps Script.');
  }

  const now = Date.now();
  const failureKey = 'ADMIN_SWITCH_PIN_FAILURES_' + String(adminUserId);
  let state = {};
  try { state = JSON.parse(properties.getProperty(failureKey) || '{}'); } catch (error) { state = {}; }
  if (Number(state.lockUntil || 0) > now) {
    const waitSeconds = Math.ceil((Number(state.lockUntil) - now) / 1000);
    throw apiError_('PIN_LOCKED', 'Terlalu banyak PIN salah. Coba kembali dalam ' + waitSeconds + ' detik.');
  }

  const verifyStartedAt = Date.now();
  const suppliedPin = String(pin || '');
  const validFormat = /^\d{8,12}$/.test(suppliedPin);
  const actualHash = validFormat ? hashPassword_(suppliedPin, salt, iterations) : '';
  const pinVerifyMs = Date.now() - verifyStartedAt;
  console.log('[SWITCH_PIN_TIMING] verify=' + pinVerifyMs + 'ms iterations=' + iterations);
  if (!validFormat || !constantTimeEquals_(actualHash, expectedHash)) {
    const failedAttempts = Number(state.failedAttempts || 0) + 1;
    const nextState = failedAttempts >= 5
      ? { failedAttempts: 0, lockUntil: now + (15 * 60 * 1000) }
      : { failedAttempts: failedAttempts, lockUntil: 0 };
    properties.setProperty(failureKey, JSON.stringify(nextState));
    if (failedAttempts >= 5) {
      throw apiError_('PIN_LOCKED', 'PIN salah 5 kali. Tukar Akses dikunci selama 15 menit.');
    }
    throw apiError_('INVALID_PIN', 'PIN autentikasi salah.');
  }
  properties.deleteProperty(failureKey);
}

function startAdminSwitchAccess_(data, adminUser) {
  if (adminUser._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Tidak dapat memulai Tukar Akses dari sesi yang sedang dialihkan.');
  verifyAdminSwitchPin_(data.pin, adminUser.userId);

  const targetUserId = requiredString_(data.targetUserId, 'Akun tujuan', 100);
  const targetUser = findByField_('Users', 'userId', targetUserId, false);
  if (!targetUser || !toBoolean_(targetUser.isActive)) {
    throw apiError_('NOT_FOUND', 'Akun tujuan tidak ditemukan atau tidak aktif.');
  }
  if (toBoolean_(targetUser.mustChangePassword)) {
    throw apiError_('CONFLICT', 'Akun tujuan masih wajib mengganti password. Selesaikan login normal akun tersebut sebelum menggunakan Tukar Akses.');
  }
  const targetRoles = parseJsonArray_(targetUser.roles);
  if (targetRoles.indexOf('ADMIN') !== -1 || !targetRoles.some(function (role) {
    return role === 'GURU_MAPEL' || role === 'WALI_KELAS';
  })) {
    throw apiError_('VALIDATION_ERROR', 'Tukar Akses hanya tersedia untuk akun Guru Mapel atau Wali Kelas yang aktif.');
  }
  if (String(targetUser.userId) === String(adminUser.userId)) {
    throw apiError_('VALIDATION_ERROR', 'Pilih akun selain akun Admin yang sedang digunakan.');
  }

  const token = randomToken_();
  const now = Date.now();
  const expiresAt = now + (APP.SWITCH_ACCESS_TTL_SECONDS * 1000);
  const session = {
    userId: targetUser.userId,
    isSwitchedAccess: true,
    actingAdminUserId: adminUser.userId,
    issuedAt: now,
    expiresAt: expiresAt
  };
  CacheService.getScriptCache().put(sessionCacheKey_(token), JSON.stringify(session), APP.SWITCH_ACCESS_TTL_SECONDS);

  addLog_(adminUser, 'START_SWITCH_ACCESS', 'Users', targetUser.userId, {
    targetUsername: targetUser.username,
    targetRoles: targetRoles,
    expiresAt: new Date(expiresAt).toISOString()
  });

  const switchedUser = Object.assign({}, targetUser, {
    _isSwitchedAccess: true,
    _actingAdminUserId: adminUser.userId,
    _actingAdminName: adminUser.fullName,
    _switchExpiresAt: expiresAt
  });
  return {
    token: token,
    expiresIn: APP.SWITCH_ACCESS_TTL_SECONDS,
    user: publicUser_(switchedUser)
  };
}

function endAdminSwitchAccess_(switchedUser, switchedToken) {
  if (!switchedUser._isSwitchedAccess || !switchedUser._actingAdminUserId) {
    throw apiError_('FORBIDDEN', 'Sesi ini tidak sedang menggunakan Tukar Akses.');
  }
  const admin = findByField_('Users', 'userId', switchedUser._actingAdminUserId, false);
  if (!admin || !toBoolean_(admin.isActive) || parseJsonArray_(admin.roles).indexOf('ADMIN') === -1) {
    CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
    throw apiError_('UNAUTHENTICATED', 'Akun Admin asal tidak aktif. Silakan login kembali dengan akun Admin lain.');
  }

  const adminToken = randomToken_();
  const now = Date.now();
  const adminSession = {
    userId: admin.userId,
    issuedAt: now,
    expiresAt: now + (APP.SESSION_TTL_SECONDS * 1000)
  };
  CacheService.getScriptCache().put(sessionCacheKey_(adminToken), JSON.stringify(adminSession), APP.SESSION_TTL_SECONDS);
  CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
  addLog_(switchedUser, 'END_SWITCH_ACCESS', 'Users', switchedUser.userId, {
    returnedToAdminUserId: admin.userId,
    returnedToAdminUsername: admin.username
  });
  return { token: adminToken, expiresIn: APP.SESSION_TTL_SECONDS, user: publicUser_(admin) };
}

function hashPassword_(password, saltHex, iterations) {
  const passwordBytes = Utilities.newBlob(String(password), 'text/plain').getBytes();
  const saltBytes = hexToBytes_(saltHex);
  const blockBytes = saltBytes.concat([0, 0, 0, 1]);
  let u = Utilities.computeHmacSha256Signature(blockBytes, passwordBytes);
  const derived = u.slice();
  for (let round = 1; round < iterations; round += 1) {
    u = Utilities.computeHmacSha256Signature(u, passwordBytes);
    for (let index = 0; index < derived.length; index += 1) {
      derived[index] = derived[index] ^ u[index];
    }
  }
  return Utilities.base64Encode(derived);
}

function verifyPassword_(password, user) {
  const algorithmParts = String(user.passwordAlgorithm || '').split('$');
  if (algorithmParts.length !== 3) return false;
  const algorithm = algorithmParts[0];
  const iterations = Number(algorithmParts[1]);
  if (!['PBKDF2-HMAC-SHA256', 'SCRAM-PBKDF2-HMAC-SHA256'].includes(algorithm) ||
      !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) return false;

  const saltedPassword = hashPassword_(password, String(user.passwordSalt || ''), iterations);
  if (algorithm === 'PBKDF2-HMAC-SHA256') {
    return constantTimeEquals_(saltedPassword, String(user.passwordHash || ''));
  }
  return constantTimeEquals_(createStoredPasswordKey_(saltedPassword), String(user.passwordHash || ''));
}

function createStoredPasswordKey_(saltedPasswordBase64) {
  const saltedPasswordBytes = Utilities.base64Decode(String(saltedPasswordBase64));
  const clientKey = Utilities.computeHmacSha256Signature(
    Utilities.newBlob('Client Key', 'text/plain').getBytes(),
    saltedPasswordBytes
  );
  const storedKey = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clientKey);
  return Utilities.base64Encode(storedKey);
}
function createPasswordCredentials_(password) {
  validatePassword_(password);
  const saltHex = randomHex_(16);
  const iterations = getPasswordIterations_();
  const saltedPassword = hashPassword_(password, saltHex, iterations);
  return {
    passwordSalt: saltHex,
    passwordHash: createStoredPasswordKey_(saltedPassword),
    passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32'
  };
}
function validatePassword_(password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    throw apiError_('VALIDATION_ERROR', 'Password harus memiliki 10 sampai 128 karakter.');
  }
}

function getPasswordIterations_() {
  return APP.DEFAULT_PASSWORD_ITERATIONS;
}

function constantTimeEquals_(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/* -------------------------------------------------------------------------- */
/* Setup spreadsheet, skema, dan pembacaan batch                              */
/* -------------------------------------------------------------------------- */

function setupApp() {
  const spreadsheet = getSpreadsheet_();
  ensureSheets_();
  ensureDefaultSettings_();
  console.log('Setup selesai untuk spreadsheet: ' + spreadsheet.getName());
  return { spreadsheetName: spreadsheet.getName(), sheets: Object.keys(SCHEMAS) };
}

function getSpreadsheet_() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (!active) {
      throw new Error('Script Property SPREADSHEET_ID belum diisi dan tidak ada spreadsheet aktif.');
    }
    spreadsheetId = active.getId();
    properties.setProperty('SPREADSHEET_ID', spreadsheetId);
  }
  return SpreadsheetApp.openById(spreadsheetId);
}

function ensureSheets_() {
  const spreadsheet = getSpreadsheet_();
  Object.keys(SCHEMAS).forEach(function (sheetName) {
    let sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) sheet = spreadsheet.insertSheet(sheetName);
    const expected = SCHEMAS[sheetName];
    const lastColumn = sheet.getLastColumn();
    if (sheet.getLastRow() === 0 || lastColumn === 0) {
      sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
      sheet.setFrozenRows(1);
      return;
    }
    const actual = sheet.getRange(1, 1, 1, Math.max(lastColumn, expected.length)).getValues()[0]
      .slice(0, expected.length).map(String);
    if (actual.join('|') !== expected.join('|')) {
      throw new Error('Header sheet ' + sheetName + ' tidak sesuai skema. Jangan mengubah urutan kolom secara manual.');
    }
    sheet.setFrozenRows(1);
  });
}

function ensureDefaultSettings_() {
  const defaults = {
    activeAcademicYear: { value: '2026/2027', type: 'STRING' },
    activeSemester: { value: 'GANJIL', type: 'STRING' },
    academicYears: { value: ['2026/2027'], type: 'JSON' },
    schoolName: { value: 'SMK Tutwuri Handayani', type: 'STRING' },
    schoolAddress: { value: '', type: 'STRING' },
    principalName: { value: '', type: 'STRING' },
    principalNip: { value: '', type: 'STRING' },
    schoolLogoUrl: { value: '', type: 'STRING' }
  };
  withWriteLock_(function () {
    Object.keys(defaults).forEach(function (key) {
      if (!findByField_('Pengaturan', 'settingKey', key, false)) {
        putSetting_(key, defaults[key].value, defaults[key].type, 'SYSTEM');
      }
    });
  });
}

function getSheet_(sheetName) {
  if (!SCHEMAS[sheetName]) throw new Error('Nama sheet tidak terdaftar: ' + sheetName);
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet ' + sheetName + ' belum dibuat. Jalankan setupApp().');
  return sheet;
}

/** Satu pembacaan getValues untuk satu sheet, lalu bentuk objek di memori. */
function getRows_(sheetName) {
  const sheet = getSheet_(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, SCHEMAS[sheetName].length).getValues();
  const headers = SCHEMAS[sheetName];
  return values.map(function (row, index) {
    const record = { _rowNumber: index + 2 };
    headers.forEach(function (header, column) {
      record[header] = normalizeCell_(row[column]);
    });
    return record;
  }).filter(function (record) {
    return Boolean(record[PRIMARY_KEYS[sheetName]]);
  });
}

function getReferenceRows_(sheetName) {
  if (REFERENCE_SHEETS.indexOf(sheetName) === -1) return getRows_(sheetName);
  const cache = CacheService.getScriptCache();
  const key = 'ref:' + sheetName;
  const cached = cache.get(key);
  if (cached) {
    try { return JSON.parse(cached); } catch (error) { cache.remove(key); }
  }
  const rows = getRows_(sheetName);
  cache.put(key, JSON.stringify(rows), APP.REFERENCE_CACHE_SECONDS);
  return rows;
}

function invalidateReferenceCache_(sheetName) {
  const cache = CacheService.getScriptCache();
  cache.remove('ref:' + sheetName);
  if (sheetName === 'Users') cache.remove('users:rows:v1');
}

function findByField_(sheetName, fieldName, value, useCache) {
  // Cache akun singkat agar setiap request tidak membaca ulang seluruh sheet Users.
  const rows = sheetName === 'Users'
    ? getCachedUserRows_()
    : (useCache ? getReferenceRows_(sheetName) : getRows_(sheetName));
  const target = String(value);
  return rows.find(function (row) { return String(row[fieldName]) === target; }) || null;
}

function getCachedUserRows_() {
  const cache = CacheService.getScriptCache();
  const key = 'users:rows:v1';
  const cached = cache.get(key);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (error) {
      cache.remove(key);
    }
  }

  const rows = getRows_('Users');
  // CacheService memiliki batas ukuran per item; kegagalan cache tidak boleh menggagalkan login.
  try {
    cache.put(key, JSON.stringify(rows), APP.USER_CACHE_SECONDS);
  } catch (error) {
    console.warn('Cache akun tidak dapat disimpan; menggunakan data langsung dari sheet Users.');
  }
  return rows;
}

function findById_(sheetName, id) {
  return findByField_(sheetName, PRIMARY_KEYS[sheetName], id, false);
}

function normalizeCell_(value) {
  if (value instanceof Date) return value.toISOString();
  return value;
}

function recordValues_(sheetName, record) {
  return SCHEMAS[sheetName].map(function (field) {
    const value = record[field];
    if (value === undefined || value === null) return '';
    return value;
  });
}

function appendRecords_(sheetName, records) {
  if (!records.length) return;
  const sheet = getSheet_(sheetName);
  const startRow = Math.max(sheet.getLastRow(), 1) + 1;
  const rows = records.map(function (record) { return recordValues_(sheetName, record); });
  sheet.getRange(startRow, 1, rows.length, SCHEMAS[sheetName].length).setValues(rows);
  invalidateReferenceCache_(sheetName);
}

function writeRecord_(sheetName, rowNumber, record) {
  getSheet_(sheetName).getRange(rowNumber, 1, 1, SCHEMAS[sheetName].length)
    .setValues([recordValues_(sheetName, record)]);
  invalidateReferenceCache_(sheetName);
}

function withWriteLock_(callback) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw apiError_('BUSY', 'Server sedang memproses perubahan lain. Coba kembali.');
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function nowIso_() {
  return new Date().toISOString();
}

function makeId_() {
  return Utilities.getUuid();
}

function randomToken_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function randomHex_(byteCount) {
  const compact = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
  return compact.slice(0, byteCount * 2);
}

function hexToBytes_(hex) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) throw new Error('Format salt tidak valid.');
  const bytes = [];
  for (let index = 0; index < hex.length; index += 2) bytes.push(parseInt(hex.slice(index, index + 2), 16));
  return bytes;
}

function sha256Base64_(value) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(digest).replace(/=+$/g, '');
}

function toBoolean_(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
}

function parseJsonArray_(value) {
  try {
    const result = JSON.parse(String(value || '[]'));
    return Array.isArray(result) ? result : [];
  } catch (error) {
    return [];
  }
}

function parseJsonValue_(value) {
  try { return JSON.parse(String(value)); } catch (error) { return value; }
}

function asFiniteNumber_(value, label, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw apiError_('VALIDATION_ERROR', label + ' harus berupa angka ' + min + ' sampai ' + max + '.');
  }
  return number;
}

function requiredString_(value, label, maxLength) {
  const text = String(value === undefined || value === null ? '' : value).trim();
  if (!text) throw apiError_('VALIDATION_ERROR', label + ' wajib diisi.');
  if (text.length > maxLength) throw apiError_('VALIDATION_ERROR', label + ' maksimal ' + maxLength + ' karakter.');
  return text;
}

function addLog_(user, action, entity, entityId, details) {
  const actorUserId = user ? (user._actingAdminUserId || user.userId) : 'SYSTEM';
  const auditDetails = Object.assign({}, details || {});
  if (user && user._isSwitchedAccess) {
    auditDetails.accessMode = 'ADMIN_SWITCH_ACCESS';
    auditDetails.accessedAsUserId = user.userId;
    auditDetails.accessedAsUsername = user.username;
  }
  appendRecords_('Log', [{
    logId: makeId_(), actorUserId: actorUserId, action: action,
    entity: entity || '', entityId: entityId || '', detailsJson: JSON.stringify(auditDetails), createdAt: nowIso_()
  }]);
}

/* -------------------------------------------------------------------------- */
/* Pengaturan sekolah dan tahun ajaran                                         */
/* -------------------------------------------------------------------------- */

function getSettingsObject_() {
  const rows = getReferenceRows_('Pengaturan');
  const settings = {};
  rows.forEach(function (row) { settings[row.settingKey] = parseJsonValue_(row.settingValue); });
  return settings;
}

function putSetting_(key, value, type, userId) {
  const current = findByField_('Pengaturan', 'settingKey', key, false);
  const record = {
    settingKey: key, settingValue: JSON.stringify(value), settingType: type || typeof value,
    updatedAt: nowIso_(), updatedBy: userId || 'SYSTEM'
  };
  if (current) writeRecord_('Pengaturan', current._rowNumber, record);
  else appendRecords_('Pengaturan', [record]);
  invalidateReferenceCache_('Pengaturan');
}

function updateSchoolSettings_(data, user) {
  const allowed = ['schoolName', 'schoolAddress', 'principalName', 'principalNip', 'schoolLogoUrl', 'academicYears', 'activeAcademicYear', 'activeSemester'];
  const updates = data.settings || {};
  const keys = Object.keys(updates);
  if (!keys.length || keys.some(function (key) { return allowed.indexOf(key) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Pengaturan yang dikirim tidak valid.');
  }
  return withWriteLock_(function () {
    keys.forEach(function (key) {
      let value = updates[key];
      if (key === 'activeSemester' && APP.SEMESTERS.indexOf(String(value)) === -1) {
        throw apiError_('VALIDATION_ERROR', 'Semester aktif harus GANJIL atau GENAP.');
      }
      if (key === 'activeAcademicYear') {
        value = requiredString_(value, 'Tahun ajaran aktif', 20);
        const settingsNow = getSettingsObject_();
        const yearsNow = Array.isArray(settingsNow.academicYears) ? settingsNow.academicYears.slice() : [];
        if (yearsNow.indexOf(value) === -1) yearsNow.push(value);
        putSetting_('academicYears', yearsNow, 'JSON', user.userId);
      }
      if (key === 'academicYears') {
        if (!Array.isArray(value) || value.length < 1 || value.length > 20) throw apiError_('VALIDATION_ERROR', 'Daftar tahun ajaran harus berisi 1 sampai 20 item.');
        value = Array.from(new Set(value.map(function (year) { return requiredString_(year, 'Tahun ajaran', 20); })));
        const currentActive = String(getSettingsObject_().activeAcademicYear || '');
        if (currentActive && value.indexOf(currentActive) === -1) value.push(currentActive);
      }
      if (key === 'schoolName') value = requiredString_(value, 'Nama sekolah', 150);
      if (typeof value === 'string' && value.length > 500) throw apiError_('VALIDATION_ERROR', 'Nilai pengaturan terlalu panjang.');
      putSetting_(key, value, typeof value === 'string' ? 'STRING' : 'JSON', user.userId);
    });
    addLog_(user, 'UPDATE_SETTINGS', 'Pengaturan', '', { keys: keys });
    return { settings: getSettingsObject_() };
  });
}

function getActiveTerm_(data) {
  const settings = getSettingsObject_();
  const academicYear = requiredString_(data.academicYear || settings.activeAcademicYear, 'Tahun ajaran', 20);
  const semester = String(data.semester || settings.activeSemester || '').toUpperCase();
  if (APP.SEMESTERS.indexOf(semester) === -1) throw apiError_('VALIDATION_ERROR', 'Semester harus GANJIL atau GENAP.');
  return { academicYear: academicYear, semester: semester };
}

function semesterLockKey_(academicYear, semester) {
  return 'lock:' + academicYear + ':' + semester;
}

function isSemesterLocked_(academicYear, semester) {
  const row = findByField_('Pengaturan', 'settingKey', semesterLockKey_(academicYear, semester), true);
  return row ? toBoolean_(parseJsonValue_(row.settingValue)) : false;
}

function assertSemesterOpen_(academicYear, semester) {
  if (isSemesterLocked_(academicYear, semester)) {
    throw apiError_('SEMESTER_LOCKED', 'Input nilai untuk semester ini sedang dikunci oleh admin.');
  }
}

function setSemesterLock_(data, user) {
  const term = getActiveTerm_(data);
  if (typeof data.locked !== 'boolean') throw apiError_('VALIDATION_ERROR', 'Status locked harus true atau false.');
  return withWriteLock_(function () {
    putSetting_(semesterLockKey_(term.academicYear, term.semester), data.locked, 'BOOLEAN', user.userId);
    addLog_(user, data.locked ? 'LOCK_SEMESTER' : 'UNLOCK_SEMESTER', 'Pengaturan', semesterLockKey_(term.academicYear, term.semester), term);
    return { academicYear: term.academicYear, semester: term.semester, locked: data.locked };
  });
}

/* -------------------------------------------------------------------------- */
/* Administrasi pengguna                                                       */
/* -------------------------------------------------------------------------- */

function listUsers_() {
  return { users: getRows_('Users').map(publicUser_) };
}

function normalizeRoles_(roles) {
  if (!Array.isArray(roles) || !roles.length) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu role.');
  const unique = Array.from(new Set(roles.map(function (role) { return String(role).toUpperCase(); })));
  if (unique.some(function (role) { return APP.ROLES.indexOf(role) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Role pengguna tidak dikenal.');
  }
  return unique;
}

function createUser_(data, actor) {
  const username = requiredString_(data.username, 'Username', 60).toLowerCase();
  const fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
  const roles = normalizeRoles_(data.roles);
  const password = String(data.password || '');
  const credentials = createPasswordCredentials_(password);
  return withWriteLock_(function () {
    if (findByField_('Users', 'username', username, false)) throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
      isActive: true, mustChangePassword: toBoolean_(data.mustChangePassword), createdAt: now, updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(actor, 'CREATE', 'Users', record.userId, { username: username, roles: roles });
    return { user: publicUser_(record) };
  });
}

function updateUser_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current);
    if (data.username !== undefined) next.username = requiredString_(data.username, 'Username', 60).toLowerCase();
    if (data.fullName !== undefined) next.fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
    if (data.roles !== undefined) next.roles = JSON.stringify(normalizeRoles_(data.roles));
    if (data.isActive !== undefined) next.isActive = data.isActive === true || String(data.isActive).toLowerCase() === 'true';
    const currentRoles = parseJsonArray_(current.roles);
    const nextRoles = parseJsonArray_(next.roles);
    if (currentRoles.indexOf('ADMIN') !== -1 && (!toBoolean_(next.isActive) || nextRoles.indexOf('ADMIN') === -1)) {
      const activeAdminCount = getRows_('Users').filter(function (row) { return toBoolean_(row.isActive) && parseJsonArray_(row.roles).indexOf('ADMIN') !== -1; }).length;
      if (activeAdminCount <= 1) throw apiError_('CONFLICT', 'Tidak dapat menonaktifkan atau menghapus role ADMIN terakhir.');
    }
    if (next.username !== current.username && findByField_('Users', 'username', next.username, false)) {
      throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    }
    next.updatedAt = nowIso_();
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'UPDATE', 'Users', userId, { fields: ['username', 'fullName', 'roles', 'isActive'].filter(function (field) { return data[field] !== undefined; }) });
    return { user: publicUser_(next) };
  });
}

function resetUserPassword_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  const temporaryPassword = randomToken_().slice(0, 18) + 'aA7!';
  const credentials = createPasswordCredentials_(temporaryPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: true, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'RESET_PASSWORD', 'Users', userId, {});
    return { userId: userId, temporaryPassword: temporaryPassword, mustChangePassword: true };
  });
}

/* -------------------------------------------------------------------------- */
/* CRUD master data khusus admin                                               */
/* -------------------------------------------------------------------------- */

function assertAdminEntity_(entity) {
  if (ADMIN_CRUD_ENTITIES.indexOf(entity) === -1) throw apiError_('BAD_REQUEST', 'Entitas tidak tersedia pada CRUD admin.');
}

function adminListEntity_(data) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const rows = getRows_(entity).map(function (row) { delete row._rowNumber; return row; });
  return { entity: entity, primaryKey: PRIMARY_KEYS[entity], records: rows };
}

function adminCreateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const input = data.record || {};
  return withWriteLock_(function () {
    const now = nowIso_();
    const record = Object.assign({}, input);
    const pk = PRIMARY_KEYS[entity];
    record[pk] = makeId_();
    if (SCHEMAS[entity].indexOf('createdAt') !== -1) record.createdAt = now;
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) record.updatedAt = now;
    normalizeEntityDefaults_(entity, record);
    validateEntityRecord_(entity, record, null);
    assertUniqueEntity_(entity, record, null);
    appendRecords_(entity, [record]);
    addLog_(user, 'CREATE', entity, record[pk], {});
    delete record._rowNumber;
    return { entity: entity, record: record };
  });
}

function adminUpdateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  const changes = data.record || {};
  const pk = PRIMARY_KEYS[entity];
  const writableFields = SCHEMAS[entity].filter(function (field) {
    return field !== pk && field !== 'createdAt' && field !== 'createdBy';
  });
  Object.keys(changes).forEach(function (field) {
    if (writableFields.indexOf(field) === -1) throw apiError_('VALIDATION_ERROR', 'Kolom ' + field + ' tidak boleh diubah.');
  });
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    const next = Object.assign({}, current, changes);
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) next.updatedAt = nowIso_();
    normalizeEntityDefaults_(entity, next);
    validateEntityRecord_(entity, next, id);
    assertUniqueEntity_(entity, next, id);
    writeRecord_(entity, current._rowNumber, next);
    addLog_(user, 'UPDATE', entity, id, { fields: Object.keys(changes) });
    delete next._rowNumber;
    return { entity: entity, record: next };
  });
}

function adminDeleteEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    assertCanDeleteEntity_(entity, id);
    getSheet_(entity).deleteRow(current._rowNumber);
    invalidateReferenceCache_(entity);
    addLog_(user, 'DELETE', entity, id, {});
    return { deleted: true, entity: entity, id: id };
  });
}

function normalizeEntityDefaults_(entity, record) {
  if (entity === 'Jurusan') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Kelas') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Siswa') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Mapel') {
    record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
    record.formativeWeight = record.formativeWeight === undefined || record.formativeWeight === '' ? 40 : Number(record.formativeWeight);
    record.summativeWeight = record.summativeWeight === undefined || record.summativeWeight === '' ? 60 : Number(record.summativeWeight);
  }
  if (entity === 'Pengampu') record.semester = String(record.semester || '').toUpperCase();
  if (entity === 'TemplateCP') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
}

function validateEntityRecord_(entity, record, existingId) {
  if (entity === 'Jurusan') {
    requiredString_(record.code, 'Kode jurusan', 20);
    requiredString_(record.name, 'Nama jurusan', 100);
  } else if (entity === 'Kelas') {
    requiredString_(record.className, 'Nama kelas', 80);
    if (!findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan kelas tidak ditemukan.');
    if (['X', 'XI', 'XII'].indexOf(String(record.tingkat)) === -1) throw apiError_('VALIDATION_ERROR', 'Tingkat kelas harus X, XI, atau XII.');
    requiredString_(record.academicYear, 'Tahun ajaran kelas', 20);
    if (record.homeroomTeacherId && !userHasRole_(record.homeroomTeacherId, 'WALI_KELAS')) {
      throw apiError_('VALIDATION_ERROR', 'Wali kelas harus merupakan pengguna dengan role WALI_KELAS.');
    }
  } else if (entity === 'Siswa') {
    requiredString_(record.nis, 'NIS', 30);
    requiredString_(record.fullName, 'Nama siswa', 150);
    if (['L', 'P'].indexOf(String(record.gender || '').toUpperCase()) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis kelamin harus L atau P.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas siswa tidak ditemukan.');
  } else if (entity === 'Mapel') {
    requiredString_(record.code, 'Kode mapel', 30);
    requiredString_(record.subjectName, 'Nama mapel', 150);
    if (APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1) throw apiError_('VALIDATION_ERROR', 'Kelompok mapel tidak valid.');
    const formative = asFiniteNumber_(record.formativeWeight, 'Bobot formatif', 0, 100);
    const summative = asFiniteNumber_(record.summativeWeight, 'Bobot sumatif', 0, 100);
    if (Math.abs(formative + summative - 100) > 0.001) throw apiError_('VALIDATION_ERROR', 'Bobot formatif dan sumatif harus berjumlah 100%.');
    if (record.jurusanId && !findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan mapel tidak ditemukan.');
  } else if (entity === 'Pengampu') {
    if (!userHasRole_(record.teacherId, 'GURU_MAPEL')) throw apiError_('VALIDATION_ERROR', 'Guru pengampu harus memiliki role GURU_MAPEL.');
    if (!findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mata pelajaran tidak ditemukan.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas tidak ditemukan.');
    requiredString_(record.academicYear, 'Tahun ajaran pengampu', 20);
    if (APP.SEMESTERS.indexOf(String(record.semester)) === -1) throw apiError_('VALIDATION_ERROR', 'Semester pengampu tidak valid.');
  } else if (entity === 'TemplateCP') {
    if (record.subjectId && !findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mapel pada template tidak ditemukan.');
    const min = asFiniteNumber_(record.minScore, 'Nilai minimum', 0, 100);
    const max = asFiniteNumber_(record.maxScore, 'Nilai maksimum', 0, 100);
    if (min > max) throw apiError_('VALIDATION_ERROR', 'Nilai minimum tidak boleh lebih besar dari maksimum.');
    requiredString_(record.description, 'Deskripsi capaian', 1000);
    if (!record.subjectId && APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1 && record.subjectGroup !== 'ALL') {
      throw apiError_('VALIDATION_ERROR', 'Template umum harus menggunakan ALL atau kelompok mapel yang valid.');
    }
  }
}

function assertUniqueEntity_(entity, record, existingId) {
  const fields = entity === 'Jurusan' ? ['code'] :
    entity === 'Mapel' ? ['code'] : entity === 'Siswa' ? ['nis'] : [];
  fields.forEach(function (field) {
    const duplicate = getRows_(entity).find(function (row) {
      return String(row[field]).toLowerCase() === String(record[field]).toLowerCase() &&
        String(row[PRIMARY_KEYS[entity]]) !== String(existingId || '');
    });
    if (duplicate) throw apiError_('DUPLICATE', field + ' sudah digunakan.');
  });
  if (entity === 'Pengampu') {
    const duplicateAssignment = getRows_('Pengampu').find(function (row) {
      return String(row.subjectId) === String(record.subjectId) && String(row.classId) === String(record.classId) &&
        String(row.academicYear) === String(record.academicYear) && String(row.semester) === String(record.semester) &&
        String(row.assignmentId) !== String(existingId || '');
    });
    if (duplicateAssignment) throw apiError_('DUPLICATE', 'Penugasan guru, mapel, kelas, tahun ajaran, dan semester sudah ada.');
  }
}

function assertCanDeleteEntity_(entity, id) {
  const references = {
    Jurusan: [['Kelas', 'jurusanId'], ['Mapel', 'jurusanId']],
    Kelas: [['Siswa', 'classId'], ['Pengampu', 'classId'], ['Absensi', 'classId'], ['Ekskul', 'classId'], ['P5', 'classId'], ['CatatanWali', 'classId']],
    Siswa: [['Nilai', 'studentId'], ['Absensi', 'studentId'], ['Ekskul', 'studentId'], ['P5', 'studentId'], ['CatatanWali', 'studentId']],
    Mapel: [['Pengampu', 'subjectId'], ['Nilai', 'subjectId'], ['TemplateCP', 'subjectId']]
  }[entity] || [];
  references.forEach(function (reference) {
    const inUse = getRows_(reference[0]).some(function (row) { return String(row[reference[1]]) === String(id); });
    if (inUse) throw apiError_('CONFLICT', 'Data masih digunakan pada sheet ' + reference[0] + '.');
  });
}

function userHasRole_(userId, role) {
  const user = findById_('Users', userId);
  return Boolean(user && toBoolean_(user.isActive) && parseJsonArray_(user.roles).indexOf(role) !== -1);
}

/* -------------------------------------------------------------------------- */
/* Impor siswa batch                                                           */
/* -------------------------------------------------------------------------- */

function importStudents_(data, actor) {
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 1000) {
    throw apiError_('VALIDATION_ERROR', 'rows harus berisi 1 sampai 1000 data siswa.');
  }
  return withWriteLock_(function () {
    const now = nowIso_();
    const seenNis = {};
    const records = data.rows.map(function (row, index) {
      const classId = row.classId || data.classId;
      const record = {
        studentId: makeId_(), nis: requiredString_(row.nis, 'NIS baris ' + (index + 1), 30),
        nisn: String(row.nisn || ''), fullName: requiredString_(row.fullName, 'Nama siswa baris ' + (index + 1), 150),
        gender: String(row.gender || '').toUpperCase(), birthPlace: String(row.birthPlace || ''),
        birthDate: String(row.birthDate || ''), address: String(row.address || ''), classId: classId,
        enrollmentYear: String(row.enrollmentYear || ''), isActive: true, createdAt: now, updatedAt: now
      };
      validateEntityRecord_('Siswa', record, null);
      const nisKey = record.nis.toLowerCase();
      if (seenNis[nisKey] || findByField_('Siswa', 'nis', record.nis, false)) {
        throw apiError_('DUPLICATE', 'NIS duplikat ditemukan pada impor: ' + record.nis);
      }
      seenNis[nisKey] = true;
      return record;
    });
    appendRecords_('Siswa', records);
    addLog_(actor, 'IMPORT_CSV', 'Siswa', '', { count: records.length });
    return { imported: records.length };
  });
}

/* -------------------------------------------------------------------------- */
/* Guru mata pelajaran: penugasan, nilai, deskripsi, finalisasi                 */
/* -------------------------------------------------------------------------- */

function getTeacherAssignments_(data, user) {
  const term = getActiveTerm_(data);
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), assignments: enrichAssignments_(assignments) };
}

function enrichAssignments_(assignments) {
  return assignments.map(function (assignment) {
    const classRecord = findByIdCached_('Kelas', assignment.classId);
    const subject = findByIdCached_('Mapel', assignment.subjectId);
    return {
      assignmentId: assignment.assignmentId,
      class: classRecord ? { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat } : null,
      subject: subject ? { subjectId: subject.subjectId, subjectName: subject.subjectName, subjectGroup: subject.subjectGroup, formativeWeight: Number(subject.formativeWeight), summativeWeight: Number(subject.summativeWeight) } : null,
      academicYear: assignment.academicYear,
      semester: assignment.semester
    };
  });
}

function findByIdCached_(sheetName, id) {
  return getReferenceRows_(sheetName).find(function (row) { return String(row[PRIMARY_KEYS[sheetName]]) === String(id); }) || null;
}

function requireTeacherAssignment_(user, classId, subjectId, term) {
  const assignment = getReferenceRows_('Pengampu').find(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.classId) === String(classId) &&
      String(row.subjectId) === String(subjectId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  if (!assignment) throw apiError_('FORBIDDEN', 'Guru tidak ditugaskan pada mapel, kelas, atau semester tersebut.');
  return assignment;
}

function getTeacherGradeList_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  requireTeacherAssignment_(user, classId, subjectId, term);
  const classRecord = findById_('Kelas', classId);
  const subject = findById_('Mapel', subjectId);
  const students = getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); });
  const gradeMap = {};
  getRows_('Nilai').filter(function (row) {
    return String(row.classId) === classId && String(row.subjectId) === subjectId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }).forEach(function (grade) { gradeMap[String(grade.studentId)] = publicGrade_(grade); });
  return {
    term: term, locked: isSemesterLocked_(term.academicYear, term.semester),
    class: classRecord, subject: subject,
    students: students.map(function (student) { return { student: student, grade: gradeMap[String(student.studentId)] || null }; })
  };
}

function publicGrade_(grade) {
  const copy = Object.assign({}, grade);
  copy.formativeScores = parseJsonArray_(grade.formativeScores);
  copy.summativeScores = parseJsonArray_(grade.summativeScores);
  delete copy._rowNumber;  return copy;
}

function averageScores_(scores, label) {
  if (!Array.isArray(scores) || scores.length > 50) throw apiError_('VALIDATION_ERROR', label + ' harus berupa daftar maksimal 50 nilai.');
  if (scores.length === 0) return null;
  const values = scores.map(function (score) { return asFiniteNumber_(score, label, 0, 100); });
  return roundNumber_(values.reduce(function (sum, value) { return sum + value; }, 0) / values.length, 2);
}

function roundNumber_(value, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function calculateFinalScore_(formativeAverage, summativeAverage, subject) {
  if (formativeAverage === null || summativeAverage === null) return null;
  const formativeWeight = Number(subject.formativeWeight);
  const summativeWeight = Number(subject.summativeWeight);
  if (!Number.isFinite(formativeWeight) || !Number.isFinite(summativeWeight) || Math.abs(formativeWeight + summativeWeight - 100) > 0.001) {
    throw apiError_('CONFIGURATION_ERROR', 'Bobot nilai mapel harus berjumlah 100%.');
  }
  return roundNumber_((formativeAverage * formativeWeight / 100) + (summativeAverage * summativeWeight / 100), 2);
}

function createAchievementDescription_(score, subject) {
  if (score === null || score === undefined) return '';
  const templates = getReferenceRows_('TemplateCP').filter(function (template) {
    if (!toBoolean_(template.isActive)) return false;
    const matchesSubject = template.subjectId && String(template.subjectId) === String(subject.subjectId);
    const matchesGroup = !template.subjectId && (template.subjectGroup === 'ALL' || template.subjectGroup === subject.subjectGroup);
    return (matchesSubject || matchesGroup) && Number(score) >= Number(template.minScore) && Number(score) <= Number(template.maxScore);
  });
  templates.sort(function (left, right) {
    const leftSpecific = left.subjectId ? 1 : 0;
    const rightSpecific = right.subjectId ? 1 : 0;
    return rightSpecific - leftSpecific;
  });
  if (!templates.length) return 'Capaian pembelajaran pada ' + subject.subjectName + ' memperoleh nilai ' + score + '.';
  return String(templates[0].description)
    .replace(/\{subjectName\}/g, String(subject.subjectName))
    .replace(/\{score\}/g, String(score));
}

function saveTeacherGrade_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mapel', 100);
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const formativeScores = data.formativeScores || [];
  const summativeScores = data.summativeScores || [];
  const descriptionSource = String(data.descriptionSource || 'AUTO').toUpperCase();
  if (['AUTO', 'MANUAL'].indexOf(descriptionSource) === -1) throw apiError_('VALIDATION_ERROR', 'Sumber deskripsi harus AUTO atau MANUAL.');
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, classId, subjectId, term);
    const student = findById_('Siswa', studentId);
    if (!student || String(student.classId) !== classId || !toBoolean_(student.isActive)) {
      throw apiError_('FORBIDDEN', 'Siswa tidak terdaftar aktif pada kelas yang ditugaskan.');
    }
    const subject = findById_('Mapel', subjectId);
    if (!subject || !toBoolean_(subject.isActive)) throw apiError_('NOT_FOUND', 'Mata pelajaran tidak ditemukan atau tidak aktif.');
    const current = getRows_('Nilai').find(function (row) {
      return String(row.studentId) === studentId && String(row.subjectId) === subjectId && String(row.classId) === classId &&
        String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
    });
    if (current && current.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi dan tidak dapat diubah.');
    if (current && String(current.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Draft nilai ini dibuat oleh guru lain.');

    const formativeAverage = averageScores_(formativeScores, 'Nilai formatif');
    const summativeAverage = averageScores_(summativeScores, 'Nilai sumatif');
    const finalScore = calculateFinalScore_(formativeAverage, summativeAverage, subject);
    const description = descriptionSource === 'MANUAL'
      ? requiredString_(data.achievementDescription, 'Deskripsi capaian', 1000)
      : createAchievementDescription_(finalScore, subject);
    const now = nowIso_();
    const record = {
      gradeId: current ? current.gradeId : makeId_(), studentId: studentId, subjectId: subjectId,
      classId: classId, teacherId: user.userId, academicYear: term.academicYear, semester: term.semester,
      formativeScores: JSON.stringify(formativeScores), summativeScores: JSON.stringify(summativeScores),
      formativeAverage: formativeAverage === null ? '' : formativeAverage,
      summativeAverage: summativeAverage === null ? '' : summativeAverage,
      finalScore: finalScore === null ? '' : finalScore,
      achievementDescription: description, descriptionSource: descriptionSource,
      status: 'DRAFT', finalizedAt: '', finalizedBy: '',
      createdAt: current ? current.createdAt : now, updatedAt: now, updatedBy: user.userId
    };
    if (current) writeRecord_('Nilai', current._rowNumber, record);
    else appendRecords_('Nilai', [record]);
    addLog_(user, current ? 'UPDATE_GRADE_DRAFT' : 'CREATE_GRADE_DRAFT', 'Nilai', record.gradeId, { studentId: studentId, subjectId: subjectId, classId: classId });
    delete record._rowNumber;
    record.formativeScores = formativeScores;
    record.summativeScores = summativeScores;
    return { grade: record };
  });
}

function finalizeTeacherGrade_(data, user) {
  const gradeId = requiredString_(data.gradeId, 'ID nilai', 100);
  return withWriteLock_(function () {
    const grade = findById_('Nilai', gradeId);
    if (!grade) throw apiError_('NOT_FOUND', 'Draft nilai tidak ditemukan.');
    const term = { academicYear: String(grade.academicYear), semester: String(grade.semester) };
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, grade.classId, grade.subjectId, term);
    if (String(grade.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Hanya guru pembuat draft yang dapat melakukan finalisasi.');
    if (grade.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi.');
    if (grade.finalScore === '' || grade.finalScore === null || grade.finalScore === undefined) {
      throw apiError_('VALIDATION_ERROR', 'Nilai formatif dan sumatif harus terisi sebelum finalisasi.');
    }
    const next = Object.assign({}, grade, { status: 'FINAL', finalizedAt: nowIso_(), finalizedBy: user.userId, updatedAt: nowIso_(), updatedBy: user.userId });
    writeRecord_('Nilai', grade._rowNumber, next);
    addLog_(user, 'FINALIZE_GRADE', 'Nilai', gradeId, { studentId: grade.studentId, subjectId: grade.subjectId });
    return { grade: publicGrade_(next) };
  });
}

/* -------------------------------------------------------------------------- */
/* Wali kelas: daftar kelas, kelengkapan, absensi, ekskul, P5, catatan, rapor   */
/* -------------------------------------------------------------------------- */

function getHomeroomClassRecords_(user) {
  return getReferenceRows_('Kelas').filter(function (row) {
    return String(row.homeroomTeacherId) === String(user.userId) && toBoolean_(row.isActive);
  });
}

function getHomeroomClasses_(user) {
  const classes = getHomeroomClassRecords_(user).map(function (classRecord) {
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat,
      academicYear: classRecord.academicYear, jurusan: major ? major.name : '' };
  });
  return { classes: classes };
}

function requireHomeroomStudent_(user, studentId, classId) {
  const classRecord = getHomeroomClassRecords_(user).find(function (row) { return String(row.classId) === String(classId); });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Wali kelas tidak ditetapkan pada kelas ini.');
  const student = findById_('Siswa', studentId);
  if (!student || String(student.classId) !== String(classId)) throw apiError_('FORBIDDEN', 'Siswa tidak berada di kelas wali tersebut.');
  return { student: student, classRecord: classRecord };
}

function getHomeroomStudents_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  if (!getHomeroomClassRecords_(user).some(function (row) { return String(row.classId) === classId; })) {
    throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  }
  return { students: getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); }) };
}

function getGradeCompleteness_(data, homeroomUser) {
  const term = getActiveTerm_(data);
  const allowedClasses = homeroomUser ? getHomeroomClassRecords_(homeroomUser) : getReferenceRows_('Kelas').filter(function (row) { return toBoolean_(row.isActive); });
  const classIds = allowedClasses.map(function (row) { return String(row.classId); });
  const students = getRows_('Siswa').filter(function (row) { return classIds.indexOf(String(row.classId)) !== -1 && toBoolean_(row.isActive); });
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return classIds.indexOf(String(row.classId)) !== -1 && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const gradeByKey = {};
  grades.forEach(function (grade) {
    gradeByKey[[grade.classId, grade.studentId, grade.subjectId].join('|')] = grade;
  });
  const result = allowedClasses.map(function (classRecord) {
    const classStudents = students.filter(function (student) { return String(student.classId) === String(classRecord.classId); });
    const classAssignments = assignments.filter(function (assignment) { return String(assignment.classId) === String(classRecord.classId); });
    let expected = 0;
    let finalized = 0;
    let drafts = 0;
    classAssignments.forEach(function (assignment) {
      classStudents.forEach(function (student) {
        expected += 1;
        const grade = gradeByKey[[classRecord.classId, student.studentId, assignment.subjectId].join('|')];
        if (grade && grade.status === 'FINAL') finalized += 1;
        else if (grade && grade.status === 'DRAFT') drafts += 1;
      });
    });
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, jurusan: major ? major.name : '',
      studentCount: classStudents.length, subjectCount: classAssignments.length, expected: expected,
      finalized: finalized, drafts: drafts, missing: expected - finalized - drafts,
      completionPercent: expected ? roundNumber_(finalized * 100 / expected, 1) : 0 };
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), classes: result };
}

function upsertStudentRecord_(sheetName, primaryKey, uniqueFields, record) {
  const existing = getRows_(sheetName).find(function (row) {
    return uniqueFields.every(function (field) { return String(row[field]) === String(record[field]); });
  });
  if (existing) {
    record[primaryKey] = existing[primaryKey];
    record.createdAt = existing.createdAt;
    writeRecord_(sheetName, existing._rowNumber, record);
    return record;
  }
  record[primaryKey] = record[primaryKey] || makeId_();
  appendRecords_(sheetName, [record]);
  return record;
}

function saveAttendance_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    sakitDays: asFiniteNumber_(data.sakitDays, 'Jumlah sakit', 0, 366),
    izinDays: asFiniteNumber_(data.izinDays, 'Jumlah izin', 0, 366),
    alphaDays: asFiniteNumber_(data.alphaDays, 'Jumlah alpa', 0, 366),
    updatedAt: nowIso_(), updatedBy: user.userId
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('Absensi', 'attendanceId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_ATTENDANCE', 'Absensi', saved.attendanceId, { studentId: studentId });
    return { attendance: saved };
  });
}

function saveExtracurricular_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const activityName = requiredString_(data.activityName, 'Nama ekstrakurikuler', 150);
  const now = nowIso_();
  return withWriteLock_(function () {
    let record;
    if (data.extracurricularId) {
      const current = findById_('Ekskul', data.extracurricularId);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data ekstrakurikuler tidak dapat diubah.');
      record = Object.assign({}, current, { activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''), updatedAt: now });
      writeRecord_('Ekskul', current._rowNumber, record);
    } else {
      record = { extracurricularId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
        semester: term.semester, activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''),
        createdAt: now, updatedAt: now, createdBy: user.userId };
      appendRecords_('Ekskul', [record]);
    }
    addLog_(user, 'SAVE_EXTRACURRICULAR', 'Ekskul', record.extracurricularId, { studentId: studentId });
    return { extracurricular: record };
  });
}

function saveP5_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    p5Id: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    theme: requiredString_(data.theme, 'Tema projek', 150), dimension: requiredString_(data.dimension, 'Dimensi', 150),
    achievementLevel: requiredString_(data.achievementLevel, 'Tingkat capaian', 50), description: String(data.description || ''),
    createdAt: nowIso_(), updatedAt: nowIso_(), createdBy: user.userId
  };
  return withWriteLock_(function () {
    if (data.p5Id) {
      const current = findById_('P5', data.p5Id);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data P5 tidak dapat diubah.');
      record.p5Id = current.p5Id;
      record.createdAt = current.createdAt;
      record.createdBy = current.createdBy;
      writeRecord_('P5', current._rowNumber, record);
    } else {
      appendRecords_('P5', [record]);
    }
    addLog_(user, 'SAVE_P5', 'P5', record.p5Id, { studentId: studentId });
    return { p5: record };
  });
}

function saveHomeroomNote_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const note = requiredString_(data.note, 'Catatan wali kelas', 2000);
  const record = {
    noteId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
    semester: term.semester, homeroomTeacherId: user.userId, note: note, createdAt: nowIso_(), updatedAt: nowIso_()
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('CatatanWali', 'noteId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_HOMEROOM_NOTE', 'CatatanWali', saved.noteId, { studentId: studentId });
    return { note: saved };
  });
}

function getStudentReport_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const owned = requireHomeroomStudent_(user, studentId, classId);
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester && row.status === 'FINAL';
  }).map(function (grade) {
    const subject = findByIdCached_('Mapel', grade.subjectId);
    return { grade: publicGrade_(grade), subject: subject };
  }).sort(function (left, right) {
    const groupOrder = APP.SUBJECT_GROUPS;
    const leftGroup = left.subject ? groupOrder.indexOf(left.subject.subjectGroup) : 99;
    const rightGroup = right.subject ? groupOrder.indexOf(right.subject.subjectGroup) : 99;
    if (leftGroup !== rightGroup) return leftGroup - rightGroup;
    return String(left.subject ? left.subject.subjectName : '').localeCompare(String(right.subject ? right.subject.subjectName : ''));
  });
  const attendance = getRows_('Absensi').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || { sakitDays: 0, izinDays: 0, alphaDays: 0 };
  const extracurriculars = getRows_('Ekskul').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const p5Records = getRows_('P5').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const note = getRows_('CatatanWali').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || null;
  const major = findByIdCached_('Jurusan', owned.classRecord.jurusanId);
  const reportSettings = getSettingsObject_();
  return {
    term: term,
    school: {
      schoolName: reportSettings.schoolName || APP.NAME,
      schoolAddress: reportSettings.schoolAddress || '',
      principalName: reportSettings.principalName || '',
      principalNip: reportSettings.principalNip || '',
      schoolLogoUrl: reportSettings.schoolLogoUrl || ''
    },
    student: owned.student,
    class: Object.assign({}, owned.classRecord, { jurusanName: major ? major.name : '' }),
    grades: grades,
    attendance: attendance,
    extracurriculars: extracurriculars,
    p5: p5Records,
    homeroomNote: note ? note.note : '',
    homeroomTeacher: publicUser_(user)
  };
}

/* -------------------------------------------------------------------------- */
/* Seed data dummy                                                             */
/* -------------------------------------------------------------------------- */

/** Jalankan manual sekali. Password awal ditampilkan satu kali lewat dialog spreadsheet dan hasil eksekusi fungsi. */
function seedDummyData() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) throw new Error('Seed dibatalkan: sheet Users sudah berisi akun.');

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now);
    const teacher = createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now);
    const homeroom = createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now);
    appendRecords_('Users', [admin, teacher, homeroom]);

    const majorRpl = { jurusanId: makeId_(), code: 'RPL', name: 'Rekayasa Perangkat Lunak', isActive: true, createdAt: now, updatedAt: now };
    const majorTkr = { jurusanId: makeId_(), code: 'TKR', name: 'Teknik Kendaraan Ringan', isActive: true, createdAt: now, updatedAt: now };
    const majorTpm = { jurusanId: makeId_(), code: 'TPM', name: 'Teknik Pemesinan', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Jurusan', [majorRpl, majorTkr, majorTpm]);

    const classRpl = { classId: makeId_(), className: 'X RPL 1', jurusanId: majorRpl.jurusanId, tingkat: 'X', academicYear: '2026/2027', homeroomTeacherId: homeroom.userId, isActive: true, createdAt: now, updatedAt: now };
    const classTkr = { classId: makeId_(), className: 'XI TKR 1', jurusanId: majorTkr.jurusanId, tingkat: 'XI', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    const classTpm = { classId: makeId_(), className: 'XII TPM 1', jurusanId: majorTpm.jurusanId, tingkat: 'XII', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Kelas', [classRpl, classTkr, classTpm]);

    const students = [
      seedStudent_('DUMMY-001', 'Siswa Contoh Satu', classRpl.classId, now),
      seedStudent_('DUMMY-002', 'Siswa Contoh Dua', classRpl.classId, now),
      seedStudent_('DUMMY-003', 'Siswa Contoh Tiga', classRpl.classId, now),
      seedStudent_('DUMMY-004', 'Siswa Contoh Empat', classTkr.classId, now),
      seedStudent_('DUMMY-005', 'Siswa Contoh Lima', classTpm.classId, now)
    ];
    appendRecords_('Siswa', students);

    const subjectGeneral = { subjectId: makeId_(), code: 'INF-UM', subjectName: 'Informatika', subjectGroup: 'UMUM', jurusanId: '', formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectBase = { subjectId: makeId_(), code: 'DP-RPL', subjectName: 'Dasar Pemrograman', subjectGroup: 'DASAR_PROGRAM_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectFocus = { subjectId: makeId_(), code: 'PW-RPL', subjectName: 'Pemrograman Web', subjectGroup: 'KONSENTRASI_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Mapel', [subjectGeneral, subjectBase, subjectFocus]);

    appendRecords_('Pengampu', [{ assignmentId: makeId_(), teacherId: teacher.userId, subjectId: subjectFocus.subjectId,
      classId: classRpl.classId, academicYear: '2026/2027', semester: 'GANJIL', createdAt: now, createdBy: admin.userId }]);

    const templates = [
      { minScore: 0, maxScore: 59, description: 'Memerlukan pendampingan untuk memahami konsep dasar {subjectName} dan menerapkannya dalam tugas pembelajaran.' },
      { minScore: 60, maxScore: 74, description: 'Mulai memahami konsep {subjectName}; perlu meningkatkan ketepatan dan kemandirian dalam penerapannya.' },
      { minScore: 75, maxScore: 89, description: 'Menunjukkan pemahaman yang baik pada {subjectName} dan mampu menerapkannya dalam sebagian besar tugas.' },
      { minScore: 90, maxScore: 100, description: 'Menunjukkan penguasaan sangat baik pada {subjectName} serta mampu menerapkan konsep secara mandiri dan konsisten.' }
    ].map(function (item) {
      return { templateId: makeId_(), subjectId: '', subjectGroup: 'ALL', minScore: item.minScore, maxScore: item.maxScore,
        description: item.description, isActive: true, createdAt: now, updatedAt: now };
    });
    appendRecords_('TemplateCP', templates);

    addLog_(null, 'SEED_DUMMY_DATA', 'SYSTEM', '', { accountCount: 3, studentCount: students.length });
    const credentials = [
      { username: 'admin', password: adminPassword, role: 'ADMIN' },
      { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
      { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
    ];
    return { seeded: true, userCount: 3, studentCount: students.length, credentials: credentials };
  });
  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dummy dibuat. Simpan password ini sekarang; password tidak disimpan plaintext di sheet.\n\n' + credentialLines);
  } catch (error) {
    console.log('Akun dummy dibuat. Ambil password dari hasil eksekusi fungsi seedDummyData sekarang.');
  }
  return result;
}

/**
 * Buat akun Admin pertama tanpa menambahkan data dummy.
 * Isi Script Properties INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_NAME (opsional),
 * dan INITIAL_ADMIN_PASSWORD, lalu jalankan fungsi ini manual dari editor.
 * Password property dihapus setelah akun berhasil dibuat.
 */
function createInitialAdminFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('INITIAL_ADMIN_USERNAME') || 'admin').trim().toLowerCase();
  const fullName = String(properties.getProperty('INITIAL_ADMIN_NAME') || 'Administrator Sekolah').trim();
  const password = String(properties.getProperty('INITIAL_ADMIN_PASSWORD') || '');

  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username Admin harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const hasActiveAdmin = users.some(function (item) {
      return toBoolean_(item.isActive) && parseJsonArray_(item.roles).indexOf('ADMIN') !== -1;
    });
    if (hasActiveAdmin) {
      throw new Error('Akun Admin aktif sudah ada. Pembuatan Admin awal dibatalkan.');
    }
    if (users.some(function (item) { return String(item.username || '').toLowerCase() === username; })) {
      throw new Error('Username sudah digunakan. Ubah INITIAL_ADMIN_USERNAME di Script Properties.');
    }

    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: fullName || 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now
    }, createPasswordCredentials_(password));

    appendRecords_('Users', [record]);
    addLog_(null, 'BOOTSTRAP_ADMIN', 'Users', record.userId, { username: username });
    return { created: true, username: username, role: 'ADMIN', mustChangePassword: true };
  });

  // Hapus rahasia setelah sukses; password tidak dikembalikan atau dicatat ke log.
  properties.deleteProperty('INITIAL_ADMIN_PASSWORD');
  properties.deleteProperty('INITIAL_ADMIN_USERNAME');
  properties.deleteProperty('INITIAL_ADMIN_NAME');
  return result;
}

/**
 * Seed satu akun Admin saja (tanpa siswa/kelas/mapel dummy).
 * Password dibuat acak, ditampilkan satu kali lewat dialog spreadsheet
 * atau Execution log. Sheet Users harus kosong.
 */
function seedAdminOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    if (users.length > 0) {
      throw new Error('Seed Admin dibatalkan: sheet Users tidak kosong. Jangan menimpa akun yang sudah ada.');
    }
    const password = randomToken_().slice(0, 20) + 'aA7!';
    const now = nowIso_();
    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], password, now);
    appendRecords_('Users', [admin]);
    addLog_(null, 'SEED_INITIAL_ADMIN', 'Users', admin.userId, { username: 'admin' });
    return { username: 'admin', password: password, role: 'ADMIN' };
  });

  const message = 'Akun Admin berhasil dibuat. Simpan password ini sekarang; password tidak disimpan dalam bentuk asli di Google Sheets.\\n\\nUsername: ' +
    result.username + '\\nPassword: ' + result.password;
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (error) {
    console.log(message);
  }
  return { created: true, username: result.username, role: result.role, note: 'Ambil password satu kali dari dialog atau Execution log.' };
}

/**
 * Seed akun saja: hanya menulis ke sheet Users.
 * Tidak membuat/mengubah data Jurusan, Kelas, Siswa, Mapel, Pengampu, atau sheet lain.
 * Jalankan manual satu kali dari editor Apps Script. Password acak ditampilkan satu kali.
 */
function seedUsersOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) {
      throw new Error('Seed dibatalkan: sheet Users sudah berisi akun. Kosongkan hanya jika yakin ini database uji, atau gunakan reset password.');
    }

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const accounts = [
      createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now),
      createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now),
      createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now)
    ];

    appendRecords_('Users', accounts);
    addLog_(null, 'SEED_USERS_ONLY', 'Users', '', { accountCount: accounts.length });

    return {
      seeded: true,
      userCount: accounts.length,
      credentials: [
        { username: 'admin', password: adminPassword, role: 'ADMIN' },
        { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
        { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
      ]
    };
  });

  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dibuat hanya pada sheet Users. Simpan password berikut sekarang; password tidak disimpan plaintext di sheet.\\n\\n' + credentialLines);
  } catch (error) {
    console.log('Akun Users dibuat. Ambil password dari hasil eksekusi seedUsersOnly sekarang.');
  }
  return result;
}

/**
 * Pemulihan akses Admin: buat atau atur ulang akun pada sheet Users saja.
 * Set Script Properties ADMIN_RECOVERY_USERNAME (opsional, default: admin)
 * dan ADMIN_RECOVERY_PASSWORD (password pilihan pengguna, 10-128 karakter).
 * Password di-hash sebelum disimpan dan property rahasia dihapus setelah berhasil.
 */
function setAdminPasswordFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('ADMIN_RECOVERY_USERNAME') || 'admin').trim().toLowerCase();
  const password = String(properties.getProperty('ADMIN_RECOVERY_PASSWORD') || '');
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const existing = users.find(function (item) { return String(item.username || '').toLowerCase() === username; });
    const credentials = createPasswordCredentials_(password);
    const now = nowIso_();

    if (existing) {
      const next = Object.assign({}, existing, credentials, {
        roles: JSON.stringify(['ADMIN']),
        isActive: true,
        updatedAt: now
      });
      writeRecord_('Users', existing._rowNumber, next);
      addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', existing.userId, { username: username, action: 'RESET_EXISTING' });
      return { success: true, username: username, action: 'password-reset' };
    }

    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', record.userId, { username: username, action: 'CREATED' });
    return { success: true, username: username, action: 'created' };
  });

  properties.deleteProperty('ADMIN_RECOVERY_PASSWORD');
  properties.deleteProperty('ADMIN_RECOVERY_USERNAME');
  return result;
}

function createSeedUser_(username, fullName, roles, password, now) {
  return Object.assign({ userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
    isActive: true, mustChangePassword: true, createdAt: now, updatedAt: now }, createPasswordCredentials_(password));
}

function seedStudent_(nis, fullName, classId, now) {
  return { studentId: makeId_(), nis: nis, nisn: '', fullName: fullName, gender: 'L', birthPlace: '', birthDate: '',
    address: 'Data dummy untuk pengujian', classId: classId, enrollmentYear: '2026', isActive: true, createdAt: now, updatedAt: now };
})[1])) {
    throw apiError_('CHALLENGE_EXPIRED', 'Data akun berubah. Silakan coba kembali.');
  }

  const parts = String(user.passwordAlgorithm || '').split('
  if (user._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Perubahan password tidak tersedia selama Tukar Akses. Kembali ke Admin atau masuk sebagai pemilik akun.');
  const currentPassword = String(data.currentPassword || '');
  const newPassword = String(data.newPassword || '');
  if (!verifyPassword_(currentPassword, user)) throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  const credentials = createPasswordCredentials_(newPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', user.userId);
    if (!current || !toBoolean_(current.isActive)) throw apiError_('UNAUTHENTICATED', 'Akun tidak aktif.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: false, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(user, 'CHANGE_PASSWORD', 'Users', user.userId, {});
    return { changed: true };
  });
}

function sessionCacheKey_(token) {
  return 'session:' + sha256Base64_(token);
}

function requireRole_(user, allowedRoles) {
  const roles = parseJsonArray_(user.roles);
  const permitted = allowedRoles.some(function (role) { return roles.indexOf(role) !== -1; });
  if (!permitted) throw apiError_('FORBIDDEN', 'Akun tidak memiliki hak untuk menjalankan aksi ini.');
}

function publicUser_(user) {
  return {
    userId: user.userId,
    username: user.username,
    fullName: user.fullName,
    roles: parseJsonArray_(user.roles),
    isActive: toBoolean_(user.isActive),
    mustChangePassword: toBoolean_(user.mustChangePassword),
    isSwitchedAccess: Boolean(user._isSwitchedAccess),
    actingAdminName: user._isSwitchedAccess ? String(user._actingAdminName || '') : '',
    switchExpiresAt: user._isSwitchedAccess ? Number(user._switchExpiresAt || 0) : null
  };
}

/**
 * Konfigurasi PIN Tukar Akses.
 * Isi Script Property ADMIN_SWITCH_PIN_SETUP dengan PIN angka 8-12 digit,
 * jalankan fungsi ini sekali dari editor, lalu property plaintext dihapus.
 * Hanya hash + salt + parameter yang tersimpan setelah fungsi selesai.
 */
function configureAdminSwitchPinFromProperties() {
  const properties = PropertiesService.getScriptProperties();
  const pin = String(properties.getProperty('ADMIN_SWITCH_PIN_SETUP') || '');
  if (!/^\d{8,12}$/.test(pin)) {
    throw new Error('ADMIN_SWITCH_PIN_SETUP wajib berisi PIN angka 8 sampai 12 digit.');
  }
  const salt = randomHex_(16);
  // PIN adalah faktor autentikasi tambahan dengan format numerik 8-12 digit,
  // rate limit server-side (5 gagal / 15 menit), dan tidak pernah disimpan plaintext.
  // PIN memakai verifikasi ringan; password akun memakai PBKDF2 120.000 iterasi yang dihitung di browser saat login.
  const iterations = 10000;
  const hash = hashPassword_(pin, salt, iterations);
  properties.setProperties({
    ADMIN_SWITCH_PIN_SALT: salt,
    ADMIN_SWITCH_PIN_HASH: hash,
    ADMIN_SWITCH_PIN_ITERATIONS: String(iterations)
  });
  properties.deleteProperty('ADMIN_SWITCH_PIN_SETUP');
  properties.deleteProperty('ADMIN_SWITCH_PIN_FAILURES');
  console.log('PIN Tukar Akses berhasil disimpan sebagai hash + salt. PIN plaintext telah dihapus.');
  return { configured: true };
}

function verifyAdminSwitchPin_(pin, adminUserId) {
  const properties = PropertiesService.getScriptProperties();
  const salt = String(properties.getProperty('ADMIN_SWITCH_PIN_SALT') || '');
  const expectedHash = String(properties.getProperty('ADMIN_SWITCH_PIN_HASH') || '');
  const iterations = Number(properties.getProperty('ADMIN_SWITCH_PIN_ITERATIONS') || 0);
  if (!salt || !expectedHash || !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) {
    throw apiError_('PIN_NOT_CONFIGURED', 'PIN Tukar Akses belum dikonfigurasi di Apps Script.');
  }

  const now = Date.now();
  const failureKey = 'ADMIN_SWITCH_PIN_FAILURES_' + String(adminUserId);
  let state = {};
  try { state = JSON.parse(properties.getProperty(failureKey) || '{}'); } catch (error) { state = {}; }
  if (Number(state.lockUntil || 0) > now) {
    const waitSeconds = Math.ceil((Number(state.lockUntil) - now) / 1000);
    throw apiError_('PIN_LOCKED', 'Terlalu banyak PIN salah. Coba kembali dalam ' + waitSeconds + ' detik.');
  }

  const verifyStartedAt = Date.now();
  const suppliedPin = String(pin || '');
  const validFormat = /^\d{8,12}$/.test(suppliedPin);
  const actualHash = validFormat ? hashPassword_(suppliedPin, salt, iterations) : '';
  const pinVerifyMs = Date.now() - verifyStartedAt;
  console.log('[SWITCH_PIN_TIMING] verify=' + pinVerifyMs + 'ms iterations=' + iterations);
  if (!validFormat || !constantTimeEquals_(actualHash, expectedHash)) {
    const failedAttempts = Number(state.failedAttempts || 0) + 1;
    const nextState = failedAttempts >= 5
      ? { failedAttempts: 0, lockUntil: now + (15 * 60 * 1000) }
      : { failedAttempts: failedAttempts, lockUntil: 0 };
    properties.setProperty(failureKey, JSON.stringify(nextState));
    if (failedAttempts >= 5) {
      throw apiError_('PIN_LOCKED', 'PIN salah 5 kali. Tukar Akses dikunci selama 15 menit.');
    }
    throw apiError_('INVALID_PIN', 'PIN autentikasi salah.');
  }
  properties.deleteProperty(failureKey);
}

function startAdminSwitchAccess_(data, adminUser) {
  if (adminUser._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Tidak dapat memulai Tukar Akses dari sesi yang sedang dialihkan.');
  verifyAdminSwitchPin_(data.pin, adminUser.userId);

  const targetUserId = requiredString_(data.targetUserId, 'Akun tujuan', 100);
  const targetUser = findByField_('Users', 'userId', targetUserId, false);
  if (!targetUser || !toBoolean_(targetUser.isActive)) {
    throw apiError_('NOT_FOUND', 'Akun tujuan tidak ditemukan atau tidak aktif.');
  }
  if (toBoolean_(targetUser.mustChangePassword)) {
    throw apiError_('CONFLICT', 'Akun tujuan masih wajib mengganti password. Selesaikan login normal akun tersebut sebelum menggunakan Tukar Akses.');
  }
  const targetRoles = parseJsonArray_(targetUser.roles);
  if (targetRoles.indexOf('ADMIN') !== -1 || !targetRoles.some(function (role) {
    return role === 'GURU_MAPEL' || role === 'WALI_KELAS';
  })) {
    throw apiError_('VALIDATION_ERROR', 'Tukar Akses hanya tersedia untuk akun Guru Mapel atau Wali Kelas yang aktif.');
  }
  if (String(targetUser.userId) === String(adminUser.userId)) {
    throw apiError_('VALIDATION_ERROR', 'Pilih akun selain akun Admin yang sedang digunakan.');
  }

  const token = randomToken_();
  const now = Date.now();
  const expiresAt = now + (APP.SWITCH_ACCESS_TTL_SECONDS * 1000);
  const session = {
    userId: targetUser.userId,
    isSwitchedAccess: true,
    actingAdminUserId: adminUser.userId,
    issuedAt: now,
    expiresAt: expiresAt
  };
  CacheService.getScriptCache().put(sessionCacheKey_(token), JSON.stringify(session), APP.SWITCH_ACCESS_TTL_SECONDS);

  addLog_(adminUser, 'START_SWITCH_ACCESS', 'Users', targetUser.userId, {
    targetUsername: targetUser.username,
    targetRoles: targetRoles,
    expiresAt: new Date(expiresAt).toISOString()
  });

  const switchedUser = Object.assign({}, targetUser, {
    _isSwitchedAccess: true,
    _actingAdminUserId: adminUser.userId,
    _actingAdminName: adminUser.fullName,
    _switchExpiresAt: expiresAt
  });
  return {
    token: token,
    expiresIn: APP.SWITCH_ACCESS_TTL_SECONDS,
    user: publicUser_(switchedUser)
  };
}

function endAdminSwitchAccess_(switchedUser, switchedToken) {
  if (!switchedUser._isSwitchedAccess || !switchedUser._actingAdminUserId) {
    throw apiError_('FORBIDDEN', 'Sesi ini tidak sedang menggunakan Tukar Akses.');
  }
  const admin = findByField_('Users', 'userId', switchedUser._actingAdminUserId, false);
  if (!admin || !toBoolean_(admin.isActive) || parseJsonArray_(admin.roles).indexOf('ADMIN') === -1) {
    CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
    throw apiError_('UNAUTHENTICATED', 'Akun Admin asal tidak aktif. Silakan login kembali dengan akun Admin lain.');
  }

  const adminToken = randomToken_();
  const now = Date.now();
  const adminSession = {
    userId: admin.userId,
    issuedAt: now,
    expiresAt: now + (APP.SESSION_TTL_SECONDS * 1000)
  };
  CacheService.getScriptCache().put(sessionCacheKey_(adminToken), JSON.stringify(adminSession), APP.SESSION_TTL_SECONDS);
  CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
  addLog_(switchedUser, 'END_SWITCH_ACCESS', 'Users', switchedUser.userId, {
    returnedToAdminUserId: admin.userId,
    returnedToAdminUsername: admin.username
  });
  return { token: adminToken, expiresIn: APP.SESSION_TTL_SECONDS, user: publicUser_(admin) };
}

function hashPassword_(password, saltHex, iterations) {
  const passwordBytes = Utilities.newBlob(String(password), 'text/plain').getBytes();
  const saltBytes = hexToBytes_(saltHex);
  const blockBytes = saltBytes.concat([0, 0, 0, 1]);
  let u = Utilities.computeHmacSha256Signature(blockBytes, passwordBytes);
  const derived = u.slice();
  for (let round = 1; round < iterations; round += 1) {
    u = Utilities.computeHmacSha256Signature(u, passwordBytes);
    for (let index = 0; index < derived.length; index += 1) {
      derived[index] = derived[index] ^ u[index];
    }
  }
  return Utilities.base64Encode(derived);
}

function verifyPassword_(password, user) {
  const algorithmParts = String(user.passwordAlgorithm || '').split('$');
  if (algorithmParts.length !== 3) return false;
  const algorithm = algorithmParts[0];
  const iterations = Number(algorithmParts[1]);
  if (!['PBKDF2-HMAC-SHA256', 'SCRAM-PBKDF2-HMAC-SHA256'].includes(algorithm) ||
      !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) return false;

  const saltedPassword = hashPassword_(password, String(user.passwordSalt || ''), iterations);
  if (algorithm === 'PBKDF2-HMAC-SHA256') {
    return constantTimeEquals_(saltedPassword, String(user.passwordHash || ''));
  }
  return constantTimeEquals_(createStoredPasswordKey_(saltedPassword), String(user.passwordHash || ''));
}

function createStoredPasswordKey_(saltedPasswordBase64) {
  const saltedPasswordBytes = Utilities.base64Decode(String(saltedPasswordBase64));
  const clientKey = Utilities.computeHmacSha256Signature(
    Utilities.newBlob('Client Key', 'text/plain').getBytes(),
    saltedPasswordBytes
  );
  const storedKey = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clientKey);
  return Utilities.base64Encode(storedKey);
}
function createPasswordCredentials_(password) {
  validatePassword_(password);
  const saltHex = randomHex_(16);
  const iterations = getPasswordIterations_();
  const saltedPassword = hashPassword_(password, saltHex, iterations);
  return {
    passwordSalt: saltHex,
    passwordHash: createStoredPasswordKey_(saltedPassword),
    passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32'
  };
}
function validatePassword_(password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    throw apiError_('VALIDATION_ERROR', 'Password harus memiliki 10 sampai 128 karakter.');
  }
}

function getPasswordIterations_() {
  return APP.DEFAULT_PASSWORD_ITERATIONS;
}

function constantTimeEquals_(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/* -------------------------------------------------------------------------- */
/* Setup spreadsheet, skema, dan pembacaan batch                              */
/* -------------------------------------------------------------------------- */

function setupApp() {
  const spreadsheet = getSpreadsheet_();
  ensureSheets_();
  ensureDefaultSettings_();
  console.log('Setup selesai untuk spreadsheet: ' + spreadsheet.getName());
  return { spreadsheetName: spreadsheet.getName(), sheets: Object.keys(SCHEMAS) };
}

function getSpreadsheet_() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (!active) {
      throw new Error('Script Property SPREADSHEET_ID belum diisi dan tidak ada spreadsheet aktif.');
    }
    spreadsheetId = active.getId();
    properties.setProperty('SPREADSHEET_ID', spreadsheetId);
  }
  return SpreadsheetApp.openById(spreadsheetId);
}

function ensureSheets_() {
  const spreadsheet = getSpreadsheet_();
  Object.keys(SCHEMAS).forEach(function (sheetName) {
    let sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) sheet = spreadsheet.insertSheet(sheetName);
    const expected = SCHEMAS[sheetName];
    const lastColumn = sheet.getLastColumn();
    if (sheet.getLastRow() === 0 || lastColumn === 0) {
      sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
      sheet.setFrozenRows(1);
      return;
    }
    const actual = sheet.getRange(1, 1, 1, Math.max(lastColumn, expected.length)).getValues()[0]
      .slice(0, expected.length).map(String);
    if (actual.join('|') !== expected.join('|')) {
      throw new Error('Header sheet ' + sheetName + ' tidak sesuai skema. Jangan mengubah urutan kolom secara manual.');
    }
    sheet.setFrozenRows(1);
  });
}

function ensureDefaultSettings_() {
  const defaults = {
    activeAcademicYear: { value: '2026/2027', type: 'STRING' },
    activeSemester: { value: 'GANJIL', type: 'STRING' },
    academicYears: { value: ['2026/2027'], type: 'JSON' },
    schoolName: { value: 'SMK Tutwuri Handayani', type: 'STRING' },
    schoolAddress: { value: '', type: 'STRING' },
    principalName: { value: '', type: 'STRING' },
    principalNip: { value: '', type: 'STRING' },
    schoolLogoUrl: { value: '', type: 'STRING' }
  };
  withWriteLock_(function () {
    Object.keys(defaults).forEach(function (key) {
      if (!findByField_('Pengaturan', 'settingKey', key, false)) {
        putSetting_(key, defaults[key].value, defaults[key].type, 'SYSTEM');
      }
    });
  });
}

function getSheet_(sheetName) {
  if (!SCHEMAS[sheetName]) throw new Error('Nama sheet tidak terdaftar: ' + sheetName);
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet ' + sheetName + ' belum dibuat. Jalankan setupApp().');
  return sheet;
}

/** Satu pembacaan getValues untuk satu sheet, lalu bentuk objek di memori. */
function getRows_(sheetName) {
  const sheet = getSheet_(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, SCHEMAS[sheetName].length).getValues();
  const headers = SCHEMAS[sheetName];
  return values.map(function (row, index) {
    const record = { _rowNumber: index + 2 };
    headers.forEach(function (header, column) {
      record[header] = normalizeCell_(row[column]);
    });
    return record;
  }).filter(function (record) {
    return Boolean(record[PRIMARY_KEYS[sheetName]]);
  });
}

function getReferenceRows_(sheetName) {
  if (REFERENCE_SHEETS.indexOf(sheetName) === -1) return getRows_(sheetName);
  const cache = CacheService.getScriptCache();
  const key = 'ref:' + sheetName;
  const cached = cache.get(key);
  if (cached) {
    try { return JSON.parse(cached); } catch (error) { cache.remove(key); }
  }
  const rows = getRows_(sheetName);
  cache.put(key, JSON.stringify(rows), APP.REFERENCE_CACHE_SECONDS);
  return rows;
}

function invalidateReferenceCache_(sheetName) {
  const cache = CacheService.getScriptCache();
  cache.remove('ref:' + sheetName);
  if (sheetName === 'Users') cache.remove('users:rows:v1');
}

function findByField_(sheetName, fieldName, value, useCache) {
  // Cache akun singkat agar setiap request tidak membaca ulang seluruh sheet Users.
  const rows = sheetName === 'Users'
    ? getCachedUserRows_()
    : (useCache ? getReferenceRows_(sheetName) : getRows_(sheetName));
  const target = String(value);
  return rows.find(function (row) { return String(row[fieldName]) === target; }) || null;
}

function getCachedUserRows_() {
  const cache = CacheService.getScriptCache();
  const key = 'users:rows:v1';
  const cached = cache.get(key);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (error) {
      cache.remove(key);
    }
  }

  const rows = getRows_('Users');
  // CacheService memiliki batas ukuran per item; kegagalan cache tidak boleh menggagalkan login.
  try {
    cache.put(key, JSON.stringify(rows), APP.USER_CACHE_SECONDS);
  } catch (error) {
    console.warn('Cache akun tidak dapat disimpan; menggunakan data langsung dari sheet Users.');
  }
  return rows;
}

function findById_(sheetName, id) {
  return findByField_(sheetName, PRIMARY_KEYS[sheetName], id, false);
}

function normalizeCell_(value) {
  if (value instanceof Date) return value.toISOString();
  return value;
}

function recordValues_(sheetName, record) {
  return SCHEMAS[sheetName].map(function (field) {
    const value = record[field];
    if (value === undefined || value === null) return '';
    return value;
  });
}

function appendRecords_(sheetName, records) {
  if (!records.length) return;
  const sheet = getSheet_(sheetName);
  const startRow = Math.max(sheet.getLastRow(), 1) + 1;
  const rows = records.map(function (record) { return recordValues_(sheetName, record); });
  sheet.getRange(startRow, 1, rows.length, SCHEMAS[sheetName].length).setValues(rows);
  invalidateReferenceCache_(sheetName);
}

function writeRecord_(sheetName, rowNumber, record) {
  getSheet_(sheetName).getRange(rowNumber, 1, 1, SCHEMAS[sheetName].length)
    .setValues([recordValues_(sheetName, record)]);
  invalidateReferenceCache_(sheetName);
}

function withWriteLock_(callback) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw apiError_('BUSY', 'Server sedang memproses perubahan lain. Coba kembali.');
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function nowIso_() {
  return new Date().toISOString();
}

function makeId_() {
  return Utilities.getUuid();
}

function randomToken_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function randomHex_(byteCount) {
  const compact = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
  return compact.slice(0, byteCount * 2);
}

function hexToBytes_(hex) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) throw new Error('Format salt tidak valid.');
  const bytes = [];
  for (let index = 0; index < hex.length; index += 2) bytes.push(parseInt(hex.slice(index, index + 2), 16));
  return bytes;
}

function sha256Base64_(value) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(digest).replace(/=+$/g, '');
}

function toBoolean_(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
}

function parseJsonArray_(value) {
  try {
    const result = JSON.parse(String(value || '[]'));
    return Array.isArray(result) ? result : [];
  } catch (error) {
    return [];
  }
}

function parseJsonValue_(value) {
  try { return JSON.parse(String(value)); } catch (error) { return value; }
}

function asFiniteNumber_(value, label, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw apiError_('VALIDATION_ERROR', label + ' harus berupa angka ' + min + ' sampai ' + max + '.');
  }
  return number;
}

function requiredString_(value, label, maxLength) {
  const text = String(value === undefined || value === null ? '' : value).trim();
  if (!text) throw apiError_('VALIDATION_ERROR', label + ' wajib diisi.');
  if (text.length > maxLength) throw apiError_('VALIDATION_ERROR', label + ' maksimal ' + maxLength + ' karakter.');
  return text;
}

function addLog_(user, action, entity, entityId, details) {
  const actorUserId = user ? (user._actingAdminUserId || user.userId) : 'SYSTEM';
  const auditDetails = Object.assign({}, details || {});
  if (user && user._isSwitchedAccess) {
    auditDetails.accessMode = 'ADMIN_SWITCH_ACCESS';
    auditDetails.accessedAsUserId = user.userId;
    auditDetails.accessedAsUsername = user.username;
  }
  appendRecords_('Log', [{
    logId: makeId_(), actorUserId: actorUserId, action: action,
    entity: entity || '', entityId: entityId || '', detailsJson: JSON.stringify(auditDetails), createdAt: nowIso_()
  }]);
}

/* -------------------------------------------------------------------------- */
/* Pengaturan sekolah dan tahun ajaran                                         */
/* -------------------------------------------------------------------------- */

function getSettingsObject_() {
  const rows = getReferenceRows_('Pengaturan');
  const settings = {};
  rows.forEach(function (row) { settings[row.settingKey] = parseJsonValue_(row.settingValue); });
  return settings;
}

function putSetting_(key, value, type, userId) {
  const current = findByField_('Pengaturan', 'settingKey', key, false);
  const record = {
    settingKey: key, settingValue: JSON.stringify(value), settingType: type || typeof value,
    updatedAt: nowIso_(), updatedBy: userId || 'SYSTEM'
  };
  if (current) writeRecord_('Pengaturan', current._rowNumber, record);
  else appendRecords_('Pengaturan', [record]);
  invalidateReferenceCache_('Pengaturan');
}

function updateSchoolSettings_(data, user) {
  const allowed = ['schoolName', 'schoolAddress', 'principalName', 'principalNip', 'schoolLogoUrl', 'academicYears', 'activeAcademicYear', 'activeSemester'];
  const updates = data.settings || {};
  const keys = Object.keys(updates);
  if (!keys.length || keys.some(function (key) { return allowed.indexOf(key) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Pengaturan yang dikirim tidak valid.');
  }
  return withWriteLock_(function () {
    keys.forEach(function (key) {
      let value = updates[key];
      if (key === 'activeSemester' && APP.SEMESTERS.indexOf(String(value)) === -1) {
        throw apiError_('VALIDATION_ERROR', 'Semester aktif harus GANJIL atau GENAP.');
      }
      if (key === 'activeAcademicYear') {
        value = requiredString_(value, 'Tahun ajaran aktif', 20);
        const settingsNow = getSettingsObject_();
        const yearsNow = Array.isArray(settingsNow.academicYears) ? settingsNow.academicYears.slice() : [];
        if (yearsNow.indexOf(value) === -1) yearsNow.push(value);
        putSetting_('academicYears', yearsNow, 'JSON', user.userId);
      }
      if (key === 'academicYears') {
        if (!Array.isArray(value) || value.length < 1 || value.length > 20) throw apiError_('VALIDATION_ERROR', 'Daftar tahun ajaran harus berisi 1 sampai 20 item.');
        value = Array.from(new Set(value.map(function (year) { return requiredString_(year, 'Tahun ajaran', 20); })));
        const currentActive = String(getSettingsObject_().activeAcademicYear || '');
        if (currentActive && value.indexOf(currentActive) === -1) value.push(currentActive);
      }
      if (key === 'schoolName') value = requiredString_(value, 'Nama sekolah', 150);
      if (typeof value === 'string' && value.length > 500) throw apiError_('VALIDATION_ERROR', 'Nilai pengaturan terlalu panjang.');
      putSetting_(key, value, typeof value === 'string' ? 'STRING' : 'JSON', user.userId);
    });
    addLog_(user, 'UPDATE_SETTINGS', 'Pengaturan', '', { keys: keys });
    return { settings: getSettingsObject_() };
  });
}

function getActiveTerm_(data) {
  const settings = getSettingsObject_();
  const academicYear = requiredString_(data.academicYear || settings.activeAcademicYear, 'Tahun ajaran', 20);
  const semester = String(data.semester || settings.activeSemester || '').toUpperCase();
  if (APP.SEMESTERS.indexOf(semester) === -1) throw apiError_('VALIDATION_ERROR', 'Semester harus GANJIL atau GENAP.');
  return { academicYear: academicYear, semester: semester };
}

function semesterLockKey_(academicYear, semester) {
  return 'lock:' + academicYear + ':' + semester;
}

function isSemesterLocked_(academicYear, semester) {
  const row = findByField_('Pengaturan', 'settingKey', semesterLockKey_(academicYear, semester), true);
  return row ? toBoolean_(parseJsonValue_(row.settingValue)) : false;
}

function assertSemesterOpen_(academicYear, semester) {
  if (isSemesterLocked_(academicYear, semester)) {
    throw apiError_('SEMESTER_LOCKED', 'Input nilai untuk semester ini sedang dikunci oleh admin.');
  }
}

function setSemesterLock_(data, user) {
  const term = getActiveTerm_(data);
  if (typeof data.locked !== 'boolean') throw apiError_('VALIDATION_ERROR', 'Status locked harus true atau false.');
  return withWriteLock_(function () {
    putSetting_(semesterLockKey_(term.academicYear, term.semester), data.locked, 'BOOLEAN', user.userId);
    addLog_(user, data.locked ? 'LOCK_SEMESTER' : 'UNLOCK_SEMESTER', 'Pengaturan', semesterLockKey_(term.academicYear, term.semester), term);
    return { academicYear: term.academicYear, semester: term.semester, locked: data.locked };
  });
}

/* -------------------------------------------------------------------------- */
/* Administrasi pengguna                                                       */
/* -------------------------------------------------------------------------- */

function listUsers_() {
  return { users: getRows_('Users').map(publicUser_) };
}

function normalizeRoles_(roles) {
  if (!Array.isArray(roles) || !roles.length) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu role.');
  const unique = Array.from(new Set(roles.map(function (role) { return String(role).toUpperCase(); })));
  if (unique.some(function (role) { return APP.ROLES.indexOf(role) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Role pengguna tidak dikenal.');
  }
  return unique;
}

function createUser_(data, actor) {
  const username = requiredString_(data.username, 'Username', 60).toLowerCase();
  const fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
  const roles = normalizeRoles_(data.roles);
  const password = String(data.password || '');
  const credentials = createPasswordCredentials_(password);
  return withWriteLock_(function () {
    if (findByField_('Users', 'username', username, false)) throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
      isActive: true, mustChangePassword: toBoolean_(data.mustChangePassword), createdAt: now, updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(actor, 'CREATE', 'Users', record.userId, { username: username, roles: roles });
    return { user: publicUser_(record) };
  });
}

function updateUser_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current);
    if (data.username !== undefined) next.username = requiredString_(data.username, 'Username', 60).toLowerCase();
    if (data.fullName !== undefined) next.fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
    if (data.roles !== undefined) next.roles = JSON.stringify(normalizeRoles_(data.roles));
    if (data.isActive !== undefined) next.isActive = data.isActive === true || String(data.isActive).toLowerCase() === 'true';
    const currentRoles = parseJsonArray_(current.roles);
    const nextRoles = parseJsonArray_(next.roles);
    if (currentRoles.indexOf('ADMIN') !== -1 && (!toBoolean_(next.isActive) || nextRoles.indexOf('ADMIN') === -1)) {
      const activeAdminCount = getRows_('Users').filter(function (row) { return toBoolean_(row.isActive) && parseJsonArray_(row.roles).indexOf('ADMIN') !== -1; }).length;
      if (activeAdminCount <= 1) throw apiError_('CONFLICT', 'Tidak dapat menonaktifkan atau menghapus role ADMIN terakhir.');
    }
    if (next.username !== current.username && findByField_('Users', 'username', next.username, false)) {
      throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    }
    next.updatedAt = nowIso_();
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'UPDATE', 'Users', userId, { fields: ['username', 'fullName', 'roles', 'isActive'].filter(function (field) { return data[field] !== undefined; }) });
    return { user: publicUser_(next) };
  });
}

function resetUserPassword_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  const temporaryPassword = randomToken_().slice(0, 18) + 'aA7!';
  const credentials = createPasswordCredentials_(temporaryPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: true, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'RESET_PASSWORD', 'Users', userId, {});
    return { userId: userId, temporaryPassword: temporaryPassword, mustChangePassword: true };
  });
}

/* -------------------------------------------------------------------------- */
/* CRUD master data khusus admin                                               */
/* -------------------------------------------------------------------------- */

function assertAdminEntity_(entity) {
  if (ADMIN_CRUD_ENTITIES.indexOf(entity) === -1) throw apiError_('BAD_REQUEST', 'Entitas tidak tersedia pada CRUD admin.');
}

function adminListEntity_(data) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const rows = getRows_(entity).map(function (row) { delete row._rowNumber; return row; });
  return { entity: entity, primaryKey: PRIMARY_KEYS[entity], records: rows };
}

function adminCreateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const input = data.record || {};
  return withWriteLock_(function () {
    const now = nowIso_();
    const record = Object.assign({}, input);
    const pk = PRIMARY_KEYS[entity];
    record[pk] = makeId_();
    if (SCHEMAS[entity].indexOf('createdAt') !== -1) record.createdAt = now;
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) record.updatedAt = now;
    normalizeEntityDefaults_(entity, record);
    validateEntityRecord_(entity, record, null);
    assertUniqueEntity_(entity, record, null);
    appendRecords_(entity, [record]);
    addLog_(user, 'CREATE', entity, record[pk], {});
    delete record._rowNumber;
    return { entity: entity, record: record };
  });
}

function adminUpdateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  const changes = data.record || {};
  const pk = PRIMARY_KEYS[entity];
  const writableFields = SCHEMAS[entity].filter(function (field) {
    return field !== pk && field !== 'createdAt' && field !== 'createdBy';
  });
  Object.keys(changes).forEach(function (field) {
    if (writableFields.indexOf(field) === -1) throw apiError_('VALIDATION_ERROR', 'Kolom ' + field + ' tidak boleh diubah.');
  });
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    const next = Object.assign({}, current, changes);
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) next.updatedAt = nowIso_();
    normalizeEntityDefaults_(entity, next);
    validateEntityRecord_(entity, next, id);
    assertUniqueEntity_(entity, next, id);
    writeRecord_(entity, current._rowNumber, next);
    addLog_(user, 'UPDATE', entity, id, { fields: Object.keys(changes) });
    delete next._rowNumber;
    return { entity: entity, record: next };
  });
}

function adminDeleteEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    assertCanDeleteEntity_(entity, id);
    getSheet_(entity).deleteRow(current._rowNumber);
    invalidateReferenceCache_(entity);
    addLog_(user, 'DELETE', entity, id, {});
    return { deleted: true, entity: entity, id: id };
  });
}

function normalizeEntityDefaults_(entity, record) {
  if (entity === 'Jurusan') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Kelas') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Siswa') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Mapel') {
    record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
    record.formativeWeight = record.formativeWeight === undefined || record.formativeWeight === '' ? 40 : Number(record.formativeWeight);
    record.summativeWeight = record.summativeWeight === undefined || record.summativeWeight === '' ? 60 : Number(record.summativeWeight);
  }
  if (entity === 'Pengampu') record.semester = String(record.semester || '').toUpperCase();
  if (entity === 'TemplateCP') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
}

function validateEntityRecord_(entity, record, existingId) {
  if (entity === 'Jurusan') {
    requiredString_(record.code, 'Kode jurusan', 20);
    requiredString_(record.name, 'Nama jurusan', 100);
  } else if (entity === 'Kelas') {
    requiredString_(record.className, 'Nama kelas', 80);
    if (!findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan kelas tidak ditemukan.');
    if (['X', 'XI', 'XII'].indexOf(String(record.tingkat)) === -1) throw apiError_('VALIDATION_ERROR', 'Tingkat kelas harus X, XI, atau XII.');
    requiredString_(record.academicYear, 'Tahun ajaran kelas', 20);
    if (record.homeroomTeacherId && !userHasRole_(record.homeroomTeacherId, 'WALI_KELAS')) {
      throw apiError_('VALIDATION_ERROR', 'Wali kelas harus merupakan pengguna dengan role WALI_KELAS.');
    }
  } else if (entity === 'Siswa') {
    requiredString_(record.nis, 'NIS', 30);
    requiredString_(record.fullName, 'Nama siswa', 150);
    if (['L', 'P'].indexOf(String(record.gender || '').toUpperCase()) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis kelamin harus L atau P.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas siswa tidak ditemukan.');
  } else if (entity === 'Mapel') {
    requiredString_(record.code, 'Kode mapel', 30);
    requiredString_(record.subjectName, 'Nama mapel', 150);
    if (APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1) throw apiError_('VALIDATION_ERROR', 'Kelompok mapel tidak valid.');
    const formative = asFiniteNumber_(record.formativeWeight, 'Bobot formatif', 0, 100);
    const summative = asFiniteNumber_(record.summativeWeight, 'Bobot sumatif', 0, 100);
    if (Math.abs(formative + summative - 100) > 0.001) throw apiError_('VALIDATION_ERROR', 'Bobot formatif dan sumatif harus berjumlah 100%.');
    if (record.jurusanId && !findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan mapel tidak ditemukan.');
  } else if (entity === 'Pengampu') {
    if (!userHasRole_(record.teacherId, 'GURU_MAPEL')) throw apiError_('VALIDATION_ERROR', 'Guru pengampu harus memiliki role GURU_MAPEL.');
    if (!findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mata pelajaran tidak ditemukan.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas tidak ditemukan.');
    requiredString_(record.academicYear, 'Tahun ajaran pengampu', 20);
    if (APP.SEMESTERS.indexOf(String(record.semester)) === -1) throw apiError_('VALIDATION_ERROR', 'Semester pengampu tidak valid.');
  } else if (entity === 'TemplateCP') {
    if (record.subjectId && !findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mapel pada template tidak ditemukan.');
    const min = asFiniteNumber_(record.minScore, 'Nilai minimum', 0, 100);
    const max = asFiniteNumber_(record.maxScore, 'Nilai maksimum', 0, 100);
    if (min > max) throw apiError_('VALIDATION_ERROR', 'Nilai minimum tidak boleh lebih besar dari maksimum.');
    requiredString_(record.description, 'Deskripsi capaian', 1000);
    if (!record.subjectId && APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1 && record.subjectGroup !== 'ALL') {
      throw apiError_('VALIDATION_ERROR', 'Template umum harus menggunakan ALL atau kelompok mapel yang valid.');
    }
  }
}

function assertUniqueEntity_(entity, record, existingId) {
  const fields = entity === 'Jurusan' ? ['code'] :
    entity === 'Mapel' ? ['code'] : entity === 'Siswa' ? ['nis'] : [];
  fields.forEach(function (field) {
    const duplicate = getRows_(entity).find(function (row) {
      return String(row[field]).toLowerCase() === String(record[field]).toLowerCase() &&
        String(row[PRIMARY_KEYS[entity]]) !== String(existingId || '');
    });
    if (duplicate) throw apiError_('DUPLICATE', field + ' sudah digunakan.');
  });
  if (entity === 'Pengampu') {
    const duplicateAssignment = getRows_('Pengampu').find(function (row) {
      return String(row.subjectId) === String(record.subjectId) && String(row.classId) === String(record.classId) &&
        String(row.academicYear) === String(record.academicYear) && String(row.semester) === String(record.semester) &&
        String(row.assignmentId) !== String(existingId || '');
    });
    if (duplicateAssignment) throw apiError_('DUPLICATE', 'Penugasan guru, mapel, kelas, tahun ajaran, dan semester sudah ada.');
  }
}

function assertCanDeleteEntity_(entity, id) {
  const references = {
    Jurusan: [['Kelas', 'jurusanId'], ['Mapel', 'jurusanId']],
    Kelas: [['Siswa', 'classId'], ['Pengampu', 'classId'], ['Absensi', 'classId'], ['Ekskul', 'classId'], ['P5', 'classId'], ['CatatanWali', 'classId']],
    Siswa: [['Nilai', 'studentId'], ['Absensi', 'studentId'], ['Ekskul', 'studentId'], ['P5', 'studentId'], ['CatatanWali', 'studentId']],
    Mapel: [['Pengampu', 'subjectId'], ['Nilai', 'subjectId'], ['TemplateCP', 'subjectId']]
  }[entity] || [];
  references.forEach(function (reference) {
    const inUse = getRows_(reference[0]).some(function (row) { return String(row[reference[1]]) === String(id); });
    if (inUse) throw apiError_('CONFLICT', 'Data masih digunakan pada sheet ' + reference[0] + '.');
  });
}

function userHasRole_(userId, role) {
  const user = findById_('Users', userId);
  return Boolean(user && toBoolean_(user.isActive) && parseJsonArray_(user.roles).indexOf(role) !== -1);
}

/* -------------------------------------------------------------------------- */
/* Impor siswa batch                                                           */
/* -------------------------------------------------------------------------- */

function importStudents_(data, actor) {
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 1000) {
    throw apiError_('VALIDATION_ERROR', 'rows harus berisi 1 sampai 1000 data siswa.');
  }
  return withWriteLock_(function () {
    const now = nowIso_();
    const seenNis = {};
    const records = data.rows.map(function (row, index) {
      const classId = row.classId || data.classId;
      const record = {
        studentId: makeId_(), nis: requiredString_(row.nis, 'NIS baris ' + (index + 1), 30),
        nisn: String(row.nisn || ''), fullName: requiredString_(row.fullName, 'Nama siswa baris ' + (index + 1), 150),
        gender: String(row.gender || '').toUpperCase(), birthPlace: String(row.birthPlace || ''),
        birthDate: String(row.birthDate || ''), address: String(row.address || ''), classId: classId,
        enrollmentYear: String(row.enrollmentYear || ''), isActive: true, createdAt: now, updatedAt: now
      };
      validateEntityRecord_('Siswa', record, null);
      const nisKey = record.nis.toLowerCase();
      if (seenNis[nisKey] || findByField_('Siswa', 'nis', record.nis, false)) {
        throw apiError_('DUPLICATE', 'NIS duplikat ditemukan pada impor: ' + record.nis);
      }
      seenNis[nisKey] = true;
      return record;
    });
    appendRecords_('Siswa', records);
    addLog_(actor, 'IMPORT_CSV', 'Siswa', '', { count: records.length });
    return { imported: records.length };
  });
}

/* -------------------------------------------------------------------------- */
/* Guru mata pelajaran: penugasan, nilai, deskripsi, finalisasi                 */
/* -------------------------------------------------------------------------- */

function getTeacherAssignments_(data, user) {
  const term = getActiveTerm_(data);
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), assignments: enrichAssignments_(assignments) };
}

function enrichAssignments_(assignments) {
  return assignments.map(function (assignment) {
    const classRecord = findByIdCached_('Kelas', assignment.classId);
    const subject = findByIdCached_('Mapel', assignment.subjectId);
    return {
      assignmentId: assignment.assignmentId,
      class: classRecord ? { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat } : null,
      subject: subject ? { subjectId: subject.subjectId, subjectName: subject.subjectName, subjectGroup: subject.subjectGroup, formativeWeight: Number(subject.formativeWeight), summativeWeight: Number(subject.summativeWeight) } : null,
      academicYear: assignment.academicYear,
      semester: assignment.semester
    };
  });
}

function findByIdCached_(sheetName, id) {
  return getReferenceRows_(sheetName).find(function (row) { return String(row[PRIMARY_KEYS[sheetName]]) === String(id); }) || null;
}

function requireTeacherAssignment_(user, classId, subjectId, term) {
  const assignment = getReferenceRows_('Pengampu').find(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.classId) === String(classId) &&
      String(row.subjectId) === String(subjectId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  if (!assignment) throw apiError_('FORBIDDEN', 'Guru tidak ditugaskan pada mapel, kelas, atau semester tersebut.');
  return assignment;
}

function getTeacherGradeList_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  requireTeacherAssignment_(user, classId, subjectId, term);
  const classRecord = findById_('Kelas', classId);
  const subject = findById_('Mapel', subjectId);
  const students = getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); });
  const gradeMap = {};
  getRows_('Nilai').filter(function (row) {
    return String(row.classId) === classId && String(row.subjectId) === subjectId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }).forEach(function (grade) { gradeMap[String(grade.studentId)] = publicGrade_(grade); });
  return {
    term: term, locked: isSemesterLocked_(term.academicYear, term.semester),
    class: classRecord, subject: subject,
    students: students.map(function (student) { return { student: student, grade: gradeMap[String(student.studentId)] || null }; })
  };
}

function publicGrade_(grade) {
  const copy = Object.assign({}, grade);
  copy.formativeScores = parseJsonArray_(grade.formativeScores);
  copy.summativeScores = parseJsonArray_(grade.summativeScores);
  delete copy._rowNumber;  return copy;
}

function averageScores_(scores, label) {
  if (!Array.isArray(scores) || scores.length > 50) throw apiError_('VALIDATION_ERROR', label + ' harus berupa daftar maksimal 50 nilai.');
  if (scores.length === 0) return null;
  const values = scores.map(function (score) { return asFiniteNumber_(score, label, 0, 100); });
  return roundNumber_(values.reduce(function (sum, value) { return sum + value; }, 0) / values.length, 2);
}

function roundNumber_(value, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function calculateFinalScore_(formativeAverage, summativeAverage, subject) {
  if (formativeAverage === null || summativeAverage === null) return null;
  const formativeWeight = Number(subject.formativeWeight);
  const summativeWeight = Number(subject.summativeWeight);
  if (!Number.isFinite(formativeWeight) || !Number.isFinite(summativeWeight) || Math.abs(formativeWeight + summativeWeight - 100) > 0.001) {
    throw apiError_('CONFIGURATION_ERROR', 'Bobot nilai mapel harus berjumlah 100%.');
  }
  return roundNumber_((formativeAverage * formativeWeight / 100) + (summativeAverage * summativeWeight / 100), 2);
}

function createAchievementDescription_(score, subject) {
  if (score === null || score === undefined) return '';
  const templates = getReferenceRows_('TemplateCP').filter(function (template) {
    if (!toBoolean_(template.isActive)) return false;
    const matchesSubject = template.subjectId && String(template.subjectId) === String(subject.subjectId);
    const matchesGroup = !template.subjectId && (template.subjectGroup === 'ALL' || template.subjectGroup === subject.subjectGroup);
    return (matchesSubject || matchesGroup) && Number(score) >= Number(template.minScore) && Number(score) <= Number(template.maxScore);
  });
  templates.sort(function (left, right) {
    const leftSpecific = left.subjectId ? 1 : 0;
    const rightSpecific = right.subjectId ? 1 : 0;
    return rightSpecific - leftSpecific;
  });
  if (!templates.length) return 'Capaian pembelajaran pada ' + subject.subjectName + ' memperoleh nilai ' + score + '.';
  return String(templates[0].description)
    .replace(/\{subjectName\}/g, String(subject.subjectName))
    .replace(/\{score\}/g, String(score));
}

function saveTeacherGrade_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mapel', 100);
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const formativeScores = data.formativeScores || [];
  const summativeScores = data.summativeScores || [];
  const descriptionSource = String(data.descriptionSource || 'AUTO').toUpperCase();
  if (['AUTO', 'MANUAL'].indexOf(descriptionSource) === -1) throw apiError_('VALIDATION_ERROR', 'Sumber deskripsi harus AUTO atau MANUAL.');
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, classId, subjectId, term);
    const student = findById_('Siswa', studentId);
    if (!student || String(student.classId) !== classId || !toBoolean_(student.isActive)) {
      throw apiError_('FORBIDDEN', 'Siswa tidak terdaftar aktif pada kelas yang ditugaskan.');
    }
    const subject = findById_('Mapel', subjectId);
    if (!subject || !toBoolean_(subject.isActive)) throw apiError_('NOT_FOUND', 'Mata pelajaran tidak ditemukan atau tidak aktif.');
    const current = getRows_('Nilai').find(function (row) {
      return String(row.studentId) === studentId && String(row.subjectId) === subjectId && String(row.classId) === classId &&
        String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
    });
    if (current && current.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi dan tidak dapat diubah.');
    if (current && String(current.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Draft nilai ini dibuat oleh guru lain.');

    const formativeAverage = averageScores_(formativeScores, 'Nilai formatif');
    const summativeAverage = averageScores_(summativeScores, 'Nilai sumatif');
    const finalScore = calculateFinalScore_(formativeAverage, summativeAverage, subject);
    const description = descriptionSource === 'MANUAL'
      ? requiredString_(data.achievementDescription, 'Deskripsi capaian', 1000)
      : createAchievementDescription_(finalScore, subject);
    const now = nowIso_();
    const record = {
      gradeId: current ? current.gradeId : makeId_(), studentId: studentId, subjectId: subjectId,
      classId: classId, teacherId: user.userId, academicYear: term.academicYear, semester: term.semester,
      formativeScores: JSON.stringify(formativeScores), summativeScores: JSON.stringify(summativeScores),
      formativeAverage: formativeAverage === null ? '' : formativeAverage,
      summativeAverage: summativeAverage === null ? '' : summativeAverage,
      finalScore: finalScore === null ? '' : finalScore,
      achievementDescription: description, descriptionSource: descriptionSource,
      status: 'DRAFT', finalizedAt: '', finalizedBy: '',
      createdAt: current ? current.createdAt : now, updatedAt: now, updatedBy: user.userId
    };
    if (current) writeRecord_('Nilai', current._rowNumber, record);
    else appendRecords_('Nilai', [record]);
    addLog_(user, current ? 'UPDATE_GRADE_DRAFT' : 'CREATE_GRADE_DRAFT', 'Nilai', record.gradeId, { studentId: studentId, subjectId: subjectId, classId: classId });
    delete record._rowNumber;
    record.formativeScores = formativeScores;
    record.summativeScores = summativeScores;
    return { grade: record };
  });
}

function finalizeTeacherGrade_(data, user) {
  const gradeId = requiredString_(data.gradeId, 'ID nilai', 100);
  return withWriteLock_(function () {
    const grade = findById_('Nilai', gradeId);
    if (!grade) throw apiError_('NOT_FOUND', 'Draft nilai tidak ditemukan.');
    const term = { academicYear: String(grade.academicYear), semester: String(grade.semester) };
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, grade.classId, grade.subjectId, term);
    if (String(grade.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Hanya guru pembuat draft yang dapat melakukan finalisasi.');
    if (grade.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi.');
    if (grade.finalScore === '' || grade.finalScore === null || grade.finalScore === undefined) {
      throw apiError_('VALIDATION_ERROR', 'Nilai formatif dan sumatif harus terisi sebelum finalisasi.');
    }
    const next = Object.assign({}, grade, { status: 'FINAL', finalizedAt: nowIso_(), finalizedBy: user.userId, updatedAt: nowIso_(), updatedBy: user.userId });
    writeRecord_('Nilai', grade._rowNumber, next);
    addLog_(user, 'FINALIZE_GRADE', 'Nilai', gradeId, { studentId: grade.studentId, subjectId: grade.subjectId });
    return { grade: publicGrade_(next) };
  });
}

/* -------------------------------------------------------------------------- */
/* Wali kelas: daftar kelas, kelengkapan, absensi, ekskul, P5, catatan, rapor   */
/* -------------------------------------------------------------------------- */

function getHomeroomClassRecords_(user) {
  return getReferenceRows_('Kelas').filter(function (row) {
    return String(row.homeroomTeacherId) === String(user.userId) && toBoolean_(row.isActive);
  });
}

function getHomeroomClasses_(user) {
  const classes = getHomeroomClassRecords_(user).map(function (classRecord) {
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat,
      academicYear: classRecord.academicYear, jurusan: major ? major.name : '' };
  });
  return { classes: classes };
}

function requireHomeroomStudent_(user, studentId, classId) {
  const classRecord = getHomeroomClassRecords_(user).find(function (row) { return String(row.classId) === String(classId); });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Wali kelas tidak ditetapkan pada kelas ini.');
  const student = findById_('Siswa', studentId);
  if (!student || String(student.classId) !== String(classId)) throw apiError_('FORBIDDEN', 'Siswa tidak berada di kelas wali tersebut.');
  return { student: student, classRecord: classRecord };
}

function getHomeroomStudents_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  if (!getHomeroomClassRecords_(user).some(function (row) { return String(row.classId) === classId; })) {
    throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  }
  return { students: getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); }) };
}

function getGradeCompleteness_(data, homeroomUser) {
  const term = getActiveTerm_(data);
  const allowedClasses = homeroomUser ? getHomeroomClassRecords_(homeroomUser) : getReferenceRows_('Kelas').filter(function (row) { return toBoolean_(row.isActive); });
  const classIds = allowedClasses.map(function (row) { return String(row.classId); });
  const students = getRows_('Siswa').filter(function (row) { return classIds.indexOf(String(row.classId)) !== -1 && toBoolean_(row.isActive); });
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return classIds.indexOf(String(row.classId)) !== -1 && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const gradeByKey = {};
  grades.forEach(function (grade) {
    gradeByKey[[grade.classId, grade.studentId, grade.subjectId].join('|')] = grade;
  });
  const result = allowedClasses.map(function (classRecord) {
    const classStudents = students.filter(function (student) { return String(student.classId) === String(classRecord.classId); });
    const classAssignments = assignments.filter(function (assignment) { return String(assignment.classId) === String(classRecord.classId); });
    let expected = 0;
    let finalized = 0;
    let drafts = 0;
    classAssignments.forEach(function (assignment) {
      classStudents.forEach(function (student) {
        expected += 1;
        const grade = gradeByKey[[classRecord.classId, student.studentId, assignment.subjectId].join('|')];
        if (grade && grade.status === 'FINAL') finalized += 1;
        else if (grade && grade.status === 'DRAFT') drafts += 1;
      });
    });
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, jurusan: major ? major.name : '',
      studentCount: classStudents.length, subjectCount: classAssignments.length, expected: expected,
      finalized: finalized, drafts: drafts, missing: expected - finalized - drafts,
      completionPercent: expected ? roundNumber_(finalized * 100 / expected, 1) : 0 };
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), classes: result };
}

function upsertStudentRecord_(sheetName, primaryKey, uniqueFields, record) {
  const existing = getRows_(sheetName).find(function (row) {
    return uniqueFields.every(function (field) { return String(row[field]) === String(record[field]); });
  });
  if (existing) {
    record[primaryKey] = existing[primaryKey];
    record.createdAt = existing.createdAt;
    writeRecord_(sheetName, existing._rowNumber, record);
    return record;
  }
  record[primaryKey] = record[primaryKey] || makeId_();
  appendRecords_(sheetName, [record]);
  return record;
}

function saveAttendance_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    sakitDays: asFiniteNumber_(data.sakitDays, 'Jumlah sakit', 0, 366),
    izinDays: asFiniteNumber_(data.izinDays, 'Jumlah izin', 0, 366),
    alphaDays: asFiniteNumber_(data.alphaDays, 'Jumlah alpa', 0, 366),
    updatedAt: nowIso_(), updatedBy: user.userId
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('Absensi', 'attendanceId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_ATTENDANCE', 'Absensi', saved.attendanceId, { studentId: studentId });
    return { attendance: saved };
  });
}

function saveExtracurricular_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const activityName = requiredString_(data.activityName, 'Nama ekstrakurikuler', 150);
  const now = nowIso_();
  return withWriteLock_(function () {
    let record;
    if (data.extracurricularId) {
      const current = findById_('Ekskul', data.extracurricularId);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data ekstrakurikuler tidak dapat diubah.');
      record = Object.assign({}, current, { activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''), updatedAt: now });
      writeRecord_('Ekskul', current._rowNumber, record);
    } else {
      record = { extracurricularId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
        semester: term.semester, activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''),
        createdAt: now, updatedAt: now, createdBy: user.userId };
      appendRecords_('Ekskul', [record]);
    }
    addLog_(user, 'SAVE_EXTRACURRICULAR', 'Ekskul', record.extracurricularId, { studentId: studentId });
    return { extracurricular: record };
  });
}

function saveP5_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    p5Id: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    theme: requiredString_(data.theme, 'Tema projek', 150), dimension: requiredString_(data.dimension, 'Dimensi', 150),
    achievementLevel: requiredString_(data.achievementLevel, 'Tingkat capaian', 50), description: String(data.description || ''),
    createdAt: nowIso_(), updatedAt: nowIso_(), createdBy: user.userId
  };
  return withWriteLock_(function () {
    if (data.p5Id) {
      const current = findById_('P5', data.p5Id);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data P5 tidak dapat diubah.');
      record.p5Id = current.p5Id;
      record.createdAt = current.createdAt;
      record.createdBy = current.createdBy;
      writeRecord_('P5', current._rowNumber, record);
    } else {
      appendRecords_('P5', [record]);
    }
    addLog_(user, 'SAVE_P5', 'P5', record.p5Id, { studentId: studentId });
    return { p5: record };
  });
}

function saveHomeroomNote_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const note = requiredString_(data.note, 'Catatan wali kelas', 2000);
  const record = {
    noteId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
    semester: term.semester, homeroomTeacherId: user.userId, note: note, createdAt: nowIso_(), updatedAt: nowIso_()
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('CatatanWali', 'noteId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_HOMEROOM_NOTE', 'CatatanWali', saved.noteId, { studentId: studentId });
    return { note: saved };
  });
}

function getStudentReport_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const owned = requireHomeroomStudent_(user, studentId, classId);
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester && row.status === 'FINAL';
  }).map(function (grade) {
    const subject = findByIdCached_('Mapel', grade.subjectId);
    return { grade: publicGrade_(grade), subject: subject };
  }).sort(function (left, right) {
    const groupOrder = APP.SUBJECT_GROUPS;
    const leftGroup = left.subject ? groupOrder.indexOf(left.subject.subjectGroup) : 99;
    const rightGroup = right.subject ? groupOrder.indexOf(right.subject.subjectGroup) : 99;
    if (leftGroup !== rightGroup) return leftGroup - rightGroup;
    return String(left.subject ? left.subject.subjectName : '').localeCompare(String(right.subject ? right.subject.subjectName : ''));
  });
  const attendance = getRows_('Absensi').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || { sakitDays: 0, izinDays: 0, alphaDays: 0 };
  const extracurriculars = getRows_('Ekskul').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const p5Records = getRows_('P5').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const note = getRows_('CatatanWali').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || null;
  const major = findByIdCached_('Jurusan', owned.classRecord.jurusanId);
  const reportSettings = getSettingsObject_();
  return {
    term: term,
    school: {
      schoolName: reportSettings.schoolName || APP.NAME,
      schoolAddress: reportSettings.schoolAddress || '',
      principalName: reportSettings.principalName || '',
      principalNip: reportSettings.principalNip || '',
      schoolLogoUrl: reportSettings.schoolLogoUrl || ''
    },
    student: owned.student,
    class: Object.assign({}, owned.classRecord, { jurusanName: major ? major.name : '' }),
    grades: grades,
    attendance: attendance,
    extracurriculars: extracurriculars,
    p5: p5Records,
    homeroomNote: note ? note.note : '',
    homeroomTeacher: publicUser_(user)
  };
}

/* -------------------------------------------------------------------------- */
/* Seed data dummy                                                             */
/* -------------------------------------------------------------------------- */

/** Jalankan manual sekali. Password awal ditampilkan satu kali lewat dialog spreadsheet dan hasil eksekusi fungsi. */
function seedDummyData() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) throw new Error('Seed dibatalkan: sheet Users sudah berisi akun.');

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now);
    const teacher = createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now);
    const homeroom = createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now);
    appendRecords_('Users', [admin, teacher, homeroom]);

    const majorRpl = { jurusanId: makeId_(), code: 'RPL', name: 'Rekayasa Perangkat Lunak', isActive: true, createdAt: now, updatedAt: now };
    const majorTkr = { jurusanId: makeId_(), code: 'TKR', name: 'Teknik Kendaraan Ringan', isActive: true, createdAt: now, updatedAt: now };
    const majorTpm = { jurusanId: makeId_(), code: 'TPM', name: 'Teknik Pemesinan', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Jurusan', [majorRpl, majorTkr, majorTpm]);

    const classRpl = { classId: makeId_(), className: 'X RPL 1', jurusanId: majorRpl.jurusanId, tingkat: 'X', academicYear: '2026/2027', homeroomTeacherId: homeroom.userId, isActive: true, createdAt: now, updatedAt: now };
    const classTkr = { classId: makeId_(), className: 'XI TKR 1', jurusanId: majorTkr.jurusanId, tingkat: 'XI', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    const classTpm = { classId: makeId_(), className: 'XII TPM 1', jurusanId: majorTpm.jurusanId, tingkat: 'XII', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Kelas', [classRpl, classTkr, classTpm]);

    const students = [
      seedStudent_('DUMMY-001', 'Siswa Contoh Satu', classRpl.classId, now),
      seedStudent_('DUMMY-002', 'Siswa Contoh Dua', classRpl.classId, now),
      seedStudent_('DUMMY-003', 'Siswa Contoh Tiga', classRpl.classId, now),
      seedStudent_('DUMMY-004', 'Siswa Contoh Empat', classTkr.classId, now),
      seedStudent_('DUMMY-005', 'Siswa Contoh Lima', classTpm.classId, now)
    ];
    appendRecords_('Siswa', students);

    const subjectGeneral = { subjectId: makeId_(), code: 'INF-UM', subjectName: 'Informatika', subjectGroup: 'UMUM', jurusanId: '', formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectBase = { subjectId: makeId_(), code: 'DP-RPL', subjectName: 'Dasar Pemrograman', subjectGroup: 'DASAR_PROGRAM_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectFocus = { subjectId: makeId_(), code: 'PW-RPL', subjectName: 'Pemrograman Web', subjectGroup: 'KONSENTRASI_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Mapel', [subjectGeneral, subjectBase, subjectFocus]);

    appendRecords_('Pengampu', [{ assignmentId: makeId_(), teacherId: teacher.userId, subjectId: subjectFocus.subjectId,
      classId: classRpl.classId, academicYear: '2026/2027', semester: 'GANJIL', createdAt: now, createdBy: admin.userId }]);

    const templates = [
      { minScore: 0, maxScore: 59, description: 'Memerlukan pendampingan untuk memahami konsep dasar {subjectName} dan menerapkannya dalam tugas pembelajaran.' },
      { minScore: 60, maxScore: 74, description: 'Mulai memahami konsep {subjectName}; perlu meningkatkan ketepatan dan kemandirian dalam penerapannya.' },
      { minScore: 75, maxScore: 89, description: 'Menunjukkan pemahaman yang baik pada {subjectName} dan mampu menerapkannya dalam sebagian besar tugas.' },
      { minScore: 90, maxScore: 100, description: 'Menunjukkan penguasaan sangat baik pada {subjectName} serta mampu menerapkan konsep secara mandiri dan konsisten.' }
    ].map(function (item) {
      return { templateId: makeId_(), subjectId: '', subjectGroup: 'ALL', minScore: item.minScore, maxScore: item.maxScore,
        description: item.description, isActive: true, createdAt: now, updatedAt: now };
    });
    appendRecords_('TemplateCP', templates);

    addLog_(null, 'SEED_DUMMY_DATA', 'SYSTEM', '', { accountCount: 3, studentCount: students.length });
    const credentials = [
      { username: 'admin', password: adminPassword, role: 'ADMIN' },
      { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
      { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
    ];
    return { seeded: true, userCount: 3, studentCount: students.length, credentials: credentials };
  });
  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dummy dibuat. Simpan password ini sekarang; password tidak disimpan plaintext di sheet.\n\n' + credentialLines);
  } catch (error) {
    console.log('Akun dummy dibuat. Ambil password dari hasil eksekusi fungsi seedDummyData sekarang.');
  }
  return result;
}

/**
 * Buat akun Admin pertama tanpa menambahkan data dummy.
 * Isi Script Properties INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_NAME (opsional),
 * dan INITIAL_ADMIN_PASSWORD, lalu jalankan fungsi ini manual dari editor.
 * Password property dihapus setelah akun berhasil dibuat.
 */
function createInitialAdminFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('INITIAL_ADMIN_USERNAME') || 'admin').trim().toLowerCase();
  const fullName = String(properties.getProperty('INITIAL_ADMIN_NAME') || 'Administrator Sekolah').trim();
  const password = String(properties.getProperty('INITIAL_ADMIN_PASSWORD') || '');

  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username Admin harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const hasActiveAdmin = users.some(function (item) {
      return toBoolean_(item.isActive) && parseJsonArray_(item.roles).indexOf('ADMIN') !== -1;
    });
    if (hasActiveAdmin) {
      throw new Error('Akun Admin aktif sudah ada. Pembuatan Admin awal dibatalkan.');
    }
    if (users.some(function (item) { return String(item.username || '').toLowerCase() === username; })) {
      throw new Error('Username sudah digunakan. Ubah INITIAL_ADMIN_USERNAME di Script Properties.');
    }

    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: fullName || 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now
    }, createPasswordCredentials_(password));

    appendRecords_('Users', [record]);
    addLog_(null, 'BOOTSTRAP_ADMIN', 'Users', record.userId, { username: username });
    return { created: true, username: username, role: 'ADMIN', mustChangePassword: true };
  });

  // Hapus rahasia setelah sukses; password tidak dikembalikan atau dicatat ke log.
  properties.deleteProperty('INITIAL_ADMIN_PASSWORD');
  properties.deleteProperty('INITIAL_ADMIN_USERNAME');
  properties.deleteProperty('INITIAL_ADMIN_NAME');
  return result;
}

/**
 * Seed satu akun Admin saja (tanpa siswa/kelas/mapel dummy).
 * Password dibuat acak, ditampilkan satu kali lewat dialog spreadsheet
 * atau Execution log. Sheet Users harus kosong.
 */
function seedAdminOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    if (users.length > 0) {
      throw new Error('Seed Admin dibatalkan: sheet Users tidak kosong. Jangan menimpa akun yang sudah ada.');
    }
    const password = randomToken_().slice(0, 20) + 'aA7!';
    const now = nowIso_();
    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], password, now);
    appendRecords_('Users', [admin]);
    addLog_(null, 'SEED_INITIAL_ADMIN', 'Users', admin.userId, { username: 'admin' });
    return { username: 'admin', password: password, role: 'ADMIN' };
  });

  const message = 'Akun Admin berhasil dibuat. Simpan password ini sekarang; password tidak disimpan dalam bentuk asli di Google Sheets.\\n\\nUsername: ' +
    result.username + '\\nPassword: ' + result.password;
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (error) {
    console.log(message);
  }
  return { created: true, username: result.username, role: result.role, note: 'Ambil password satu kali dari dialog atau Execution log.' };
}

/**
 * Seed akun saja: hanya menulis ke sheet Users.
 * Tidak membuat/mengubah data Jurusan, Kelas, Siswa, Mapel, Pengampu, atau sheet lain.
 * Jalankan manual satu kali dari editor Apps Script. Password acak ditampilkan satu kali.
 */
function seedUsersOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) {
      throw new Error('Seed dibatalkan: sheet Users sudah berisi akun. Kosongkan hanya jika yakin ini database uji, atau gunakan reset password.');
    }

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const accounts = [
      createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now),
      createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now),
      createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now)
    ];

    appendRecords_('Users', accounts);
    addLog_(null, 'SEED_USERS_ONLY', 'Users', '', { accountCount: accounts.length });

    return {
      seeded: true,
      userCount: accounts.length,
      credentials: [
        { username: 'admin', password: adminPassword, role: 'ADMIN' },
        { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
        { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
      ]
    };
  });

  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dibuat hanya pada sheet Users. Simpan password berikut sekarang; password tidak disimpan plaintext di sheet.\\n\\n' + credentialLines);
  } catch (error) {
    console.log('Akun Users dibuat. Ambil password dari hasil eksekusi seedUsersOnly sekarang.');
  }
  return result;
}

/**
 * Pemulihan akses Admin: buat atau atur ulang akun pada sheet Users saja.
 * Set Script Properties ADMIN_RECOVERY_USERNAME (opsional, default: admin)
 * dan ADMIN_RECOVERY_PASSWORD (password pilihan pengguna, 10-128 karakter).
 * Password di-hash sebelum disimpan dan property rahasia dihapus setelah berhasil.
 */
function setAdminPasswordFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('ADMIN_RECOVERY_USERNAME') || 'admin').trim().toLowerCase();
  const password = String(properties.getProperty('ADMIN_RECOVERY_PASSWORD') || '');
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const existing = users.find(function (item) { return String(item.username || '').toLowerCase() === username; });
    const credentials = createPasswordCredentials_(password);
    const now = nowIso_();

    if (existing) {
      const next = Object.assign({}, existing, credentials, {
        roles: JSON.stringify(['ADMIN']),
        isActive: true,
        updatedAt: now
      });
      writeRecord_('Users', existing._rowNumber, next);
      addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', existing.userId, { username: username, action: 'RESET_EXISTING' });
      return { success: true, username: username, action: 'password-reset' };
    }

    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', record.userId, { username: username, action: 'CREATED' });
    return { success: true, username: username, action: 'created' };
  });

  properties.deleteProperty('ADMIN_RECOVERY_PASSWORD');
  properties.deleteProperty('ADMIN_RECOVERY_USERNAME');
  return result;
}

function createSeedUser_(username, fullName, roles, password, now) {
  return Object.assign({ userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
    isActive: true, mustChangePassword: true, createdAt: now, updatedAt: now }, createPasswordCredentials_(password));
}

function seedStudent_(nis, fullName, classId, now) {
  return { studentId: makeId_(), nis: nis, nisn: '', fullName: fullName, gender: 'L', birthPlace: '', birthDate: '',
    address: 'Data dummy untuk pengujian', classId: classId, enrollmentYear: '2026', isActive: true, createdAt: now, updatedAt: now };
});
  const isLegacy = parts[0] === 'PBKDF2-HMAC-SHA256';
  const isScram = parts[0] === 'SCRAM-PBKDF2-HMAC-SHA256';
  if ((!isLegacy && !isScram) || Number(parts[1]) !== Number(challenge.iterations)) {
    throw apiError_('AUTH_CONFIG_ERROR', 'Konfigurasi password akun tidak valid.');
  }
  let storedKeyBytes;
  if (isLegacy) {
    const saltedPassword = Utilities.base64Decode(String(user.passwordHash || ''));
    const clientKey = Utilities.computeHmacSha256Signature(
      Utilities.newBlob('Client Key', 'text/plain').getBytes(), saltedPassword
    );
    storedKeyBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clientKey);
  } else {
    storedKeyBytes = Utilities.base64Decode(String(user.passwordHash || ''));
  }

  const authMessage = challengeId + '|' + String(challenge.nonce) + '|' + String(challenge.username);
  const serverSignature = Utilities.computeHmacSha256Signature(
    Utilities.newBlob(authMessage, 'text/plain').getBytes(), storedKeyBytes
  );
  const clientProof = Utilities.base64Decode(proof);
  if (clientProof.length !== 32 || serverSignature.length !== 32) {
    throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  }
  const recoveredClientKey = clientProof.map(function (byte, index) {
    return byte ^ serverSignature[index];
  });
  const recoveredStoredKey = Utilities.base64Encode(
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, recoveredClientKey)
  );
  if (!constantTimeEquals_(recoveredStoredKey, Utilities.base64Encode(storedKeyBytes))) {
    throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  }

  return withWriteLock_(function () {
    const current = findById_('Users', user.userId);
    if (!current || !toBoolean_(current.isActive) ||
        String(current.passwordSalt) !== String(user.passwordSalt) ||
        String(current.passwordHash) !== String(user.passwordHash)) {
      throw apiError_('CONFLICT', 'Data akun berubah. Muat ulang halaman dan coba kembali.');
    }
    const next = Object.assign({}, current, {
      passwordSalt: newSalt,
      passwordHash: newStoredKey,
      passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256
  if (user._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Perubahan password tidak tersedia selama Tukar Akses. Kembali ke Admin atau masuk sebagai pemilik akun.');
  const currentPassword = String(data.currentPassword || '');
  const newPassword = String(data.newPassword || '');
  if (!verifyPassword_(currentPassword, user)) throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  const credentials = createPasswordCredentials_(newPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', user.userId);
    if (!current || !toBoolean_(current.isActive)) throw apiError_('UNAUTHENTICATED', 'Akun tidak aktif.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: false, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(user, 'CHANGE_PASSWORD', 'Users', user.userId, {});
    return { changed: true };
  });
}

function sessionCacheKey_(token) {
  return 'session:' + sha256Base64_(token);
}

function requireRole_(user, allowedRoles) {
  const roles = parseJsonArray_(user.roles);
  const permitted = allowedRoles.some(function (role) { return roles.indexOf(role) !== -1; });
  if (!permitted) throw apiError_('FORBIDDEN', 'Akun tidak memiliki hak untuk menjalankan aksi ini.');
}

function publicUser_(user) {
  return {
    userId: user.userId,
    username: user.username,
    fullName: user.fullName,
    roles: parseJsonArray_(user.roles),
    isActive: toBoolean_(user.isActive),
    mustChangePassword: toBoolean_(user.mustChangePassword),
    isSwitchedAccess: Boolean(user._isSwitchedAccess),
    actingAdminName: user._isSwitchedAccess ? String(user._actingAdminName || '') : '',
    switchExpiresAt: user._isSwitchedAccess ? Number(user._switchExpiresAt || 0) : null
  };
}

/**
 * Konfigurasi PIN Tukar Akses.
 * Isi Script Property ADMIN_SWITCH_PIN_SETUP dengan PIN angka 8-12 digit,
 * jalankan fungsi ini sekali dari editor, lalu property plaintext dihapus.
 * Hanya hash + salt + parameter yang tersimpan setelah fungsi selesai.
 */
function configureAdminSwitchPinFromProperties() {
  const properties = PropertiesService.getScriptProperties();
  const pin = String(properties.getProperty('ADMIN_SWITCH_PIN_SETUP') || '');
  if (!/^\d{8,12}$/.test(pin)) {
    throw new Error('ADMIN_SWITCH_PIN_SETUP wajib berisi PIN angka 8 sampai 12 digit.');
  }
  const salt = randomHex_(16);
  // PIN adalah faktor autentikasi tambahan dengan format numerik 8-12 digit,
  // rate limit server-side (5 gagal / 15 menit), dan tidak pernah disimpan plaintext.
  // PIN memakai verifikasi ringan; password akun memakai PBKDF2 120.000 iterasi yang dihitung di browser saat login.
  const iterations = 10000;
  const hash = hashPassword_(pin, salt, iterations);
  properties.setProperties({
    ADMIN_SWITCH_PIN_SALT: salt,
    ADMIN_SWITCH_PIN_HASH: hash,
    ADMIN_SWITCH_PIN_ITERATIONS: String(iterations)
  });
  properties.deleteProperty('ADMIN_SWITCH_PIN_SETUP');
  properties.deleteProperty('ADMIN_SWITCH_PIN_FAILURES');
  console.log('PIN Tukar Akses berhasil disimpan sebagai hash + salt. PIN plaintext telah dihapus.');
  return { configured: true };
}

function verifyAdminSwitchPin_(pin, adminUserId) {
  const properties = PropertiesService.getScriptProperties();
  const salt = String(properties.getProperty('ADMIN_SWITCH_PIN_SALT') || '');
  const expectedHash = String(properties.getProperty('ADMIN_SWITCH_PIN_HASH') || '');
  const iterations = Number(properties.getProperty('ADMIN_SWITCH_PIN_ITERATIONS') || 0);
  if (!salt || !expectedHash || !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) {
    throw apiError_('PIN_NOT_CONFIGURED', 'PIN Tukar Akses belum dikonfigurasi di Apps Script.');
  }

  const now = Date.now();
  const failureKey = 'ADMIN_SWITCH_PIN_FAILURES_' + String(adminUserId);
  let state = {};
  try { state = JSON.parse(properties.getProperty(failureKey) || '{}'); } catch (error) { state = {}; }
  if (Number(state.lockUntil || 0) > now) {
    const waitSeconds = Math.ceil((Number(state.lockUntil) - now) / 1000);
    throw apiError_('PIN_LOCKED', 'Terlalu banyak PIN salah. Coba kembali dalam ' + waitSeconds + ' detik.');
  }

  const verifyStartedAt = Date.now();
  const suppliedPin = String(pin || '');
  const validFormat = /^\d{8,12}$/.test(suppliedPin);
  const actualHash = validFormat ? hashPassword_(suppliedPin, salt, iterations) : '';
  const pinVerifyMs = Date.now() - verifyStartedAt;
  console.log('[SWITCH_PIN_TIMING] verify=' + pinVerifyMs + 'ms iterations=' + iterations);
  if (!validFormat || !constantTimeEquals_(actualHash, expectedHash)) {
    const failedAttempts = Number(state.failedAttempts || 0) + 1;
    const nextState = failedAttempts >= 5
      ? { failedAttempts: 0, lockUntil: now + (15 * 60 * 1000) }
      : { failedAttempts: failedAttempts, lockUntil: 0 };
    properties.setProperty(failureKey, JSON.stringify(nextState));
    if (failedAttempts >= 5) {
      throw apiError_('PIN_LOCKED', 'PIN salah 5 kali. Tukar Akses dikunci selama 15 menit.');
    }
    throw apiError_('INVALID_PIN', 'PIN autentikasi salah.');
  }
  properties.deleteProperty(failureKey);
}

function startAdminSwitchAccess_(data, adminUser) {
  if (adminUser._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Tidak dapat memulai Tukar Akses dari sesi yang sedang dialihkan.');
  verifyAdminSwitchPin_(data.pin, adminUser.userId);

  const targetUserId = requiredString_(data.targetUserId, 'Akun tujuan', 100);
  const targetUser = findByField_('Users', 'userId', targetUserId, false);
  if (!targetUser || !toBoolean_(targetUser.isActive)) {
    throw apiError_('NOT_FOUND', 'Akun tujuan tidak ditemukan atau tidak aktif.');
  }
  if (toBoolean_(targetUser.mustChangePassword)) {
    throw apiError_('CONFLICT', 'Akun tujuan masih wajib mengganti password. Selesaikan login normal akun tersebut sebelum menggunakan Tukar Akses.');
  }
  const targetRoles = parseJsonArray_(targetUser.roles);
  if (targetRoles.indexOf('ADMIN') !== -1 || !targetRoles.some(function (role) {
    return role === 'GURU_MAPEL' || role === 'WALI_KELAS';
  })) {
    throw apiError_('VALIDATION_ERROR', 'Tukar Akses hanya tersedia untuk akun Guru Mapel atau Wali Kelas yang aktif.');
  }
  if (String(targetUser.userId) === String(adminUser.userId)) {
    throw apiError_('VALIDATION_ERROR', 'Pilih akun selain akun Admin yang sedang digunakan.');
  }

  const token = randomToken_();
  const now = Date.now();
  const expiresAt = now + (APP.SWITCH_ACCESS_TTL_SECONDS * 1000);
  const session = {
    userId: targetUser.userId,
    isSwitchedAccess: true,
    actingAdminUserId: adminUser.userId,
    issuedAt: now,
    expiresAt: expiresAt
  };
  CacheService.getScriptCache().put(sessionCacheKey_(token), JSON.stringify(session), APP.SWITCH_ACCESS_TTL_SECONDS);

  addLog_(adminUser, 'START_SWITCH_ACCESS', 'Users', targetUser.userId, {
    targetUsername: targetUser.username,
    targetRoles: targetRoles,
    expiresAt: new Date(expiresAt).toISOString()
  });

  const switchedUser = Object.assign({}, targetUser, {
    _isSwitchedAccess: true,
    _actingAdminUserId: adminUser.userId,
    _actingAdminName: adminUser.fullName,
    _switchExpiresAt: expiresAt
  });
  return {
    token: token,
    expiresIn: APP.SWITCH_ACCESS_TTL_SECONDS,
    user: publicUser_(switchedUser)
  };
}

function endAdminSwitchAccess_(switchedUser, switchedToken) {
  if (!switchedUser._isSwitchedAccess || !switchedUser._actingAdminUserId) {
    throw apiError_('FORBIDDEN', 'Sesi ini tidak sedang menggunakan Tukar Akses.');
  }
  const admin = findByField_('Users', 'userId', switchedUser._actingAdminUserId, false);
  if (!admin || !toBoolean_(admin.isActive) || parseJsonArray_(admin.roles).indexOf('ADMIN') === -1) {
    CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
    throw apiError_('UNAUTHENTICATED', 'Akun Admin asal tidak aktif. Silakan login kembali dengan akun Admin lain.');
  }

  const adminToken = randomToken_();
  const now = Date.now();
  const adminSession = {
    userId: admin.userId,
    issuedAt: now,
    expiresAt: now + (APP.SESSION_TTL_SECONDS * 1000)
  };
  CacheService.getScriptCache().put(sessionCacheKey_(adminToken), JSON.stringify(adminSession), APP.SESSION_TTL_SECONDS);
  CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
  addLog_(switchedUser, 'END_SWITCH_ACCESS', 'Users', switchedUser.userId, {
    returnedToAdminUserId: admin.userId,
    returnedToAdminUsername: admin.username
  });
  return { token: adminToken, expiresIn: APP.SESSION_TTL_SECONDS, user: publicUser_(admin) };
}

function hashPassword_(password, saltHex, iterations) {
  const passwordBytes = Utilities.newBlob(String(password), 'text/plain').getBytes();
  const saltBytes = hexToBytes_(saltHex);
  const blockBytes = saltBytes.concat([0, 0, 0, 1]);
  let u = Utilities.computeHmacSha256Signature(blockBytes, passwordBytes);
  const derived = u.slice();
  for (let round = 1; round < iterations; round += 1) {
    u = Utilities.computeHmacSha256Signature(u, passwordBytes);
    for (let index = 0; index < derived.length; index += 1) {
      derived[index] = derived[index] ^ u[index];
    }
  }
  return Utilities.base64Encode(derived);
}

function verifyPassword_(password, user) {
  const algorithmParts = String(user.passwordAlgorithm || '').split('$');
  if (algorithmParts.length !== 3) return false;
  const algorithm = algorithmParts[0];
  const iterations = Number(algorithmParts[1]);
  if (!['PBKDF2-HMAC-SHA256', 'SCRAM-PBKDF2-HMAC-SHA256'].includes(algorithm) ||
      !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) return false;

  const saltedPassword = hashPassword_(password, String(user.passwordSalt || ''), iterations);
  if (algorithm === 'PBKDF2-HMAC-SHA256') {
    return constantTimeEquals_(saltedPassword, String(user.passwordHash || ''));
  }
  return constantTimeEquals_(createStoredPasswordKey_(saltedPassword), String(user.passwordHash || ''));
}

function createStoredPasswordKey_(saltedPasswordBase64) {
  const saltedPasswordBytes = Utilities.base64Decode(String(saltedPasswordBase64));
  const clientKey = Utilities.computeHmacSha256Signature(
    Utilities.newBlob('Client Key', 'text/plain').getBytes(),
    saltedPasswordBytes
  );
  const storedKey = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clientKey);
  return Utilities.base64Encode(storedKey);
}
function createPasswordCredentials_(password) {
  validatePassword_(password);
  const saltHex = randomHex_(16);
  const iterations = getPasswordIterations_();
  const saltedPassword = hashPassword_(password, saltHex, iterations);
  return {
    passwordSalt: saltHex,
    passwordHash: createStoredPasswordKey_(saltedPassword),
    passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32'
  };
}
function validatePassword_(password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    throw apiError_('VALIDATION_ERROR', 'Password harus memiliki 10 sampai 128 karakter.');
  }
}

function getPasswordIterations_() {
  return APP.DEFAULT_PASSWORD_ITERATIONS;
}

function constantTimeEquals_(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/* -------------------------------------------------------------------------- */
/* Setup spreadsheet, skema, dan pembacaan batch                              */
/* -------------------------------------------------------------------------- */

function setupApp() {
  const spreadsheet = getSpreadsheet_();
  ensureSheets_();
  ensureDefaultSettings_();
  console.log('Setup selesai untuk spreadsheet: ' + spreadsheet.getName());
  return { spreadsheetName: spreadsheet.getName(), sheets: Object.keys(SCHEMAS) };
}

function getSpreadsheet_() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (!active) {
      throw new Error('Script Property SPREADSHEET_ID belum diisi dan tidak ada spreadsheet aktif.');
    }
    spreadsheetId = active.getId();
    properties.setProperty('SPREADSHEET_ID', spreadsheetId);
  }
  return SpreadsheetApp.openById(spreadsheetId);
}

function ensureSheets_() {
  const spreadsheet = getSpreadsheet_();
  Object.keys(SCHEMAS).forEach(function (sheetName) {
    let sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) sheet = spreadsheet.insertSheet(sheetName);
    const expected = SCHEMAS[sheetName];
    const lastColumn = sheet.getLastColumn();
    if (sheet.getLastRow() === 0 || lastColumn === 0) {
      sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
      sheet.setFrozenRows(1);
      return;
    }
    const actual = sheet.getRange(1, 1, 1, Math.max(lastColumn, expected.length)).getValues()[0]
      .slice(0, expected.length).map(String);
    if (actual.join('|') !== expected.join('|')) {
      throw new Error('Header sheet ' + sheetName + ' tidak sesuai skema. Jangan mengubah urutan kolom secara manual.');
    }
    sheet.setFrozenRows(1);
  });
}

function ensureDefaultSettings_() {
  const defaults = {
    activeAcademicYear: { value: '2026/2027', type: 'STRING' },
    activeSemester: { value: 'GANJIL', type: 'STRING' },
    academicYears: { value: ['2026/2027'], type: 'JSON' },
    schoolName: { value: 'SMK Tutwuri Handayani', type: 'STRING' },
    schoolAddress: { value: '', type: 'STRING' },
    principalName: { value: '', type: 'STRING' },
    principalNip: { value: '', type: 'STRING' },
    schoolLogoUrl: { value: '', type: 'STRING' }
  };
  withWriteLock_(function () {
    Object.keys(defaults).forEach(function (key) {
      if (!findByField_('Pengaturan', 'settingKey', key, false)) {
        putSetting_(key, defaults[key].value, defaults[key].type, 'SYSTEM');
      }
    });
  });
}

function getSheet_(sheetName) {
  if (!SCHEMAS[sheetName]) throw new Error('Nama sheet tidak terdaftar: ' + sheetName);
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet ' + sheetName + ' belum dibuat. Jalankan setupApp().');
  return sheet;
}

/** Satu pembacaan getValues untuk satu sheet, lalu bentuk objek di memori. */
function getRows_(sheetName) {
  const sheet = getSheet_(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, SCHEMAS[sheetName].length).getValues();
  const headers = SCHEMAS[sheetName];
  return values.map(function (row, index) {
    const record = { _rowNumber: index + 2 };
    headers.forEach(function (header, column) {
      record[header] = normalizeCell_(row[column]);
    });
    return record;
  }).filter(function (record) {
    return Boolean(record[PRIMARY_KEYS[sheetName]]);
  });
}

function getReferenceRows_(sheetName) {
  if (REFERENCE_SHEETS.indexOf(sheetName) === -1) return getRows_(sheetName);
  const cache = CacheService.getScriptCache();
  const key = 'ref:' + sheetName;
  const cached = cache.get(key);
  if (cached) {
    try { return JSON.parse(cached); } catch (error) { cache.remove(key); }
  }
  const rows = getRows_(sheetName);
  cache.put(key, JSON.stringify(rows), APP.REFERENCE_CACHE_SECONDS);
  return rows;
}

function invalidateReferenceCache_(sheetName) {
  const cache = CacheService.getScriptCache();
  cache.remove('ref:' + sheetName);
  if (sheetName === 'Users') cache.remove('users:rows:v1');
}

function findByField_(sheetName, fieldName, value, useCache) {
  // Cache akun singkat agar setiap request tidak membaca ulang seluruh sheet Users.
  const rows = sheetName === 'Users'
    ? getCachedUserRows_()
    : (useCache ? getReferenceRows_(sheetName) : getRows_(sheetName));
  const target = String(value);
  return rows.find(function (row) { return String(row[fieldName]) === target; }) || null;
}

function getCachedUserRows_() {
  const cache = CacheService.getScriptCache();
  const key = 'users:rows:v1';
  const cached = cache.get(key);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (error) {
      cache.remove(key);
    }
  }

  const rows = getRows_('Users');
  // CacheService memiliki batas ukuran per item; kegagalan cache tidak boleh menggagalkan login.
  try {
    cache.put(key, JSON.stringify(rows), APP.USER_CACHE_SECONDS);
  } catch (error) {
    console.warn('Cache akun tidak dapat disimpan; menggunakan data langsung dari sheet Users.');
  }
  return rows;
}

function findById_(sheetName, id) {
  return findByField_(sheetName, PRIMARY_KEYS[sheetName], id, false);
}

function normalizeCell_(value) {
  if (value instanceof Date) return value.toISOString();
  return value;
}

function recordValues_(sheetName, record) {
  return SCHEMAS[sheetName].map(function (field) {
    const value = record[field];
    if (value === undefined || value === null) return '';
    return value;
  });
}

function appendRecords_(sheetName, records) {
  if (!records.length) return;
  const sheet = getSheet_(sheetName);
  const startRow = Math.max(sheet.getLastRow(), 1) + 1;
  const rows = records.map(function (record) { return recordValues_(sheetName, record); });
  sheet.getRange(startRow, 1, rows.length, SCHEMAS[sheetName].length).setValues(rows);
  invalidateReferenceCache_(sheetName);
}

function writeRecord_(sheetName, rowNumber, record) {
  getSheet_(sheetName).getRange(rowNumber, 1, 1, SCHEMAS[sheetName].length)
    .setValues([recordValues_(sheetName, record)]);
  invalidateReferenceCache_(sheetName);
}

function withWriteLock_(callback) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw apiError_('BUSY', 'Server sedang memproses perubahan lain. Coba kembali.');
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function nowIso_() {
  return new Date().toISOString();
}

function makeId_() {
  return Utilities.getUuid();
}

function randomToken_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function randomHex_(byteCount) {
  const compact = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
  return compact.slice(0, byteCount * 2);
}

function hexToBytes_(hex) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) throw new Error('Format salt tidak valid.');
  const bytes = [];
  for (let index = 0; index < hex.length; index += 2) bytes.push(parseInt(hex.slice(index, index + 2), 16));
  return bytes;
}

function sha256Base64_(value) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(digest).replace(/=+$/g, '');
}

function toBoolean_(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
}

function parseJsonArray_(value) {
  try {
    const result = JSON.parse(String(value || '[]'));
    return Array.isArray(result) ? result : [];
  } catch (error) {
    return [];
  }
}

function parseJsonValue_(value) {
  try { return JSON.parse(String(value)); } catch (error) { return value; }
}

function asFiniteNumber_(value, label, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw apiError_('VALIDATION_ERROR', label + ' harus berupa angka ' + min + ' sampai ' + max + '.');
  }
  return number;
}

function requiredString_(value, label, maxLength) {
  const text = String(value === undefined || value === null ? '' : value).trim();
  if (!text) throw apiError_('VALIDATION_ERROR', label + ' wajib diisi.');
  if (text.length > maxLength) throw apiError_('VALIDATION_ERROR', label + ' maksimal ' + maxLength + ' karakter.');
  return text;
}

function addLog_(user, action, entity, entityId, details) {
  const actorUserId = user ? (user._actingAdminUserId || user.userId) : 'SYSTEM';
  const auditDetails = Object.assign({}, details || {});
  if (user && user._isSwitchedAccess) {
    auditDetails.accessMode = 'ADMIN_SWITCH_ACCESS';
    auditDetails.accessedAsUserId = user.userId;
    auditDetails.accessedAsUsername = user.username;
  }
  appendRecords_('Log', [{
    logId: makeId_(), actorUserId: actorUserId, action: action,
    entity: entity || '', entityId: entityId || '', detailsJson: JSON.stringify(auditDetails), createdAt: nowIso_()
  }]);
}

/* -------------------------------------------------------------------------- */
/* Pengaturan sekolah dan tahun ajaran                                         */
/* -------------------------------------------------------------------------- */

function getSettingsObject_() {
  const rows = getReferenceRows_('Pengaturan');
  const settings = {};
  rows.forEach(function (row) { settings[row.settingKey] = parseJsonValue_(row.settingValue); });
  return settings;
}

function putSetting_(key, value, type, userId) {
  const current = findByField_('Pengaturan', 'settingKey', key, false);
  const record = {
    settingKey: key, settingValue: JSON.stringify(value), settingType: type || typeof value,
    updatedAt: nowIso_(), updatedBy: userId || 'SYSTEM'
  };
  if (current) writeRecord_('Pengaturan', current._rowNumber, record);
  else appendRecords_('Pengaturan', [record]);
  invalidateReferenceCache_('Pengaturan');
}

function updateSchoolSettings_(data, user) {
  const allowed = ['schoolName', 'schoolAddress', 'principalName', 'principalNip', 'schoolLogoUrl', 'academicYears', 'activeAcademicYear', 'activeSemester'];
  const updates = data.settings || {};
  const keys = Object.keys(updates);
  if (!keys.length || keys.some(function (key) { return allowed.indexOf(key) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Pengaturan yang dikirim tidak valid.');
  }
  return withWriteLock_(function () {
    keys.forEach(function (key) {
      let value = updates[key];
      if (key === 'activeSemester' && APP.SEMESTERS.indexOf(String(value)) === -1) {
        throw apiError_('VALIDATION_ERROR', 'Semester aktif harus GANJIL atau GENAP.');
      }
      if (key === 'activeAcademicYear') {
        value = requiredString_(value, 'Tahun ajaran aktif', 20);
        const settingsNow = getSettingsObject_();
        const yearsNow = Array.isArray(settingsNow.academicYears) ? settingsNow.academicYears.slice() : [];
        if (yearsNow.indexOf(value) === -1) yearsNow.push(value);
        putSetting_('academicYears', yearsNow, 'JSON', user.userId);
      }
      if (key === 'academicYears') {
        if (!Array.isArray(value) || value.length < 1 || value.length > 20) throw apiError_('VALIDATION_ERROR', 'Daftar tahun ajaran harus berisi 1 sampai 20 item.');
        value = Array.from(new Set(value.map(function (year) { return requiredString_(year, 'Tahun ajaran', 20); })));
        const currentActive = String(getSettingsObject_().activeAcademicYear || '');
        if (currentActive && value.indexOf(currentActive) === -1) value.push(currentActive);
      }
      if (key === 'schoolName') value = requiredString_(value, 'Nama sekolah', 150);
      if (typeof value === 'string' && value.length > 500) throw apiError_('VALIDATION_ERROR', 'Nilai pengaturan terlalu panjang.');
      putSetting_(key, value, typeof value === 'string' ? 'STRING' : 'JSON', user.userId);
    });
    addLog_(user, 'UPDATE_SETTINGS', 'Pengaturan', '', { keys: keys });
    return { settings: getSettingsObject_() };
  });
}

function getActiveTerm_(data) {
  const settings = getSettingsObject_();
  const academicYear = requiredString_(data.academicYear || settings.activeAcademicYear, 'Tahun ajaran', 20);
  const semester = String(data.semester || settings.activeSemester || '').toUpperCase();
  if (APP.SEMESTERS.indexOf(semester) === -1) throw apiError_('VALIDATION_ERROR', 'Semester harus GANJIL atau GENAP.');
  return { academicYear: academicYear, semester: semester };
}

function semesterLockKey_(academicYear, semester) {
  return 'lock:' + academicYear + ':' + semester;
}

function isSemesterLocked_(academicYear, semester) {
  const row = findByField_('Pengaturan', 'settingKey', semesterLockKey_(academicYear, semester), true);
  return row ? toBoolean_(parseJsonValue_(row.settingValue)) : false;
}

function assertSemesterOpen_(academicYear, semester) {
  if (isSemesterLocked_(academicYear, semester)) {
    throw apiError_('SEMESTER_LOCKED', 'Input nilai untuk semester ini sedang dikunci oleh admin.');
  }
}

function setSemesterLock_(data, user) {
  const term = getActiveTerm_(data);
  if (typeof data.locked !== 'boolean') throw apiError_('VALIDATION_ERROR', 'Status locked harus true atau false.');
  return withWriteLock_(function () {
    putSetting_(semesterLockKey_(term.academicYear, term.semester), data.locked, 'BOOLEAN', user.userId);
    addLog_(user, data.locked ? 'LOCK_SEMESTER' : 'UNLOCK_SEMESTER', 'Pengaturan', semesterLockKey_(term.academicYear, term.semester), term);
    return { academicYear: term.academicYear, semester: term.semester, locked: data.locked };
  });
}

/* -------------------------------------------------------------------------- */
/* Administrasi pengguna                                                       */
/* -------------------------------------------------------------------------- */

function listUsers_() {
  return { users: getRows_('Users').map(publicUser_) };
}

function normalizeRoles_(roles) {
  if (!Array.isArray(roles) || !roles.length) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu role.');
  const unique = Array.from(new Set(roles.map(function (role) { return String(role).toUpperCase(); })));
  if (unique.some(function (role) { return APP.ROLES.indexOf(role) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Role pengguna tidak dikenal.');
  }
  return unique;
}

function createUser_(data, actor) {
  const username = requiredString_(data.username, 'Username', 60).toLowerCase();
  const fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
  const roles = normalizeRoles_(data.roles);
  const password = String(data.password || '');
  const credentials = createPasswordCredentials_(password);
  return withWriteLock_(function () {
    if (findByField_('Users', 'username', username, false)) throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
      isActive: true, mustChangePassword: toBoolean_(data.mustChangePassword), createdAt: now, updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(actor, 'CREATE', 'Users', record.userId, { username: username, roles: roles });
    return { user: publicUser_(record) };
  });
}

function updateUser_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current);
    if (data.username !== undefined) next.username = requiredString_(data.username, 'Username', 60).toLowerCase();
    if (data.fullName !== undefined) next.fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
    if (data.roles !== undefined) next.roles = JSON.stringify(normalizeRoles_(data.roles));
    if (data.isActive !== undefined) next.isActive = data.isActive === true || String(data.isActive).toLowerCase() === 'true';
    const currentRoles = parseJsonArray_(current.roles);
    const nextRoles = parseJsonArray_(next.roles);
    if (currentRoles.indexOf('ADMIN') !== -1 && (!toBoolean_(next.isActive) || nextRoles.indexOf('ADMIN') === -1)) {
      const activeAdminCount = getRows_('Users').filter(function (row) { return toBoolean_(row.isActive) && parseJsonArray_(row.roles).indexOf('ADMIN') !== -1; }).length;
      if (activeAdminCount <= 1) throw apiError_('CONFLICT', 'Tidak dapat menonaktifkan atau menghapus role ADMIN terakhir.');
    }
    if (next.username !== current.username && findByField_('Users', 'username', next.username, false)) {
      throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    }
    next.updatedAt = nowIso_();
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'UPDATE', 'Users', userId, { fields: ['username', 'fullName', 'roles', 'isActive'].filter(function (field) { return data[field] !== undefined; }) });
    return { user: publicUser_(next) };
  });
}

function resetUserPassword_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  const temporaryPassword = randomToken_().slice(0, 18) + 'aA7!';
  const credentials = createPasswordCredentials_(temporaryPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: true, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'RESET_PASSWORD', 'Users', userId, {});
    return { userId: userId, temporaryPassword: temporaryPassword, mustChangePassword: true };
  });
}

/* -------------------------------------------------------------------------- */
/* CRUD master data khusus admin                                               */
/* -------------------------------------------------------------------------- */

function assertAdminEntity_(entity) {
  if (ADMIN_CRUD_ENTITIES.indexOf(entity) === -1) throw apiError_('BAD_REQUEST', 'Entitas tidak tersedia pada CRUD admin.');
}

function adminListEntity_(data) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const rows = getRows_(entity).map(function (row) { delete row._rowNumber; return row; });
  return { entity: entity, primaryKey: PRIMARY_KEYS[entity], records: rows };
}

function adminCreateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const input = data.record || {};
  return withWriteLock_(function () {
    const now = nowIso_();
    const record = Object.assign({}, input);
    const pk = PRIMARY_KEYS[entity];
    record[pk] = makeId_();
    if (SCHEMAS[entity].indexOf('createdAt') !== -1) record.createdAt = now;
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) record.updatedAt = now;
    normalizeEntityDefaults_(entity, record);
    validateEntityRecord_(entity, record, null);
    assertUniqueEntity_(entity, record, null);
    appendRecords_(entity, [record]);
    addLog_(user, 'CREATE', entity, record[pk], {});
    delete record._rowNumber;
    return { entity: entity, record: record };
  });
}

function adminUpdateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  const changes = data.record || {};
  const pk = PRIMARY_KEYS[entity];
  const writableFields = SCHEMAS[entity].filter(function (field) {
    return field !== pk && field !== 'createdAt' && field !== 'createdBy';
  });
  Object.keys(changes).forEach(function (field) {
    if (writableFields.indexOf(field) === -1) throw apiError_('VALIDATION_ERROR', 'Kolom ' + field + ' tidak boleh diubah.');
  });
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    const next = Object.assign({}, current, changes);
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) next.updatedAt = nowIso_();
    normalizeEntityDefaults_(entity, next);
    validateEntityRecord_(entity, next, id);
    assertUniqueEntity_(entity, next, id);
    writeRecord_(entity, current._rowNumber, next);
    addLog_(user, 'UPDATE', entity, id, { fields: Object.keys(changes) });
    delete next._rowNumber;
    return { entity: entity, record: next };
  });
}

function adminDeleteEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    assertCanDeleteEntity_(entity, id);
    getSheet_(entity).deleteRow(current._rowNumber);
    invalidateReferenceCache_(entity);
    addLog_(user, 'DELETE', entity, id, {});
    return { deleted: true, entity: entity, id: id };
  });
}

function normalizeEntityDefaults_(entity, record) {
  if (entity === 'Jurusan') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Kelas') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Siswa') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Mapel') {
    record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
    record.formativeWeight = record.formativeWeight === undefined || record.formativeWeight === '' ? 40 : Number(record.formativeWeight);
    record.summativeWeight = record.summativeWeight === undefined || record.summativeWeight === '' ? 60 : Number(record.summativeWeight);
  }
  if (entity === 'Pengampu') record.semester = String(record.semester || '').toUpperCase();
  if (entity === 'TemplateCP') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
}

function validateEntityRecord_(entity, record, existingId) {
  if (entity === 'Jurusan') {
    requiredString_(record.code, 'Kode jurusan', 20);
    requiredString_(record.name, 'Nama jurusan', 100);
  } else if (entity === 'Kelas') {
    requiredString_(record.className, 'Nama kelas', 80);
    if (!findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan kelas tidak ditemukan.');
    if (['X', 'XI', 'XII'].indexOf(String(record.tingkat)) === -1) throw apiError_('VALIDATION_ERROR', 'Tingkat kelas harus X, XI, atau XII.');
    requiredString_(record.academicYear, 'Tahun ajaran kelas', 20);
    if (record.homeroomTeacherId && !userHasRole_(record.homeroomTeacherId, 'WALI_KELAS')) {
      throw apiError_('VALIDATION_ERROR', 'Wali kelas harus merupakan pengguna dengan role WALI_KELAS.');
    }
  } else if (entity === 'Siswa') {
    requiredString_(record.nis, 'NIS', 30);
    requiredString_(record.fullName, 'Nama siswa', 150);
    if (['L', 'P'].indexOf(String(record.gender || '').toUpperCase()) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis kelamin harus L atau P.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas siswa tidak ditemukan.');
  } else if (entity === 'Mapel') {
    requiredString_(record.code, 'Kode mapel', 30);
    requiredString_(record.subjectName, 'Nama mapel', 150);
    if (APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1) throw apiError_('VALIDATION_ERROR', 'Kelompok mapel tidak valid.');
    const formative = asFiniteNumber_(record.formativeWeight, 'Bobot formatif', 0, 100);
    const summative = asFiniteNumber_(record.summativeWeight, 'Bobot sumatif', 0, 100);
    if (Math.abs(formative + summative - 100) > 0.001) throw apiError_('VALIDATION_ERROR', 'Bobot formatif dan sumatif harus berjumlah 100%.');
    if (record.jurusanId && !findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan mapel tidak ditemukan.');
  } else if (entity === 'Pengampu') {
    if (!userHasRole_(record.teacherId, 'GURU_MAPEL')) throw apiError_('VALIDATION_ERROR', 'Guru pengampu harus memiliki role GURU_MAPEL.');
    if (!findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mata pelajaran tidak ditemukan.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas tidak ditemukan.');
    requiredString_(record.academicYear, 'Tahun ajaran pengampu', 20);
    if (APP.SEMESTERS.indexOf(String(record.semester)) === -1) throw apiError_('VALIDATION_ERROR', 'Semester pengampu tidak valid.');
  } else if (entity === 'TemplateCP') {
    if (record.subjectId && !findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mapel pada template tidak ditemukan.');
    const min = asFiniteNumber_(record.minScore, 'Nilai minimum', 0, 100);
    const max = asFiniteNumber_(record.maxScore, 'Nilai maksimum', 0, 100);
    if (min > max) throw apiError_('VALIDATION_ERROR', 'Nilai minimum tidak boleh lebih besar dari maksimum.');
    requiredString_(record.description, 'Deskripsi capaian', 1000);
    if (!record.subjectId && APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1 && record.subjectGroup !== 'ALL') {
      throw apiError_('VALIDATION_ERROR', 'Template umum harus menggunakan ALL atau kelompok mapel yang valid.');
    }
  }
}

function assertUniqueEntity_(entity, record, existingId) {
  const fields = entity === 'Jurusan' ? ['code'] :
    entity === 'Mapel' ? ['code'] : entity === 'Siswa' ? ['nis'] : [];
  fields.forEach(function (field) {
    const duplicate = getRows_(entity).find(function (row) {
      return String(row[field]).toLowerCase() === String(record[field]).toLowerCase() &&
        String(row[PRIMARY_KEYS[entity]]) !== String(existingId || '');
    });
    if (duplicate) throw apiError_('DUPLICATE', field + ' sudah digunakan.');
  });
  if (entity === 'Pengampu') {
    const duplicateAssignment = getRows_('Pengampu').find(function (row) {
      return String(row.subjectId) === String(record.subjectId) && String(row.classId) === String(record.classId) &&
        String(row.academicYear) === String(record.academicYear) && String(row.semester) === String(record.semester) &&
        String(row.assignmentId) !== String(existingId || '');
    });
    if (duplicateAssignment) throw apiError_('DUPLICATE', 'Penugasan guru, mapel, kelas, tahun ajaran, dan semester sudah ada.');
  }
}

function assertCanDeleteEntity_(entity, id) {
  const references = {
    Jurusan: [['Kelas', 'jurusanId'], ['Mapel', 'jurusanId']],
    Kelas: [['Siswa', 'classId'], ['Pengampu', 'classId'], ['Absensi', 'classId'], ['Ekskul', 'classId'], ['P5', 'classId'], ['CatatanWali', 'classId']],
    Siswa: [['Nilai', 'studentId'], ['Absensi', 'studentId'], ['Ekskul', 'studentId'], ['P5', 'studentId'], ['CatatanWali', 'studentId']],
    Mapel: [['Pengampu', 'subjectId'], ['Nilai', 'subjectId'], ['TemplateCP', 'subjectId']]
  }[entity] || [];
  references.forEach(function (reference) {
    const inUse = getRows_(reference[0]).some(function (row) { return String(row[reference[1]]) === String(id); });
    if (inUse) throw apiError_('CONFLICT', 'Data masih digunakan pada sheet ' + reference[0] + '.');
  });
}

function userHasRole_(userId, role) {
  const user = findById_('Users', userId);
  return Boolean(user && toBoolean_(user.isActive) && parseJsonArray_(user.roles).indexOf(role) !== -1);
}

/* -------------------------------------------------------------------------- */
/* Impor siswa batch                                                           */
/* -------------------------------------------------------------------------- */

function importStudents_(data, actor) {
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 1000) {
    throw apiError_('VALIDATION_ERROR', 'rows harus berisi 1 sampai 1000 data siswa.');
  }
  return withWriteLock_(function () {
    const now = nowIso_();
    const seenNis = {};
    const records = data.rows.map(function (row, index) {
      const classId = row.classId || data.classId;
      const record = {
        studentId: makeId_(), nis: requiredString_(row.nis, 'NIS baris ' + (index + 1), 30),
        nisn: String(row.nisn || ''), fullName: requiredString_(row.fullName, 'Nama siswa baris ' + (index + 1), 150),
        gender: String(row.gender || '').toUpperCase(), birthPlace: String(row.birthPlace || ''),
        birthDate: String(row.birthDate || ''), address: String(row.address || ''), classId: classId,
        enrollmentYear: String(row.enrollmentYear || ''), isActive: true, createdAt: now, updatedAt: now
      };
      validateEntityRecord_('Siswa', record, null);
      const nisKey = record.nis.toLowerCase();
      if (seenNis[nisKey] || findByField_('Siswa', 'nis', record.nis, false)) {
        throw apiError_('DUPLICATE', 'NIS duplikat ditemukan pada impor: ' + record.nis);
      }
      seenNis[nisKey] = true;
      return record;
    });
    appendRecords_('Siswa', records);
    addLog_(actor, 'IMPORT_CSV', 'Siswa', '', { count: records.length });
    return { imported: records.length };
  });
}

/* -------------------------------------------------------------------------- */
/* Guru mata pelajaran: penugasan, nilai, deskripsi, finalisasi                 */
/* -------------------------------------------------------------------------- */

function getTeacherAssignments_(data, user) {
  const term = getActiveTerm_(data);
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), assignments: enrichAssignments_(assignments) };
}

function enrichAssignments_(assignments) {
  return assignments.map(function (assignment) {
    const classRecord = findByIdCached_('Kelas', assignment.classId);
    const subject = findByIdCached_('Mapel', assignment.subjectId);
    return {
      assignmentId: assignment.assignmentId,
      class: classRecord ? { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat } : null,
      subject: subject ? { subjectId: subject.subjectId, subjectName: subject.subjectName, subjectGroup: subject.subjectGroup, formativeWeight: Number(subject.formativeWeight), summativeWeight: Number(subject.summativeWeight) } : null,
      academicYear: assignment.academicYear,
      semester: assignment.semester
    };
  });
}

function findByIdCached_(sheetName, id) {
  return getReferenceRows_(sheetName).find(function (row) { return String(row[PRIMARY_KEYS[sheetName]]) === String(id); }) || null;
}

function requireTeacherAssignment_(user, classId, subjectId, term) {
  const assignment = getReferenceRows_('Pengampu').find(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.classId) === String(classId) &&
      String(row.subjectId) === String(subjectId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  if (!assignment) throw apiError_('FORBIDDEN', 'Guru tidak ditugaskan pada mapel, kelas, atau semester tersebut.');
  return assignment;
}

function getTeacherGradeList_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  requireTeacherAssignment_(user, classId, subjectId, term);
  const classRecord = findById_('Kelas', classId);
  const subject = findById_('Mapel', subjectId);
  const students = getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); });
  const gradeMap = {};
  getRows_('Nilai').filter(function (row) {
    return String(row.classId) === classId && String(row.subjectId) === subjectId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }).forEach(function (grade) { gradeMap[String(grade.studentId)] = publicGrade_(grade); });
  return {
    term: term, locked: isSemesterLocked_(term.academicYear, term.semester),
    class: classRecord, subject: subject,
    students: students.map(function (student) { return { student: student, grade: gradeMap[String(student.studentId)] || null }; })
  };
}

function publicGrade_(grade) {
  const copy = Object.assign({}, grade);
  copy.formativeScores = parseJsonArray_(grade.formativeScores);
  copy.summativeScores = parseJsonArray_(grade.summativeScores);
  delete copy._rowNumber;  return copy;
}

function averageScores_(scores, label) {
  if (!Array.isArray(scores) || scores.length > 50) throw apiError_('VALIDATION_ERROR', label + ' harus berupa daftar maksimal 50 nilai.');
  if (scores.length === 0) return null;
  const values = scores.map(function (score) { return asFiniteNumber_(score, label, 0, 100); });
  return roundNumber_(values.reduce(function (sum, value) { return sum + value; }, 0) / values.length, 2);
}

function roundNumber_(value, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function calculateFinalScore_(formativeAverage, summativeAverage, subject) {
  if (formativeAverage === null || summativeAverage === null) return null;
  const formativeWeight = Number(subject.formativeWeight);
  const summativeWeight = Number(subject.summativeWeight);
  if (!Number.isFinite(formativeWeight) || !Number.isFinite(summativeWeight) || Math.abs(formativeWeight + summativeWeight - 100) > 0.001) {
    throw apiError_('CONFIGURATION_ERROR', 'Bobot nilai mapel harus berjumlah 100%.');
  }
  return roundNumber_((formativeAverage * formativeWeight / 100) + (summativeAverage * summativeWeight / 100), 2);
}

function createAchievementDescription_(score, subject) {
  if (score === null || score === undefined) return '';
  const templates = getReferenceRows_('TemplateCP').filter(function (template) {
    if (!toBoolean_(template.isActive)) return false;
    const matchesSubject = template.subjectId && String(template.subjectId) === String(subject.subjectId);
    const matchesGroup = !template.subjectId && (template.subjectGroup === 'ALL' || template.subjectGroup === subject.subjectGroup);
    return (matchesSubject || matchesGroup) && Number(score) >= Number(template.minScore) && Number(score) <= Number(template.maxScore);
  });
  templates.sort(function (left, right) {
    const leftSpecific = left.subjectId ? 1 : 0;
    const rightSpecific = right.subjectId ? 1 : 0;
    return rightSpecific - leftSpecific;
  });
  if (!templates.length) return 'Capaian pembelajaran pada ' + subject.subjectName + ' memperoleh nilai ' + score + '.';
  return String(templates[0].description)
    .replace(/\{subjectName\}/g, String(subject.subjectName))
    .replace(/\{score\}/g, String(score));
}

function saveTeacherGrade_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mapel', 100);
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const formativeScores = data.formativeScores || [];
  const summativeScores = data.summativeScores || [];
  const descriptionSource = String(data.descriptionSource || 'AUTO').toUpperCase();
  if (['AUTO', 'MANUAL'].indexOf(descriptionSource) === -1) throw apiError_('VALIDATION_ERROR', 'Sumber deskripsi harus AUTO atau MANUAL.');
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, classId, subjectId, term);
    const student = findById_('Siswa', studentId);
    if (!student || String(student.classId) !== classId || !toBoolean_(student.isActive)) {
      throw apiError_('FORBIDDEN', 'Siswa tidak terdaftar aktif pada kelas yang ditugaskan.');
    }
    const subject = findById_('Mapel', subjectId);
    if (!subject || !toBoolean_(subject.isActive)) throw apiError_('NOT_FOUND', 'Mata pelajaran tidak ditemukan atau tidak aktif.');
    const current = getRows_('Nilai').find(function (row) {
      return String(row.studentId) === studentId && String(row.subjectId) === subjectId && String(row.classId) === classId &&
        String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
    });
    if (current && current.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi dan tidak dapat diubah.');
    if (current && String(current.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Draft nilai ini dibuat oleh guru lain.');

    const formativeAverage = averageScores_(formativeScores, 'Nilai formatif');
    const summativeAverage = averageScores_(summativeScores, 'Nilai sumatif');
    const finalScore = calculateFinalScore_(formativeAverage, summativeAverage, subject);
    const description = descriptionSource === 'MANUAL'
      ? requiredString_(data.achievementDescription, 'Deskripsi capaian', 1000)
      : createAchievementDescription_(finalScore, subject);
    const now = nowIso_();
    const record = {
      gradeId: current ? current.gradeId : makeId_(), studentId: studentId, subjectId: subjectId,
      classId: classId, teacherId: user.userId, academicYear: term.academicYear, semester: term.semester,
      formativeScores: JSON.stringify(formativeScores), summativeScores: JSON.stringify(summativeScores),
      formativeAverage: formativeAverage === null ? '' : formativeAverage,
      summativeAverage: summativeAverage === null ? '' : summativeAverage,
      finalScore: finalScore === null ? '' : finalScore,
      achievementDescription: description, descriptionSource: descriptionSource,
      status: 'DRAFT', finalizedAt: '', finalizedBy: '',
      createdAt: current ? current.createdAt : now, updatedAt: now, updatedBy: user.userId
    };
    if (current) writeRecord_('Nilai', current._rowNumber, record);
    else appendRecords_('Nilai', [record]);
    addLog_(user, current ? 'UPDATE_GRADE_DRAFT' : 'CREATE_GRADE_DRAFT', 'Nilai', record.gradeId, { studentId: studentId, subjectId: subjectId, classId: classId });
    delete record._rowNumber;
    record.formativeScores = formativeScores;
    record.summativeScores = summativeScores;
    return { grade: record };
  });
}

function finalizeTeacherGrade_(data, user) {
  const gradeId = requiredString_(data.gradeId, 'ID nilai', 100);
  return withWriteLock_(function () {
    const grade = findById_('Nilai', gradeId);
    if (!grade) throw apiError_('NOT_FOUND', 'Draft nilai tidak ditemukan.');
    const term = { academicYear: String(grade.academicYear), semester: String(grade.semester) };
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, grade.classId, grade.subjectId, term);
    if (String(grade.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Hanya guru pembuat draft yang dapat melakukan finalisasi.');
    if (grade.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi.');
    if (grade.finalScore === '' || grade.finalScore === null || grade.finalScore === undefined) {
      throw apiError_('VALIDATION_ERROR', 'Nilai formatif dan sumatif harus terisi sebelum finalisasi.');
    }
    const next = Object.assign({}, grade, { status: 'FINAL', finalizedAt: nowIso_(), finalizedBy: user.userId, updatedAt: nowIso_(), updatedBy: user.userId });
    writeRecord_('Nilai', grade._rowNumber, next);
    addLog_(user, 'FINALIZE_GRADE', 'Nilai', gradeId, { studentId: grade.studentId, subjectId: grade.subjectId });
    return { grade: publicGrade_(next) };
  });
}

/* -------------------------------------------------------------------------- */
/* Wali kelas: daftar kelas, kelengkapan, absensi, ekskul, P5, catatan, rapor   */
/* -------------------------------------------------------------------------- */

function getHomeroomClassRecords_(user) {
  return getReferenceRows_('Kelas').filter(function (row) {
    return String(row.homeroomTeacherId) === String(user.userId) && toBoolean_(row.isActive);
  });
}

function getHomeroomClasses_(user) {
  const classes = getHomeroomClassRecords_(user).map(function (classRecord) {
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat,
      academicYear: classRecord.academicYear, jurusan: major ? major.name : '' };
  });
  return { classes: classes };
}

function requireHomeroomStudent_(user, studentId, classId) {
  const classRecord = getHomeroomClassRecords_(user).find(function (row) { return String(row.classId) === String(classId); });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Wali kelas tidak ditetapkan pada kelas ini.');
  const student = findById_('Siswa', studentId);
  if (!student || String(student.classId) !== String(classId)) throw apiError_('FORBIDDEN', 'Siswa tidak berada di kelas wali tersebut.');
  return { student: student, classRecord: classRecord };
}

function getHomeroomStudents_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  if (!getHomeroomClassRecords_(user).some(function (row) { return String(row.classId) === classId; })) {
    throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  }
  return { students: getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); }) };
}

function getGradeCompleteness_(data, homeroomUser) {
  const term = getActiveTerm_(data);
  const allowedClasses = homeroomUser ? getHomeroomClassRecords_(homeroomUser) : getReferenceRows_('Kelas').filter(function (row) { return toBoolean_(row.isActive); });
  const classIds = allowedClasses.map(function (row) { return String(row.classId); });
  const students = getRows_('Siswa').filter(function (row) { return classIds.indexOf(String(row.classId)) !== -1 && toBoolean_(row.isActive); });
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return classIds.indexOf(String(row.classId)) !== -1 && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const gradeByKey = {};
  grades.forEach(function (grade) {
    gradeByKey[[grade.classId, grade.studentId, grade.subjectId].join('|')] = grade;
  });
  const result = allowedClasses.map(function (classRecord) {
    const classStudents = students.filter(function (student) { return String(student.classId) === String(classRecord.classId); });
    const classAssignments = assignments.filter(function (assignment) { return String(assignment.classId) === String(classRecord.classId); });
    let expected = 0;
    let finalized = 0;
    let drafts = 0;
    classAssignments.forEach(function (assignment) {
      classStudents.forEach(function (student) {
        expected += 1;
        const grade = gradeByKey[[classRecord.classId, student.studentId, assignment.subjectId].join('|')];
        if (grade && grade.status === 'FINAL') finalized += 1;
        else if (grade && grade.status === 'DRAFT') drafts += 1;
      });
    });
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, jurusan: major ? major.name : '',
      studentCount: classStudents.length, subjectCount: classAssignments.length, expected: expected,
      finalized: finalized, drafts: drafts, missing: expected - finalized - drafts,
      completionPercent: expected ? roundNumber_(finalized * 100 / expected, 1) : 0 };
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), classes: result };
}

function upsertStudentRecord_(sheetName, primaryKey, uniqueFields, record) {
  const existing = getRows_(sheetName).find(function (row) {
    return uniqueFields.every(function (field) { return String(row[field]) === String(record[field]); });
  });
  if (existing) {
    record[primaryKey] = existing[primaryKey];
    record.createdAt = existing.createdAt;
    writeRecord_(sheetName, existing._rowNumber, record);
    return record;
  }
  record[primaryKey] = record[primaryKey] || makeId_();
  appendRecords_(sheetName, [record]);
  return record;
}

function saveAttendance_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    sakitDays: asFiniteNumber_(data.sakitDays, 'Jumlah sakit', 0, 366),
    izinDays: asFiniteNumber_(data.izinDays, 'Jumlah izin', 0, 366),
    alphaDays: asFiniteNumber_(data.alphaDays, 'Jumlah alpa', 0, 366),
    updatedAt: nowIso_(), updatedBy: user.userId
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('Absensi', 'attendanceId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_ATTENDANCE', 'Absensi', saved.attendanceId, { studentId: studentId });
    return { attendance: saved };
  });
}

function saveExtracurricular_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const activityName = requiredString_(data.activityName, 'Nama ekstrakurikuler', 150);
  const now = nowIso_();
  return withWriteLock_(function () {
    let record;
    if (data.extracurricularId) {
      const current = findById_('Ekskul', data.extracurricularId);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data ekstrakurikuler tidak dapat diubah.');
      record = Object.assign({}, current, { activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''), updatedAt: now });
      writeRecord_('Ekskul', current._rowNumber, record);
    } else {
      record = { extracurricularId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
        semester: term.semester, activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''),
        createdAt: now, updatedAt: now, createdBy: user.userId };
      appendRecords_('Ekskul', [record]);
    }
    addLog_(user, 'SAVE_EXTRACURRICULAR', 'Ekskul', record.extracurricularId, { studentId: studentId });
    return { extracurricular: record };
  });
}

function saveP5_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    p5Id: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    theme: requiredString_(data.theme, 'Tema projek', 150), dimension: requiredString_(data.dimension, 'Dimensi', 150),
    achievementLevel: requiredString_(data.achievementLevel, 'Tingkat capaian', 50), description: String(data.description || ''),
    createdAt: nowIso_(), updatedAt: nowIso_(), createdBy: user.userId
  };
  return withWriteLock_(function () {
    if (data.p5Id) {
      const current = findById_('P5', data.p5Id);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data P5 tidak dapat diubah.');
      record.p5Id = current.p5Id;
      record.createdAt = current.createdAt;
      record.createdBy = current.createdBy;
      writeRecord_('P5', current._rowNumber, record);
    } else {
      appendRecords_('P5', [record]);
    }
    addLog_(user, 'SAVE_P5', 'P5', record.p5Id, { studentId: studentId });
    return { p5: record };
  });
}

function saveHomeroomNote_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const note = requiredString_(data.note, 'Catatan wali kelas', 2000);
  const record = {
    noteId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
    semester: term.semester, homeroomTeacherId: user.userId, note: note, createdAt: nowIso_(), updatedAt: nowIso_()
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('CatatanWali', 'noteId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_HOMEROOM_NOTE', 'CatatanWali', saved.noteId, { studentId: studentId });
    return { note: saved };
  });
}

function getStudentReport_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const owned = requireHomeroomStudent_(user, studentId, classId);
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester && row.status === 'FINAL';
  }).map(function (grade) {
    const subject = findByIdCached_('Mapel', grade.subjectId);
    return { grade: publicGrade_(grade), subject: subject };
  }).sort(function (left, right) {
    const groupOrder = APP.SUBJECT_GROUPS;
    const leftGroup = left.subject ? groupOrder.indexOf(left.subject.subjectGroup) : 99;
    const rightGroup = right.subject ? groupOrder.indexOf(right.subject.subjectGroup) : 99;
    if (leftGroup !== rightGroup) return leftGroup - rightGroup;
    return String(left.subject ? left.subject.subjectName : '').localeCompare(String(right.subject ? right.subject.subjectName : ''));
  });
  const attendance = getRows_('Absensi').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || { sakitDays: 0, izinDays: 0, alphaDays: 0 };
  const extracurriculars = getRows_('Ekskul').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const p5Records = getRows_('P5').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const note = getRows_('CatatanWali').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || null;
  const major = findByIdCached_('Jurusan', owned.classRecord.jurusanId);
  const reportSettings = getSettingsObject_();
  return {
    term: term,
    school: {
      schoolName: reportSettings.schoolName || APP.NAME,
      schoolAddress: reportSettings.schoolAddress || '',
      principalName: reportSettings.principalName || '',
      principalNip: reportSettings.principalNip || '',
      schoolLogoUrl: reportSettings.schoolLogoUrl || ''
    },
    student: owned.student,
    class: Object.assign({}, owned.classRecord, { jurusanName: major ? major.name : '' }),
    grades: grades,
    attendance: attendance,
    extracurriculars: extracurriculars,
    p5: p5Records,
    homeroomNote: note ? note.note : '',
    homeroomTeacher: publicUser_(user)
  };
}

/* -------------------------------------------------------------------------- */
/* Seed data dummy                                                             */
/* -------------------------------------------------------------------------- */

/** Jalankan manual sekali. Password awal ditampilkan satu kali lewat dialog spreadsheet dan hasil eksekusi fungsi. */
function seedDummyData() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) throw new Error('Seed dibatalkan: sheet Users sudah berisi akun.');

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now);
    const teacher = createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now);
    const homeroom = createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now);
    appendRecords_('Users', [admin, teacher, homeroom]);

    const majorRpl = { jurusanId: makeId_(), code: 'RPL', name: 'Rekayasa Perangkat Lunak', isActive: true, createdAt: now, updatedAt: now };
    const majorTkr = { jurusanId: makeId_(), code: 'TKR', name: 'Teknik Kendaraan Ringan', isActive: true, createdAt: now, updatedAt: now };
    const majorTpm = { jurusanId: makeId_(), code: 'TPM', name: 'Teknik Pemesinan', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Jurusan', [majorRpl, majorTkr, majorTpm]);

    const classRpl = { classId: makeId_(), className: 'X RPL 1', jurusanId: majorRpl.jurusanId, tingkat: 'X', academicYear: '2026/2027', homeroomTeacherId: homeroom.userId, isActive: true, createdAt: now, updatedAt: now };
    const classTkr = { classId: makeId_(), className: 'XI TKR 1', jurusanId: majorTkr.jurusanId, tingkat: 'XI', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    const classTpm = { classId: makeId_(), className: 'XII TPM 1', jurusanId: majorTpm.jurusanId, tingkat: 'XII', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Kelas', [classRpl, classTkr, classTpm]);

    const students = [
      seedStudent_('DUMMY-001', 'Siswa Contoh Satu', classRpl.classId, now),
      seedStudent_('DUMMY-002', 'Siswa Contoh Dua', classRpl.classId, now),
      seedStudent_('DUMMY-003', 'Siswa Contoh Tiga', classRpl.classId, now),
      seedStudent_('DUMMY-004', 'Siswa Contoh Empat', classTkr.classId, now),
      seedStudent_('DUMMY-005', 'Siswa Contoh Lima', classTpm.classId, now)
    ];
    appendRecords_('Siswa', students);

    const subjectGeneral = { subjectId: makeId_(), code: 'INF-UM', subjectName: 'Informatika', subjectGroup: 'UMUM', jurusanId: '', formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectBase = { subjectId: makeId_(), code: 'DP-RPL', subjectName: 'Dasar Pemrograman', subjectGroup: 'DASAR_PROGRAM_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectFocus = { subjectId: makeId_(), code: 'PW-RPL', subjectName: 'Pemrograman Web', subjectGroup: 'KONSENTRASI_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Mapel', [subjectGeneral, subjectBase, subjectFocus]);

    appendRecords_('Pengampu', [{ assignmentId: makeId_(), teacherId: teacher.userId, subjectId: subjectFocus.subjectId,
      classId: classRpl.classId, academicYear: '2026/2027', semester: 'GANJIL', createdAt: now, createdBy: admin.userId }]);

    const templates = [
      { minScore: 0, maxScore: 59, description: 'Memerlukan pendampingan untuk memahami konsep dasar {subjectName} dan menerapkannya dalam tugas pembelajaran.' },
      { minScore: 60, maxScore: 74, description: 'Mulai memahami konsep {subjectName}; perlu meningkatkan ketepatan dan kemandirian dalam penerapannya.' },
      { minScore: 75, maxScore: 89, description: 'Menunjukkan pemahaman yang baik pada {subjectName} dan mampu menerapkannya dalam sebagian besar tugas.' },
      { minScore: 90, maxScore: 100, description: 'Menunjukkan penguasaan sangat baik pada {subjectName} serta mampu menerapkan konsep secara mandiri dan konsisten.' }
    ].map(function (item) {
      return { templateId: makeId_(), subjectId: '', subjectGroup: 'ALL', minScore: item.minScore, maxScore: item.maxScore,
        description: item.description, isActive: true, createdAt: now, updatedAt: now };
    });
    appendRecords_('TemplateCP', templates);

    addLog_(null, 'SEED_DUMMY_DATA', 'SYSTEM', '', { accountCount: 3, studentCount: students.length });
    const credentials = [
      { username: 'admin', password: adminPassword, role: 'ADMIN' },
      { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
      { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
    ];
    return { seeded: true, userCount: 3, studentCount: students.length, credentials: credentials };
  });
  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dummy dibuat. Simpan password ini sekarang; password tidak disimpan plaintext di sheet.\n\n' + credentialLines);
  } catch (error) {
    console.log('Akun dummy dibuat. Ambil password dari hasil eksekusi fungsi seedDummyData sekarang.');
  }
  return result;
}

/**
 * Buat akun Admin pertama tanpa menambahkan data dummy.
 * Isi Script Properties INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_NAME (opsional),
 * dan INITIAL_ADMIN_PASSWORD, lalu jalankan fungsi ini manual dari editor.
 * Password property dihapus setelah akun berhasil dibuat.
 */
function createInitialAdminFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('INITIAL_ADMIN_USERNAME') || 'admin').trim().toLowerCase();
  const fullName = String(properties.getProperty('INITIAL_ADMIN_NAME') || 'Administrator Sekolah').trim();
  const password = String(properties.getProperty('INITIAL_ADMIN_PASSWORD') || '');

  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username Admin harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const hasActiveAdmin = users.some(function (item) {
      return toBoolean_(item.isActive) && parseJsonArray_(item.roles).indexOf('ADMIN') !== -1;
    });
    if (hasActiveAdmin) {
      throw new Error('Akun Admin aktif sudah ada. Pembuatan Admin awal dibatalkan.');
    }
    if (users.some(function (item) { return String(item.username || '').toLowerCase() === username; })) {
      throw new Error('Username sudah digunakan. Ubah INITIAL_ADMIN_USERNAME di Script Properties.');
    }

    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: fullName || 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now
    }, createPasswordCredentials_(password));

    appendRecords_('Users', [record]);
    addLog_(null, 'BOOTSTRAP_ADMIN', 'Users', record.userId, { username: username });
    return { created: true, username: username, role: 'ADMIN', mustChangePassword: true };
  });

  // Hapus rahasia setelah sukses; password tidak dikembalikan atau dicatat ke log.
  properties.deleteProperty('INITIAL_ADMIN_PASSWORD');
  properties.deleteProperty('INITIAL_ADMIN_USERNAME');
  properties.deleteProperty('INITIAL_ADMIN_NAME');
  return result;
}

/**
 * Seed satu akun Admin saja (tanpa siswa/kelas/mapel dummy).
 * Password dibuat acak, ditampilkan satu kali lewat dialog spreadsheet
 * atau Execution log. Sheet Users harus kosong.
 */
function seedAdminOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    if (users.length > 0) {
      throw new Error('Seed Admin dibatalkan: sheet Users tidak kosong. Jangan menimpa akun yang sudah ada.');
    }
    const password = randomToken_().slice(0, 20) + 'aA7!';
    const now = nowIso_();
    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], password, now);
    appendRecords_('Users', [admin]);
    addLog_(null, 'SEED_INITIAL_ADMIN', 'Users', admin.userId, { username: 'admin' });
    return { username: 'admin', password: password, role: 'ADMIN' };
  });

  const message = 'Akun Admin berhasil dibuat. Simpan password ini sekarang; password tidak disimpan dalam bentuk asli di Google Sheets.\\n\\nUsername: ' +
    result.username + '\\nPassword: ' + result.password;
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (error) {
    console.log(message);
  }
  return { created: true, username: result.username, role: result.role, note: 'Ambil password satu kali dari dialog atau Execution log.' };
}

/**
 * Seed akun saja: hanya menulis ke sheet Users.
 * Tidak membuat/mengubah data Jurusan, Kelas, Siswa, Mapel, Pengampu, atau sheet lain.
 * Jalankan manual satu kali dari editor Apps Script. Password acak ditampilkan satu kali.
 */
function seedUsersOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) {
      throw new Error('Seed dibatalkan: sheet Users sudah berisi akun. Kosongkan hanya jika yakin ini database uji, atau gunakan reset password.');
    }

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const accounts = [
      createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now),
      createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now),
      createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now)
    ];

    appendRecords_('Users', accounts);
    addLog_(null, 'SEED_USERS_ONLY', 'Users', '', { accountCount: accounts.length });

    return {
      seeded: true,
      userCount: accounts.length,
      credentials: [
        { username: 'admin', password: adminPassword, role: 'ADMIN' },
        { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
        { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
      ]
    };
  });

  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dibuat hanya pada sheet Users. Simpan password berikut sekarang; password tidak disimpan plaintext di sheet.\\n\\n' + credentialLines);
  } catch (error) {
    console.log('Akun Users dibuat. Ambil password dari hasil eksekusi seedUsersOnly sekarang.');
  }
  return result;
}

/**
 * Pemulihan akses Admin: buat atau atur ulang akun pada sheet Users saja.
 * Set Script Properties ADMIN_RECOVERY_USERNAME (opsional, default: admin)
 * dan ADMIN_RECOVERY_PASSWORD (password pilihan pengguna, 10-128 karakter).
 * Password di-hash sebelum disimpan dan property rahasia dihapus setelah berhasil.
 */
function setAdminPasswordFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('ADMIN_RECOVERY_USERNAME') || 'admin').trim().toLowerCase();
  const password = String(properties.getProperty('ADMIN_RECOVERY_PASSWORD') || '');
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const existing = users.find(function (item) { return String(item.username || '').toLowerCase() === username; });
    const credentials = createPasswordCredentials_(password);
    const now = nowIso_();

    if (existing) {
      const next = Object.assign({}, existing, credentials, {
        roles: JSON.stringify(['ADMIN']),
        isActive: true,
        updatedAt: now
      });
      writeRecord_('Users', existing._rowNumber, next);
      addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', existing.userId, { username: username, action: 'RESET_EXISTING' });
      return { success: true, username: username, action: 'password-reset' };
    }

    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', record.userId, { username: username, action: 'CREATED' });
    return { success: true, username: username, action: 'created' };
  });

  properties.deleteProperty('ADMIN_RECOVERY_PASSWORD');
  properties.deleteProperty('ADMIN_RECOVERY_USERNAME');
  return result;
}

function createSeedUser_(username, fullName, roles, password, now) {
  return Object.assign({ userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
    isActive: true, mustChangePassword: true, createdAt: now, updatedAt: now }, createPasswordCredentials_(password));
}

function seedStudent_(nis, fullName, classId, now) {
  return { studentId: makeId_(), nis: nis, nisn: '', fullName: fullName, gender: 'L', birthPlace: '', birthDate: '',
    address: 'Data dummy untuk pengujian', classId: classId, enrollmentYear: '2026', isActive: true, createdAt: now, updatedAt: now };
} + newIterations + '$32',
      mustChangePassword: false,
      updatedAt: nowIso_()
    });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(user, 'CHANGE_PASSWORD', 'Users', user.userId, {});
    return { changed: true };
  });
}

function changeOwnPassword_(data, user) {
  if (user._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Perubahan password tidak tersedia selama Tukar Akses. Kembali ke Admin atau masuk sebagai pemilik akun.');
  const currentPassword = String(data.currentPassword || '');
  const newPassword = String(data.newPassword || '');
  if (!verifyPassword_(currentPassword, user)) throw apiError_('INVALID_CREDENTIALS', 'Password saat ini salah.');
  const credentials = createPasswordCredentials_(newPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', user.userId);
    if (!current || !toBoolean_(current.isActive)) throw apiError_('UNAUTHENTICATED', 'Akun tidak aktif.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: false, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(user, 'CHANGE_PASSWORD', 'Users', user.userId, {});
    return { changed: true };
  });
}

function sessionCacheKey_(token) {
  return 'session:' + sha256Base64_(token);
}

function requireRole_(user, allowedRoles) {
  const roles = parseJsonArray_(user.roles);
  const permitted = allowedRoles.some(function (role) { return roles.indexOf(role) !== -1; });
  if (!permitted) throw apiError_('FORBIDDEN', 'Akun tidak memiliki hak untuk menjalankan aksi ini.');
}

function publicUser_(user) {
  return {
    userId: user.userId,
    username: user.username,
    fullName: user.fullName,
    roles: parseJsonArray_(user.roles),
    isActive: toBoolean_(user.isActive),
    mustChangePassword: toBoolean_(user.mustChangePassword),
    isSwitchedAccess: Boolean(user._isSwitchedAccess),
    actingAdminName: user._isSwitchedAccess ? String(user._actingAdminName || '') : '',
    switchExpiresAt: user._isSwitchedAccess ? Number(user._switchExpiresAt || 0) : null
  };
}

/**
 * Konfigurasi PIN Tukar Akses.
 * Isi Script Property ADMIN_SWITCH_PIN_SETUP dengan PIN angka 8-12 digit,
 * jalankan fungsi ini sekali dari editor, lalu property plaintext dihapus.
 * Hanya hash + salt + parameter yang tersimpan setelah fungsi selesai.
 */
function configureAdminSwitchPinFromProperties() {
  const properties = PropertiesService.getScriptProperties();
  const pin = String(properties.getProperty('ADMIN_SWITCH_PIN_SETUP') || '');
  if (!/^\d{8,12}$/.test(pin)) {
    throw new Error('ADMIN_SWITCH_PIN_SETUP wajib berisi PIN angka 8 sampai 12 digit.');
  }
  const salt = randomHex_(16);
  // PIN adalah faktor autentikasi tambahan dengan format numerik 8-12 digit,
  // rate limit server-side (5 gagal / 15 menit), dan tidak pernah disimpan plaintext.
  // PIN memakai verifikasi ringan; password akun memakai PBKDF2 120.000 iterasi yang dihitung di browser saat login.
  const iterations = 10000;
  const hash = hashPassword_(pin, salt, iterations);
  properties.setProperties({
    ADMIN_SWITCH_PIN_SALT: salt,
    ADMIN_SWITCH_PIN_HASH: hash,
    ADMIN_SWITCH_PIN_ITERATIONS: String(iterations)
  });
  properties.deleteProperty('ADMIN_SWITCH_PIN_SETUP');
  properties.deleteProperty('ADMIN_SWITCH_PIN_FAILURES');
  console.log('PIN Tukar Akses berhasil disimpan sebagai hash + salt. PIN plaintext telah dihapus.');
  return { configured: true };
}

function verifyAdminSwitchPin_(pin, adminUserId) {
  const properties = PropertiesService.getScriptProperties();
  const salt = String(properties.getProperty('ADMIN_SWITCH_PIN_SALT') || '');
  const expectedHash = String(properties.getProperty('ADMIN_SWITCH_PIN_HASH') || '');
  const iterations = Number(properties.getProperty('ADMIN_SWITCH_PIN_ITERATIONS') || 0);
  if (!salt || !expectedHash || !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) {
    throw apiError_('PIN_NOT_CONFIGURED', 'PIN Tukar Akses belum dikonfigurasi di Apps Script.');
  }

  const now = Date.now();
  const failureKey = 'ADMIN_SWITCH_PIN_FAILURES_' + String(adminUserId);
  let state = {};
  try { state = JSON.parse(properties.getProperty(failureKey) || '{}'); } catch (error) { state = {}; }
  if (Number(state.lockUntil || 0) > now) {
    const waitSeconds = Math.ceil((Number(state.lockUntil) - now) / 1000);
    throw apiError_('PIN_LOCKED', 'Terlalu banyak PIN salah. Coba kembali dalam ' + waitSeconds + ' detik.');
  }

  const verifyStartedAt = Date.now();
  const suppliedPin = String(pin || '');
  const validFormat = /^\d{8,12}$/.test(suppliedPin);
  const actualHash = validFormat ? hashPassword_(suppliedPin, salt, iterations) : '';
  const pinVerifyMs = Date.now() - verifyStartedAt;
  console.log('[SWITCH_PIN_TIMING] verify=' + pinVerifyMs + 'ms iterations=' + iterations);
  if (!validFormat || !constantTimeEquals_(actualHash, expectedHash)) {
    const failedAttempts = Number(state.failedAttempts || 0) + 1;
    const nextState = failedAttempts >= 5
      ? { failedAttempts: 0, lockUntil: now + (15 * 60 * 1000) }
      : { failedAttempts: failedAttempts, lockUntil: 0 };
    properties.setProperty(failureKey, JSON.stringify(nextState));
    if (failedAttempts >= 5) {
      throw apiError_('PIN_LOCKED', 'PIN salah 5 kali. Tukar Akses dikunci selama 15 menit.');
    }
    throw apiError_('INVALID_PIN', 'PIN autentikasi salah.');
  }
  properties.deleteProperty(failureKey);
}

function startAdminSwitchAccess_(data, adminUser) {
  if (adminUser._isSwitchedAccess) throw apiError_('FORBIDDEN', 'Tidak dapat memulai Tukar Akses dari sesi yang sedang dialihkan.');
  verifyAdminSwitchPin_(data.pin, adminUser.userId);

  const targetUserId = requiredString_(data.targetUserId, 'Akun tujuan', 100);
  const targetUser = findByField_('Users', 'userId', targetUserId, false);
  if (!targetUser || !toBoolean_(targetUser.isActive)) {
    throw apiError_('NOT_FOUND', 'Akun tujuan tidak ditemukan atau tidak aktif.');
  }
  if (toBoolean_(targetUser.mustChangePassword)) {
    throw apiError_('CONFLICT', 'Akun tujuan masih wajib mengganti password. Selesaikan login normal akun tersebut sebelum menggunakan Tukar Akses.');
  }
  const targetRoles = parseJsonArray_(targetUser.roles);
  if (targetRoles.indexOf('ADMIN') !== -1 || !targetRoles.some(function (role) {
    return role === 'GURU_MAPEL' || role === 'WALI_KELAS';
  })) {
    throw apiError_('VALIDATION_ERROR', 'Tukar Akses hanya tersedia untuk akun Guru Mapel atau Wali Kelas yang aktif.');
  }
  if (String(targetUser.userId) === String(adminUser.userId)) {
    throw apiError_('VALIDATION_ERROR', 'Pilih akun selain akun Admin yang sedang digunakan.');
  }

  const token = randomToken_();
  const now = Date.now();
  const expiresAt = now + (APP.SWITCH_ACCESS_TTL_SECONDS * 1000);
  const session = {
    userId: targetUser.userId,
    isSwitchedAccess: true,
    actingAdminUserId: adminUser.userId,
    issuedAt: now,
    expiresAt: expiresAt
  };
  CacheService.getScriptCache().put(sessionCacheKey_(token), JSON.stringify(session), APP.SWITCH_ACCESS_TTL_SECONDS);

  addLog_(adminUser, 'START_SWITCH_ACCESS', 'Users', targetUser.userId, {
    targetUsername: targetUser.username,
    targetRoles: targetRoles,
    expiresAt: new Date(expiresAt).toISOString()
  });

  const switchedUser = Object.assign({}, targetUser, {
    _isSwitchedAccess: true,
    _actingAdminUserId: adminUser.userId,
    _actingAdminName: adminUser.fullName,
    _switchExpiresAt: expiresAt
  });
  return {
    token: token,
    expiresIn: APP.SWITCH_ACCESS_TTL_SECONDS,
    user: publicUser_(switchedUser)
  };
}

function endAdminSwitchAccess_(switchedUser, switchedToken) {
  if (!switchedUser._isSwitchedAccess || !switchedUser._actingAdminUserId) {
    throw apiError_('FORBIDDEN', 'Sesi ini tidak sedang menggunakan Tukar Akses.');
  }
  const admin = findByField_('Users', 'userId', switchedUser._actingAdminUserId, false);
  if (!admin || !toBoolean_(admin.isActive) || parseJsonArray_(admin.roles).indexOf('ADMIN') === -1) {
    CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
    throw apiError_('UNAUTHENTICATED', 'Akun Admin asal tidak aktif. Silakan login kembali dengan akun Admin lain.');
  }

  const adminToken = randomToken_();
  const now = Date.now();
  const adminSession = {
    userId: admin.userId,
    issuedAt: now,
    expiresAt: now + (APP.SESSION_TTL_SECONDS * 1000)
  };
  CacheService.getScriptCache().put(sessionCacheKey_(adminToken), JSON.stringify(adminSession), APP.SESSION_TTL_SECONDS);
  CacheService.getScriptCache().remove(sessionCacheKey_(switchedToken));
  addLog_(switchedUser, 'END_SWITCH_ACCESS', 'Users', switchedUser.userId, {
    returnedToAdminUserId: admin.userId,
    returnedToAdminUsername: admin.username
  });
  return { token: adminToken, expiresIn: APP.SESSION_TTL_SECONDS, user: publicUser_(admin) };
}

function hashPassword_(password, saltHex, iterations) {
  const passwordBytes = Utilities.newBlob(String(password), 'text/plain').getBytes();
  const saltBytes = hexToBytes_(saltHex);
  const blockBytes = saltBytes.concat([0, 0, 0, 1]);
  let u = Utilities.computeHmacSha256Signature(blockBytes, passwordBytes);
  const derived = u.slice();
  for (let round = 1; round < iterations; round += 1) {
    u = Utilities.computeHmacSha256Signature(u, passwordBytes);
    for (let index = 0; index < derived.length; index += 1) {
      derived[index] = derived[index] ^ u[index];
    }
  }
  return Utilities.base64Encode(derived);
}

function verifyPassword_(password, user) {
  const algorithmParts = String(user.passwordAlgorithm || '').split('$');
  if (algorithmParts.length !== 3) return false;
  const algorithm = algorithmParts[0];
  const iterations = Number(algorithmParts[1]);
  if (!['PBKDF2-HMAC-SHA256', 'SCRAM-PBKDF2-HMAC-SHA256'].includes(algorithm) ||
      !Number.isInteger(iterations) || iterations < 10000 || iterations > 1000000) return false;

  const saltedPassword = hashPassword_(password, String(user.passwordSalt || ''), iterations);
  if (algorithm === 'PBKDF2-HMAC-SHA256') {
    return constantTimeEquals_(saltedPassword, String(user.passwordHash || ''));
  }
  return constantTimeEquals_(createStoredPasswordKey_(saltedPassword), String(user.passwordHash || ''));
}

function createStoredPasswordKey_(saltedPasswordBase64) {
  const saltedPasswordBytes = Utilities.base64Decode(String(saltedPasswordBase64));
  const clientKey = Utilities.computeHmacSha256Signature(
    Utilities.newBlob('Client Key', 'text/plain').getBytes(),
    saltedPasswordBytes
  );
  const storedKey = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, clientKey);
  return Utilities.base64Encode(storedKey);
}
function createPasswordCredentials_(password) {
  validatePassword_(password);
  const saltHex = randomHex_(16);
  const iterations = getPasswordIterations_();
  const saltedPassword = hashPassword_(password, saltHex, iterations);
  return {
    passwordSalt: saltHex,
    passwordHash: createStoredPasswordKey_(saltedPassword),
    passwordAlgorithm: 'SCRAM-PBKDF2-HMAC-SHA256$' + iterations + '$32'
  };
}
function validatePassword_(password) {
  if (typeof password !== 'string' || password.length < 10 || password.length > 128) {
    throw apiError_('VALIDATION_ERROR', 'Password harus memiliki 10 sampai 128 karakter.');
  }
}

function getPasswordIterations_() {
  return APP.DEFAULT_PASSWORD_ITERATIONS;
}

function constantTimeEquals_(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

/* -------------------------------------------------------------------------- */
/* Setup spreadsheet, skema, dan pembacaan batch                              */
/* -------------------------------------------------------------------------- */

function setupApp() {
  const spreadsheet = getSpreadsheet_();
  ensureSheets_();
  ensureDefaultSettings_();
  console.log('Setup selesai untuk spreadsheet: ' + spreadsheet.getName());
  return { spreadsheetName: spreadsheet.getName(), sheets: Object.keys(SCHEMAS) };
}

function getSpreadsheet_() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty('SPREADSHEET_ID');
  if (!spreadsheetId) {
    const active = SpreadsheetApp.getActiveSpreadsheet();
    if (!active) {
      throw new Error('Script Property SPREADSHEET_ID belum diisi dan tidak ada spreadsheet aktif.');
    }
    spreadsheetId = active.getId();
    properties.setProperty('SPREADSHEET_ID', spreadsheetId);
  }
  return SpreadsheetApp.openById(spreadsheetId);
}

function ensureSheets_() {
  const spreadsheet = getSpreadsheet_();
  Object.keys(SCHEMAS).forEach(function (sheetName) {
    let sheet = spreadsheet.getSheetByName(sheetName);
    if (!sheet) sheet = spreadsheet.insertSheet(sheetName);
    const expected = SCHEMAS[sheetName];
    const lastColumn = sheet.getLastColumn();
    if (sheet.getLastRow() === 0 || lastColumn === 0) {
      sheet.getRange(1, 1, 1, expected.length).setValues([expected]);
      sheet.setFrozenRows(1);
      return;
    }
    const actual = sheet.getRange(1, 1, 1, Math.max(lastColumn, expected.length)).getValues()[0]
      .slice(0, expected.length).map(String);
    if (actual.join('|') !== expected.join('|')) {
      throw new Error('Header sheet ' + sheetName + ' tidak sesuai skema. Jangan mengubah urutan kolom secara manual.');
    }
    sheet.setFrozenRows(1);
  });
}

function ensureDefaultSettings_() {
  const defaults = {
    activeAcademicYear: { value: '2026/2027', type: 'STRING' },
    activeSemester: { value: 'GANJIL', type: 'STRING' },
    academicYears: { value: ['2026/2027'], type: 'JSON' },
    schoolName: { value: 'SMK Tutwuri Handayani', type: 'STRING' },
    schoolAddress: { value: '', type: 'STRING' },
    principalName: { value: '', type: 'STRING' },
    principalNip: { value: '', type: 'STRING' },
    schoolLogoUrl: { value: '', type: 'STRING' }
  };
  withWriteLock_(function () {
    Object.keys(defaults).forEach(function (key) {
      if (!findByField_('Pengaturan', 'settingKey', key, false)) {
        putSetting_(key, defaults[key].value, defaults[key].type, 'SYSTEM');
      }
    });
  });
}

function getSheet_(sheetName) {
  if (!SCHEMAS[sheetName]) throw new Error('Nama sheet tidak terdaftar: ' + sheetName);
  const sheet = getSpreadsheet_().getSheetByName(sheetName);
  if (!sheet) throw new Error('Sheet ' + sheetName + ' belum dibuat. Jalankan setupApp().');
  return sheet;
}

/** Satu pembacaan getValues untuk satu sheet, lalu bentuk objek di memori. */
function getRows_(sheetName) {
  const sheet = getSheet_(sheetName);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, SCHEMAS[sheetName].length).getValues();
  const headers = SCHEMAS[sheetName];
  return values.map(function (row, index) {
    const record = { _rowNumber: index + 2 };
    headers.forEach(function (header, column) {
      record[header] = normalizeCell_(row[column]);
    });
    return record;
  }).filter(function (record) {
    return Boolean(record[PRIMARY_KEYS[sheetName]]);
  });
}

function getReferenceRows_(sheetName) {
  if (REFERENCE_SHEETS.indexOf(sheetName) === -1) return getRows_(sheetName);
  const cache = CacheService.getScriptCache();
  const key = 'ref:' + sheetName;
  const cached = cache.get(key);
  if (cached) {
    try { return JSON.parse(cached); } catch (error) { cache.remove(key); }
  }
  const rows = getRows_(sheetName);
  cache.put(key, JSON.stringify(rows), APP.REFERENCE_CACHE_SECONDS);
  return rows;
}

function invalidateReferenceCache_(sheetName) {
  const cache = CacheService.getScriptCache();
  cache.remove('ref:' + sheetName);
  if (sheetName === 'Users') cache.remove('users:rows:v1');
}

function findByField_(sheetName, fieldName, value, useCache) {
  // Cache akun singkat agar setiap request tidak membaca ulang seluruh sheet Users.
  const rows = sheetName === 'Users'
    ? getCachedUserRows_()
    : (useCache ? getReferenceRows_(sheetName) : getRows_(sheetName));
  const target = String(value);
  return rows.find(function (row) { return String(row[fieldName]) === target; }) || null;
}

function getCachedUserRows_() {
  const cache = CacheService.getScriptCache();
  const key = 'users:rows:v1';
  const cached = cache.get(key);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch (error) {
      cache.remove(key);
    }
  }

  const rows = getRows_('Users');
  // CacheService memiliki batas ukuran per item; kegagalan cache tidak boleh menggagalkan login.
  try {
    cache.put(key, JSON.stringify(rows), APP.USER_CACHE_SECONDS);
  } catch (error) {
    console.warn('Cache akun tidak dapat disimpan; menggunakan data langsung dari sheet Users.');
  }
  return rows;
}

function findById_(sheetName, id) {
  return findByField_(sheetName, PRIMARY_KEYS[sheetName], id, false);
}

function normalizeCell_(value) {
  if (value instanceof Date) return value.toISOString();
  return value;
}

function recordValues_(sheetName, record) {
  return SCHEMAS[sheetName].map(function (field) {
    const value = record[field];
    if (value === undefined || value === null) return '';
    return value;
  });
}

function appendRecords_(sheetName, records) {
  if (!records.length) return;
  const sheet = getSheet_(sheetName);
  const startRow = Math.max(sheet.getLastRow(), 1) + 1;
  const rows = records.map(function (record) { return recordValues_(sheetName, record); });
  sheet.getRange(startRow, 1, rows.length, SCHEMAS[sheetName].length).setValues(rows);
  invalidateReferenceCache_(sheetName);
}

function writeRecord_(sheetName, rowNumber, record) {
  getSheet_(sheetName).getRange(rowNumber, 1, 1, SCHEMAS[sheetName].length)
    .setValues([recordValues_(sheetName, record)]);
  invalidateReferenceCache_(sheetName);
}

function withWriteLock_(callback) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw apiError_('BUSY', 'Server sedang memproses perubahan lain. Coba kembali.');
  try {
    return callback();
  } finally {
    lock.releaseLock();
  }
}

function nowIso_() {
  return new Date().toISOString();
}

function makeId_() {
  return Utilities.getUuid();
}

function randomToken_() {
  return Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
}

function randomHex_(byteCount) {
  const compact = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').toLowerCase();
  return compact.slice(0, byteCount * 2);
}

function hexToBytes_(hex) {
  if (!/^[0-9a-f]+$/i.test(hex) || hex.length % 2 !== 0) throw new Error('Format salt tidak valid.');
  const bytes = [];
  for (let index = 0; index < hex.length; index += 2) bytes.push(parseInt(hex.slice(index, index + 2), 16));
  return bytes;
}

function sha256Base64_(value) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(digest).replace(/=+$/g, '');
}

function toBoolean_(value) {
  return value === true || String(value).toLowerCase() === 'true' || String(value) === '1';
}

function parseJsonArray_(value) {
  try {
    const result = JSON.parse(String(value || '[]'));
    return Array.isArray(result) ? result : [];
  } catch (error) {
    return [];
  }
}

function parseJsonValue_(value) {
  try { return JSON.parse(String(value)); } catch (error) { return value; }
}

function asFiniteNumber_(value, label, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) {
    throw apiError_('VALIDATION_ERROR', label + ' harus berupa angka ' + min + ' sampai ' + max + '.');
  }
  return number;
}

function requiredString_(value, label, maxLength) {
  const text = String(value === undefined || value === null ? '' : value).trim();
  if (!text) throw apiError_('VALIDATION_ERROR', label + ' wajib diisi.');
  if (text.length > maxLength) throw apiError_('VALIDATION_ERROR', label + ' maksimal ' + maxLength + ' karakter.');
  return text;
}

function addLog_(user, action, entity, entityId, details) {
  const actorUserId = user ? (user._actingAdminUserId || user.userId) : 'SYSTEM';
  const auditDetails = Object.assign({}, details || {});
  if (user && user._isSwitchedAccess) {
    auditDetails.accessMode = 'ADMIN_SWITCH_ACCESS';
    auditDetails.accessedAsUserId = user.userId;
    auditDetails.accessedAsUsername = user.username;
  }
  appendRecords_('Log', [{
    logId: makeId_(), actorUserId: actorUserId, action: action,
    entity: entity || '', entityId: entityId || '', detailsJson: JSON.stringify(auditDetails), createdAt: nowIso_()
  }]);
}

/* -------------------------------------------------------------------------- */
/* Pengaturan sekolah dan tahun ajaran                                         */
/* -------------------------------------------------------------------------- */

function getSettingsObject_() {
  const rows = getReferenceRows_('Pengaturan');
  const settings = {};
  rows.forEach(function (row) { settings[row.settingKey] = parseJsonValue_(row.settingValue); });
  return settings;
}

function putSetting_(key, value, type, userId) {
  const current = findByField_('Pengaturan', 'settingKey', key, false);
  const record = {
    settingKey: key, settingValue: JSON.stringify(value), settingType: type || typeof value,
    updatedAt: nowIso_(), updatedBy: userId || 'SYSTEM'
  };
  if (current) writeRecord_('Pengaturan', current._rowNumber, record);
  else appendRecords_('Pengaturan', [record]);
  invalidateReferenceCache_('Pengaturan');
}

function updateSchoolSettings_(data, user) {
  const allowed = ['schoolName', 'schoolAddress', 'principalName', 'principalNip', 'schoolLogoUrl', 'academicYears', 'activeAcademicYear', 'activeSemester'];
  const updates = data.settings || {};
  const keys = Object.keys(updates);
  if (!keys.length || keys.some(function (key) { return allowed.indexOf(key) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Pengaturan yang dikirim tidak valid.');
  }
  return withWriteLock_(function () {
    keys.forEach(function (key) {
      let value = updates[key];
      if (key === 'activeSemester' && APP.SEMESTERS.indexOf(String(value)) === -1) {
        throw apiError_('VALIDATION_ERROR', 'Semester aktif harus GANJIL atau GENAP.');
      }
      if (key === 'activeAcademicYear') {
        value = requiredString_(value, 'Tahun ajaran aktif', 20);
        const settingsNow = getSettingsObject_();
        const yearsNow = Array.isArray(settingsNow.academicYears) ? settingsNow.academicYears.slice() : [];
        if (yearsNow.indexOf(value) === -1) yearsNow.push(value);
        putSetting_('academicYears', yearsNow, 'JSON', user.userId);
      }
      if (key === 'academicYears') {
        if (!Array.isArray(value) || value.length < 1 || value.length > 20) throw apiError_('VALIDATION_ERROR', 'Daftar tahun ajaran harus berisi 1 sampai 20 item.');
        value = Array.from(new Set(value.map(function (year) { return requiredString_(year, 'Tahun ajaran', 20); })));
        const currentActive = String(getSettingsObject_().activeAcademicYear || '');
        if (currentActive && value.indexOf(currentActive) === -1) value.push(currentActive);
      }
      if (key === 'schoolName') value = requiredString_(value, 'Nama sekolah', 150);
      if (typeof value === 'string' && value.length > 500) throw apiError_('VALIDATION_ERROR', 'Nilai pengaturan terlalu panjang.');
      putSetting_(key, value, typeof value === 'string' ? 'STRING' : 'JSON', user.userId);
    });
    addLog_(user, 'UPDATE_SETTINGS', 'Pengaturan', '', { keys: keys });
    return { settings: getSettingsObject_() };
  });
}

function getActiveTerm_(data) {
  const settings = getSettingsObject_();
  const academicYear = requiredString_(data.academicYear || settings.activeAcademicYear, 'Tahun ajaran', 20);
  const semester = String(data.semester || settings.activeSemester || '').toUpperCase();
  if (APP.SEMESTERS.indexOf(semester) === -1) throw apiError_('VALIDATION_ERROR', 'Semester harus GANJIL atau GENAP.');
  return { academicYear: academicYear, semester: semester };
}

function semesterLockKey_(academicYear, semester) {
  return 'lock:' + academicYear + ':' + semester;
}

function isSemesterLocked_(academicYear, semester) {
  const row = findByField_('Pengaturan', 'settingKey', semesterLockKey_(academicYear, semester), true);
  return row ? toBoolean_(parseJsonValue_(row.settingValue)) : false;
}

function assertSemesterOpen_(academicYear, semester) {
  if (isSemesterLocked_(academicYear, semester)) {
    throw apiError_('SEMESTER_LOCKED', 'Input nilai untuk semester ini sedang dikunci oleh admin.');
  }
}

function setSemesterLock_(data, user) {
  const term = getActiveTerm_(data);
  if (typeof data.locked !== 'boolean') throw apiError_('VALIDATION_ERROR', 'Status locked harus true atau false.');
  return withWriteLock_(function () {
    putSetting_(semesterLockKey_(term.academicYear, term.semester), data.locked, 'BOOLEAN', user.userId);
    addLog_(user, data.locked ? 'LOCK_SEMESTER' : 'UNLOCK_SEMESTER', 'Pengaturan', semesterLockKey_(term.academicYear, term.semester), term);
    return { academicYear: term.academicYear, semester: term.semester, locked: data.locked };
  });
}

/* -------------------------------------------------------------------------- */
/* Administrasi pengguna                                                       */
/* -------------------------------------------------------------------------- */

function listUsers_() {
  return { users: getRows_('Users').map(publicUser_) };
}

function normalizeRoles_(roles) {
  if (!Array.isArray(roles) || !roles.length) throw apiError_('VALIDATION_ERROR', 'Pilih minimal satu role.');
  const unique = Array.from(new Set(roles.map(function (role) { return String(role).toUpperCase(); })));
  if (unique.some(function (role) { return APP.ROLES.indexOf(role) === -1; })) {
    throw apiError_('VALIDATION_ERROR', 'Role pengguna tidak dikenal.');
  }
  return unique;
}

function createUser_(data, actor) {
  const username = requiredString_(data.username, 'Username', 60).toLowerCase();
  const fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
  const roles = normalizeRoles_(data.roles);
  const password = String(data.password || '');
  const credentials = createPasswordCredentials_(password);
  return withWriteLock_(function () {
    if (findByField_('Users', 'username', username, false)) throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
      isActive: true, mustChangePassword: toBoolean_(data.mustChangePassword), createdAt: now, updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(actor, 'CREATE', 'Users', record.userId, { username: username, roles: roles });
    return { user: publicUser_(record) };
  });
}

function updateUser_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current);
    if (data.username !== undefined) next.username = requiredString_(data.username, 'Username', 60).toLowerCase();
    if (data.fullName !== undefined) next.fullName = requiredString_(data.fullName, 'Nama lengkap', 150);
    if (data.roles !== undefined) next.roles = JSON.stringify(normalizeRoles_(data.roles));
    if (data.isActive !== undefined) next.isActive = data.isActive === true || String(data.isActive).toLowerCase() === 'true';
    const currentRoles = parseJsonArray_(current.roles);
    const nextRoles = parseJsonArray_(next.roles);
    if (currentRoles.indexOf('ADMIN') !== -1 && (!toBoolean_(next.isActive) || nextRoles.indexOf('ADMIN') === -1)) {
      const activeAdminCount = getRows_('Users').filter(function (row) { return toBoolean_(row.isActive) && parseJsonArray_(row.roles).indexOf('ADMIN') !== -1; }).length;
      if (activeAdminCount <= 1) throw apiError_('CONFLICT', 'Tidak dapat menonaktifkan atau menghapus role ADMIN terakhir.');
    }
    if (next.username !== current.username && findByField_('Users', 'username', next.username, false)) {
      throw apiError_('DUPLICATE', 'Username sudah digunakan.');
    }
    next.updatedAt = nowIso_();
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'UPDATE', 'Users', userId, { fields: ['username', 'fullName', 'roles', 'isActive'].filter(function (field) { return data[field] !== undefined; }) });
    return { user: publicUser_(next) };
  });
}

function resetUserPassword_(data, actor) {
  const userId = requiredString_(data.userId, 'ID pengguna', 80);
  const temporaryPassword = randomToken_().slice(0, 18) + 'aA7!';
  const credentials = createPasswordCredentials_(temporaryPassword);
  return withWriteLock_(function () {
    const current = findById_('Users', userId);
    if (!current) throw apiError_('NOT_FOUND', 'Pengguna tidak ditemukan.');
    const next = Object.assign({}, current, credentials, { mustChangePassword: true, updatedAt: nowIso_() });
    writeRecord_('Users', current._rowNumber, next);
    addLog_(actor, 'RESET_PASSWORD', 'Users', userId, {});
    return { userId: userId, temporaryPassword: temporaryPassword, mustChangePassword: true };
  });
}

/* -------------------------------------------------------------------------- */
/* CRUD master data khusus admin                                               */
/* -------------------------------------------------------------------------- */

function assertAdminEntity_(entity) {
  if (ADMIN_CRUD_ENTITIES.indexOf(entity) === -1) throw apiError_('BAD_REQUEST', 'Entitas tidak tersedia pada CRUD admin.');
}

function adminListEntity_(data) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const rows = getRows_(entity).map(function (row) { delete row._rowNumber; return row; });
  return { entity: entity, primaryKey: PRIMARY_KEYS[entity], records: rows };
}

function adminCreateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const input = data.record || {};
  return withWriteLock_(function () {
    const now = nowIso_();
    const record = Object.assign({}, input);
    const pk = PRIMARY_KEYS[entity];
    record[pk] = makeId_();
    if (SCHEMAS[entity].indexOf('createdAt') !== -1) record.createdAt = now;
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) record.updatedAt = now;
    normalizeEntityDefaults_(entity, record);
    validateEntityRecord_(entity, record, null);
    assertUniqueEntity_(entity, record, null);
    appendRecords_(entity, [record]);
    addLog_(user, 'CREATE', entity, record[pk], {});
    delete record._rowNumber;
    return { entity: entity, record: record };
  });
}

function adminUpdateEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  const changes = data.record || {};
  const pk = PRIMARY_KEYS[entity];
  const writableFields = SCHEMAS[entity].filter(function (field) {
    return field !== pk && field !== 'createdAt' && field !== 'createdBy';
  });
  Object.keys(changes).forEach(function (field) {
    if (writableFields.indexOf(field) === -1) throw apiError_('VALIDATION_ERROR', 'Kolom ' + field + ' tidak boleh diubah.');
  });
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    const next = Object.assign({}, current, changes);
    if (SCHEMAS[entity].indexOf('updatedAt') !== -1) next.updatedAt = nowIso_();
    normalizeEntityDefaults_(entity, next);
    validateEntityRecord_(entity, next, id);
    assertUniqueEntity_(entity, next, id);
    writeRecord_(entity, current._rowNumber, next);
    addLog_(user, 'UPDATE', entity, id, { fields: Object.keys(changes) });
    delete next._rowNumber;
    return { entity: entity, record: next };
  });
}

function adminDeleteEntity_(data, user) {
  const entity = String(data.entity || '');
  assertAdminEntity_(entity);
  const id = requiredString_(data.id, 'ID data', 100);
  return withWriteLock_(function () {
    const current = findById_(entity, id);
    if (!current) throw apiError_('NOT_FOUND', 'Data tidak ditemukan.');
    assertCanDeleteEntity_(entity, id);
    getSheet_(entity).deleteRow(current._rowNumber);
    invalidateReferenceCache_(entity);
    addLog_(user, 'DELETE', entity, id, {});
    return { deleted: true, entity: entity, id: id };
  });
}

function normalizeEntityDefaults_(entity, record) {
  if (entity === 'Jurusan') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Kelas') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Siswa') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
  if (entity === 'Mapel') {
    record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
    record.formativeWeight = record.formativeWeight === undefined || record.formativeWeight === '' ? 40 : Number(record.formativeWeight);
    record.summativeWeight = record.summativeWeight === undefined || record.summativeWeight === '' ? 60 : Number(record.summativeWeight);
  }
  if (entity === 'Pengampu') record.semester = String(record.semester || '').toUpperCase();
  if (entity === 'TemplateCP') record.isActive = record.isActive === undefined ? true : Boolean(record.isActive);
}

function validateEntityRecord_(entity, record, existingId) {
  if (entity === 'Jurusan') {
    requiredString_(record.code, 'Kode jurusan', 20);
    requiredString_(record.name, 'Nama jurusan', 100);
  } else if (entity === 'Kelas') {
    requiredString_(record.className, 'Nama kelas', 80);
    if (!findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan kelas tidak ditemukan.');
    if (['X', 'XI', 'XII'].indexOf(String(record.tingkat)) === -1) throw apiError_('VALIDATION_ERROR', 'Tingkat kelas harus X, XI, atau XII.');
    requiredString_(record.academicYear, 'Tahun ajaran kelas', 20);
    if (record.homeroomTeacherId && !userHasRole_(record.homeroomTeacherId, 'WALI_KELAS')) {
      throw apiError_('VALIDATION_ERROR', 'Wali kelas harus merupakan pengguna dengan role WALI_KELAS.');
    }
  } else if (entity === 'Siswa') {
    requiredString_(record.nis, 'NIS', 30);
    requiredString_(record.fullName, 'Nama siswa', 150);
    if (['L', 'P'].indexOf(String(record.gender || '').toUpperCase()) === -1) throw apiError_('VALIDATION_ERROR', 'Jenis kelamin harus L atau P.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas siswa tidak ditemukan.');
  } else if (entity === 'Mapel') {
    requiredString_(record.code, 'Kode mapel', 30);
    requiredString_(record.subjectName, 'Nama mapel', 150);
    if (APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1) throw apiError_('VALIDATION_ERROR', 'Kelompok mapel tidak valid.');
    const formative = asFiniteNumber_(record.formativeWeight, 'Bobot formatif', 0, 100);
    const summative = asFiniteNumber_(record.summativeWeight, 'Bobot sumatif', 0, 100);
    if (Math.abs(formative + summative - 100) > 0.001) throw apiError_('VALIDATION_ERROR', 'Bobot formatif dan sumatif harus berjumlah 100%.');
    if (record.jurusanId && !findById_('Jurusan', record.jurusanId)) throw apiError_('VALIDATION_ERROR', 'Jurusan mapel tidak ditemukan.');
  } else if (entity === 'Pengampu') {
    if (!userHasRole_(record.teacherId, 'GURU_MAPEL')) throw apiError_('VALIDATION_ERROR', 'Guru pengampu harus memiliki role GURU_MAPEL.');
    if (!findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mata pelajaran tidak ditemukan.');
    if (!findById_('Kelas', record.classId)) throw apiError_('VALIDATION_ERROR', 'Kelas tidak ditemukan.');
    requiredString_(record.academicYear, 'Tahun ajaran pengampu', 20);
    if (APP.SEMESTERS.indexOf(String(record.semester)) === -1) throw apiError_('VALIDATION_ERROR', 'Semester pengampu tidak valid.');
  } else if (entity === 'TemplateCP') {
    if (record.subjectId && !findById_('Mapel', record.subjectId)) throw apiError_('VALIDATION_ERROR', 'Mapel pada template tidak ditemukan.');
    const min = asFiniteNumber_(record.minScore, 'Nilai minimum', 0, 100);
    const max = asFiniteNumber_(record.maxScore, 'Nilai maksimum', 0, 100);
    if (min > max) throw apiError_('VALIDATION_ERROR', 'Nilai minimum tidak boleh lebih besar dari maksimum.');
    requiredString_(record.description, 'Deskripsi capaian', 1000);
    if (!record.subjectId && APP.SUBJECT_GROUPS.indexOf(String(record.subjectGroup)) === -1 && record.subjectGroup !== 'ALL') {
      throw apiError_('VALIDATION_ERROR', 'Template umum harus menggunakan ALL atau kelompok mapel yang valid.');
    }
  }
}

function assertUniqueEntity_(entity, record, existingId) {
  const fields = entity === 'Jurusan' ? ['code'] :
    entity === 'Mapel' ? ['code'] : entity === 'Siswa' ? ['nis'] : [];
  fields.forEach(function (field) {
    const duplicate = getRows_(entity).find(function (row) {
      return String(row[field]).toLowerCase() === String(record[field]).toLowerCase() &&
        String(row[PRIMARY_KEYS[entity]]) !== String(existingId || '');
    });
    if (duplicate) throw apiError_('DUPLICATE', field + ' sudah digunakan.');
  });
  if (entity === 'Pengampu') {
    const duplicateAssignment = getRows_('Pengampu').find(function (row) {
      return String(row.subjectId) === String(record.subjectId) && String(row.classId) === String(record.classId) &&
        String(row.academicYear) === String(record.academicYear) && String(row.semester) === String(record.semester) &&
        String(row.assignmentId) !== String(existingId || '');
    });
    if (duplicateAssignment) throw apiError_('DUPLICATE', 'Penugasan guru, mapel, kelas, tahun ajaran, dan semester sudah ada.');
  }
}

function assertCanDeleteEntity_(entity, id) {
  const references = {
    Jurusan: [['Kelas', 'jurusanId'], ['Mapel', 'jurusanId']],
    Kelas: [['Siswa', 'classId'], ['Pengampu', 'classId'], ['Absensi', 'classId'], ['Ekskul', 'classId'], ['P5', 'classId'], ['CatatanWali', 'classId']],
    Siswa: [['Nilai', 'studentId'], ['Absensi', 'studentId'], ['Ekskul', 'studentId'], ['P5', 'studentId'], ['CatatanWali', 'studentId']],
    Mapel: [['Pengampu', 'subjectId'], ['Nilai', 'subjectId'], ['TemplateCP', 'subjectId']]
  }[entity] || [];
  references.forEach(function (reference) {
    const inUse = getRows_(reference[0]).some(function (row) { return String(row[reference[1]]) === String(id); });
    if (inUse) throw apiError_('CONFLICT', 'Data masih digunakan pada sheet ' + reference[0] + '.');
  });
}

function userHasRole_(userId, role) {
  const user = findById_('Users', userId);
  return Boolean(user && toBoolean_(user.isActive) && parseJsonArray_(user.roles).indexOf(role) !== -1);
}

/* -------------------------------------------------------------------------- */
/* Impor siswa batch                                                           */
/* -------------------------------------------------------------------------- */

function importStudents_(data, actor) {
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > 1000) {
    throw apiError_('VALIDATION_ERROR', 'rows harus berisi 1 sampai 1000 data siswa.');
  }
  return withWriteLock_(function () {
    const now = nowIso_();
    const seenNis = {};
    const records = data.rows.map(function (row, index) {
      const classId = row.classId || data.classId;
      const record = {
        studentId: makeId_(), nis: requiredString_(row.nis, 'NIS baris ' + (index + 1), 30),
        nisn: String(row.nisn || ''), fullName: requiredString_(row.fullName, 'Nama siswa baris ' + (index + 1), 150),
        gender: String(row.gender || '').toUpperCase(), birthPlace: String(row.birthPlace || ''),
        birthDate: String(row.birthDate || ''), address: String(row.address || ''), classId: classId,
        enrollmentYear: String(row.enrollmentYear || ''), isActive: true, createdAt: now, updatedAt: now
      };
      validateEntityRecord_('Siswa', record, null);
      const nisKey = record.nis.toLowerCase();
      if (seenNis[nisKey] || findByField_('Siswa', 'nis', record.nis, false)) {
        throw apiError_('DUPLICATE', 'NIS duplikat ditemukan pada impor: ' + record.nis);
      }
      seenNis[nisKey] = true;
      return record;
    });
    appendRecords_('Siswa', records);
    addLog_(actor, 'IMPORT_CSV', 'Siswa', '', { count: records.length });
    return { imported: records.length };
  });
}

/* -------------------------------------------------------------------------- */
/* Guru mata pelajaran: penugasan, nilai, deskripsi, finalisasi                 */
/* -------------------------------------------------------------------------- */

function getTeacherAssignments_(data, user) {
  const term = getActiveTerm_(data);
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), assignments: enrichAssignments_(assignments) };
}

function enrichAssignments_(assignments) {
  return assignments.map(function (assignment) {
    const classRecord = findByIdCached_('Kelas', assignment.classId);
    const subject = findByIdCached_('Mapel', assignment.subjectId);
    return {
      assignmentId: assignment.assignmentId,
      class: classRecord ? { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat } : null,
      subject: subject ? { subjectId: subject.subjectId, subjectName: subject.subjectName, subjectGroup: subject.subjectGroup, formativeWeight: Number(subject.formativeWeight), summativeWeight: Number(subject.summativeWeight) } : null,
      academicYear: assignment.academicYear,
      semester: assignment.semester
    };
  });
}

function findByIdCached_(sheetName, id) {
  return getReferenceRows_(sheetName).find(function (row) { return String(row[PRIMARY_KEYS[sheetName]]) === String(id); }) || null;
}

function requireTeacherAssignment_(user, classId, subjectId, term) {
  const assignment = getReferenceRows_('Pengampu').find(function (row) {
    return String(row.teacherId) === String(user.userId) && String(row.classId) === String(classId) &&
      String(row.subjectId) === String(subjectId) && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  if (!assignment) throw apiError_('FORBIDDEN', 'Guru tidak ditugaskan pada mapel, kelas, atau semester tersebut.');
  return assignment;
}

function getTeacherGradeList_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mata pelajaran', 100);
  requireTeacherAssignment_(user, classId, subjectId, term);
  const classRecord = findById_('Kelas', classId);
  const subject = findById_('Mapel', subjectId);
  const students = getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); });
  const gradeMap = {};
  getRows_('Nilai').filter(function (row) {
    return String(row.classId) === classId && String(row.subjectId) === subjectId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }).forEach(function (grade) { gradeMap[String(grade.studentId)] = publicGrade_(grade); });
  return {
    term: term, locked: isSemesterLocked_(term.academicYear, term.semester),
    class: classRecord, subject: subject,
    students: students.map(function (student) { return { student: student, grade: gradeMap[String(student.studentId)] || null }; })
  };
}

function publicGrade_(grade) {
  const copy = Object.assign({}, grade);
  copy.formativeScores = parseJsonArray_(grade.formativeScores);
  copy.summativeScores = parseJsonArray_(grade.summativeScores);
  delete copy._rowNumber;  return copy;
}

function averageScores_(scores, label) {
  if (!Array.isArray(scores) || scores.length > 50) throw apiError_('VALIDATION_ERROR', label + ' harus berupa daftar maksimal 50 nilai.');
  if (scores.length === 0) return null;
  const values = scores.map(function (score) { return asFiniteNumber_(score, label, 0, 100); });
  return roundNumber_(values.reduce(function (sum, value) { return sum + value; }, 0) / values.length, 2);
}

function roundNumber_(value, decimals) {
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function calculateFinalScore_(formativeAverage, summativeAverage, subject) {
  if (formativeAverage === null || summativeAverage === null) return null;
  const formativeWeight = Number(subject.formativeWeight);
  const summativeWeight = Number(subject.summativeWeight);
  if (!Number.isFinite(formativeWeight) || !Number.isFinite(summativeWeight) || Math.abs(formativeWeight + summativeWeight - 100) > 0.001) {
    throw apiError_('CONFIGURATION_ERROR', 'Bobot nilai mapel harus berjumlah 100%.');
  }
  return roundNumber_((formativeAverage * formativeWeight / 100) + (summativeAverage * summativeWeight / 100), 2);
}

function createAchievementDescription_(score, subject) {
  if (score === null || score === undefined) return '';
  const templates = getReferenceRows_('TemplateCP').filter(function (template) {
    if (!toBoolean_(template.isActive)) return false;
    const matchesSubject = template.subjectId && String(template.subjectId) === String(subject.subjectId);
    const matchesGroup = !template.subjectId && (template.subjectGroup === 'ALL' || template.subjectGroup === subject.subjectGroup);
    return (matchesSubject || matchesGroup) && Number(score) >= Number(template.minScore) && Number(score) <= Number(template.maxScore);
  });
  templates.sort(function (left, right) {
    const leftSpecific = left.subjectId ? 1 : 0;
    const rightSpecific = right.subjectId ? 1 : 0;
    return rightSpecific - leftSpecific;
  });
  if (!templates.length) return 'Capaian pembelajaran pada ' + subject.subjectName + ' memperoleh nilai ' + score + '.';
  return String(templates[0].description)
    .replace(/\{subjectName\}/g, String(subject.subjectName))
    .replace(/\{score\}/g, String(score));
}

function saveTeacherGrade_(data, user) {
  const term = getActiveTerm_(data);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const subjectId = requiredString_(data.subjectId, 'ID mapel', 100);
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const formativeScores = data.formativeScores || [];
  const summativeScores = data.summativeScores || [];
  const descriptionSource = String(data.descriptionSource || 'AUTO').toUpperCase();
  if (['AUTO', 'MANUAL'].indexOf(descriptionSource) === -1) throw apiError_('VALIDATION_ERROR', 'Sumber deskripsi harus AUTO atau MANUAL.');
  return withWriteLock_(function () {
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, classId, subjectId, term);
    const student = findById_('Siswa', studentId);
    if (!student || String(student.classId) !== classId || !toBoolean_(student.isActive)) {
      throw apiError_('FORBIDDEN', 'Siswa tidak terdaftar aktif pada kelas yang ditugaskan.');
    }
    const subject = findById_('Mapel', subjectId);
    if (!subject || !toBoolean_(subject.isActive)) throw apiError_('NOT_FOUND', 'Mata pelajaran tidak ditemukan atau tidak aktif.');
    const current = getRows_('Nilai').find(function (row) {
      return String(row.studentId) === studentId && String(row.subjectId) === subjectId && String(row.classId) === classId &&
        String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
    });
    if (current && current.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi dan tidak dapat diubah.');
    if (current && String(current.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Draft nilai ini dibuat oleh guru lain.');

    const formativeAverage = averageScores_(formativeScores, 'Nilai formatif');
    const summativeAverage = averageScores_(summativeScores, 'Nilai sumatif');
    const finalScore = calculateFinalScore_(formativeAverage, summativeAverage, subject);
    const description = descriptionSource === 'MANUAL'
      ? requiredString_(data.achievementDescription, 'Deskripsi capaian', 1000)
      : createAchievementDescription_(finalScore, subject);
    const now = nowIso_();
    const record = {
      gradeId: current ? current.gradeId : makeId_(), studentId: studentId, subjectId: subjectId,
      classId: classId, teacherId: user.userId, academicYear: term.academicYear, semester: term.semester,
      formativeScores: JSON.stringify(formativeScores), summativeScores: JSON.stringify(summativeScores),
      formativeAverage: formativeAverage === null ? '' : formativeAverage,
      summativeAverage: summativeAverage === null ? '' : summativeAverage,
      finalScore: finalScore === null ? '' : finalScore,
      achievementDescription: description, descriptionSource: descriptionSource,
      status: 'DRAFT', finalizedAt: '', finalizedBy: '',
      createdAt: current ? current.createdAt : now, updatedAt: now, updatedBy: user.userId
    };
    if (current) writeRecord_('Nilai', current._rowNumber, record);
    else appendRecords_('Nilai', [record]);
    addLog_(user, current ? 'UPDATE_GRADE_DRAFT' : 'CREATE_GRADE_DRAFT', 'Nilai', record.gradeId, { studentId: studentId, subjectId: subjectId, classId: classId });
    delete record._rowNumber;
    record.formativeScores = formativeScores;
    record.summativeScores = summativeScores;
    return { grade: record };
  });
}

function finalizeTeacherGrade_(data, user) {
  const gradeId = requiredString_(data.gradeId, 'ID nilai', 100);
  return withWriteLock_(function () {
    const grade = findById_('Nilai', gradeId);
    if (!grade) throw apiError_('NOT_FOUND', 'Draft nilai tidak ditemukan.');
    const term = { academicYear: String(grade.academicYear), semester: String(grade.semester) };
    assertSemesterOpen_(term.academicYear, term.semester);
    requireTeacherAssignment_(user, grade.classId, grade.subjectId, term);
    if (String(grade.teacherId) !== String(user.userId)) throw apiError_('FORBIDDEN', 'Hanya guru pembuat draft yang dapat melakukan finalisasi.');
    if (grade.status === 'FINAL') throw apiError_('GRADE_FINAL', 'Nilai sudah difinalisasi.');
    if (grade.finalScore === '' || grade.finalScore === null || grade.finalScore === undefined) {
      throw apiError_('VALIDATION_ERROR', 'Nilai formatif dan sumatif harus terisi sebelum finalisasi.');
    }
    const next = Object.assign({}, grade, { status: 'FINAL', finalizedAt: nowIso_(), finalizedBy: user.userId, updatedAt: nowIso_(), updatedBy: user.userId });
    writeRecord_('Nilai', grade._rowNumber, next);
    addLog_(user, 'FINALIZE_GRADE', 'Nilai', gradeId, { studentId: grade.studentId, subjectId: grade.subjectId });
    return { grade: publicGrade_(next) };
  });
}

/* -------------------------------------------------------------------------- */
/* Wali kelas: daftar kelas, kelengkapan, absensi, ekskul, P5, catatan, rapor   */
/* -------------------------------------------------------------------------- */

function getHomeroomClassRecords_(user) {
  return getReferenceRows_('Kelas').filter(function (row) {
    return String(row.homeroomTeacherId) === String(user.userId) && toBoolean_(row.isActive);
  });
}

function getHomeroomClasses_(user) {
  const classes = getHomeroomClassRecords_(user).map(function (classRecord) {
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, tingkat: classRecord.tingkat,
      academicYear: classRecord.academicYear, jurusan: major ? major.name : '' };
  });
  return { classes: classes };
}

function requireHomeroomStudent_(user, studentId, classId) {
  const classRecord = getHomeroomClassRecords_(user).find(function (row) { return String(row.classId) === String(classId); });
  if (!classRecord) throw apiError_('FORBIDDEN', 'Wali kelas tidak ditetapkan pada kelas ini.');
  const student = findById_('Siswa', studentId);
  if (!student || String(student.classId) !== String(classId)) throw apiError_('FORBIDDEN', 'Siswa tidak berada di kelas wali tersebut.');
  return { student: student, classRecord: classRecord };
}

function getHomeroomStudents_(data, user) {
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  if (!getHomeroomClassRecords_(user).some(function (row) { return String(row.classId) === classId; })) {
    throw apiError_('FORBIDDEN', 'Kelas bukan tanggung jawab wali kelas ini.');
  }
  return { students: getRows_('Siswa').filter(function (row) { return String(row.classId) === classId && toBoolean_(row.isActive); }) };
}

function getGradeCompleteness_(data, homeroomUser) {
  const term = getActiveTerm_(data);
  const allowedClasses = homeroomUser ? getHomeroomClassRecords_(homeroomUser) : getReferenceRows_('Kelas').filter(function (row) { return toBoolean_(row.isActive); });
  const classIds = allowedClasses.map(function (row) { return String(row.classId); });
  const students = getRows_('Siswa').filter(function (row) { return classIds.indexOf(String(row.classId)) !== -1 && toBoolean_(row.isActive); });
  const assignments = getReferenceRows_('Pengampu').filter(function (row) {
    return classIds.indexOf(String(row.classId)) !== -1 && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const gradeByKey = {};
  grades.forEach(function (grade) {
    gradeByKey[[grade.classId, grade.studentId, grade.subjectId].join('|')] = grade;
  });
  const result = allowedClasses.map(function (classRecord) {
    const classStudents = students.filter(function (student) { return String(student.classId) === String(classRecord.classId); });
    const classAssignments = assignments.filter(function (assignment) { return String(assignment.classId) === String(classRecord.classId); });
    let expected = 0;
    let finalized = 0;
    let drafts = 0;
    classAssignments.forEach(function (assignment) {
      classStudents.forEach(function (student) {
        expected += 1;
        const grade = gradeByKey[[classRecord.classId, student.studentId, assignment.subjectId].join('|')];
        if (grade && grade.status === 'FINAL') finalized += 1;
        else if (grade && grade.status === 'DRAFT') drafts += 1;
      });
    });
    const major = findByIdCached_('Jurusan', classRecord.jurusanId);
    return { classId: classRecord.classId, className: classRecord.className, jurusan: major ? major.name : '',
      studentCount: classStudents.length, subjectCount: classAssignments.length, expected: expected,
      finalized: finalized, drafts: drafts, missing: expected - finalized - drafts,
      completionPercent: expected ? roundNumber_(finalized * 100 / expected, 1) : 0 };
  });
  return { term: term, locked: isSemesterLocked_(term.academicYear, term.semester), classes: result };
}

function upsertStudentRecord_(sheetName, primaryKey, uniqueFields, record) {
  const existing = getRows_(sheetName).find(function (row) {
    return uniqueFields.every(function (field) { return String(row[field]) === String(record[field]); });
  });
  if (existing) {
    record[primaryKey] = existing[primaryKey];
    record.createdAt = existing.createdAt;
    writeRecord_(sheetName, existing._rowNumber, record);
    return record;
  }
  record[primaryKey] = record[primaryKey] || makeId_();
  appendRecords_(sheetName, [record]);
  return record;
}

function saveAttendance_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    sakitDays: asFiniteNumber_(data.sakitDays, 'Jumlah sakit', 0, 366),
    izinDays: asFiniteNumber_(data.izinDays, 'Jumlah izin', 0, 366),
    alphaDays: asFiniteNumber_(data.alphaDays, 'Jumlah alpa', 0, 366),
    updatedAt: nowIso_(), updatedBy: user.userId
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('Absensi', 'attendanceId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_ATTENDANCE', 'Absensi', saved.attendanceId, { studentId: studentId });
    return { attendance: saved };
  });
}

function saveExtracurricular_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const activityName = requiredString_(data.activityName, 'Nama ekstrakurikuler', 150);
  const now = nowIso_();
  return withWriteLock_(function () {
    let record;
    if (data.extracurricularId) {
      const current = findById_('Ekskul', data.extracurricularId);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data ekstrakurikuler tidak dapat diubah.');
      record = Object.assign({}, current, { activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''), updatedAt: now });
      writeRecord_('Ekskul', current._rowNumber, record);
    } else {
      record = { extracurricularId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
        semester: term.semester, activityName: activityName, achievement: String(data.achievement || ''), description: String(data.description || ''),
        createdAt: now, updatedAt: now, createdBy: user.userId };
      appendRecords_('Ekskul', [record]);
    }
    addLog_(user, 'SAVE_EXTRACURRICULAR', 'Ekskul', record.extracurricularId, { studentId: studentId });
    return { extracurricular: record };
  });
}

function saveP5_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const record = {
    p5Id: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear, semester: term.semester,
    theme: requiredString_(data.theme, 'Tema projek', 150), dimension: requiredString_(data.dimension, 'Dimensi', 150),
    achievementLevel: requiredString_(data.achievementLevel, 'Tingkat capaian', 50), description: String(data.description || ''),
    createdAt: nowIso_(), updatedAt: nowIso_(), createdBy: user.userId
  };
  return withWriteLock_(function () {
    if (data.p5Id) {
      const current = findById_('P5', data.p5Id);
      if (!current || current.studentId !== studentId || current.classId !== classId || current.academicYear !== term.academicYear || current.semester !== term.semester) throw apiError_('FORBIDDEN', 'Data P5 tidak dapat diubah.');
      record.p5Id = current.p5Id;
      record.createdAt = current.createdAt;
      record.createdBy = current.createdBy;
      writeRecord_('P5', current._rowNumber, record);
    } else {
      appendRecords_('P5', [record]);
    }
    addLog_(user, 'SAVE_P5', 'P5', record.p5Id, { studentId: studentId });
    return { p5: record };
  });
}

function saveHomeroomNote_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  requireHomeroomStudent_(user, studentId, classId);
  const note = requiredString_(data.note, 'Catatan wali kelas', 2000);
  const record = {
    noteId: makeId_(), studentId: studentId, classId: classId, academicYear: term.academicYear,
    semester: term.semester, homeroomTeacherId: user.userId, note: note, createdAt: nowIso_(), updatedAt: nowIso_()
  };
  return withWriteLock_(function () {
    const saved = upsertStudentRecord_('CatatanWali', 'noteId', ['studentId', 'academicYear', 'semester'], record);
    addLog_(user, 'SAVE_HOMEROOM_NOTE', 'CatatanWali', saved.noteId, { studentId: studentId });
    return { note: saved };
  });
}

function getStudentReport_(data, user) {
  const studentId = requiredString_(data.studentId, 'ID siswa', 100);
  const classId = requiredString_(data.classId, 'ID kelas', 100);
  const term = getActiveTerm_(data);
  const owned = requireHomeroomStudent_(user, studentId, classId);
  const grades = getRows_('Nilai').filter(function (row) {
    return String(row.studentId) === studentId && String(row.classId) === classId &&
      String(row.academicYear) === term.academicYear && String(row.semester) === term.semester && row.status === 'FINAL';
  }).map(function (grade) {
    const subject = findByIdCached_('Mapel', grade.subjectId);
    return { grade: publicGrade_(grade), subject: subject };
  }).sort(function (left, right) {
    const groupOrder = APP.SUBJECT_GROUPS;
    const leftGroup = left.subject ? groupOrder.indexOf(left.subject.subjectGroup) : 99;
    const rightGroup = right.subject ? groupOrder.indexOf(right.subject.subjectGroup) : 99;
    if (leftGroup !== rightGroup) return leftGroup - rightGroup;
    return String(left.subject ? left.subject.subjectName : '').localeCompare(String(right.subject ? right.subject.subjectName : ''));
  });
  const attendance = getRows_('Absensi').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || { sakitDays: 0, izinDays: 0, alphaDays: 0 };
  const extracurriculars = getRows_('Ekskul').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const p5Records = getRows_('P5').filter(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  });
  const note = getRows_('CatatanWali').find(function (row) {
    return String(row.studentId) === studentId && String(row.academicYear) === term.academicYear && String(row.semester) === term.semester;
  }) || null;
  const major = findByIdCached_('Jurusan', owned.classRecord.jurusanId);
  const reportSettings = getSettingsObject_();
  return {
    term: term,
    school: {
      schoolName: reportSettings.schoolName || APP.NAME,
      schoolAddress: reportSettings.schoolAddress || '',
      principalName: reportSettings.principalName || '',
      principalNip: reportSettings.principalNip || '',
      schoolLogoUrl: reportSettings.schoolLogoUrl || ''
    },
    student: owned.student,
    class: Object.assign({}, owned.classRecord, { jurusanName: major ? major.name : '' }),
    grades: grades,
    attendance: attendance,
    extracurriculars: extracurriculars,
    p5: p5Records,
    homeroomNote: note ? note.note : '',
    homeroomTeacher: publicUser_(user)
  };
}

/* -------------------------------------------------------------------------- */
/* Seed data dummy                                                             */
/* -------------------------------------------------------------------------- */

/** Jalankan manual sekali. Password awal ditampilkan satu kali lewat dialog spreadsheet dan hasil eksekusi fungsi. */
function seedDummyData() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) throw new Error('Seed dibatalkan: sheet Users sudah berisi akun.');

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now);
    const teacher = createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now);
    const homeroom = createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now);
    appendRecords_('Users', [admin, teacher, homeroom]);

    const majorRpl = { jurusanId: makeId_(), code: 'RPL', name: 'Rekayasa Perangkat Lunak', isActive: true, createdAt: now, updatedAt: now };
    const majorTkr = { jurusanId: makeId_(), code: 'TKR', name: 'Teknik Kendaraan Ringan', isActive: true, createdAt: now, updatedAt: now };
    const majorTpm = { jurusanId: makeId_(), code: 'TPM', name: 'Teknik Pemesinan', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Jurusan', [majorRpl, majorTkr, majorTpm]);

    const classRpl = { classId: makeId_(), className: 'X RPL 1', jurusanId: majorRpl.jurusanId, tingkat: 'X', academicYear: '2026/2027', homeroomTeacherId: homeroom.userId, isActive: true, createdAt: now, updatedAt: now };
    const classTkr = { classId: makeId_(), className: 'XI TKR 1', jurusanId: majorTkr.jurusanId, tingkat: 'XI', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    const classTpm = { classId: makeId_(), className: 'XII TPM 1', jurusanId: majorTpm.jurusanId, tingkat: 'XII', academicYear: '2026/2027', homeroomTeacherId: '', isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Kelas', [classRpl, classTkr, classTpm]);

    const students = [
      seedStudent_('DUMMY-001', 'Siswa Contoh Satu', classRpl.classId, now),
      seedStudent_('DUMMY-002', 'Siswa Contoh Dua', classRpl.classId, now),
      seedStudent_('DUMMY-003', 'Siswa Contoh Tiga', classRpl.classId, now),
      seedStudent_('DUMMY-004', 'Siswa Contoh Empat', classTkr.classId, now),
      seedStudent_('DUMMY-005', 'Siswa Contoh Lima', classTpm.classId, now)
    ];
    appendRecords_('Siswa', students);

    const subjectGeneral = { subjectId: makeId_(), code: 'INF-UM', subjectName: 'Informatika', subjectGroup: 'UMUM', jurusanId: '', formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectBase = { subjectId: makeId_(), code: 'DP-RPL', subjectName: 'Dasar Pemrograman', subjectGroup: 'DASAR_PROGRAM_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    const subjectFocus = { subjectId: makeId_(), code: 'PW-RPL', subjectName: 'Pemrograman Web', subjectGroup: 'KONSENTRASI_KEAHLIAN', jurusanId: majorRpl.jurusanId, formativeWeight: 40, summativeWeight: 60, isActive: true, createdAt: now, updatedAt: now };
    appendRecords_('Mapel', [subjectGeneral, subjectBase, subjectFocus]);

    appendRecords_('Pengampu', [{ assignmentId: makeId_(), teacherId: teacher.userId, subjectId: subjectFocus.subjectId,
      classId: classRpl.classId, academicYear: '2026/2027', semester: 'GANJIL', createdAt: now, createdBy: admin.userId }]);

    const templates = [
      { minScore: 0, maxScore: 59, description: 'Memerlukan pendampingan untuk memahami konsep dasar {subjectName} dan menerapkannya dalam tugas pembelajaran.' },
      { minScore: 60, maxScore: 74, description: 'Mulai memahami konsep {subjectName}; perlu meningkatkan ketepatan dan kemandirian dalam penerapannya.' },
      { minScore: 75, maxScore: 89, description: 'Menunjukkan pemahaman yang baik pada {subjectName} dan mampu menerapkannya dalam sebagian besar tugas.' },
      { minScore: 90, maxScore: 100, description: 'Menunjukkan penguasaan sangat baik pada {subjectName} serta mampu menerapkan konsep secara mandiri dan konsisten.' }
    ].map(function (item) {
      return { templateId: makeId_(), subjectId: '', subjectGroup: 'ALL', minScore: item.minScore, maxScore: item.maxScore,
        description: item.description, isActive: true, createdAt: now, updatedAt: now };
    });
    appendRecords_('TemplateCP', templates);

    addLog_(null, 'SEED_DUMMY_DATA', 'SYSTEM', '', { accountCount: 3, studentCount: students.length });
    const credentials = [
      { username: 'admin', password: adminPassword, role: 'ADMIN' },
      { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
      { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
    ];
    return { seeded: true, userCount: 3, studentCount: students.length, credentials: credentials };
  });
  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dummy dibuat. Simpan password ini sekarang; password tidak disimpan plaintext di sheet.\n\n' + credentialLines);
  } catch (error) {
    console.log('Akun dummy dibuat. Ambil password dari hasil eksekusi fungsi seedDummyData sekarang.');
  }
  return result;
}

/**
 * Buat akun Admin pertama tanpa menambahkan data dummy.
 * Isi Script Properties INITIAL_ADMIN_USERNAME, INITIAL_ADMIN_NAME (opsional),
 * dan INITIAL_ADMIN_PASSWORD, lalu jalankan fungsi ini manual dari editor.
 * Password property dihapus setelah akun berhasil dibuat.
 */
function createInitialAdminFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('INITIAL_ADMIN_USERNAME') || 'admin').trim().toLowerCase();
  const fullName = String(properties.getProperty('INITIAL_ADMIN_NAME') || 'Administrator Sekolah').trim();
  const password = String(properties.getProperty('INITIAL_ADMIN_PASSWORD') || '');

  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username Admin harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const hasActiveAdmin = users.some(function (item) {
      return toBoolean_(item.isActive) && parseJsonArray_(item.roles).indexOf('ADMIN') !== -1;
    });
    if (hasActiveAdmin) {
      throw new Error('Akun Admin aktif sudah ada. Pembuatan Admin awal dibatalkan.');
    }
    if (users.some(function (item) { return String(item.username || '').toLowerCase() === username; })) {
      throw new Error('Username sudah digunakan. Ubah INITIAL_ADMIN_USERNAME di Script Properties.');
    }

    const now = nowIso_();
    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: fullName || 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: true,
      createdAt: now,
      updatedAt: now
    }, createPasswordCredentials_(password));

    appendRecords_('Users', [record]);
    addLog_(null, 'BOOTSTRAP_ADMIN', 'Users', record.userId, { username: username });
    return { created: true, username: username, role: 'ADMIN', mustChangePassword: true };
  });

  // Hapus rahasia setelah sukses; password tidak dikembalikan atau dicatat ke log.
  properties.deleteProperty('INITIAL_ADMIN_PASSWORD');
  properties.deleteProperty('INITIAL_ADMIN_USERNAME');
  properties.deleteProperty('INITIAL_ADMIN_NAME');
  return result;
}

/**
 * Seed satu akun Admin saja (tanpa siswa/kelas/mapel dummy).
 * Password dibuat acak, ditampilkan satu kali lewat dialog spreadsheet
 * atau Execution log. Sheet Users harus kosong.
 */
function seedAdminOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    if (users.length > 0) {
      throw new Error('Seed Admin dibatalkan: sheet Users tidak kosong. Jangan menimpa akun yang sudah ada.');
    }
    const password = randomToken_().slice(0, 20) + 'aA7!';
    const now = nowIso_();
    const admin = createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], password, now);
    appendRecords_('Users', [admin]);
    addLog_(null, 'SEED_INITIAL_ADMIN', 'Users', admin.userId, { username: 'admin' });
    return { username: 'admin', password: password, role: 'ADMIN' };
  });

  const message = 'Akun Admin berhasil dibuat. Simpan password ini sekarang; password tidak disimpan dalam bentuk asli di Google Sheets.\\n\\nUsername: ' +
    result.username + '\\nPassword: ' + result.password;
  try {
    SpreadsheetApp.getUi().alert(message);
  } catch (error) {
    console.log(message);
  }
  return { created: true, username: result.username, role: result.role, note: 'Ambil password satu kali dari dialog atau Execution log.' };
}

/**
 * Seed akun saja: hanya menulis ke sheet Users.
 * Tidak membuat/mengubah data Jurusan, Kelas, Siswa, Mapel, Pengampu, atau sheet lain.
 * Jalankan manual satu kali dari editor Apps Script. Password acak ditampilkan satu kali.
 */
function seedUsersOnly() {
  setupApp();
  const result = withWriteLock_(function () {
    if (getRows_('Users').length > 0) {
      throw new Error('Seed dibatalkan: sheet Users sudah berisi akun. Kosongkan hanya jika yakin ini database uji, atau gunakan reset password.');
    }

    const adminPassword = randomToken_().slice(0, 16) + 'aA7!';
    const teacherPassword = randomToken_().slice(0, 16) + 'bB8!';
    const homeroomPassword = randomToken_().slice(0, 16) + 'cC9!';
    const now = nowIso_();

    const accounts = [
      createSeedUser_('admin', 'Administrator Sekolah', ['ADMIN'], adminPassword, now),
      createSeedUser_('guru.rpl', 'Guru Produktif RPL', ['GURU_MAPEL'], teacherPassword, now),
      createSeedUser_('wali.rpl', 'Wali Kelas X RPL 1', ['WALI_KELAS'], homeroomPassword, now)
    ];

    appendRecords_('Users', accounts);
    addLog_(null, 'SEED_USERS_ONLY', 'Users', '', { accountCount: accounts.length });

    return {
      seeded: true,
      userCount: accounts.length,
      credentials: [
        { username: 'admin', password: adminPassword, role: 'ADMIN' },
        { username: 'guru.rpl', password: teacherPassword, role: 'GURU_MAPEL' },
        { username: 'wali.rpl', password: homeroomPassword, role: 'WALI_KELAS' }
      ]
    };
  });

  const credentialLines = result.credentials.map(function (item) {
    return item.role + ' | ' + item.username + ' | ' + item.password;
  }).join('\\n');
  try {
    SpreadsheetApp.getUi().alert('Akun dibuat hanya pada sheet Users. Simpan password berikut sekarang; password tidak disimpan plaintext di sheet.\\n\\n' + credentialLines);
  } catch (error) {
    console.log('Akun Users dibuat. Ambil password dari hasil eksekusi seedUsersOnly sekarang.');
  }
  return result;
}

/**
 * Pemulihan akses Admin: buat atau atur ulang akun pada sheet Users saja.
 * Set Script Properties ADMIN_RECOVERY_USERNAME (opsional, default: admin)
 * dan ADMIN_RECOVERY_PASSWORD (password pilihan pengguna, 10-128 karakter).
 * Password di-hash sebelum disimpan dan property rahasia dihapus setelah berhasil.
 */
function setAdminPasswordFromProperties() {
  setupApp();
  const properties = PropertiesService.getScriptProperties();
  const username = String(properties.getProperty('ADMIN_RECOVERY_USERNAME') || 'admin').trim().toLowerCase();
  const password = String(properties.getProperty('ADMIN_RECOVERY_PASSWORD') || '');
  if (!/^[a-z0-9._-]{3,60}$/.test(username)) {
    throw new Error('Username harus 3-60 karakter: huruf kecil, angka, titik, garis bawah, atau tanda hubung.');
  }
  validatePassword_(password);

  const result = withWriteLock_(function () {
    const users = getRows_('Users');
    const existing = users.find(function (item) { return String(item.username || '').toLowerCase() === username; });
    const credentials = createPasswordCredentials_(password);
    const now = nowIso_();

    if (existing) {
      const next = Object.assign({}, existing, credentials, {
        roles: JSON.stringify(['ADMIN']),
        isActive: true,
        updatedAt: now
      });
      writeRecord_('Users', existing._rowNumber, next);
      addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', existing.userId, { username: username, action: 'RESET_EXISTING' });
      return { success: true, username: username, action: 'password-reset' };
    }

    const record = Object.assign({
      userId: makeId_(),
      username: username,
      fullName: 'Administrator Sekolah',
      roles: JSON.stringify(['ADMIN']),
      isActive: true,
      mustChangePassword: false,
      createdAt: now,
      updatedAt: now
    }, credentials);
    appendRecords_('Users', [record]);
    addLog_(null, 'ADMIN_PASSWORD_RECOVERY', 'Users', record.userId, { username: username, action: 'CREATED' });
    return { success: true, username: username, action: 'created' };
  });

  properties.deleteProperty('ADMIN_RECOVERY_PASSWORD');
  properties.deleteProperty('ADMIN_RECOVERY_USERNAME');
  return result;
}

function createSeedUser_(username, fullName, roles, password, now) {
  return Object.assign({ userId: makeId_(), username: username, fullName: fullName, roles: JSON.stringify(roles),
    isActive: true, mustChangePassword: true, createdAt: now, updatedAt: now }, createPasswordCredentials_(password));
}

function seedStudent_(nis, fullName, classId, now) {
  return { studentId: makeId_(), nis: nis, nisn: '', fullName: fullName, gender: 'L', birthPlace: '', birthDate: '',
    address: 'Data dummy untuk pengujian', classId: classId, enrollmentYear: '2026', isActive: true, createdAt: now, updatedAt: now };
}