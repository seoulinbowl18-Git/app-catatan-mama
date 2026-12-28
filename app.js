{
const { CATS } = K, KEY = 'kurakas-v1' /* nama lama, jangan diganti: catatan yang tersimpan memakai kunci ini */, $ = (s) => document.querySelector(s);
const view = $('#view'), dlg = $('#dlg'), sheet = $('#sheet');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const rp = (n) => (n < 0 ? '−' : '') + 'Rp ' + Math.abs(Math.round(n)).toLocaleString('id-ID');
const short = (n) => n >= 1e6 ? (n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + 'jt' : n >= 1e3 ? Math.round(n / 1e3) + 'rb' : String(Math.round(n));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => K.day(new Date()), month = () => today().slice(0, 7);
const fdate = (d, o = { day: 'numeric', month: 'short', year: 'numeric' }) => new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +(d.slice(8, 10) || 1)).toLocaleDateString('id-ID', o);
const mname = (m) => fdate(m + '-01', { month: 'long', year: 'numeric' });
const digits = (v) => +String(v).replace(/\D/g, '') || 0;
const framed = (() => { try { return self !== top; } catch { return true; } })();

function empty() {
  return { name: '', sample: false, hide: false, wallets: [{ id: 'bank', name: 'Rekening', start: 0 }, { id: 'ew', name: 'E-Wallet', start: 0 }, { id: 'cash', name: 'Tunai', start: 0 }], tx: [], budgets: { makan: 0, harian: 0, jalan: 0 }, goals: [], skip: '' };
}
function sample() {
  const db = empty(), now = new Date(), at = (n, h) => K.day(K.addDays(now, -n)) + 'T' + h;
  Object.assign(db, { name: 'Raka', sample: true, budgets: { makan: 900000, harian: 600000, jalan: 300000, gaya: 400000 }, goals: [{ id: 'g1', name: 'Servis motor', target: 1200000 }] });
  db.wallets[0].start = 1500000; db.wallets[1].start = 250000; db.wallets[2].start = 180000;
  const o = (n, h, note, cat, amt, w = 'bank', disc = 0) => db.tx.push({ id: uid(), type: 'out', ts: at(n, h), note, cat, amt, w, disc });
  o(0, '07:40', 'Lontong sayur', 'makan', 18000, 'cash'); o(1, '12:20', 'Ayam geprek', 'makan', 27000, 'ew', 8000); o(1, '18:05', 'Bensin', 'jalan', 40000);
  o(2, '19:30', 'Makan bareng', 'makan', 165000); o(3, '09:10', 'Belanja mingguan', 'harian', 148500); o(5, '13:00', 'Kemeja', 'gaya', 129000, 'bank', 51000);
  o(8, '08:15', 'Token listrik', 'tagihan', 102000); o(11, '16:45', 'Sabun dan beras', 'harian', 96000, 'cash'); o(16, '20:00', 'Tiket bioskop', 'hibur', 45000, 'ew');
  o(33, '12:00', 'Makan siang', 'makan', 38000); o(38, '10:00', 'Belanja bulanan', 'harian', 410000);
  db.tx.push({ id: uid(), type: 'in', ts: at(6, '09:00'), note: 'Gaji', cat: 'lain', amt: 4200000, w: 'bank', disc: 0 }, { id: uid(), type: 'save', ts: at(4, '21:00'), note: 'Nabung', amt: 300000, w: 'bank', goal: 'g1' });
  return db;
}
let db, canSave = true;
try { const d = JSON.parse(localStorage.getItem(KEY)); db = K.validDB(d) ? d : sample(); } catch { db = sample(); }
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); canSave = true; } catch { canSave = false; }
  render(); queueSync(3000);
}
// --- Sinkronisasi antar-HP
let syncT, syncing = false, syncErr = '';
const canSync = !framed && !!(self.crypto && crypto.subtle);
const stored = () => { const d = JSON.parse(localStorage.getItem(KEY)); return K.validDB(d) ? d : db; };
function queueSync(ms) { if (canSync && canSave && Sync.link()) { clearTimeout(syncT); syncT = setTimeout(syncNow, ms); } }
async function syncNow() {
  if (syncing) return queueSync(1500);
  syncing = true; syncStatus();
  try {
    const more = await Sync.round(stored, (d) => { localStorage.setItem(KEY, JSON.stringify(d)); db = d; softRender(); });
    syncErr = ''; if (more) queueSync(1500);
  } catch (e) {
    console.warn('sync', e);
    syncErr = !navigator.onLine || e.name === 'TypeError' || e.name === 'TimeoutError' ? 'Belum tersambung ke internet. Dicoba lagi otomatis.' : e.status === 410 ? 'Data di server tidak ditemukan. Putuskan, lalu buat kode baru.' : e.status === 413 ? 'Catatannya terlalu besar untuk disinkronkan.' : e.name === 'OperationError' ? 'Data di server tidak bisa dibuka dengan kode ini.' : 'Server sinkronisasi sedang bermasalah. Dicoba lagi otomatis.';
  }
  syncing = false; syncStatus();
}
function syncText() {
  const l = Sync.link(); if (!l) return '';
  return syncing ? 'Menyinkronkan…' : syncErr || (l.at ? 'Terakhir sinkron ' + new Date(l.at).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Menunggu sinkron pertama');
}
function syncStatus() { const e = $('#syncst'); if (e) { e.textContent = syncText(); e.className = syncErr && !syncing ? 'hot' : 'soft'; } }
// Jangan menggambar ulang layar saat orang sedang mengetik di dalamnya.
let stale = false;
function softRender() { if (view.contains(document.activeElement) && document.activeElement.matches('input')) stale = true; else render(); }
view.addEventListener('focusout', () => { if (stale) { stale = false; setTimeout(render, 150); } });
const ui = { tab: 'beranda', m: month(), sub: 'stat', kind: 'semua', q: '' };

const I = { home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', chart: 'M5 20V11M12 20V4M19 20v-6', plus: 'M12 5v14M5 12h14', plan: 'M5 21V4h12l-2 4 2 4H5', wallet: 'M4 7h15v12H4zM4 7l11-3v3M15 13h4', in: 'M12 4v12M7 11l5 5 5-5M5 20h14', cam: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3 3 0 100 6 3 3 0 000-6', swap: 'M4 8h14l-4-4M20 16H6l4 4', pig: 'M12 3a4 4 0 100 8 4 4 0 000-8M4 14h16l-2 7H6z', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 100 6 3 3 0 000-6', user: 'M12 4a4 4 0 100 8 4 4 0 000-8M4 21c1-5 4-7 8-7s7 2 8 7', mic: 'M9 4h6v9H9zM5 11c0 9 14 9 14 0M12 18v3',
  makan: 'M4 11h16c0 5-3 8-8 8s-8-3-8-8M9 4v4M14 4v4', harian: 'M4 9h16l-2 11H6zM8 9l3-5M16 9l-3-5', jalan: 'M4 16V9l3-4h10l3 4v7zM7 16v3M17 16v3M4 11h16', gaya: 'M8 4l4 3 4-3 5 4-3 4v8H6v-8L3 8z', tagihan: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', sehat: 'M12 5v14M5 12h14', hibur: 'M4 7h16v4a2 2 0 000 3v4H4v-4a2 2 0 000-3z', lain: 'M6 12h.01M12 12h.01M18 12h.01' };
const icon = (k, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[k]}"/></svg>`;

// Maskot: tujuh keping tempurung = tujuh hari terakhir.
const PLATES = ['52,62 72,62 70,108 24,108', '72,62 110,62 110,108 70,108', '110,62 148,62 150,108 110,108', '148,62 170,62 196,108 150,108', '44,62 72,26 96,14 92,62', '96,14 126,14 130,62 92,62', '126,14 152,28 176,62 130,62'];
const kura = (on, sad = false, cls = '') => `<svg class="${cls}" viewBox="0 0 250 160" role="img" aria-label="Kura-kura, ${on.filter(Boolean).length} dari 7 keping tempurung terisi">
<path d="M30 112l-22 8 24 6z" fill="#e98f4e"/><rect x="48" y="104" width="30" height="42" rx="13" fill="#d97b3b"/><rect x="142" y="104" width="30" height="42" rx="13" fill="#d97b3b"/>
<path d="M168 118c14 0 16-14 18-32 2-20 16-30 32-28 18 2 28 16 25 32-3 18-20 24-32 26-6 14-22 22-43 20z" fill="#f3a562"/><path d="M168 118c12 0 15-10 17-22 4 20 14 22 26 20-6 14-22 22-43 20z" fill="#d97b3b" opacity=".5"/>
<clipPath id="dome"><path d="M26 108C26 46 66 18 110 18s84 28 84 90z"/></clipPath><g clip-path="url(#dome)"><path d="M0 0h220v120H0z" fill="#083f3e"/>${PLATES.map((p, i) => `<polygon points="${p}" fill="${on[i] ? (i % 2 ? '#cbe56a' : '#b5d34f') : '#1d7a74'}" stroke="#083f3e" stroke-width="5" stroke-linejoin="round"/>`).join('')}<path d="M44 78c8-30 30-46 58-49" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".4"/></g>
<rect x="18" y="102" width="184" height="17" rx="8.5" fill="#ff7a5c"/><path d="M27 116h166" stroke="#d8432a" stroke-width="4" stroke-linecap="round"/>
${sad ? '<path d="M210 78q6 5 12 0M212 100q7-6 14-1" fill="none" stroke="#0c2b2a" stroke-width="4" stroke-linecap="round"/>' : '<circle cx="217" cy="80" r="7" fill="#0c2b2a"/><circle cx="219.500" cy="77.500" r="2.500" fill="#fff"/><path d="M216 97q9 7 17-2" fill="none" stroke="#0c2b2a" stroke-width="4" stroke-linecap="round"/>'}<ellipse cx="205" cy="95" rx="7" ry="4.500" fill="#ff7a5c" opacity=".7"/></svg>`;
const sea = '<svg class="sea" viewBox="0 0 400 190" preserveAspectRatio="none" aria-hidden="true"><path d="M0 70q50-22 100 0t100 0 100 0 100 0v120H0z" fill="#17807a"/><path d="M0 112q60-20 130-2t140-4 130 2v82H0z" fill="#0f5553"/><path d="M0 160q110-18 210-6t190-4v40H0z" fill="#f0cf8b"/><path d="M0 178q130-12 400-4v16H0z" fill="#d9b268"/></svg>';

const wname = (id) => (db.wallets.find((w) => w.id === id) || {}).name || '';
function txRow(t) {
  const goal = t.type === 'save' && db.goals.find((g) => g.id === t.goal);
  const [c, ic] = t.type === 'out' ? [CATS[t.cat][1], t.cat] : t.type === 'in' ? ['#12734a', 'in'] : t.type === 'move' ? ['#4a6664', 'swap'] : ['#c2701f', 'pig'];
  const title = t.type === 'move' ? `${wname(t.w)} ke ${wname(t.to)}` : t.type === 'save' ? 'Nabung: ' + goal.name : t.note || (t.type === 'in' ? 'Pemasukan' : CATS[t.cat][0]);
  return `<button class="tx" data-a="edit" data-id="${esc(t.id)}"><span class="ico" style="--c:${c}">${icon(ic, 22)}</span><span class="grow" style="flex:1"><b>${esc(title)}</b><small>${esc(wname(t.w))}, ${t.ts.slice(11).replace(':', '.')}${t.disc ? ', hemat ' + short(t.disc) : ''}</small></span><span class="num ${t.type === 'in' ? 'good' : ''}">${t.type === 'in' ? '+' : t.type === 'out' ? '−' : ''}${rp(t.amt)}</span></button>`;
}
const recent = () => [...db.tx].sort((a, b) => b.ts.localeCompare(a.ts));

const V = {
  beranda() {
    const now = new Date(), s = K.streak(db, now), st = K.monthStats(db, month(), today()), total = K.sum(db.wallets.map((w) => K.balance(db, w.id)));
    const c = K.checkin(db, now), on = s.week.map((w) => w.on), last = recent(), x = 28 + (st.upto / st.len) * 44;
    const lapse = last.length > 0 && !on[6] && !on[5];
    const msg = !last.length ? 'Catat yang pertama, kepingnya langsung terisi.' : s.today ? 'Hari ini sudah tercatat.' : lapse ? 'Kura kangen. Catat satu saja hari ini.' : 'Hari ini belum ada catatan.';
    return `${db.sample ? '<div class="sample"><div class="wrapw row between wrap"><span>Ini data contoh supaya Anda bisa mencoba.</span><button data-a="fresh">Mulai dengan data saya</button></div></div>' : ''}
    <header class="hero"><div class="wrapw"><div class="row between"><div><h2>Catatan Mama Luxsi</h2><small>Halo${db.name ? ', ' + esc(db.name) : ''}</small></div><button class="pill" data-a="tab" data-v="profil" aria-label="Profil dan cadangan">${icon('user')}</button></div>
    <div class="row between" style="margin-top:6px"><div><small>Total saldo di ${db.wallets.length} dompet</small><div class="num">${db.hide ? 'Rp ••••••' : rp(total)}</div></div><button class="pill" data-a="hide" aria-pressed="${db.hide}" aria-label="Sembunyikan saldo">${icon('eye')}</button></div></div>
    <div class="stage">${sea}<div class="kura" style="left:${x}%">${kura(on, lapse)}</div></div></header>
    <div class="wrapw"><div class="acts"><button data-a="new" data-v="in">${icon('in')}Isi saldo</button><button data-a="scan">${icon('cam')}Foto struk</button><button data-a="new" data-v="move">${icon('swap')}Transfer</button><button data-a="new" data-v="save">${icon('pig')}Nabung</button></div>
    <div class="cols"><section><h2>${s.n ? s.n + ' hari beruntun' : 'Isi tempurung Kura'}</h2><p class="soft">${msg} Satu keping untuk tiap hari yang dicatat, tujuh hari terakhir.</p><div class="row between" style="margin-top:12px">${s.week.map((w) => `<div style="text-align:center"><svg width="36" height="40" viewBox="0 0 36 40" aria-hidden="true"><path d="M18 2l15 9v18l-15 9-15-9V11z" fill="${w.on ? '#cbe56a' : 'var(--card)'}" stroke="${w.on ? '#7f9b22' : 'var(--line)'}" stroke-width="2"/>${w.on ? '<path d="M11 20l5 5 9-10" fill="none" stroke="#0c2b2a" stroke-width="3" stroke-linecap="round"/>' : ''}</svg><small style="display:block">${fdate(w.d, { weekday: 'short' })}</small></div>`).join('')}</div></section>
    <section><h2>Terpakai bulan ini</h2><div class="num" style="font-size:34px">${rp(st.spent)}</div>${st.byCat.length ? `<div class="bar row" style="gap:2px;height:18px;margin-block:8px">${st.byCat.map(([k, v]) => `<i style="--c:${CATS[k][1]};width:${(v / st.spent) * 100}%;border-radius:0" title="${CATS[k][0]}"></i>`).join('')}</div>` : ''}<div class="row between"><small>${st.byCat[0] ? 'Paling besar: ' + CATS[st.byCat[0][0]][0] : 'Belum ada pengeluaran'}</small><button class="link" data-a="tab" data-v="insight">Lihat insight</button></div></section>
    ${c && db.skip !== today() ? `<section class="note wide"><h2>${CATS[c.cat][0]} lebih ${rp(c.over)} dari jatah</h2><p style="margin-block:6px 12px">Tujuh hari terakhir ${rp(c.spent)}, jatahnya ${rp(c.plan)}. Kalau memang segini kebutuhannya, budget bisa dinaikkan ke ${rp(c.suggest)} per bulan.</p><div class="row wrap"><button class="main" data-a="raise" data-cat="${c.cat}" data-v="${c.suggest}">Naikkan budget</button><button data-a="skip">Cuma kali ini</button></div></section>` : ''}
    <section class="wide"><div class="row between"><h2>Terakhir dicatat</h2>${last.length ? '<button class="link" data-a="history">Semua</button>' : ''}</div>${last.slice(0, 6).map(txRow).join('') || '<p class="soft">Belum ada catatan. Tekan Catat, lalu tulis misalnya “kopi susu 28 ribu pakai e-wallet”.</p>'}</section></div></div>`;
  },
  insight() {
    const m = ui.m, st = K.monthStats(db, m, today()), left = st.income - st.spent, pct = st.income ? Math.round((st.spent / st.income) * 100) : 0;
    const head = `<div class="wrapw" style="padding-top:20px"><h1>Insight</h1><div class="chips" style="margin-block:12px"><button data-a="sub" data-v="stat" aria-pressed="${ui.sub === 'stat'}">Statistik</button><button data-a="sub" data-v="riwayat" aria-pressed="${ui.sub === 'riwayat'}">Riwayat</button></div><div class="row between"><button class="alt" data-a="mon" data-v="-1" aria-label="Bulan sebelumnya">‹</button><h2>${mname(m)}</h2><button class="alt" data-a="mon" data-v="1" aria-label="Bulan berikutnya" ${m >= month() ? 'disabled style="opacity:.35"' : ''}>›</button></div>`;
    if (ui.sub === 'riwayat') return head + `<div style="margin-top:16px"><input id="q" type="search" placeholder="Cari catatan" aria-label="Cari catatan" value="${esc(ui.q)}"><div class="chips" style="margin-block:10px">${[['semua', 'Semua'], ['out', 'Pengeluaran'], ['in', 'Pemasukan'], ['move', 'Transfer'], ['save', 'Nabung']].map(([k, n]) => `<button data-a="kind" data-v="${k}" aria-pressed="${ui.kind === k}">${n}</button>`).join('')}</div><div id="hist">${history()}</div></div></div>`;
    const prev = K.monthStats(db, K.shiftMonth(m, -1), today()), prevSame = K.sum(prev.perDay.slice(0, st.upto));
    const title = !st.spent ? 'Belum ada pengeluaran' : !prev.spent ? `Rata-rata ${rp(st.avg)} per hari` : prevSame === st.spent ? 'Sama dengan bulan lalu di tanggal ini' : `${rp(Math.abs(st.spent - prevSame))} lebih ${st.spent < prevSame ? 'hemat' : 'boros'} dari bulan lalu di tanggal yang sama`;
    const six = [...Array(6)].map((_, i) => K.shiftMonth(m, i - 5)).map((k) => [k, K.monthStats(db, k, today()).spent]), mx = Math.max(1, ...six.map((s) => s[1]));
    return head + `<div class="trio" style="margin-top:18px"><div><small>Pengeluaran</small><div class="num">${rp(st.spent)}</div></div><div><small>Pemasukan</small><div class="num good">${rp(st.income)}</div></div><div><small>Selisih</small><div class="num ${left < 0 ? 'hot' : ''}">${rp(left)}</div></div></div>
    <div class="cols"><section class="wide"><h2>${title}</h2><svg id="chart" width="100%" height="220" role="img" aria-label="Pengeluaran kumulatif ${mname(m)}, total ${rp(st.spent)}"></svg></section>
    <section><h2>Ke mana uangnya pergi</h2>${st.byCat.map(([k, v]) => `<div style="margin-bottom:12px"><div class="row between"><span>${CATS[k][0]}</span><span class="num">${rp(v)}</span></div><div class="bar" style="--c:${CATS[k][1]}"><i style="width:${(v / st.spent) * 100}%"></i></div></div>`).join('') || '<p class="soft">Kategori muncul setelah ada pengeluaran.</p>'}</section>
    <section><h2>${st.income ? pct + '% uang masuk sudah terpakai' : 'Belum ada pemasukan bulan ini'}</h2><div class="bar" style="height:18px"><i style="width:${Math.min(100, pct)}%"></i>${st.income ? `<span style="position:absolute;inset-block:0;left:calc(${(st.upto / st.len) * 100}% - 3px);width:3px;background:var(--ink)"></span>` : ''}</div><small>Garis tegak menandai hari ke-${st.upto} dari ${st.len}.</small><p style="margin-top:14px">${st.top ? `Hari paling boros: <b>${st.topDay} ${fdate(m + '-01', { month: 'long' })}</b>, ${rp(st.top)}.` : ''}</p></section>
    ${st.vouch.n ? `<section class="note"><h2>Voucher menghemat ${rp(st.vouch.disc)}</h2><p>${st.vouch.n} belanja, dari ${rp(st.vouch.disc + st.vouch.paid)} jadi ${rp(st.vouch.paid)}. ${st.income && pct > (st.upto / st.len) * 100 ? 'Tapi total belanja bulan ini lebih cepat dari jalannya hari, jadi cek lagi apakah barangnya memang perlu.' : st.income ? 'Belanja bulan ini masih di bawah jalannya hari, jadi hematnya terasa.' : 'Catat pemasukan untuk tahu apakah hematnya terasa.'}</p></section>` : ''}
    <section><h2>Enam bulan</h2><div class="row" style="align-items:end;height:150px">${six.map(([k, v]) => `<div class="grow" style="text-align:center"><small>${v ? short(v) : '–'}</small><div style="height:${(v / mx) * 90 + 2}px;border-radius:8px 8px 0 0;background:${k === m ? 'var(--hot)' : 'var(--line)'}"></div><small>${fdate(k + '-01', { month: 'short' })}</small></div>`).join('')}</div></section>
    <section><h2>Ambil datanya</h2><p class="soft" style="margin-bottom:10px">CSV berisi semua transaksi dan bisa dibuka di Excel.</p><div class="row wrap"><button class="main" data-a="copycsv">Salin CSV</button>${framed ? '' : '<button class="alt" data-a="csv">Unduh CSV</button>'}</div></section></div></div>`;
  },
  rencana() {
    const st = K.monthStats(db, month(), today()), by = Object.fromEntries(st.byCat);
    return `<div class="wrapw" style="padding-top:20px"><h1>Rencana</h1><div class="cols"><section><h2>Budget ${mname(month())}</h2>${Object.keys(CATS).filter((k) => k in db.budgets).map((k) => { const b = db.budgets[k], u = by[k] || 0; return `<button class="tx" data-a="budget" data-v="${k}"><span class="ico" style="--c:${CATS[k][1]}">${icon(k, 22)}</span><span style="flex:1"><b>${CATS[k][0]}</b>${b ? `<span class="bar" style="display:block;margin-block:5px;--c:${u > b ? 'var(--hot)' : CATS[k][1]}"><i style="width:${Math.min(100, (u / b) * 100)}%"></i></span><small class="${u > b ? 'hot' : ''}">${u > b ? 'Lewat ' + rp(u - b) : 'Sisa ' + rp(b - u)} dari ${rp(b)}</small>` : '<small>Belum diatur, tekan untuk mengisi</small>'}</span></button>`; }).join('')}<button class="link" data-a="budget" data-v="">Tambah budget</button></section>
    <section><h2>Tabungan</h2>${db.goals.map((g) => { const s = K.goalSaved(db, g.id); return `<div class="note" style="margin-bottom:12px"><div class="row between"><h3>${esc(g.name)}</h3><span class="num">${Math.floor((s / g.target) * 100)}%</span></div><div class="bar" style="margin-block:8px;--c:#c2701f"><i style="width:${Math.min(100, (s / g.target) * 100)}%"></i></div><small>${rp(s)} dari ${rp(g.target)}</small><div class="row wrap" style="margin-top:8px"><button class="main" data-a="new" data-v="save" data-id="${esc(g.id)}">Nabung</button><button data-a="goal" data-id="${esc(g.id)}">Ubah</button></div></div>`; }).join('') || '<p class="soft">Belum ada target. Buat satu, misalnya dana darurat.</p>'}<button class="link" data-a="goal">Buat target tabungan</button></section></div></div>`;
  },
  dompet() {
    return `<div class="wrapw" style="padding-top:20px"><h1>Dompet</h1><p class="soft">Uang di tabungan tidak dihitung di sini.</p><div class="cols"><section>${db.wallets.map((w) => `<button class="tx" data-a="wallet" data-id="${esc(w.id)}"><span class="ico" style="--c:#0d6462">${icon('wallet', 22)}</span><span style="flex:1"><b>${esc(w.name)}</b></span><span class="num" style="font-size:20px">${db.hide ? '••••' : rp(K.balance(db, w.id))}</span></button>`).join('')}<div class="row wrap" style="margin-top:14px"><button class="main" data-a="new" data-v="move">Transfer</button><button class="alt" data-a="wallet">Tambah dompet</button></div></section></div></div>`;
  },
  profil() {
    return `<div class="wrapw" style="padding-top:20px"><h1>Profil</h1><div class="cols"><section><form data-f="name"><label>Nama panggilan<input id="pname" name="name" maxlength="30" value="${esc(db.name)}"></label><button class="main">Simpan nama</button></form></section>
    ${canSync ? `<section><h2>Sinkron antar-HP</h2>${Sync.link() ? `<p id="syncst" role="status" class="${syncErr ? 'hot' : 'soft'}">${esc(syncText())}</p><div class="row wrap" style="margin-top:10px"><button class="main" data-a="showcode">Sambungkan HP lain</button><button class="alt" data-a="syncnow">Sinkronkan sekarang</button><button class="link" data-a="unlink">Putuskan HP ini</button></div>` : '<p class="soft" style="margin-bottom:10px">Catat dari beberapa HP dan isinya selalu sama. Isi catatan dikunci di HP Anda sebelum dikirim.</p><div class="row wrap"><button class="main" data-a="mkcode">Buat kode</button><button class="alt" data-a="joinform">Saya punya kode</button></div>'}</section>` : ''}
    <section><h2>Cadangan</h2><p class="soft" style="margin-bottom:10px">${canSave ? (canSync && Sync.link() ? 'Cadangan tetap berguna kalau kode sinkron hilang.' : 'Data hanya ada di browser ini. Kalau data browser dihapus, catatan ikut hilang, jadi simpan cadangan sesekali.') : 'Browser ini menolak penyimpanan, jadi catatan hilang saat halaman ditutup. Salin cadangannya dulu.'}</p><div class="row wrap"><button class="main" data-a="copybk">Salin cadangan</button>${framed ? '' : '<button class="alt" data-a="dlbk">Unduh cadangan</button>'}<button class="alt" data-a="restore">Pulihkan</button></div></section>
    <section><h2>Mulai ulang</h2><button class="link" data-a="fresh">Hapus semua data</button></section></div></div>`;
  },
};
function history() {
  const q = ui.q.toLowerCase(), list = recent().filter((t) => t.ts.startsWith(ui.m) && (ui.kind === 'semua' || t.type === ui.kind) && (!q || [t.note, wname(t.w), t.cat && t.type === 'out' ? CATS[t.cat][0] : ''].join(' ').toLowerCase().includes(q)));
  let d = '', h = '';
  for (const t of list) { const k = t.ts.slice(0, 10); if (k !== d) { d = k; const out = K.sum(list.filter((x) => x.type === 'out' && x.ts.startsWith(k)).map((x) => x.amt)); h += `<div class="row between" style="margin-top:20px"><h3>${k === today() ? 'Hari ini' : fdate(k)}</h3>${out ? `<small>−${rp(out)}</small>` : ''}</div>`; } h += txRow(t); }
  return h || '<p class="soft" style="padding:20px 0">Tidak ada catatan yang cocok.</p>';
}
function chart() {
  const el = $('#chart'); if (!el || !el.clientWidth) return;
  const st = K.monthStats(db, ui.m, today()), pv = K.monthStats(db, K.shiftMonth(ui.m, -1), today()), W = el.clientWidth, L = 46, B = 190, cum = (a) => { let t = 0; return a.map((v) => (t += v)); };
  const a = cum(st.perDay).slice(0, st.upto), p = pv.spent ? cum(pv.perDay) : [], mx = Math.max(1e4, ...a, ...p) * 1.08, x = (i) => L + (i * (W - L - 14)) / 30, y = (v) => B - (v / mx) * (B - 16), path = (r) => r.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join('');
  el.innerHTML = [0, 0.5, 1].map((f) => `<path d="M${L} ${y(mx * f / 1.08)}H${W - 14}" stroke="var(--line)"/><text x="0" y="${y(mx * f / 1.08) + 4}" font-size="13" fill="var(--soft)">${short(mx * f / 1.08)}</text>`).join('') + [1, 8, 15, 22, st.len].map((d) => `<text x="${x(d - 1)}" y="212" font-size="13" text-anchor="middle" fill="var(--soft)">${d}</text>`).join('') + (p.length ? `<path d="${path(p)}" fill="none" stroke="var(--soft)" stroke-width="2" stroke-dasharray="4 5"/><text x="${x(1)}" y="26" font-size="13" fill="var(--soft)">Garis putus: bulan lalu</text>` : '') + (a.length ? `<path d="${path(a)}" fill="none" stroke="var(--hot)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(a.length - 1)}" cy="${y(a[a.length - 1])}" r="6" fill="var(--hot)"/>` : '');
}
function render() {
  view.innerHTML = V[ui.tab]();
  $('#nav').innerHTML = [['beranda', 'Beranda', 'home'], ['insight', 'Insight', 'chart'], ['+', 'Catat', 'plus'], ['rencana', 'Rencana', 'plan'], ['dompet', 'Dompet', 'wallet']].map(([k, n, i]) => k === '+' ? `<button class="plus" data-a="say">${icon(i)}${n}</button>` : `<button data-a="tab" data-v="${k}" ${ui.tab === k ? 'aria-current="page"' : ''}>${icon(i)}${n}</button>`).join('');
  chart();
}
let tt;
function toast(msg, undo) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  if (undo) { const b = document.createElement('button'); b.textContent = 'Urungkan'; b.onclick = () => { undo(); t.classList.remove('on'); }; t.append(' ', b); }
  clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), undo ? 7000 : 3000);
}
const open = (html) => { stopMic(); sheet.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
const head = (t) => `<div class="row between" style="margin-bottom:14px"><h2>${t}</h2><button type="button" class="alt" data-a="close" aria-label="Tutup">✕</button></div>`;
const opts = (list, v) => list.map(([k, n]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(n)}</option>`).join('');
const money = (id, label, v, cls = '') => `<label>${label}<input id="${id}" name="${id}" inputmode="numeric" autocomplete="off" data-money class="${cls}" value="${v ? v.toLocaleString('id-ID') : ''}" placeholder="0"></label>`;

let rec = null, scanId = 0, photo = '';
const Speech = !framed && (self.SpeechRecognition || self.webkitSpeechRecognition);
function stopMic() { if (rec) { const r = rec; rec = null; r.abort(); } }
function sayForm(text = '') {
  open(`${head('Catat')}<form data-f="say"><label>Tulis seperti bicara<textarea id="say" name="say" rows="2" placeholder="kopi susu 28 ribu pakai e-wallet">${esc(text)}</textarea></label><button class="main">Lanjut</button></form>
  <div class="row wrap" style="margin-top:12px">${Speech ? `<button class="alt" data-a="mic">${icon('mic', 20)} Ngomong</button>` : ''}<button class="alt" data-a="scan">Foto struk</button><button class="alt" data-a="new" data-v="out">Isi formulir</button></div>`);
}
function mic(btn) {
  if (rec) return stopMic();
  const r = rec = new Speech(); r.lang = 'id-ID'; r.interimResults = true; btn.textContent = 'Mendengarkan…';
  let heard = '';
  r.onresult = (e) => { heard = [...e.results].map((x) => x[0].transcript).join(' '); const t = $('#say'); if (t) t.value = heard; };
  r.onerror = (e) => { if (e.error !== 'aborted') toast(e.error === 'not-allowed' ? 'Izin mikrofon ditolak' : 'Suara tidak terbaca, coba lagi atau ketik'); };
  r.onend = () => { if (rec !== r) return; rec = null; if (heard) review(K.parseSentence(heard, db.wallets)); else sayForm(); };
  try { r.start(); } catch { rec = null; sayForm(); }
}
// Formulir tunggal untuk semua jenis transaksi, baru maupun ubah.
function review(d, msg = '') {
  const t = { type: 'out', amt: 0, disc: 0, note: '', cat: 'makan', w: db.wallets[0].id, ...d }, ws = db.wallets.map((w) => [w.id, w.name]);
  if (t.type === 'save' && !db.goals.length) { goalForm(); return toast('Buat target tabungannya dulu'); }
  if (t.type === 'move' && ws.length < 2) return toast('Transfer butuh minimal dua dompet');
  const to = t.to && t.to !== t.w ? t.to : (ws.find(([k]) => k !== t.w) || [])[0];
  open(`${head(t.id ? 'Ubah catatan' : { out: 'Pengeluaran', in: 'Pemasukan', move: 'Transfer', save: 'Nabung' }[t.type])}${msg ? `<p class="note" style="margin-bottom:14px">${esc(msg)}</p>` : ''}${photo && !t.id ? `<img class="shot" src="${photo}" alt="Foto struk">` : ''}
  <form data-f="tx" data-id="${esc(t.id || '')}" data-src="${esc(t.src || '')}"><input type="hidden" name="type" value="${t.type}">${/out|in/.test(t.type) ? `<div class="chips">${[['out', 'Keluar'], ['in', 'Masuk']].map(([k, n]) => `<button type="button" data-a="flip" data-v="${k}" aria-pressed="${t.type === k}">${n}</button>`).join('')}</div>` : ''}
  ${money('amt', t.type === 'out' ? 'Yang dibayar (Rp)' : 'Nominal (Rp)', t.amt, 'big')}
  ${/out|in/.test(t.type) ? `<label>Catatan<input id="note" name="note" maxlength="80" value="${esc(t.note)}" placeholder="${t.type === 'out' ? 'Beli apa, di mana' : 'Dari mana'}"></label>` : ''}
  <div class="two">${t.type === 'out' ? `<label>Kategori<select id="cat" name="cat">${opts(Object.entries(CATS).map(([k, v]) => [k, v[0]]), t.cat)}</select></label>` : ''}<label>${t.type === 'in' ? 'Masuk ke' : 'Dari dompet'}<select id="w" name="w">${opts(ws, t.w)}</select></label>${t.type === 'move' ? `<label>Ke dompet<select id="to" name="to">${opts(ws, to)}</select></label>` : ''}${t.type === 'save' ? `<label>Untuk<select id="goal" name="goal">${opts(db.goals.map((g) => [g.id, g.name]), t.goal)}</select></label>` : ''}
  <label>Waktu<input id="ts" name="ts" type="datetime-local" value="${esc(t.ts || K.stamp(new Date()))}" ${t.ts ? "" : "data-now"}></label>${t.type === 'out' ? money('disc', 'Hemat voucher', t.disc) : ''}</div>
  <button class="main">Simpan</button>${t.id ? '<button type="button" class="link" data-a="del" data-id="' + esc(t.id) + '">Hapus catatan</button>' : ''}</form>`);
}
function done(t) {
  const on = K.streak(db, new Date()).week.map((w) => w.on), n = on.filter(Boolean).length;
  open(`<div class="done">${kura(on, false, 'pop')}<h2>${{ out: 'Tercatat', in: 'Uang masuk tercatat', move: 'Transfer tercatat', save: 'Tabungan bertambah' }[t.type]}</h2><div class="num">${t.type === 'out' ? '−' : ''}${rp(t.amt)}</div><p>${esc(t.note || wname(t.w))}</p><p style="margin-block:4px 18px">${n === 7 ? 'Tempurung Kura penuh minggu ini.' : `${n} dari 7 keping tempurung terisi.`}</p><div class="row" style="justify-content:center"><button class="pill" data-a="say">Catat lagi</button><button class="main" data-a="close">Selesai</button></div></div>`);
}

function scanForm(msg = '') {
  open(`${head('Foto struk')}${msg ? `<p class="hot" style="margin-bottom:12px">${esc(msg)}</p>` : ''}<p style="margin-bottom:14px">Foto dari atas, lurus, dan terang. Struk dibaca di perangkat ini, fotonya tidak dikirim ke mana pun.</p>
  <form data-f="none"><label>Ambil foto<input id="cam" type="file" accept="image/*" capture="environment" data-shot></label><label>Atau pilih dari galeri<input id="gal" type="file" accept="image/*" data-shot></label></form>
  <form data-f="paste" style="margin-top:18px"><label>Atau tempel teks struk<textarea id="ptext" name="text" rows="3"></textarea></label><button class="alt">Baca teks</button></form>`);
}
const script = (src) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); no(Error('gagal memuat ' + src)); }; document.head.append(s); });
let engine;
function ocr() {
  return engine ||= (async () => {
    if (!self.Tesseract) await script('vendor/tesseract.min.js');
    const u = (f) => new URL('vendor/' + f, document.baseURI).href;
    return Tesseract.createWorker('ind', 1, { langPath: u('').replace(/\/$/, ''), workerPath: u('worker.min.js'), corePath: u('tesseract-core-simd-lstm.wasm.js'), cacheMethod: 'none', logger: (m) => { const e = $('#prog'); if (e && m.status === 'recognizing text') { e.style.width = m.progress * 100 + '%'; $('#pct').textContent = `Membaca struk, ${Math.round(m.progress * 100)}%`; } } });
  })().catch((e) => { engine = null; throw e; });
}
async function readPhoto(file) {
  const id = ++scanId;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
    c.width = bmp.width * k; c.height = bmp.height * k; c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    photo = c.toDataURL('image/jpeg', 0.7);
    open(`${head('Foto struk')}<img class="shot" src="${photo}" alt="Foto struk"><p id="pct" style="margin-block:14px 6px">Menyiapkan pembaca struk…</p><div class="bar"><i id="prog" style="width:3%"></i></div>`);
    const w = await Promise.race([ocr(), new Promise((_, no) => setTimeout(() => no(Error('waktu habis')), 60000))]);
    const { data } = await w.recognize(c);
    if (id !== scanId) return;
    fromReceipt(data.text);
  } catch (e) {
    console.error(e);
    if (id === scanId) { review({ src: 'struk' }, 'Struk tidak bisa dibaca otomatis di sini. Isi nominalnya dari foto di bawah.'); }
  }
}
function fromReceipt(text) {
  const r = K.parseReceipt(text), now = K.stamp(new Date());
  review({ ...r, src: 'struk', ts: r.date && r.date <= today() && r.date !== today() ? r.date + now.slice(10) : undefined }, r.amt ? 'Cek dulu nominal dan tanggalnya. Pembaca struk bisa salah.' : 'Totalnya tidak ketemu. Isi sendiri ya.');
}
function walletForm(w) {
  open(`${head(w ? 'Ubah dompet' : 'Dompet baru')}<form data-f="wallet" data-id="${esc(w ? w.id : '')}"><label>Nama<input id="wn" name="name" required maxlength="30" value="${esc(w ? w.name : '')}"></label>${money('bal', 'Saldo sekarang (Rp)', w ? Math.max(0, K.balance(db, w.id)) : 0)}<button class="main">Simpan</button>${w && db.wallets.length > 1 ? `<button type="button" class="link" data-a="delw" data-id="${esc(w.id)}">Hapus dompet</button>` : ''}</form>`);
}
function goalForm(g) {
  open(`${head(g ? 'Ubah target' : 'Target tabungan')}<form data-f="goal" data-id="${esc(g ? g.id : '')}"><label>Nama<input id="gn" name="name" required maxlength="40" value="${esc(g ? g.name : '')}"></label>${money('target', 'Target (Rp)', g ? g.target : 0)}<button class="main">Simpan</button>${g ? `<button type="button" class="link" data-a="delg" data-id="${esc(g.id)}">Hapus target, uangnya kembali ke dompet</button>` : ''}</form>`);
}
function budgetForm(k) {
  const list = Object.entries(CATS).filter(([c]) => k ? c === k : !(c in db.budgets)).map(([c, v]) => [c, v[0]]);
  if (!list.length) return toast('Semua kategori sudah punya budget');
  open(`${head('Budget bulanan')}<form data-f="budget"><label>Kategori<select id="bc" name="cat">${opts(list, k)}</select></label>${money('amt', 'Per bulan (Rp)', db.budgets[k] || 0, 'big')}<button class="main">Simpan</button>${k ? `<button type="button" class="link" data-a="delb" data-v="${k}">Hapus budget</button>` : ''}</form>`);
}
async function copy(text, ok) { try { await navigator.clipboard.writeText(text); toast(ok); } catch { open(`${head('Salin manual')}<textarea id="man" rows="8" readonly>${esc(text)}</textarea>`); $('#man').select(); } }
function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
const undoable = (msg, fn) => { const old = JSON.stringify(db); fn(); save(); const after = K.shared(db); toast(msg, () => { const o = JSON.parse(old); db = { ...o, ...K.merge3(after, o, db) }; save(); }); };
const find = (list, id) => list.find((x) => x.id === id);

const A = {
  tab: (v) => { ui.tab = v; ui.m = month(); render(); scrollTo(0, 0); },
  hide: () => { db.hide = !db.hide; save(); }, close: () => dlg.close(), say: () => { photo = ''; sayForm(); }, scan: () => { photo = ''; scanForm(); }, mic: (v, b) => mic(b),
  new: (v, b) => { photo = ''; review({ type: v, goal: b.dataset.id }); }, edit: (v, b) => { photo = ''; review(find(db.tx, b.dataset.id)); },
  flip: (v, b) => { const f = b.form, d = Object.fromEntries(new FormData(f)); review({ ...find(db.tx, f.dataset.id), type: v, amt: digits(d.amt), disc: digits(d.disc || 0), note: d.note, cat: d.cat || K.guessCat(d.note), w: d.w, ts: f.ts.hasAttribute('data-now') ? undefined : d.ts, src: f.dataset.src }); },
  del: (v, b) => { dlg.close(); undoable('Catatan dihapus', () => { db.tx = db.tx.filter((t) => t.id !== b.dataset.id); }); },
  history: () => { ui.sub = 'riwayat'; A.tab('insight'); }, sub: (v) => { ui.sub = v; render(); }, kind: (v) => { ui.kind = v; render(); }, mon: (v) => { ui.m = K.shiftMonth(ui.m, +v); render(); },
  raise: (v, b) => undoable('Budget dinaikkan', () => { db.budgets[b.dataset.cat] = +v; }), skip: () => { db.skip = today(); save(); },
  budget: (v) => budgetForm(v), delb: (v) => { dlg.close(); undoable('Budget dihapus', () => { delete db.budgets[v]; }); },
  goal: (v, b) => goalForm(find(db.goals, b.dataset.id)), delg: (v, b) => { dlg.close(); undoable('Target dihapus', () => { const id = b.dataset.id; db.goals = db.goals.filter((g) => g.id !== id); db.tx = db.tx.filter((t) => t.goal !== id || t.type !== 'save'); }); },
  wallet: (v, b) => walletForm(find(db.wallets, b.dataset.id)),
  delw: (v, b) => { const id = b.dataset.id; if (db.tx.some((t) => t.w === id || (t.type === 'move' && t.to === id))) return toast('Dompet ini masih punya transaksi'); dlg.close(); undoable('Dompet dihapus', () => { db.wallets = db.wallets.filter((w) => w.id !== id); }); },
  copycsv: () => copy(K.toCSV(db), 'CSV disalin'), csv: () => download(`catatan-mama-luxsi-${today()}.csv`, '\ufeff' + K.toCSV(db), 'text/csv'),
  copybk: () => copy(JSON.stringify(db), 'Cadangan disalin'), dlbk: () => download(`catatan-mama-luxsi-cadangan-${today()}.json`, JSON.stringify(db), 'application/json'),
  restore: () => open(`${head('Pulihkan cadangan')}<form data-f="restore"><label>Pilih file<input id="rf" name="file" type="file" accept=".json,application/json"></label><label>Atau tempel isinya<textarea id="rt" name="text" rows="4"></textarea></label><p class="soft">Data sekarang akan diganti${canSync && Sync.link() ? ', termasuk di HP lain yang tersambung' : ''}.</p><button class="main">Pulihkan</button></form>`),
  fresh: () => open(`${head('Mulai dari kosong?')}<p style="margin-bottom:14px">${db.sample ? 'Data contoh dihapus. Setelah itu isi saldo dompet Anda.' : 'Semua catatan, dompet, dan rencana dihapus.'}${canSync && Sync.link() ? ' HP ini juga diputus dari sinkronisasi. Catatan di HP lain tetap ada.' : ''}</p><button class="main" data-a="wipe">Hapus dan mulai</button>`),
  mkcode: async (v, b) => {
    if (db.sample) return toast('Hapus data contoh dulu lewat “Mulai dengan data saya”');
    if (!canSave) return toast('Browser ini menolak penyimpanan');
    b.disabled = true; Sync.setLink({ code: Sync.newCode(), ver: null, base: null }); await syncNow();
    if (syncErr) { toast(syncErr); Sync.setLink(null); syncErr = ''; render(); } else { render(); A.showcode(); }
  },
  showcode: () => { const l = Sync.link(); if (!l) return; open(`${head('Sambungkan HP lain')}<p style="margin-bottom:12px">Di HP lain, buka aplikasi ini, lalu Profil, Saya punya kode.</p><p class="note num" id="code" style="font-size:24px;text-align:center;user-select:all">${Sync.pretty(l.code)}</p><div class="row wrap" style="margin-block:14px"><button class="main" data-a="cpcode">Salin kode</button><button class="alt" data-a="cplink">Salin tautan</button></div><p class="soft">Siapa pun yang punya kode ini bisa melihat dan mengubah catatan Anda. Simpan di tempat aman, karena kode tidak bisa dipulihkan.</p>`); },
  cpcode: () => copy(Sync.pretty(Sync.link().code), 'Kode disalin'), cplink: () => copy(location.origin + location.pathname + '#gabung-' + Sync.pretty(Sync.link().code), 'Tautan disalin'),
  syncnow: () => syncNow(), joinform: () => joinForm(''),
  unlink: () => open(`${head('Putuskan HP ini?')}<p style="margin-bottom:14px">Catatan di HP ini tetap ada, tapi tidak ikut berubah lagi. HP lain tetap tersambung. Pastikan kodenya sudah Anda simpan.</p><button class="main" data-a="unlinkok">Putuskan</button>`),
  unlinkok: () => { Sync.setLink(null); syncErr = ''; dlg.close(); render(); toast('HP ini diputus dari sinkronisasi'); },
  joinas: async (v) => {
    const j = joining; if (!j) return; joining = null; dlg.close();
    if (v === 'ganti') db = { ...empty(), name: db.sample ? '' : db.name, hide: db.hide, ...K.shared(j.db) };
    db.sample = false; Sync.setLink({ code: j.code, ver: null, base: v === 'ganti' ? K.shared(j.db) : null });
    A.tab('beranda'); save(); clearTimeout(syncT); await syncNow(); toast(syncErr || 'HP ini sudah tersambung');
  },
  wipe: () => { dlg.close(); if (canSync) { Sync.setLink(null); syncErr = ''; } undoable('Mulai dari kosong', () => { db = empty(); }); A.tab('dompet'); },
};
let joining = null;
function joinForm(code) { open(`${head('Masukkan kode')}<form data-f="join"><label>Kode dari HP lain<input id="jc" name="code" autocomplete="off" autocapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" value="${esc(code)}"></label><button class="main">Sambungkan</button></form>`); }
const F = {
  async join(d, f) {
    const code = Sync.clean(d.code); if (!code) return toast('Kodenya harus 20 huruf dan angka');
    const b = f.querySelector('.main'); b.disabled = true; b.textContent = 'Memeriksa kode…';
    let r; try { r = await Sync.peek(code); } catch (e) { console.warn(e); b.disabled = false; b.textContent = 'Sambungkan'; return toast('Gagal memeriksa kode. Cek internet, lalu coba lagi.'); }
    if (!f.isConnected || !dlg.open) return;
    if (!r) { b.disabled = false; b.textContent = 'Sambungkan'; return toast('Kode tidak ditemukan'); }
    joining = { code, db: r.db };
    if (db.sample || !db.tx.length) return A.joinas('ganti');
    open(`${head('Catatan di HP ini bagaimana?')}<p style="margin-bottom:14px">HP ini punya ${db.tx.length} catatan, dan kode itu punya ${r.db.tx.length}.</p><div class="row wrap"><button class="main" data-a="joinas" data-v="gabung">Gabungkan semua</button><button class="alt" data-a="joinas" data-v="ganti">Pakai yang dari kode saja</button></div><p class="soft" style="margin-top:12px">Kalau digabung, saldo awal dompet yang sama mengikuti data dari kode. Kalau memakai yang dari kode saja, catatan di HP ini dihapus.</p>`);
  },
  none() {}, say: (d) => { const r = K.parseSentence(d.say, db.wallets); if (d.say.trim()) review(r, r.amt ? '' : 'Nominalnya belum ada, isi di sini.'); }, paste: (d) => d.text.trim() && fromReceipt(d.text),
  tx(d, f) {
    const amt = digits(d.amt); if (!amt) return toast('Isi nominalnya dulu');
    if (!find(db.wallets, d.w) || (d.type === 'move' && !find(db.wallets, d.to)) || (d.type === 'save' && !find(db.goals, d.goal))) return toast('Dompet atau targetnya baru saja dihapus. Pilih yang lain.');
    if (d.type === 'move' && d.w === d.to) return toast('Pilih dua dompet yang berbeda');
    const ts = f.ts.hasAttribute('data-now') ? K.stamp(new Date()) : d.ts; if (!ts) return toast('Isi waktunya dulu');
    const t = { id: f.dataset.id || uid(), type: d.type, amt, ts: ts.slice(0, 16), note: (d.note || '').trim(), w: d.w, src: f.dataset.src };
    if (d.type === 'out') { t.cat = d.cat; t.disc = digits(d.disc); } if (d.type === 'move') t.to = d.to; if (d.type === 'save') t.goal = d.goal;
    const i = db.tx.findIndex((x) => x.id === t.id); if (i < 0) db.tx.push(t); else db.tx[i] = t;
    save(); if (i < 0) done(t); else { dlg.close(); toast('Perubahan disimpan'); }
  },
  wallet(d, f) { const w = find(db.wallets, f.dataset.id), n = d.name.trim(); if (!n) return; if (w) { w.name = n; const now = K.balance(db, w.id); if (digits(d.bal) !== Math.max(0, now)) w.start += digits(d.bal) - now; } else db.wallets.push({ id: uid(), name: n, start: digits(d.bal) }); dlg.close(); save(); },
  goal(d, f) { const t = digits(d.target), n = d.name.trim(); if (!t || !n) return toast('Isi nama dan target'); const g = find(db.goals, f.dataset.id); if (g) Object.assign(g, { name: n, target: t }); else db.goals.push({ id: uid(), name: n, target: t }); dlg.close(); save(); },
  budget(d) { db.budgets[d.cat] = digits(d.amt); dlg.close(); save(); },
  name(d) { db.name = d.name.trim(); save(); toast('Nama disimpan'); },
  async restore(d) { let x; try { x = JSON.parse(d.file && d.file.size ? await d.file.text() : d.text); } catch {} if (!K.validDB(x)) return toast('Isi cadangan tidak dikenali'); dlg.close(); undoable('Cadangan dipulihkan', () => { db = { ...empty(), ...x }; }); },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b) A[b.dataset.a](b.dataset.v, b); else if (e.target === dlg) dlg.close(); });
