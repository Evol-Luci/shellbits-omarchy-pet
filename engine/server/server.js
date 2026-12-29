import http from 'http';
import { API_KEY_HEADER, isApiKey } from '../utils/apiKey.js';
import { applyRateLimiter } from '../middleware/rateLimiter.js';
import { handleMonitorRoutes, incrementCounter } from './routes/monitor.js';
import { handleCareRoutes } from './routes/care.js';
import { handleStoreRoutes } from './routes/store.js';
import { handleSocialRoutes } from './routes/social.js';
import { handleNavigationRoutes } from './routes/navigation.js';
import { handleSettingsRoutes } from './routes/settings.js';
import { handleTheme } from './routes/theme.js';
import { handleRegistry, handleRegistryToggle } from './routes/registry.js';
import { handleTicker } from './routes/ticker.js';
const ALLOWED_HOST_RE = /^(127\.0\.0\.1|localhost)(:\d+)?$/i;
export function isPublicHealthCheck(req) {
    return req.method === 'GET' && (req.url ?? '').split('?')[0] === '/healthz';
}
export function startServer(getCtx, options) {
    const port = options?.port !== undefined ? options.port : 40440;
    const host = options?.host ?? '127.0.0.1';
    const server = http.createServer((req, res) => {
        const hostHeader = req.headers.host;
        if (!hostHeader || !ALLOWED_HOST_RE.test(hostHeader)) {
            res.writeHead(403, { 'Content-Type': 'text/plain' });
            res.end('Forbidden\n');
            return;
        }
        // Browsers name the page that made a request; ShellBits' own clients never
        // do. This keeps web pages from driving the daemon through localhost.
        const origin = req.headers.origin;
        const fetchSite = req.headers['sec-fetch-site'];
        if (!options?.legacyRoutes && (origin !== undefined || (fetchSite !== undefined && fetchSite !== 'none'))) {
            res.writeHead(403, { 'Content-Type': 'text/plain' });
            res.end('Forbidden\n');
            return;
        }
        if (req.method !== 'POST' && req.method !== 'GET') {
            res.writeHead(404);
            res.end('Not found\n');
            return;
        }
        // The one rule for what works without the key: exactly GET /healthz, which
        // tells nothing about the pets. It is answered here, so no other part has to
        // know about it. Any other spelling or method is a request like all others.
        const publicHealthCheck = isPublicHealthCheck(req);
        let url;
        try {
            url = new URL(req.url || '/', 'http://127.0.0.1');
        }
        catch {
            res.writeHead(400, { 'Content-Type': 'text/plain' });
            res.end('Bad request\n');
            return;
        }
        if (publicHealthCheck) {
            incrementCounter('/healthz');
            handleMonitorRoutes(url, req, res, getCtx(), options?.apiKey?.() ?? null);
            return;
        }
        // Other programs and users on this computer can reach the port too
        if (!options?.legacyRoutes && !isApiKey(req.headers[API_KEY_HEADER.toLowerCase()], options?.apiKey?.() ?? null)) {
            res.writeHead(401, { 'Content-Type': 'application/json; charset=utf-8', Connection: 'close' });
            res.end(JSON.stringify({ ok: false, error: 'Unauthorized' }));
            return;
        }
        // Only requests that showed the key get here, so strangers cannot use up
        // what the panel needs
        if (applyRateLimiter(req, res, url.pathname))
            return;
        const ctx = getCtx();
        // Increment request counter for monitoring
        incrementCounter(url.pathname);
        // Structured JSON / SSE API routes take precedence when provided
        if (options?.apiHandler && url.pathname.startsWith('/api/')) {
            if (options.apiHandler(url, req, res, ctx))
                return;
        }
        if (!options?.legacyRoutes) {
            if (handleMonitorRoutes(url, req, res, ctx, options?.apiKey?.() ?? null))
                return;
            res.writeHead(404);
            res.end('Not found\n');
            return;
        }
        if (url.pathname === '/ticker' && req.method === 'GET') {
            handleTicker(req, res);
            return;
        }
        if (url.pathname === '/theme' && req.method === 'GET') {
            handleTheme(req, res);
            return;
        }
        if (handleCareRoutes(url, req, res, ctx))
            return;
        if (handleStoreRoutes(url, req, res, ctx))
            return;
        if (handleSocialRoutes(url, req, res, ctx))
            return;
        if (handleNavigationRoutes(url, req, res, ctx))
            return;
        if (handleSettingsRoutes(url, req, res, ctx))
            return;
        if (url.pathname.startsWith('/registry')) {
            if (url.pathname === '/registry' && req.method === 'GET') {
                handleRegistry(req, res);
                return;
            }
            const toggleMatch = url.pathname.match(/^\/registry\/([^/]+)\/toggle$/);
            if (toggleMatch && req.method === 'POST') {
                handleRegistryToggle(req, res, toggleMatch[1]);
                return;
            }
        }
        if (handleMonitorRoutes(url, req, res, ctx))
            return;
        res.writeHead(404);
        res.end('Not found\n');
    });
    // Slow or idle callers must not hold on to a connection. An event stream has
    // sent its whole request, so these do not touch it.
    server.headersTimeout = 10_000;
    server.requestTimeout = 15_000;
    server.on('error', (err) => {
        console.error('[Server] Server error:', err);
    });
    server.listen(port, host, () => { });
    server.on('listening', () => {
        const address = server.address();
        if (!address) {
            console.error('[Server] Server listening but address is null');
        }
    });
    return server;
}
