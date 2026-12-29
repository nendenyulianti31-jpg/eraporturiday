'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const backend = fs.readFileSync(path.join(__dirname, '..', 'Code.gs'), 'utf8');
const api = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'src', 'api.js'), 'utf8');
const bendaharaPage = fs.readFileSync(
  path.join(__dirname, '..', '..', 'frontend', 'src', 'pages', 'BendaharaPage.jsx'),
  'utf8'
);

function extractFunction(name) {
  const start = backend.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, 'Missing backend function: ' + name);
  const end = backend.indexOf('\nfunction ', start + 10);
  return backend.slice(start, end === -1 ? backend.length : end);
}

function apiError(code, message) {
  return Object.assign(new Error(message), { code });
}

function createPaymentIdentityValidator() {
  return new Function('apiError_', extractFunction('assertBendaharaPaymentMatchesBill_') +
    '; return assertBendaharaPaymentMatchesBill_;')(apiError);
}

const assertPaymentMatchesBill = createPaymentIdentityValidator();

function createPaymentCreationValidator() {
  return new Function('apiError_', 'assertBendaharaPaymentMatchesBill_',
    extractFunction('assertBendaharaPaymentCreation_') +
    '; return assertBendaharaPaymentCreation_;')(apiError, assertPaymentMatchesBill);
}

const assertPaymentCreation = createPaymentCreationValidator();

function createDecisionBuilder() {
  return new Function('apiError_', 'assertBendaharaPaymentMatchesBill_',
    extractFunction('buildBendaharaPaymentDecision_') +
    '; return buildBendaharaPaymentDecision_;')(apiError, assertPaymentMatchesBill);
}

function createGenericWriteGuard() {
  const parsePayload = (row) => JSON.parse(row.payloadJson || '{}');
  return new Function('apiError_', 'parseSIAKADPayload_',
    extractFunction('assertBendaharaFinanceGenericWrite_') +
    '; return assertBendaharaFinanceGenericWrite_;')(apiError, parsePayload);
}

const buildDecision = createDecisionBuilder();
const guardGenericWrite = createGenericWriteGuard();

function createDecisionEndpointHarness(initialRecords, options = {}) {
  const records = initialRecords.map((record) => ({
    recordId: 'bendahara.finance::' + record.id,
    moduleKey: 'bendahara.finance',
    payloadJson: JSON.stringify(record),
    createdAt: '2026-12-28T00:00:00.000Z',
    createdBy: 'seed',
    updatedAt: '2026-12-28T00:00:00.000Z',
    updatedBy: 'seed'
  }));
  let writeCount = 0;
  let flushCount = 0;
  let idCount = 0;
  let logCount = 0;

  const getRows = (sheetName) => sheetName === 'DataSIAKAD'
    ? records.map((row, index) => ({ ...row, _rowNumber: index + 2 }))
    : [];
  const writeRecord = (sheetName, rowNumber, record) => {
    assert.equal(sheetName, 'DataSIAKAD');
    writeCount += 1;
    const failures = Array.isArray(options.failWriteAt) ? options.failWriteAt : [options.failWriteAt];
    if (failures.includes(writeCount)) throw new Error('Simulated write failure');
    const index = rowNumber - 2;
    assert.ok(records[index], 'row must exist when writing');
    records[index] = { ...record };
  };
  const appendRecords = (sheetName, newRecords) => {
    assert.equal(sheetName, 'DataSIAKAD');
    newRecords.forEach((record) => records.push({ ...record }));
    if (options.failAfterReceiptAppend) throw new Error('Simulated append response failure');
  };
  const deleteRecord = (sheetName, rowNumber) => {
    assert.equal(sheetName, 'DataSIAKAD');
    records.splice(rowNumber - 2, 1);
  };
  const endpoint = new Function(
    'requireRole_', 'requiredString_', 'withWriteLock_', 'getRows_',
    'parseSIAKADPayload_', 'apiError_', 'nowIso_', 'makeId_',
    'buildBendaharaPaymentDecision_', 'writeRecord_', 'appendRecords_',
    'deleteRecord_', 'addLog_', 'SpreadsheetApp',
    extractFunction('decideBendaharaPayment_') + '; return decideBendaharaPayment_;'
  )(
    (user, allowed) => {
      if (!(user.roles || []).some((role) => allowed.includes(role))) {
        throw apiError('FORBIDDEN', 'Role tidak diizinkan.');
      }
    },
    (value, label) => {
      const text = String(value || '').trim();
      if (!text) throw apiError('VALIDATION_ERROR', label + ' wajib diisi.');
      return text;
    },
    (callback) => callback(),
    getRows,
    (row) => JSON.parse(row.payloadJson || '{}'),
    apiError,
    () => '2026-12-29T01:00:00.000Z',
    () => 'id-' + (++idCount),
    buildDecision,
    writeRecord,
    appendRecords,
    deleteRecord,
    () => { logCount += 1; },
    { flush: () => { flushCount += 1; } }
  );

  return {
    decide: (data, user = { userId: 'bendahara-1', roles: ['BENDAHARA'] }) => endpoint(data, user),
    records,
    get state() { return { writeCount, flushCount, logCount }; }
  };
}

