import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDistFolder = dirname(fileURLToPath(import.meta.url));
const browserDistFolder = resolve(serverDistFolder, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

// Keep customer API calls same-origin in SSR deployments, as in the admin portal.
const customerApiOrigin = new URL(process.env['CUSTOMER_API_ORIGIN'] || 'https://api.al-aminhmb.com');
if (customerApiOrigin.protocol !== 'https:' && !(customerApiOrigin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(customerApiOrigin.hostname))) {
  throw new Error('CUSTOMER_API_ORIGIN must be HTTPS or a loopback development API.');
}
app.use([
  '/api/customers/auth', '/api/customers/me', '/api/checkout', '/api/coupons/validate',
  '/api/categories/tree', '/api/categories/:categoryId/details',
  '/api/products/search', '/api/products/images', '/api/products/:productId/details',
  '/api/landing-page/sections',
], express.json({ limit: '32kb' }), async (req, res) => {
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', 'X-Client-Db': 'ALAmin' };
    if (req.headers.authorization) headers['Authorization'] = req.headers.authorization;
    const response = await fetch(new URL(req.originalUrl, customerApiOrigin.origin), {
      method: req.method, headers, redirect: 'manual', signal: AbortSignal.timeout(20000),
      ...(['GET', 'HEAD'].includes(req.method) ? {} : { body: JSON.stringify(req.body ?? {}) }),
    });
    res.status(response.status).set('Cache-Control', 'no-store').set('Content-Type', response.headers.get('content-type') || 'application/json');
    const retryAfter = response.headers.get('retry-after');
    if (retryAfter) res.set('Retry-After', retryAfter);
    res.send(await response.text());
  } catch {
    res.status(503).set('Cache-Control', 'no-store').json({ message: 'Our store is temporarily unavailable. Please try again in a few minutes.' });
  }
});

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/**', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use('/**', (req, res, next) => {
  angularApp
    .handle(req)
    .then((response) =>
      response ? writeResponseToNodeResponse(response, res) : next(),
    )
    .catch(next);
});

/**
 * Start the server if this module is the main entry point.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url)) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, () => {
    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
