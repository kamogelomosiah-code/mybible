// A stand-in for MasterAPI (accounts, key/value storage, email codes, AI chat), for tests and for trying the app on your own computer.
//   node server/mockMasterApi.mjs      (listens on 4500, key "dev-key")
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

export function createMockMasterApi({ key = 'dev-key', logCodes = false } = {}) {
  const store = new Map(); // kv
  const users = new Map(); // email -> { id, email, password }
  const tokens = new Map(); // token -> email
  const codes = new Map(); // email -> code (the last one "emailed")
  const collections = new Map(); // name -> Map(id -> doc)
  const server = createServer((req, res) => {
    const send = (status, body) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (req.headers['x-api-key'] !== key) return send(401, { error: 'Bad key' });
    const path = (req.url || '').replace(/^\/api\/v1/, '');
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      let body = {};
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        return send(400, { error: 'Bad JSON' });
      }
      const pub = (u) => ({ id: u.id, email: u.email });
      const start = (u) => {
        const token = `tok_${randomBytes(12).toString('hex')}`;
        tokens.set(token, u.email);
        return { token, user: pub(u) };
      };
      const kv = /^\/kv\/([A-Za-z0-9_.-]+)$/.exec(path);
      if (kv) {
        if (req.method === 'GET') return store.has(kv[1]) ? send(200, { value: store.get(kv[1]) }) : send(404, { error: 'No such key' });
        if (req.method === 'PUT') return store.set(kv[1], body.value), send(200, { ok: true });
      }
      const col = /^\/data\/([A-Za-z0-9_-]+)(?:\/([A-Za-z0-9_-]+))?(?:\?(.*))?$/.exec(path);
      if (col) {
        if (!collections.has(col[1])) collections.set(col[1], new Map());
        const docs = collections.get(col[1]);
        const [, , id, query] = col;
        if (!id && req.method === 'POST') {
          const doc = { ...body, id: `d_${randomBytes(6).toString('hex')}` };
          docs.set(doc.id, doc);
          return send(201, { data: doc });
        }
        if (!id && req.method === 'GET') {
          const q = new URLSearchParams(query || '');
          const sort = q.get('sort') || '';
          const field = sort.replace(/^-/, '');
          const all = [...docs.values()].sort((a, b) => (field ? (sort.startsWith('-') ? b[field] - a[field] : a[field] - b[field]) : 0));
          const limit = Number(q.get('limit')) || 20;
          const page = Number(q.get('page')) || 1;
          return send(200, { data: all.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: all.length, pages: Math.ceil(all.length / limit) } });
        }
        if (id && req.method === 'GET') return docs.has(id) ? send(200, { data: docs.get(id) }) : send(404, { error: 'Not found' });
        if (id && req.method === 'DELETE') return docs.delete(id) ? send(200, { ok: true }) : send(404, { error: 'Not found' });
      }
      if (req.method === 'POST' && path === '/auth/register') {
        const email = String(body.email || '').toLowerCase();
        if (users.has(email)) return send(409, { error: 'Email already registered' });
        if (String(body.password || '').length < 8) return send(400, { error: 'Password too short' });
        const u = { id: `u_${randomBytes(6).toString('hex')}`, email, password: body.password };
        users.set(email, u);
        return send(201, start(u));
      }
      if (req.method === 'POST' && path === '/auth/login') {
        const u = users.get(String(body.email || '').toLowerCase());
        return u && u.password === body.password ? send(200, start(u)) : send(401, { error: 'Invalid email or password' });
      }
      if (req.method === 'GET' && path === '/auth/me') {
        const email = tokens.get((req.headers.authorization || '').replace(/^Bearer /, ''));
        return email ? send(200, { user: pub(users.get(email)) }) : send(401, { error: 'Not signed in' });
      }
      if (req.method === 'POST' && path === '/otp/send') {
        const code = String(100000 + Math.floor(Math.random() * 900000));
        codes.set(String(body.to).toLowerCase(), code);
        if (logCodes) console.log(`[mock email] code for ${body.to}: ${code}`);
        return send(200, { ok: true });
      }
      if (req.method === 'POST' && path === '/otp/verify') {
        const to = String(body.to).toLowerCase();
        const ok = codes.get(to) === String(body.code);
        return send(200, { valid: ok });
      }
      if (req.method === 'POST' && path === '/auth/reset-password') {
        const u = users.get(String(body.email || '').toLowerCase());
        if (!u) return send(404, { error: 'No such user' });
        u.password = body.password;
        for (const [t, e] of tokens) if (e === u.email) tokens.delete(t);
        return send(200, { ok: true });
      }
      if (req.method === 'POST' && path === '/ai/chat') {
        const lines = String(body.prompt).split('\n');
        let words = `About this passage: ${lines[0]} — a short pretend explanation for testing.\n\n**You asked:** ${lines.at(-1)}`.split(' ');
        if (/moderate/i.test(String(body.system))) words = [/BLOCKME/.test(String(body.prompt)) ? 'BLOCK' : 'ALLOW'];
        else if (/JSON only/.test(String(body.system))) words = [JSON.stringify(mockGuide(lines))];
        if (!body.stream) return send(200, { reply: words.join(' '), model: 'mock', ms: 1 });
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        let full = '';
        for (const w of words) {
          full += (full ? ' ' : '') + w;
          res.write(`data: ${JSON.stringify({ delta: (full === w ? '' : ' ') + w })}\n\n`);
        }
        res.end(`data: ${JSON.stringify({ done: true, reply: full })}\n\n`);
        return;
      }
      send(404, { error: 'Not found' });
    });
  });
  return { server, store, users, codes, collections };
}

