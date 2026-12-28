// Jalankan: node --test logic.test.js
const test = require('node:test'), assert = require('node:assert');
const K = require('./logic.js');
const W = [{ id: 'a', name: 'Rekening', start: 0 }, { id: 'b', name: 'E-Wallet', start: 0 }, { id: 'c', name: 'Tunai', start: 0 }];
const said = (s) => { const r = K.parseSentence(s, W); return [r.type, r.amt, r.note, r.cat, r.w]; };

test('kalimat', () => {
  assert.deepEqual(said('kopi susu 28 ribu pakai e-wallet'), ['out', 28000, 'Kopi susu', 'makan', 'b']);
  assert.deepEqual(said('Beli 2 nasi goreng Rp35.000 tunai'), ['out', 35000, '2 nasi goreng', 'makan', 'c']);
  assert.deepEqual(said('bensin dua puluh lima ribu'), ['out', 25000, 'Bensin', 'jalan', 'a']);
  assert.deepEqual(said('gaji 1,5 juta'), ['in', 1500000, 'Gaji', 'lain', 'a']);
  assert.equal(K.parseSentence('baju 120rb diskon 30rb', W).disc, 30000);
  assert.equal(K.parseSentence('kopi', W).amt, 0);
});
test('struk', () => {
  const r = K.parseReceipt('Kedai Senja\nJl. Melati 5\nWaktu : 27 Des 2026 13:17:22\n1x Kopi Susu 22,727\nSubtotal 22,727\nPB1 2,273\nTotal Belanja 25,000\nTotal Tagihan 25,000\nTunai 50,000\nKembali 25,000');
  assert.deepEqual([r.amt, r.note, r.date, r.cat, r.disc], [25000, 'Kedai Senja', '2026-12-27', 'makan', 0]);
});
test('saldo, statistik, streak, csv', () => {
  const db = { wallets: [{ id: 'a', name: 'R', start: 100 }, { id: 'b', name: 'E', start: 0 }], goals: [{ id: 'g', name: 'Laptop', target: 100 }], budgets: { makan: 31 }, tx: [
    { id: '1', type: 'out', amt: 30, note: '=x', cat: 'makan', w: 'a', ts: '2026-12-28T10:00', disc: 5 },
    { id: '2', type: 'move', amt: 20, note: '', w: 'a', to: 'b', ts: '2026-12-27T10:00' },
    { id: '3', type: 'save', amt: 10, note: '', w: 'a', goal: 'g', ts: '2026-12-26T10:00' },
    { id: '4', type: 'in', amt: 50, note: '', w: 'b', ts: '2026-12-24T10:00' }] };
  assert.equal(K.balance(db, 'a'), 40); assert.equal(K.balance(db, 'b'), 70); assert.equal(K.goalSaved(db, 'g'), 10);
  const now = new Date(2026, 11, 28, 9);
  assert.equal(K.streak(db, now).n, 3);
  assert.equal(K.checkin(db, now).over, 23);
  const s = K.monthStats(db, '2026-12', '2026-12-28');
  assert.deepEqual([s.spent, s.income, s.topDay, s.upto, s.vouch.disc], [30, 50, 28, 28, 5]);
  assert.match(K.toCSV(db), /"'=x"/);
  assert.ok(K.validDB(db)); assert.ok(!K.validDB({ ...db, tx: [{}] }));
  assert.equal(K.shiftMonth('2026-01', -1), '2025-12');
});