function readHarnessRecords(harness) {
  return harness.records.map((row) => JSON.parse(row.payloadJson));
}

function samplePayment(overrides = {}) {
  return {
    id: 'BYR-1', recordType: 'payment', status: 'Menunggu Verifikasi',
    billId: 'TAG-1', student: 'Siswa A', nis: '1001', className: 'X-RPL.1',
    item: 'SPP', amount: 400000, date: '2026-12-28', method: 'Transfer',
    ...overrides
  };
}

function sampleBill(overrides = {}) {
  return {
    id: 'TAG-1', recordType: 'bill', student: 'Siswa A', nis: '1001',
    className: 'X-RPL.1', item: 'SPP',
    amount: 1000000, paidAmount: 200000, ...overrides
  };
}

test('approval updates payment, adds exact amount to bill, and prepares linked receipt', () => {
  const payment = samplePayment();
  const bill = sampleBill();
  const result = buildDecision(payment, bill, true, '', { userId: 'bendahara-1' },
    '2026-12-29T01:00:00.000Z', 'KWT-2026-12345678');

  assert.equal(result.payment.status, 'Terverifikasi');
  assert.equal(result.payment.verifiedAt, '2026-12-29T01:00:00.000Z');
  assert.equal(result.payment.verifiedBy, 'bendahara-1');
  assert.equal(result.payment.verifiedByUserId, 'bendahara-1');
  assert.equal(result.payment.decidedByUserId, 'bendahara-1');
  assert.equal(result.bill.paidAmount, 600000);
  assert.equal(result.receipt.paymentId, payment.id);
  assert.equal(result.receipt.billId, bill.id);
  assert.equal(result.receipt.amount, payment.amount);
  assert.equal(result.receipt.recordType, 'receipt');
});

test('approval rejects payment when the linked bill belongs to another student or class', () => {
  assert.throws(
    () => buildDecision(samplePayment({ nis: '9009' }), sampleBill(), true,
      '', { userId: 'bendahara-1' }, '2026-12-29T01:00:00.000Z', 'KWT-1'),
    (error) => error.code === 'DATA_INCONSISTENT'
  );
  assert.throws(
    () => buildDecision(samplePayment({ student: 'Siswa B' }), sampleBill(), true,
      '', { userId: 'bendahara-1' }, '2026-12-29T01:00:00.000Z', 'KWT-1'),
    (error) => error.code === 'DATA_INCONSISTENT'
  );
  assert.throws(
    () => buildDecision(samplePayment({ className: 'XI-RPL.1' }), sampleBill(), true,
      '', { userId: 'bendahara-1' }, '2026-12-29T01:00:00.000Z', 'KWT-1'),
    (error) => error.code === 'DATA_INCONSISTENT'
  );
});

test('payment creation validates the linked bill identity and unique transfer reference', () => {
  const bill = sampleBill();
  assert.doesNotThrow(() => assertPaymentCreation(samplePayment(), [bill]));
  assert.doesNotThrow(() => assertPaymentCreation(samplePayment({ student: 'Siswa   A' }), [bill]));
  assert.throws(
    () => assertPaymentCreation(samplePayment({ nis: '9009' }), [bill]),
    (error) => error.code === 'DATA_INCONSISTENT'
  );
  assert.throws(
    () => assertPaymentCreation(samplePayment({ reference: 'TRF-1' }), [
      bill, samplePayment({ id: 'BYR-OLD', reference: 'trf-1' })
    ]),
    (error) => error.code === 'CONFLICT'
  );
  assert.throws(
    () => assertPaymentCreation(samplePayment(), []),
    (error) => error.code === 'NOT_FOUND'
  );
});

test('generic finance payment creation calls the backend bill and duplicate-reference guard', () => {
  const save = extractFunction('saveSIAKADRecord_');
  assert.match(save, /assertBendaharaPaymentCreation_\(record, financeRecords\)/);
  assert.match(backend, /function assertBendaharaPaymentCreation_/);
});

