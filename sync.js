// Sinkronisasi antar-HP: tarik, gabung (logic.js), kirim. Isi dienkripsi AES-GCM di perangkat.
(function (root) {
  const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', LINK = 'catatan-sync-v1', enc = new TextEncoder();
  const newCode = () => [...crypto.getRandomValues(new Uint8Array(20))].map((b) => ABC[b & 31]).join('');
  const clean = (s) => { const c = String(s).toUpperCase().replace(/O/g, '0').replace(/[IL]/g, '1').replace(/[^0-9A-Z]/g, ''); return c.length === 20 && [...c].every((x) => ABC.includes(x)) ? c : ''; };
  const pretty = (c) => c.match(/.{4}/g).join('-');
  async function keys(code) {
    const ikm = await crypto.subtle.importKey('raw', enc.encode(code), 'HKDF', false, ['deriveBits', 'deriveKey']);
    const h = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('catatan-mama-luxsi'), info: enc.encode(info) });
    const id = [...new Uint8Array(await crypto.subtle.deriveBits(h('id'), ikm, 256))].map((b) => b.toString(16).padStart(2, '0')).join('');
    return { id, key: await crypto.subtle.deriveKey(h('key'), ikm, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
  }
  const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function seal(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    return b64(iv) + '.' + b64(new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)))));
  }
  async function unseal(key, s) {
    const [iv, d] = s.split('.');
    const o = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv) }, key, un64(d))));
    if (!K.validDB(o)) throw Error('isi tidak dikenali');
    return o;
  }
  async function call(body) {
    const r = await fetch('api/sync', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
    if (r.status === 409) return { conflict: true };
    if (!r.ok) throw Object.assign(Error('server ' + r.status), { status: r.status });
    return r.json();
  }
  const link = () => { try { return JSON.parse(localStorage.getItem(LINK)); } catch { return null; } };
  const setLink = (l) => (l ? localStorage.setItem(LINK, JSON.stringify(l)) : localStorage.removeItem(LINK));
  async function peek(code) { const k = await keys(code), r = await call({ op: 'pull', id: k.id }); return r.data ? { ver: r.ver, db: await unseal(k.key, r.data) } : null; }
  // load/store membaca dan menulis data terbaru dari localStorage, agar tab lain ikut terhitung.
  async function round(load, store) {
    const l = link(); if (!l) return;
    const k = await keys(l.code);
    for (let n = 0; n < 5; n++) {
      const cur = link(); if (!cur || cur.code !== l.code) return;
      const r = await call({ op: 'pull', id: k.id, ver: cur.ver });
      if (!r.same && !r.data && cur.ver) throw Object.assign(Error('data server hilang'), { status: 410 });
      const mine = load(), remote = r.same ? cur.base : r.data ? await unseal(k.key, r.data) : null;
      const merged = remote ? K.merge3(cur.base, mine, remote) : K.shared(mine);
      let ver = r.ver;
      if (!remote || K.canon(merged) !== K.canon(remote)) {
        const p = await call({ op: 'push', id: k.id, ver, data: await seal(k.key, merged) });
        if (p.conflict) { await new Promise((ok) => setTimeout(ok, 200 + Math.random() * 600)); continue; }
        ver = p.ver;
      }
      const now = link(); if (!now || now.code !== l.code) return;
      // Perubahan yang masuk selama pengiriman tetap dipertahankan.
      const latest = load(), next = K.merge3(K.shared(mine), latest, merged);
      if (K.canon(next) !== K.canon(latest)) store({ ...latest, ...next });
      setLink({ code: l.code, ver, base: merged, at: Date.now() });
      return K.canon(next) !== K.canon(merged);
    }
    throw Error('terlalu sering bentrok');
  }
  const locked = (fn) => (navigator.locks ? navigator.locks.request('catatan-sync', fn) : fn());
  root.Sync = { newCode, clean, pretty, link, setLink, peek, round: (a, b) => locked(() => round(a, b)) };
})(this);
