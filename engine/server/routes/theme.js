import { PALETTE } from '../../buddy/theme/palette.js';
/**
 * Handles GET /theme requests.
 * Returns a JSON payload describing the UI theme.
 * Uses the existing rate‑limiter middleware (handled by server.ts).
 */
export async function handleTheme(_req, res) {
    const response = {
        palette: PALETTE,
        font: 'monospace',
        darkMode: true,
    };
    const payload = JSON.stringify(response);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Length', Buffer.byteLength(payload));
    res.writeHead(200);
    res.end(payload);
}
