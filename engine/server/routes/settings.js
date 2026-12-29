import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
export function handleSettingsRoutes(url, _req, res, ctx) {
    if (url.pathname === '/get-model') {
        const config = getGlobalConfig();
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end(config.ollamaModel ?? 'llama3.2:3b');
        return true;
    }
    if (url.pathname === '/set-model') {
        const model = url.searchParams.get('model')?.trim();
        if (!model) {
            res.writeHead(400);
            res.end('Missing ?model= param\n');
            return true;
        }
        const config = getGlobalConfig();
        config.ollamaModel = model;
        saveGlobalConfig(config);
        res.writeHead(200);
        res.end(`Model set to: ${model}\n`);
        return true;
    }
    if (url.pathname === '/set-color-mode') {
        const mode = url.searchParams.get('mode');
        if (mode !== 'full' && mode !== 'mono') {
            res.writeHead(400);
            res.end('mode must be full or mono\n');
            return true;
        }
        const config = getGlobalConfig();
        config.uiColorMode = mode;
        saveGlobalConfig(config);
        res.writeHead(200);
        res.end(`Color mode set to: ${mode}\n`);
        return true;
    }
    if (url.pathname === '/set-accent-color') {
        const color = url.searchParams.get('color')?.trim();
        if (!color) {
            res.writeHead(400);
            res.end('Missing ?color= param\n');
            return true;
        }
        const config = getGlobalConfig();
        config.monoAccentColor = color;
        saveGlobalConfig(config);
        res.writeHead(200);
        res.end(`Accent color set to: ${color}\n`);
        return true;
    }
    if (url.pathname === '/set-opacity') {
        const raw = url.searchParams.get('level');
        const level = raw !== null ? parseInt(raw, 10) : NaN;
        if (isNaN(level) || level < 0 || level > 100) {
            res.writeHead(400);
            res.end('level must be 0–100\n');
            return true;
        }
        const config = getGlobalConfig();
        config.uiOpacity = level;
        saveGlobalConfig(config);
        ctx.sendToRenderer('set-opacity', level);
        res.writeHead(200);
        res.end(`Opacity set to: ${level}%\n`);
        return true;
    }
    if (url.pathname === '/set-window-layer') {
        const layer = url.searchParams.get('layer');
        if (layer !== 'top' && layer !== 'bottom') {
            res.writeHead(400);
            res.end('layer must be top or bottom\n');
            return true;
        }
        const config = getGlobalConfig();
        config.windowLayer = layer;
        saveGlobalConfig(config);
        ctx.setWindowLayer(layer);
        res.writeHead(200);
        res.end(`Window layer set to: ${layer}\n`);
        return true;
    }
    return false;
}
