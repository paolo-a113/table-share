// Stand-in for Google's OAuth endpoints, used only by the local end-to-end tests.
// It checks the same things Google does (client id, PKCE, redirect URI, client secret).
import http from 'node:http';
import crypto from 'node:crypto';

export const CLIENT_ID = '109616197525-13j6d6rfgp3thh2qdpbtqe94gmortb9o.apps.googleusercontent.com';
export const CLIENT_SECRET = 'test-secret';
export const PHOTO = 'https://lh3.googleusercontent.com/a/test-avatar=s96-c';

export function startMockGoogle(port) {
  const codes = new Map();
  const profile = { sub: 'google-sub-1', email: 'paolo@example.com', name: 'Paolo Arguelles', picture: PHOTO };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/auth') {
      const q = url.searchParams;
      if (q.get('client_id') !== CLIENT_ID || q.get('code_challenge_method') !== 'S256' || !q.get('code_challenge')) {
        res.writeHead(400);
        return res.end('bad auth request');
      }
      const code = crypto.randomUUID();
      codes.set(code, { challenge: q.get('code_challenge'), redirect: q.get('redirect_uri') });
      res.writeHead(302, { Location: `${q.get('redirect_uri')}?code=${code}&state=${q.get('state')}` });
      return res.end();
    }
    if (url.pathname === '/token' && req.method === 'POST') {
      let body = '';
      req.on('data', d => (body += d)).on('end', () => {
        const form = new URLSearchParams(body);
        const grant = codes.get(form.get('code'));
        const fail = error => { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error })); };
        if (!grant) return fail('invalid_grant');
        if (form.get('client_secret') !== CLIENT_SECRET) return fail('invalid_client');
        if (form.get('redirect_uri') !== grant.redirect) return fail('redirect_uri_mismatch');
        const challenge = crypto.createHash('sha256').update(form.get('code_verifier') || '').digest('base64url');
        if (challenge !== grant.challenge) return fail('pkce_mismatch');
        codes.delete(form.get('code'));
        const claims = { iss: 'https://accounts.google.com', aud: CLIENT_ID, exp: Math.floor(Date.now() / 1000) + 3600, email_verified: true, ...profile };
        const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id_token: `${enc({ alg: 'none' })}.${enc(claims)}.sig`, access_token: 'test' }));
      });
      return;
    }
    res.writeHead(404);
    res.end();
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(server)));
}
