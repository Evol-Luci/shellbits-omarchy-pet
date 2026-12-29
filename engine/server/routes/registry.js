// Registry route handlers
// Provides UI module registry management
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
// In‑memory rate‑limit: max 5 toggles per minute per IP
const toggleCounts = new Map();
const MAX_TOGGLES = 5;
const WINDOW_MS = 60 * 1000;
function checkRateLimit(ip) {
    const now = Date.now();
    const entry = toggleCounts.get(ip) ?? { timestamps: [] };
    // keep only timestamps within window
    entry.timestamps = entry.timestamps.filter((t) => now - t < WINDOW_MS);
    if (entry.timestamps.length >= MAX_TOGGLES) {
        toggleCounts.set(ip, entry);
        return false; // rate limited
    }
    entry.timestamps.push(now);
    toggleCounts.set(ip, entry);
    return true;
}
/** GET /registry – return uiModules array, initialise defaults if missing */
export async function handleRegistry(req, res) {
    const config = getGlobalConfig();
    if (!Array.isArray(config.uiModules)) {
        config.uiModules = [
            { id: 'shop', name: 'REQUISITION_CATALOG', enabled: true },
            { id: 'wardrobe', name: 'MOD_STORAGE_BAY', enabled: true },
            { id: 'achievements', name: 'GACHON_REGISTRY', enabled: true },
            { id: 'games', name: 'COGNITIVE_SIM_EXE', enabled: true },
        ];
        saveGlobalConfig(config);
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(config.uiModules));
}
/** POST /registry/:id/toggle – toggle enabled flag */
export async function handleRegistryToggle(req, res, moduleId) {
    const ip = req.socket?.remoteAddress || 'unknown';
    if (!checkRateLimit(ip)) {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Rate limit exceeded' }));
        return;
    }
    // Collect body data
    let body = '';
    req.on('data', (chunk) => {
        body += chunk;
        if (body.length > 1e6) {
            // Too large
            res.writeHead(413, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Payload too large' }));
            req.destroy();
        }
    });
    req.on('end', async () => {
        try {
            const parsed = JSON.parse(body);
            if (typeof parsed.enabled !== 'boolean') {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'enabled must be boolean' }));
                return;
            }
            const config = getGlobalConfig();
            if (!Array.isArray(config.uiModules)) {
                // initialise if missing (same defaults as GET)
                config.uiModules = [
                    { id: 'shop', name: 'REQUISITION_CATALOG', enabled: true },
                    { id: 'wardrobe', name: 'MOD_STORAGE_BAY', enabled: true },
                    { id: 'achievements', name: 'GACHON_REGISTRY', enabled: true },
                    { id: 'games', name: 'COGNITIVE_SIM_EXE', enabled: true },
                ];
            }
            const mod = config.uiModules.find((m) => m.id === moduleId);
            if (!mod) {
                res.writeHead(404, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Module not found' }));
                return;
            }
            mod.enabled = parsed.enabled;
            saveGlobalConfig(config);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(mod));
        }
        catch (e) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Invalid JSON body' }));
        }
    });
}
