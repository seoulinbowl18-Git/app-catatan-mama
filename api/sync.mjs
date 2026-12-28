// Menyimpan satu berkas terenkripsi per kode sinkronisasi. Server tidak pernah menerima kodenya,
// hanya id turunannya, jadi isi catatan tidak bisa dibaca dari sini.
import { get, put, list } from '@vercel/blob';

const MAX = 2_000_000, ROOMS = 50;
const reply = (status, body) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

export async function POST(req) {
  let b;
  try { b = await req.json(); } catch { return reply(400, { error: 'bad_request' }); }
  const { op, id, ver, data } = b || {};
  if (typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id)) return reply(400, { error: 'bad_request' });
  const path = `sync/${id}`;
  try {
    if (op === 'pull') {
      const r = await get(path, { access: 'private', useCache: false });
      if (!r) return reply(200, { ver: null });
      if (r.blob.etag === ver) { await r.stream?.cancel(); return reply(200, { ver, same: true }); }
      return reply(200, { ver: r.blob.etag, data: await new Response(r.stream).text() });
    }
    if (op === 'push') {
      if (typeof data !== 'string' || !/^[\w+/=.]+$/.test(data) || (ver != null && typeof ver !== 'string')) return reply(400, { error: 'bad_request' });
      if (data.length > MAX) return reply(413, { error: 'too_big' });
      if (ver == null && (await list({ prefix: 'sync/', limit: ROOMS })).blobs.length >= ROOMS) return reply(507, { error: 'full' });
      const r = await put(path, data, { access: 'private', contentType: 'text/plain', addRandomSuffix: false, cacheControlMaxAge: 60, ...(ver == null ? { allowOverwrite: false } : { allowOverwrite: true, ifMatch: ver }) });
      return reply(200, { ver: r.etag });
    }
    return reply(400, { error: 'bad_request' });
  } catch (e) {
    if (e?.constructor?.name === 'BlobPreconditionFailedError' || /precondition|already exists/i.test(e?.message || '')) return reply(409, { error: 'conflict' });
    console.error('sync', op, e?.name, e?.message);
    return reply(503, { error: 'unavailable' });
  }
}
