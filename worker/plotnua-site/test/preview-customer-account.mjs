import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import site from '../src/index.js';
import { fixture } from './prove-customer-account.mjs';

const origin = 'http://localhost:8798';
const { env, mockAuth } = fixture();
env.CUSTOMER_ACCOUNT_ORIGIN = origin;
globalThis.fetch = mockAuth;
const root = new URL('../../../', import.meta.url);
const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', ico: 'image/x-icon' };
const allowed = /^\/(?:account\.html|favicon\.ico|assets\/(?:identity\/customer-account\.(?:css|js)|fonts\/[\w.-]+|brand\/plotnua-mark-master\.svg))$/;

const server = createServer(async (req, res) => {
  const url = new URL(req.url, origin);
  if (url.origin !== origin || req.headers.host !== new URL(origin).host) {
    res.writeHead(403).end();
    return;
  }
  if (url.pathname === '/api/customer-demo/seed' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><meta charset="utf-8"><title>Load sample saves</title>
      <button autofocus>Open account with sample saves</button><script>
        document.querySelector('button').onclick = () => {
          localStorage.setItem('plotnua.myplot.v1', JSON.stringify({ schema: 1,
            saved: [{ productId: 'recQmO34TajMZh10v', name: 'Monaco 28', supplier: 'Gardenhouse24' }],
            journeys: [{ journeyId: 'disc014-driveway-income', title: 'Driveway Income' }],
            added: [{ name: 'Garden design ideas', url: 'https://example.test/garden' }]
          }));
          location.href = '/account.html';
        };
      </script>`);
    return;
  }
  try {
    if (url.pathname.startsWith('/api/customer/')) {
      const request = new Request(url, { method: req.method, headers: req.headers,
        ...(req.method === 'POST' ? { body: req, duplex: 'half' } : {}) });
      const response = await site.fetch(request, env);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
    } else if (allowed.test(url.pathname)) {
      const contents = await readFile(new URL('.' + url.pathname, root));
      res.writeHead(200, { 'Content-Type': types[url.pathname.split('.').at(-1)], 'Cache-Control': 'no-store' }).end(contents);
    } else {
      res.writeHead(404).end();
    }
  } catch {
    res.writeHead(500).end();
  }
});
server.listen(8798, 'localhost', () => console.log(`Sample account: ${origin}/api/customer-demo/seed`));
