/* PlotArt · verify a Google-signed ID token (founder, 29 Nov 2026: Gmail capture without a shared secret).
   The founder's Apps Script sends ScriptApp.getIdentityToken(): a short-lived (about one hour) RS256 JWT signed by Google.
   It is accepted only if Google's current keys verify the signature, the issuer is Google, the audience is the configured
   Apps Script OAuth client (LEAD_CAPTURE_GOOGLE_AUD, not a secret), the email is the configured founder address with
   email_verified, and it hasn't expired. Nothing to copy, store or rotate: there is no token to leak. */
const CERTS = 'https://www.googleapis.com/oauth2/v3/certs';
let cache = { at: 0, keys: null };
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), c => c.charCodeAt(0));
const json = s => JSON.parse(new TextDecoder().decode(b64u(s)));
async function googleKeys(fetchJwks) {
  if (fetchJwks) return fetchJwks();
  if (cache.keys && Date.now() - cache.at < 3600_000) return cache.keys;
  const r = await fetch(CERTS, { cf: { cacheTtl: 3600 } });
  if (!r.ok) throw new Error('jwks');
  cache = { at: Date.now(), keys: (await r.json()).keys || [] };
  return cache.keys;
}
export async function verifyGoogleIdToken(token, { aud, email, now = Date.now() / 1000, fetchJwks } = {}) {
  if (!aud || !email) return null;
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  let head, body;
  try { head = json(parts[0]); body = json(parts[1]); } catch { return null; }
  if (head.alg !== 'RS256' || !head.kid) return null;
  const jwk = (await googleKeys(fetchJwks)).find(k => k.kid === head.kid && k.kty === 'RSA');
  if (!jwk) return null;
  const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  if (!ok) return null;
  if (!['accounts.google.com', 'https://accounts.google.com'].includes(body.iss)) return null;
  if (body.aud !== aud) return null;
  if (String(body.email || '').toLowerCase() !== String(email).toLowerCase() || body.email_verified !== true) return null;
  if (!(body.exp > now) || !(body.iat <= now + 300) || body.exp - body.iat > 7200) return null;
  return { email: body.email };
}