/** A pretend chapter guide for local testing (the real one is written by the AI), with sample text for two chapters. */
function mockGuide(lines) {
  const ref = lines[0].replace(/ \(.*$/, '');
  const verses = lines.slice(1).map((l) => Number(l.split(' ')[0])).filter(Boolean);
  const sample = SAMPLE_GUIDES[ref];
  if (sample) return sample;
  const pick = [verses[0], verses[Math.floor(verses.length / 2)], verses.at(-1)].filter((v, i, a) => v && a.indexOf(v) === i);
  return {
    summary: `A pretend overview of ${ref} for testing: what is happening in the passage and why it matters, in two or three plain sentences.`,
    keyVerses: pick.map((verse) => ({ verse, why: `A pretend note on why verse ${verse} matters.` })),
    together: 'A pretend sentence on how these verses fit together and what the passage teaches as a whole.',
  };
}

const SAMPLE_GUIDES = {
  'Genesis 37': {
    summary:
      'Jacob loves Joseph more than his other sons and gives him a special robe. Joseph dreams that his family will bow to him, and his jealous brothers plot to kill him, then sell him to traders bound for Egypt. They dip his robe in blood and let their father believe he is dead.',
    keyVerses: [
      { verse: 4, why: 'Favouritism breeds hatred: the family’s trouble starts at home.' },
      { verse: 20, why: 'The brothers try to kill Joseph’s dreams by killing the dreamer.' },
      { verse: 28, why: 'Sold for twenty shekels, Joseph is carried to Egypt, where God’s plan will unfold.' },
    ],
    together: 'Human jealousy seems to win, yet the dreams are not dead. The chapter sets up the whole story: God will use even this betrayal for good.',
  },
  'Ruth 1': {
    summary:
      'During a famine, Naomi’s family moves to Moab, where her husband and both sons die. She decides to go home to Bethlehem and urges her daughters-in-law to stay. Orpah goes back, but Ruth refuses to leave her.',
    keyVerses: [
      { verse: 16, why: 'Ruth chooses Naomi, her people and her God: loyal love that costs everything.' },
      { verse: 20, why: 'Naomi, whose name means "pleasant", asks to be called Mara, "bitter".' },
      { verse: 22, why: 'They arrive as the barley harvest begins, a quiet hint of hope.' },
    ],
    together: 'Naomi feels empty, but she is not alone. Ruth’s loyal love is the first sign that God has not forgotten her.',
  },
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 4500;
  createMockMasterApi({ logCodes: true }).server.listen(port, () => console.log(`Mock MasterAPI on http://localhost:${port} (key: dev-key)`));
}
