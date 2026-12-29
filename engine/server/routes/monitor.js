import { proveKey } from '../../utils/apiKey.js';
// In‑memory counters for metrics
const requestCounters = {};
export function incrementCounter(route) {
    requestCounters[route] = (requestCounters[route] || 0) + 1;
}
export function handleMonitorRoutes(url, _req, res, _ctx, key = null) {
    if (url.pathname === '/healthz') {
        const payload = { status: 'OK', uptime: process.uptime(), proof: proveKey(url.searchParams.get('challenge'), key) };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(payload));
        return true;
    }
    if (url.pathname === '/metrics') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(requestCounters));
        return true;
    }
    return false;
}