test('approval rejects an amount above the latest remaining balance', () => {
  assert.throws(
    () => buildDecision(samplePayment({ amount: 900000 }), sampleBill(),
      true, '', { userId: 'bendahara-1' }, '2026-12-29T01:00:00.000Z', 'KWT-1'),
    (error) => error.code === 'CONFLICT'
  );
});

test('rejection only changes payment decision and does not change bill or create receipt', () => {
  const payment = samplePayment();
  const bill = sampleBill();
  const result = buildDecision(payment, null, false, 'Bukti tidak sesuai',
    { userId: 'bendahara-1' }, '2026-12-29T01:00:00.000Z', '');

  assert.equal(result.payment.status, 'Ditolak');
  assert.equal(result.payment.decisionNote, 'Bukti tidak sesuai');
  assert.equal(result.bill, null);
  assert.equal(result.receipt, null);
  assert.equal(bill.paidAmount, 200000);
});

test('decision builder rejects already processed payments and missing rejection reasons', () => {
  assert.throws(
    () => buildDecision(samplePayment({ status: 'Terverifikasi' }), sampleBill(),
      true, '', { userId: 'bendahara-1' }, '2026-12-29T01:00:00.000Z', 'KWT-1'),
    (error) => error.code === 'CONFLICT'
  );
  assert.throws(
    () => buildDecision(samplePayment(), null, false, ' ',
      { userId: 'bendahara-1' }, '2026-12-29T01:00:00.000Z', ''),
    (error) => error.code === 'VALIDATION_ERROR'
  );
});

test('generic finance writes allow new pending payments but block payment decisions and receipts', () => {
  assert.doesNotThrow(() => guardGenericWrite(samplePayment(), null));
  assert.throws(
    () => guardGenericWrite(samplePayment({ status: 'Terverifikasi', verifiedAt: '2026-12-29' }), null),
    (error) => error.code === 'FORBIDDEN'
  );
  const pendingRow = { payloadJson: JSON.stringify(samplePayment()) };
  assert.throws(
    () => guardGenericWrite(samplePayment(), pendingRow),
    (error) => error.code === 'FORBIDDEN'
  );
  assert.throws(
    () => guardGenericWrite({ id: 'KWT-1', recordType: 'receipt' }, null),
    (error) => error.code === 'FORBIDDEN'
  );
});

test('generic finance writes cannot alter paid totals or reduce a bill below the paid amount', () => {
  const previous = sampleBill();
  const row = { payloadJson: JSON.stringify(previous) };
  assert.doesNotThrow(() => guardGenericWrite({ ...previous, amount: 1200000 }, row));
  assert.throws(
    () => guardGenericWrite({ ...previous, paidAmount: 700000 }, row),
    (error) => error.code === 'FORBIDDEN'
  );
  assert.throws(
    () => guardGenericWrite({ ...previous, amount: 100000 }, row),
    (error) => error.code === 'CONFLICT'
  );
  assert.throws(
    () => guardGenericWrite({ ...previous, paidAmount: 200000 }, null),
    (error) => error.code === 'FORBIDDEN'
  );
});

test('finance payment records and issued receipts cannot be deleted through the generic API', () => {
  const deletion = extractFunction('deleteSIAKADRecord_');
  assert.match(deletion, /Riwayat pembayaran, kuitansi, dan tagihan yang sudah dibayar tidak dapat dihapus/);
});

