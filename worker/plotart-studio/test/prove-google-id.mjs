// PROVE · Gmail capture authenticated by the founder's Google identity token (no shared secret), 29 Nov 2026.
//   node test/prove-google-id.mjs
import { webcrypto as c } from 'node:crypto';
import { verifyGoogleIdToken } from '../src/google-id.js';
const results = []; const check = (n, ok) => { results.push(!!ok); console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${n}`); };
const kp = await c.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const other = await c.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
const pub = await c.subtle.exportKey('jwk', kp.publicKey);
const jwks = async () => [{ ...pub, kid: 'k1', kty: 'RSA' }];
const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url');
const AUD = '1234567890-abc.apps.googleusercontent.com', EMAIL = 'colin@plotnua.ie', now = 1795900000;
async function jwt(body, { key = kp.privateKey, kid = 'k1', alg = 'RS256' } = {}) {
  const h = enc({ alg, kid, typ: 'JWT' }), b = enc(body);
  const sig = await c.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(h + '.' + b));
  return h + '.' + b + '.' + Buffer.from(sig).toString('base64url');
}
const good = { iss: 'https://accounts.google.com', aud: AUD, email: EMAIL, email_verified: true, iat: now - 60, exp: now + 3540 };
const v = (t, o = {}) => verifyGoogleIdToken(t, { aud: AUD, email: EMAIL, now, fetchJwks: jwks, ...o });
check('G1 a genuine identity token for the founder and this Apps Script is accepted', !!(await v(await jwt(good))));
check('G2 a token signed by any other key is refused', !(await v(await jwt(good, { key: other.privateKey }))));
check('G3 a token for another app (audience) is refused', !(await v(await jwt({ ...good, aud: 'someone-else.apps.googleusercontent.com' }))));
check('G4 another Google account, or an unverified email, is refused', !(await v(await jwt({ ...good, email: 'someone@example.org' }))) && !(await v(await jwt({ ...good, email_verified: false }))));
check('G5 an expired token is refused', !(await v(await jwt({ ...good, iat: now - 7200, exp: now - 3600 }))));
check('G6 a token not issued by Google is refused', !(await v(await jwt({ ...good, iss: 'https://evil.example' }))));
check('G7 an unknown key id or a non-RS256 token is refused', !(await v(await jwt(good, { kid: 'nope' }))) && !(await v(await jwt(good, { alg: 'HS256' }))));
check('G8 nothing is accepted until the audience and email are configured', !(await verifyGoogleIdToken(await jwt(good), { now, fetchJwks: jwks })));
const tamper = (await jwt(good)).split('.'); tamper[1] = enc({ ...good, email: 'attacker@plotnua.ie' });
check('G9 a tampered payload is refused', !(await v(tamper.join('.'))));
console.log(`PROVE GOOGLE ID · ${results.length} checks, ${results.filter(Boolean).length} passed, ${results.filter(x => !x).length} failed`);
process.exit(results.every(Boolean) ? 0 : 1);
