import { Bad } from './lib.js';

const COOKIE = '__Host-plotart-artist';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function usesArtistLogin(req, env) {
  return Boolean(env.ARTIST_LOGIN_ORIGIN && new URL(req.url).origin === env.ARTIST_LOGIN_ORIGIN);
}

export function artistLoginAllowed(email, env) {
  if (env.SANDBOX === 'true' || env.ARTIST_LOGIN_PUBLIC === 'true') return true;
  return String(env.ARTIST_LOGIN_PILOT_EMAILS || '').split(',').some(entry => entry.trim().toLowerCase() === email);
}

export function artistInvitationOrigin(defaultOrigin, env) {
  if (env.ARTIST_LOGIN_PUBLIC !== 'true') return defaultOrigin;
  const origin = env.ARTIST_LOGIN_ORIGIN;
  if (!origin || !/^https:\/\/[a-z0-9.-]+$/.test(origin)) return defaultOrigin;
  return origin;
}

async function authRequest(env, path, options = {}) {
  const project = env.ARTIST_AUTH_URL;
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(project || '') || !env.ARTIST_AUTH_KEY) {
    throw new Bad('Studio sign-in is unavailable', 503);
  }
  let response;
  try {
    response = await fetch(project + '/auth/v1/' + path, {
      method: options.body ? 'POST' : 'GET',
      redirect: 'manual',
      headers: {
        apikey: env.ARTIST_AUTH_KEY,
        'Content-Type': 'application/json',
        ...(options.token ? { Authorization: 'Bearer ' + options.token } : {}),
      },
      body: options.body && JSON.stringify(options.body),
    });
  } catch (error) {
    // Log the operation and class only. Exception messages may contain private data.
    console.warn('Artist sign-in: provider connection failed', { operation: path, kind: error?.name === 'TypeError' ? 'fetch' : 'other' });
    throw new Bad('Studio sign-in is temporarily unavailable', 503);
  }
  if (response.status >= 500 || (response.status >= 300 && response.status < 400)) {
    console.warn('Artist sign-in: provider error', { operation: path, status: response.status });
    throw new Bad('Studio sign-in is temporarily unavailable', 503);
  }
  return response;
}

export async function artistEmail(req, env) {
  const token = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)__Host-plotart-artist=([\w.-]+)/)?.[1];
  if (!token) return null;
  const response = await authRequest(env, 'user', { token });
  if (!response.ok) return null;
  const user = await response.json();
  return user.email_confirmed_at && typeof user.email === 'string' && EMAIL.test(user.email)
    ? user.email.trim().toLowerCase() : null;
}

function sessionCookie(token, age) {
  return COOKIE + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + age;
}

function redirect(location, cookie) {
  return new Response(null, { status: 303, headers: {
    Location: location, 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}),
  } });
}

export function loginForm(html, message = '', showCode = false, email = '') {
  const emailValue = email.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return html(`<!doctype html>
<html lang="en-IE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>PlotArt Studio sign-in</title><meta name="robots" content="noindex, nofollow">
<link rel="stylesheet" href="/assets/plotart.css"><link rel="stylesheet" href="/assets/studio.css?v=artist-login-2"></head>
<body class="pa st"><main class="st-artist-login">
<header>
<img src="/assets/brand/plotart-apple-touch-180.png" width="56" height="56" alt="PlotArt">
<h1>Log in to Studio</h1>
<p>Use the email address from your Studio invitation.</p>
</header>
${message ? `<p class="st-artist-login-status" role="status">${message}</p>` : ''}
${showCode ? `<form method="post" action="/login/verify">` : `<form method="post" action="/login/code">`}
<label for="login-email">Email address</label>
<input id="login-email" name="email" type="email" autocomplete="email" required maxlength="254" value="${emailValue}">
${showCode ? `
<label for="login-code">Login code</label>
<input id="login-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" required>
<button class="st-artist-login-button">Log in <span aria-hidden="true">→</span></button>` : `
<button class="st-artist-login-button">Send login code <span aria-hidden="true">→</span></button>`}
<p><a href="${showCode ? '/login' : '/login?step=code'}">${showCode ? 'Request a new code or use a different email' : 'Already have a login code?'}</a></p>
</form>
</main></body></html>`);
}

export async function artistLogin(req, env, path, html) {
  if (req.method === 'GET' && path === '/login') return loginForm(html, '', new URL(req.url).searchParams.get('step') === 'code');
  if (req.method === 'GET' && path === '/login/logout') {
    return html('<!doctype html><html lang="en"><title>Sign out of PlotArt Studio</title><form method="post"><button>Sign out</button></form></html>');
  }
  if (req.method !== 'POST' || req.headers.get('Origin') !== env.ARTIST_LOGIN_ORIGIN) {
    throw new Bad('Request refused', 403);
  }
  if (path === '/login/logout') return redirect('/login', sessionCookie('', 0));
  if (!['/login/code', '/login/verify'].includes(path)) throw new Bad('Not found', 404);
  if (req.headers.get('Content-Type') !== 'application/x-www-form-urlencoded') throw new Bad('Invalid sign-in request', 400);
  const form = await req.formData();
  const email = String(form.get('email') || '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) throw new Bad('Enter a valid email address', 400);
  const account = artistLoginAllowed(email, env) && await env.DB.prepare("SELECT id FROM artists WHERE email=? AND account_status IN ('invited','active')").bind(email).first();
  if (path === '/login/code') {
    if (account) {
      try {
        const response = await authRequest(env, 'otp', { body: { email, create_user: true } });
        if (!response.ok) console.warn('Artist sign-in: code request rejected', { operation: 'otp', status: response.status });
      } catch (error) {
        if (!(error instanceof Bad) || error.status !== 503) throw error;
        return loginForm(html, 'We could not request a login code just now. Please try again shortly.', false, email);
      }
    }
    return loginForm(html, 'If this address has a Studio invitation, check your inbox for a login code.', true, email);
  }
  const token = String(form.get('code') || '');
  if (!account || !/^\d{6,8}$/.test(token)) return loginForm(html, 'This code could not be verified. Request a fresh code.', true, email);
  const response = await authRequest(env, 'verify', { body: { email, token, type: 'email' } });
  if (!response.ok) return loginForm(html, 'This code could not be verified. Request a fresh code.', true, email);
  const session = await response.json();
  if (!/^[\w.-]+$/.test(session.access_token || '') || session.user?.email?.toLowerCase() !== email || !session.user?.email_confirmed_at) {
    throw new Bad('Studio sign-in could not be verified', 503);
  }
  return redirect('/', sessionCookie(session.access_token, 3600));
}
