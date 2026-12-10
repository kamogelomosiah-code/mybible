// MasterAPI: Duduzile's own backend. It stores saved data, posts and plans, and sends the email codes for PIN resets.
// (Accounts are kept in its key/value store too: see accounts.mjs.) The app key stays on this server; the browser never sees it.
// Paths and bodies follow MasterAPI's own SDK:
//   GET|PUT /kv/<key> {value}   GET|POST /data/<name>   POST /otp/send {to}   POST /otp/verify {to,code} -> {valid}
export class MasterError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function createMasterApi({ url, key, fetchImpl = fetch, timeoutMs = 15_000 }) {
  const base = `${String(url).replace(/\/$/, '')}/api/v1`;

  async function call(method, path, { body, token } = {}) {
    const res = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        'x-api-key': key,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = typeof data.error === 'string' ? data.error : data.error?.message || data.message || `MasterAPI answered HTTP ${res.status}`;
      throw new MasterError(res.status, msg);
    }
    return data;
  }

  return {
    async kvGet(k) {
      try {
        return (await call('GET', `/kv/${k}`)).value ?? null;
      } catch (e) {
        if (e.status === 404) return null;
        throw e;
      }
    },
    async kvPut(k, value) {
      await call('PUT', `/kv/${k}`, { body: { value } });
    },
    /** MasterAPI collections (GET/POST /data/<name>, GET/DELETE /data/<name>/<id>). */
    async dataList(name, query) {
      const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]));
      const r = await call('GET', `/data/${name}?${qs}`);
      return { items: r.data ?? [], pagination: r.pagination ?? null };
    },
    async dataCreate(name, doc) {
      const r = await call('POST', `/data/${name}`, { body: doc });
      return r.data ?? r;
    },
    async dataGet(name, id) {
      try {
        const r = await call('GET', `/data/${name}/${encodeURIComponent(id)}`);
        return r.data ?? null;
      } catch (e) {
        if (e.status === 404) return null;
        throw e;
      }
    },
    async dataRemove(name, id) {
      await call('DELETE', `/data/${name}/${encodeURIComponent(id)}`);
    },
    otpSend: (to) => call('POST', '/otp/send', { body: { to } }),
    async otpVerify(to, code) {
      try {
        return Boolean((await call('POST', '/otp/verify', { body: { to, code } })).valid);
      } catch (e) {
        if (e.status === 400 || e.status === 404) return false;
        throw e;
      }
    },
    /**
     * MasterAPI's AI chat (POST /ai/chat with stream: true). Yields pieces of the reply as they arrive.
     * Works whether MasterAPI answers with a stream (data: {delta} … {done}) or with one JSON { reply }.
     */
    async aiStream({ prompt, system }) {
      const res = await fetchImpl(`${base}/ai/chat`, {
        method: 'POST',
        headers: { 'x-api-key': key, 'content-type': 'application/json' },
        body: JSON.stringify({ prompt, system, stream: true }),
        signal: AbortSignal.timeout(90_000),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new MasterError(res.status, (typeof data.error === 'string' && data.error) || `MasterAPI AI answered HTTP ${res.status}`);
      }
      if ((res.headers.get('content-type') || '').includes('application/json')) {
        const data = await res.json();
        return (async function* () {
          if (data.reply) yield String(data.reply);
        })();
      }
      return (async function* () {
        const dec = new TextDecoder();
        let buf = '';
        for await (const chunk of res.body) {
          buf += dec.decode(chunk, { stream: true });
          let i;
          while ((i = buf.indexOf('\n\n')) >= 0) {
            const line = buf.slice(0, i).replace(/^data:\s*/, '');
            buf = buf.slice(i + 2);
            let j;
            try {
              j = JSON.parse(line);
            } catch {
              continue;
            }
            if (j.error) throw new MasterError(502, j.error);
            if (j.delta) yield String(j.delta);
            if (j.done) return;
          }
        }
      })();
    },
  };
}
