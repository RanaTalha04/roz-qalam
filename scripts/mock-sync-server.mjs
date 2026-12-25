// A tiny local stand-in for the Supabase database, for tests and trying sync offline.
// Not for real use: no passwords, data is kept in memory only.
import http from 'node:http';

const port = Number(process.env.MOCK_PORT ?? 8787);
const tables = new Map();
const photos = new Map();
let tick = 0;
const serverNow = () => new Date(Date.UTC(2030, 0, 1) + ++tick).toISOString();
const table = (t) => (tables.has(t) ? tables.get(t) : tables.set(t, new Map()).get(t));

function send(res, status, body, type = 'application/json') {
  res.writeHead(status, {
    'content-type': type,
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, x-user',
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS',
  });
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

http
  .createServer(async (req, res) => {
    if (req.method === 'OPTIONS') return send(res, 204, '');
    const url = new URL(req.url, 'http://x');
    const user = req.headers['x-user'];
    if (url.pathname === '/debug') return send(res, 200, Object.fromEntries([...tables].map(([k, v]) => [k, [...v.values()]])));
    if (url.pathname === '/reset') {
      tables.clear();
      photos.clear();
      return send(res, 200, { ok: true });
    }
    if (!user) return send(res, 401, { error: 'not logged in' });
    const [, kind, name] = url.pathname.split('/');
    if (kind === 'upsert' && req.method === 'POST') {
      const rows = JSON.parse((await readBody(req)).toString());
      const t = table(name);
      for (const r of rows) {
        if (r.user_id !== user) return send(res, 403, { error: 'row-level security' });
        const key = `${user}:${r.id}`;
        const old = t.get(key);
        const next = { ...old, ...r, server_updated_at: serverNow() };
        if (name === 'reminders') next.sent_at = old && old.fire_at === r.fire_at ? (old.sent_at ?? null) : null;
        t.set(key, next);
      }
      return send(res, 200, { ok: true });
    }
    if (kind === 'pull') {
      const since = url.searchParams.get('since');
      const limit = Number(url.searchParams.get('limit') ?? 500);
      const rows = [...table(name).values()]
        .filter((r) => r.user_id === user && (!since || r.server_updated_at > since))
        .sort((a, b) => (a.server_updated_at < b.server_updated_at ? -1 : 1))
        .slice(0, limit);
      return send(res, 200, { rows, cursor: rows.length ? rows[rows.length - 1].server_updated_at : since });
    }
    if (kind === 'photo') {
      const path = decodeURIComponent(name);
      if (!path.startsWith(user + '/')) return send(res, 403, { error: 'private' });
      if (req.method === 'PUT') {
        photos.set(path, { type: req.headers['content-type'], body: await readBody(req) });
        return send(res, 200, { ok: true });
      }
      const p = photos.get(path);
      return p ? send(res, 200, p.body, p.type) : send(res, 404, { error: 'not found' });
    }
    if (kind === 'usage') {
      let bytes = 0;
      for (const [k, p] of photos) if (k.startsWith(user + '/')) bytes += p.body.length;
      return send(res, 200, { bytes });
    }
    send(res, 404, { error: 'unknown' });
  })
  .listen(port, () => console.log(`mock sync server on http://localhost:${port}`));
