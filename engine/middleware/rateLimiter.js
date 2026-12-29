// src/middleware/rateLimiter.ts
// Simple token-bucket rate limiter for localhost requests.
// Tokens replenish continuously at RATE per second, burst capacity = BURST, max = MAX_BURST.
// GET /healthz and GET /api/events are exempt.
const RATE = 30; // tokens added per second
const BURST = 60; // initial burst capacity
const MAX_BURST = 120; // maximum accumulated burst capacity
let tokens = BURST;
let lastRefill = Date.now();
/** Refill tokens continuously (preserving fractional progress) based on elapsed time */
function refill() {
    const now = Date.now();
    const elapsedSec = (now - lastRefill) / 1000;
    if (elapsedSec > 0) {
        tokens = Math.min(tokens + elapsedSec * RATE, MAX_BURST);
        lastRefill = now;
    }
}
/**
 * Apply rate limiting to an incoming request.
 * Returns true if the request has been handled (e.g., 429 sent).
 */
export function applyRateLimiter(req, res) {
    const pathname = (req.url || '/').split('?')[0];
    if (req.method === 'GET' && (pathname === '/healthz' || pathname === '/api/events')) {
        return false;
    }
    refill();
    res.setHeader('X-RateLimit-Remaining', Math.floor(Math.max(tokens, 0)).toString());
    if (tokens >= 1) {
        tokens -= 1;
        return false; // continue processing
    }
    res.writeHead(429, { 'Content-Type': 'text/plain', 'Retry-After': '1' });
    res.end('Too Many Requests\n');
    return true;
}
