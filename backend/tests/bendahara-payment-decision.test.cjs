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

function createDecisionBuilder() {
  return new Function('apiError_', extractFunction('buildBendaharaPaymentDecision_') +
    '; return buildBendaharaPaymentDecision_;')(apiError);
}

function createGenericWriteGuard() {
  const parsePayload = (row) => JSON.parse(row.payloadJson || '{}');
  return new Function('apiError_', 'parseSIAKADPayload_',
    extractFunction('assertBendaharaFinanceGenericWrite_') +
    '; return assertBendaharaFinanceGenericWrite_;')(apiError, parsePayload);
}

const buildDecision = createDecisionBuilder();
const guardGenericWrite = createGenericWriteGuard();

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
  assert.equal(result.bill.paidAmount, 600000);
  assert.equal(result.receipt.paymentId, payment.id);
  assert.equal(result.receipt.billId, bill.id);
  assert.equal(result.receipt.amount, payment.amount);
  assert.equal(result.receipt.recordType, 'receipt');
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