test('payment decision endpoint checks role, reads current rows under ScriptLock, and restores failed writes', () => {
  const endpoint = extractFunction('decideBendaharaPayment_');
  assert.match(endpoint, /requireRole_\(user, \['ADMIN', 'BENDAHARA'\]\)/);
  assert.match(endpoint, /return withWriteLock_\(function \(\) \{/);
  assert.match(endpoint, /getRows_\('DataSIAKAD'\)/);
  assert.match(endpoint, /buildBendaharaPaymentDecision_/);
  assert.match(endpoint, /TRANSACTION_ROLLBACK_FAILED/);
  assert.match(endpoint, /TRANSACTION_FAILED/);
  assert.match(backend, /case 'bendahara\.payment\.decide'/);
});


test('decision endpoint commits payment, tagihan, and receipt together under one action', () => {
  const harness = createDecisionEndpointHarness([samplePayment(), sampleBill()]);
  const result = harness.decide({ paymentId: 'BYR-1', approved: true });

  assert.equal(result.payment.status, 'Terverifikasi');
  assert.equal(result.bill.paidAmount, 600000);
  assert.equal(result.receipt.paymentId, 'BYR-1');
  const persisted = readHarnessRecords(harness);
  assert.equal(persisted.find((item) => item.id === 'BYR-1').status, 'Terverifikasi');
  assert.equal(persisted.find((item) => item.id === 'TAG-1').paidAmount, 600000);
  assert.equal(persisted.filter((item) => item.recordType === 'receipt').length, 1);
});

test('decision endpoint rejects a second decision for the same payment', () => {
  const harness = createDecisionEndpointHarness([samplePayment(), sampleBill()]);
  harness.decide({ paymentId: 'BYR-1', approved: true });
  assert.throws(
    () => harness.decide({ paymentId: 'BYR-1', approved: true }),
    (error) => error.code === 'CONFLICT'
  );
  assert.equal(readHarnessRecords(harness).filter((item) => item.recordType === 'receipt').length, 1);
});

test('decision endpoint rolls back payment and bill if the bill write fails', () => {
  const harness = createDecisionEndpointHarness([samplePayment(), sampleBill()], { failWriteAt: 2 });
  assert.throws(
    () => harness.decide({ paymentId: 'BYR-1', approved: true }),
    (error) => error.code === 'TRANSACTION_FAILED'
  );
  const persisted = readHarnessRecords(harness);
  assert.equal(persisted.find((item) => item.id === 'BYR-1').status, 'Menunggu Verifikasi');
  assert.equal(persisted.find((item) => item.id === 'TAG-1').paidAmount, 200000);
  assert.equal(persisted.filter((item) => item.recordType === 'receipt').length, 0);
});

test('decision endpoint reports uncertain state when rollback itself fails', () => {
  const harness = createDecisionEndpointHarness([samplePayment(), sampleBill()], { failWriteAt: [2, 3] });
  assert.throws(
    () => harness.decide({ paymentId: 'BYR-1', approved: true }),
    (error) => error.code === 'TRANSACTION_ROLLBACK_FAILED'
  );
  const persisted = readHarnessRecords(harness);
  assert.equal(persisted.find((item) => item.id === 'BYR-1').status, 'Terverifikasi');
  assert.equal(persisted.find((item) => item.id === 'TAG-1').paidAmount, 200000);
  assert.equal(persisted.filter((item) => item.recordType === 'receipt').length, 0);
});

test('decision endpoint removes a partially appended receipt and restores rows on append failure', () => {
  const harness = createDecisionEndpointHarness([samplePayment(), sampleBill()], { failAfterReceiptAppend: true });
  assert.throws(
    () => harness.decide({ paymentId: 'BYR-1', approved: true }),
    (error) => error.code === 'TRANSACTION_FAILED'
  );
  const persisted = readHarnessRecords(harness);
  assert.equal(persisted.find((item) => item.id === 'BYR-1').status, 'Menunggu Verifikasi');
  assert.equal(persisted.find((item) => item.id === 'TAG-1').paidAmount, 200000);
  assert.equal(persisted.filter((item) => item.recordType === 'receipt').length, 0);
});

test('decision endpoint denies other roles and rejection does not issue a receipt', () => {
  const denied = createDecisionEndpointHarness([samplePayment(), sampleBill()]);
  assert.throws(
    () => denied.decide({ paymentId: 'BYR-1', approved: false, decisionNote: 'Tidak sesuai' },
      { userId: 'teacher-1', roles: ['GURU_MAPEL'] }),
    (error) => error.code === 'FORBIDDEN'
  );

  const rejected = createDecisionEndpointHarness([samplePayment(), sampleBill()]);
  rejected.decide({ paymentId: 'BYR-1', approved: false, decisionNote: 'Bukti tidak sesuai' });
  const persisted = readHarnessRecords(rejected);
  assert.equal(persisted.find((item) => item.id === 'BYR-1').status, 'Ditolak');
  assert.equal(persisted.find((item) => item.id === 'TAG-1').paidAmount, 200000);
  assert.equal(persisted.filter((item) => item.recordType === 'receipt').length, 0);
});

test('frontend routes approval and rejection through the backend decision action', () => {
  assert.match(api, /'bendahara\.payment\.decide'/);
  assert.match(api, /decideBendaharaPayment: \(paymentId, approved, decisionNote, token\)/);
  const start = bendaharaPage.indexOf('async function decidePayment(payment, approved)');
  const end = bendaharaPage.indexOf('async function toggleHonorComponent', start);
  assert.notEqual(start, -1);
  const handler = bendaharaPage.slice(start, end);
  assert.match(handler, /api\.decideBendaharaPayment/);
  assert.match(handler, /refreshFinance\(\)/);
  assert.doesNotMatch(handler, /setPayments|setBills|setReceipts/);
});
