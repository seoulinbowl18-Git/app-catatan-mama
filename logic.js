// Logika murni Catatan Mama: tanggal, nominal, pembaca kalimat, pembaca struk, hitungan.
(function (root) {
  const CATS = {
    makan: ['Makan & minum', '#e8563a', /kopi|makan|minum|nasi|ayam|bakso|mie|mi |teh|susu|matcha|coffee|cafe|kafe|resto|warung|gofood|grabfood|shopeefood|jajan|snack|roti|es |sate|soto|boba/],
    harian: ['Belanja harian', '#2b8a86', /indomaret|alfamart|superindo|hypermart|sabun|beras|minyak|telur|sayur|galon|deterjen|pasar|supermarket|minimarket|popok/],
    jalan: ['Transportasi', '#3d6fd1', /bensin|pertalite|pertamax|spbu|parkir|tol|gojek|goride|gocar|grab|ojek|ojol|bus|kereta|krl|mrt|tiket|servis motor/],
    gaya: ['Belanja & gaya hidup', '#a64ca6', /baju|celana|sepatu|tas|skincare|shopee|tokopedia|tiktok|lazada|salon|barber|cukur/],
    tagihan: ['Tagihan', '#8a6a1f', /listrik|token|pln|pdam|air|wifi|internet|pulsa|kuota|paket data|kos|kontrakan|cicilan|bpjs|asuransi/],
    sehat: ['Kesehatan', '#1f9d62', /obat|apotek|dokter|klinik|rumah sakit|vitamin|gym/],
    hibur: ['Hiburan', '#d13d78', /nonton|bioskop|netflix|spotify|game|top ?up game|konser|liburan|hotel/],
    lain: ['Lainnya', '#6a7573', null],
  };
  const pad = (n) => String(n).padStart(2, '0');
  const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const stamp = (d) => `${day(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
  const monthLen = (m) => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
  const shiftMonth = (m, n) => day(new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)).slice(0, 7);

  const guessCat = (text) => {
    const s = ` ${text.toLowerCase()} `;
    for (const k in CATS) if (CATS[k][2] && CATS[k][2].test(s)) return k;
    return 'lain';
  };

  // "dua puluh delapan ribu" -> "28000"
  const UNIT = { nol: 0, satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11 };
  function wordsToDigits(text) {
    const out = [];
    let total = 0, part = 0, unit = 0, on = false;
    const flush = () => { if (on) out.push(String(total + part + unit)); total = part = unit = 0; on = false; };
    for (const w of text.split(/\s+/)) {
      if (w in UNIT) { unit = UNIT[w]; on = true; }
      else if (w === 'seratus') { part += 100; on = true; }
      else if (w === 'seribu') { total += 1000; on = true; }
      else if (w === 'sejuta') { total += 1e6; on = true; }
      else if (on && w === 'belas') unit += 10;
      else if (on && w === 'puluh') { part += unit * 10; unit = 0; }
      else if (on && w === 'ratus') { part += unit * 100; unit = 0; }
      else if (on && w === 'ribu') { total += (part + unit) * 1000; part = unit = 0; }
      else if (on && w === 'juta') { total += (part + unit) * 1e6; part = unit = 0; }
      else { flush(); out.push(w); }
    }
    flush();
    return out.join(' ');
  }

  const AMT = /(?:rp\.?\s*)?(\d{1,3}(?:\.\d{3})+|\d+(?:[.,]\d+)?)\s*(ribu|rb|k|juta|jt)?(?![\wà-ÿ])/g;
  function parseSentence(raw, wallets) {
    let s = wordsToDigits(raw.toLowerCase().replace(/[!?;]/g, ' ').trim());
    const found = [...s.matchAll(AMT)].map((m) => {
      const thousands = /^\d{1,3}(\.\d{3})+$/.test(m[1]);
      let n = parseFloat(thousands ? m[1].replace(/\./g, '') : m[1].replace(',', '.'));
      if (/^(ribu|rb|k)$/.test(m[2] || '')) n *= 1e3;
      if (/^(juta|jt)$/.test(m[2] || '')) n *= 1e6;
      return { n: Math.round(n), text: m[0], at: m.index, strong: !!m[2] || /rp/.test(m[0]) || thousands };
    });
    const disc = found.find((f) => /(diskon|voucher|hemat|potongan)\s*$/.test(s.slice(0, f.at)));
    const rest = found.filter((f) => f !== disc);
    const pool = rest.some((f) => f.strong) ? rest.filter((f) => f.strong) : rest;
    const best = pool.sort((a, b) => b.n - a.n)[0];
    const type = /\b(gaji|gajian|terima|dapat|dapet|pemasukan|bonus|dibayar|masuk)\b/.test(s) ? 'in' : 'out';
    const alias = (w) => {
      const n = w.name.toLowerCase();
      const a = [n, ...n.split(/\s+/).filter((x) => x.length > 3 && !/dompet|rekening/.test(x))];
      if (/wallet/.test(n)) a.push('e-wallet', 'ewallet', 'gopay', 'ovo', 'dana', 'shopeepay');
      if (/tunai|cash/.test(n)) a.push('tunai', 'cash');
      if (/rekening|bank/.test(n)) a.push('rekening', 'transfer', 'debit', 'qris');
      return a;
    };
    const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let hit = null, hitWord = '';
    for (const w of wallets) for (const a of alias(w)) {
      if (a.length > hitWord.length && new RegExp(`(^|\\s)${esc(a)}(?=\\s|$)`).test(s)) { hit = w; hitWord = a; }
    }
    let note = s;
    for (const f of [best, disc]) if (f) note = note.replace(f.text, ' ');
    if (hitWord) note = note.replace(new RegExp(`(pakai|pake|dari|lewat|via|ke|di)?\\s*${esc(hitWord)}(?=\\s|$)`), ' ');
    note = note.replace(/\b(tadi|barusan|beli|bayar|seharga|harga|pakai|pake|diskon|voucher|rp)\b/g, ' ').replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim();
    note = note ? note[0].toUpperCase() + note.slice(1) : '';
    return { type, amt: best ? best.n : 0, disc: disc ? disc.n : 0, note, cat: type === 'in' ? 'lain' : guessCat(s), w: (hit || wallets[0]).id };
  }

  const MON = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, aug: 8, agt: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };
  function lineAmount(line) {
    const m = line.trim().match(/(\d{1,3}(?:[.,]\s?\d{3})+|\d{3,})(?:[.,]\d{2})?$/);
    return m ? +m[1].replace(/\D/g, '') : null;
  }
  function parseReceipt(text) {
    const lines = text.split(/\n/).map((l) => l.trim()).filter(Boolean);
    const pick = (re, not) => {
      const v = lines.filter((l) => re.test(l) && !(not && not.test(l))).map(lineAmount).filter((n) => n);
      return v.length ? v[v.length - 1] : 0;
    };
    const amt = pick(/total\s*(tagihan|bayar|belanja|pembayaran)|grand\s*total/i) ||
      pick(/\btotal\b|jumlah/i, /sub\s*-?total|item|qty|diskon|hemat/i) ||
      Math.max(0, ...lines.filter((l) => !/tunai|cash|kembali|nota|telp|npwp|no\.|\d{2}:\d{2}/i.test(l)).map(lineAmount).filter((n) => n && n < 1e8));
    const disc = pick(/diskon|discount|voucher|potongan|hemat/i);
    const merchant = (lines.find((l) => (l.match(/[a-z]/gi) || []).length > 3) || '').replace(/[^\w\s&.'-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
    let date = '';
    const all = lines.join('\n');
    let m = all.match(/\b(\d{1,2})[\s/.-]+(\d{1,2}|[a-z]{3})[a-z]*[\s/.-]+(20\d{2}|\d{2})\b/i);
    if (m) {
      const mo = MON[m[2].toLowerCase()] || +m[2], y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
      if (mo >= 1 && mo <= 12 && +m[1] >= 1 && +m[1] <= 31) date = `${y}-${pad(mo)}-${pad(m[1])}`;
    } else if ((m = all.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/))) date = m[0];
    return { type: 'out', amt, disc: disc < amt * 20 ? disc : 0, note: merchant, cat: guessCat(all), date };
  }

  const sum = (a) => a.reduce((t, x) => t + x, 0);
  function balance(db, id) {
    const w = db.wallets.find((x) => x.id === id);
    return w.start + sum(db.tx.map((t) => (t.w === id ? (t.type === 'in' ? t.amt : -t.amt) : 0) + (t.type === 'move' && t.to === id ? t.amt : 0)));
  }
  const goalSaved = (db, id) => sum(db.tx.filter((t) => t.type === 'save' && t.goal === id).map((t) => t.amt));
  function monthStats(db, m, today) {
    const tx = db.tx.filter((t) => t.ts.startsWith(m)), out = tx.filter((t) => t.type === 'out');
    const len = monthLen(m), upto = m === today.slice(0, 7) ? +today.slice(8, 10) : m < today ? len : 0;
    const perDay = Array(len).fill(0), byCat = {};
    for (const t of out) { perDay[+t.ts.slice(8, 10) - 1] += t.amt; byCat[t.cat] = (byCat[t.cat] || 0) + t.amt; }
    const spent = sum(perDay), top = Math.max(...perDay), vouch = out.filter((t) => t.disc > 0);
    return { tx, spent, income: sum(tx.filter((t) => t.type === 'in').map((t) => t.amt)), len, upto, perDay, avg: upto ? spent / upto : 0,
      topDay: top ? perDay.indexOf(top) + 1 : 0, top, byCat: Object.entries(byCat).sort((a, b) => b[1] - a[1]),
      vouch: { n: vouch.length, disc: sum(vouch.map((t) => t.disc)), paid: sum(vouch.map((t) => t.amt)) } };
  }
  function streak(db, now) {
    const has = new Set(db.tx.map((t) => t.ts.slice(0, 10)));
    const week = [...Array(7)].map((_, i) => addDays(now, i - 6)).map((d) => ({ d: day(d), on: has.has(day(d)) }));
    let n = 0, i = week[6].on ? 0 : 1;
    while (has.has(day(addDays(now, -i)))) { n++; i++; }
    return { n, week, today: week[6].on };
  }
  // Kategori yang paling melewati jatah 7 hari terakhir.
  function checkin(db, now) {
    const from = day(addDays(now, -6)), to = day(now), len = monthLen(to.slice(0, 7));
    return Object.keys(db.budgets).filter((c) => db.budgets[c] > 0).map((cat) => {
      const spent = sum(db.tx.filter((t) => t.type === 'out' && t.cat === cat && t.ts.slice(0, 10) >= from && t.ts.slice(0, 10) <= to).map((t) => t.amt));
      const plan = Math.round((db.budgets[cat] * 7) / len);
      return { cat, spent, plan, over: spent - plan, suggest: Math.ceil((spent * len) / 7 / 10000) * 10000 };
    }).filter((x) => x.over > 0).sort((a, b) => b.over - a.over)[0] || null;
  }
  function toCSV(db) {
    const w = (id) => (db.wallets.find((x) => x.id === id) || {}).name || '';
    const cell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t]/.test(s) && isNaN(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const kind = { out: 'Pengeluaran', in: 'Pemasukan', move: 'Transfer', save: 'Nabung' };
    const rows = [['Tanggal', 'Jam', 'Jenis', 'Catatan', 'Kategori', 'Dompet', 'Ke', 'Nominal', 'Hemat']];
    for (const t of [...db.tx].sort((a, b) => a.ts.localeCompare(b.ts)))
      rows.push([t.ts.slice(0, 10), t.ts.slice(11), kind[t.type], t.note, t.type === 'out' ? CATS[t.cat][0] : '', w(t.w), t.type === 'move' ? w(t.to) : t.type === 'save' ? (db.goals.find((g) => g.id === t.goal) || {}).name : '', t.amt, t.disc || 0]);
    return rows.map((r) => r.map(cell).join(';')).join('\r\n');
  }
  // Menolak file cadangan yang rusak, agar data lama tidak tertimpa isi yang tak terbaca.
  function validDB(d) {
    const num = (n) => Number.isFinite(n), str = (s) => typeof s === 'string';
    if (!d || ![d.wallets, d.tx, d.goals].every(Array.isArray) || !d.wallets.length || !d.budgets || typeof d.budgets !== 'object') return false;
    const ws = new Set(d.wallets.map((w) => w && w.id)), gs = new Set(d.goals.map((g) => g && g.id));
    return d.wallets.every((w) => w && str(w.id) && str(w.name) && num(w.start)) &&
      d.goals.every((g) => g && str(g.id) && str(g.name) && num(g.target)) &&
      Object.keys(d.budgets).every((k) => k in CATS && num(d.budgets[k])) &&
      d.tx.every((t) => t && str(t.id) && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(t.ts) && num(t.amt) && t.amt > 0 && str(t.note) && ws.has(t.w) &&
        (t.type === 'in' || (t.type === 'out' && t.cat in CATS) || (t.type === 'move' && ws.has(t.to)) || (t.type === 'save' && gs.has(t.goal))));
  }
  // --- Gabungan tiga arah: base = isi terakhir yang sama di kedua sisi. Tanpa cap waktu, tanpa daftar hapusan.
  const canon = (d) => { const o = (v) => Array.isArray(v) ? v.map(o) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, o(v[k])])) : v; const by = (a) => [...a].sort((x, y) => (x.id < y.id ? -1 : 1)); return JSON.stringify(o({ wallets: by(d.wallets), tx: by(d.tx), goals: by(d.goals), budgets: d.budgets })); };
  const shared = (d) => JSON.parse(JSON.stringify({ wallets: d.wallets, tx: d.tx, goals: d.goals, budgets: d.budgets }));
  const same = (a, b) => { const o = (v) => v && typeof v === 'object' ? JSON.stringify(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, v[k]])) : JSON.stringify(v); return o(a) === o(b); };
  // Satu nilai: sisi yang berubah menang; kalau dua-duanya berubah, perubahan menang atas hapusan, lalu sisi lokal.
  const pick = (b, l, r) => (same(l, b) ? r : same(r, b) ? l : l === undefined ? r : l);
  function merge3(base, local, remote) {
    const map = (d, k) => new Map(((d && d[k]) || []).map((x) => [x.id, x])), out = {};
    for (const k of ['wallets', 'goals', 'tx']) {
      const b = map(base, k), l = map(local, k), r = map(remote, k);
      out[k] = [...new Set([...r.keys(), ...l.keys()])].map((id) => {
        const B = b.get(id), L = l.get(id), R = r.get(id);
        // Dompet dan tabungan digabung per kolom, transaksi selalu utuh.
        if (k !== 'tx' && L && R) { const o = { id }; for (const f of new Set([...Object.keys(R), ...Object.keys(L)])) { const v = !B ? R[f] ?? L[f] : pick(B[f], L[f], R[f]); if (v !== undefined) o[f] = v; } return o; }
        return !B && L && R ? R : pick(B, L, R);
      }).filter(Boolean);
    }
    // Dompet atau target yang dihapus di satu HP dihidupkan lagi bila HP lain masih memakainya.
    const revive = (k, id) => { if (id && !out[k].some((x) => x.id === id)) { const x = map(local, k).get(id) || map(remote, k).get(id) || map(base, k).get(id); if (x) out[k].push(x); } };
    for (const t of out.tx) { revive('wallets', t.w); if (t.type === 'move') revive('wallets', t.to); if (t.type === 'save') revive('goals', t.goal); }
    if (!out.wallets.length) out.wallets.push(...(local.wallets.length ? local : remote).wallets);
    out.budgets = {};
    for (const c of new Set([...Object.keys(remote.budgets), ...Object.keys(local.budgets)])) { const L = local.budgets[c], R = remote.budgets[c], v = base ? pick(base.budgets[c], L, R) : R || L; if (v !== undefined) out.budgets[c] = v; }
    return JSON.parse(JSON.stringify(out));
  }
  const api = { canon, shared, merge3, CATS, day, stamp, addDays, monthLen, shiftMonth, guessCat, wordsToDigits, parseSentence, parseReceipt, balance, goalSaved, monthStats, streak, checkin, toCSV, validDB, sum };
  if (typeof module !== 'undefined') module.exports = api; else root.K = api;
})(this);