document.addEventListener('submit', (e) => { e.preventDefault(); const f = e.target; F[f.dataset.f](Object.fromEntries(new FormData(f)), f); });
document.addEventListener('input', (e) => {
  const t = e.target;
  if ('money' in t.dataset) { const n = digits(t.value.slice(0, 18)); t.value = n ? n.toLocaleString('id-ID') : ''; }
  if (t.id === 'ts') t.removeAttribute('data-now');
  if (t.id === 'q') { ui.q = t.value; $('#hist').innerHTML = history(); }
});
document.addEventListener('change', (e) => { if ('shot' in e.target.dataset && e.target.files[0]) readPhoto(e.target.files[0]); });
dlg.addEventListener('close', () => { scanId++; stopMic(); photo = ''; });
addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { try { const d = JSON.parse(e.newValue); if (K.validDB(d)) { db = d; softRender(); } } catch {} } });
addEventListener('resize', chart);
render();
if (canSync) {
  document.addEventListener('visibilitychange', () => { if (!document.hidden) queueSync(0); });
  addEventListener('online', () => queueSync(0));
  setInterval(() => { if (!document.hidden) queueSync(0); }, 60000);
  queueSync(0);
  const joinHash = () => { const m = location.hash.match(/^#gabung-([\w-]+)$/); if (!m) return; window.history.replaceState(null, '', location.pathname); if (Sync.link()) toast('HP ini sudah tersambung. Putuskan dulu lewat Profil.'); else joinForm(m[1]); };
  addEventListener('hashchange', joinHash); joinHash();
}
}
