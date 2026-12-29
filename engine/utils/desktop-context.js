import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { getDataDir } from './paths.js';
const execFileAsync = promisify(execFile);
const WEATHER_TTL_MS = 20 * 60 * 1000; // 20 minutes
const WEATHER_FAIL_RETRY_MS = 2 * 60 * 1000; // 2 minutes on failure
const WEATHER_INLINE_BUDGET_MS = 1500; // Never stall chat waiting on network
const MEDIA_TTL_MS = 10 * 1000; // 10 seconds
const ACTIVE_APP_TTL_MS = 5 * 1000; // 5 seconds
let cachedWeather = null;
let lastWeatherAttemptAt = 0;
let weatherInFlight = null;
let cachedMedia = [];
let cachedMediaAt = 0;
let cachedActiveApp;
let cachedActiveAppAt = 0;
export function resetDesktopContextCaches() {
    cachedWeather = null;
    lastWeatherAttemptAt = 0;
    weatherInFlight = null;
    cachedMedia = [];
    cachedMediaAt = 0;
    cachedActiveApp = undefined;
    cachedActiveAppAt = 0;
}
function getWeatherLocationFile() {
    if (process.env.SHELLBITS_WEATHER_LOCATION_FILE) {
        return process.env.SHELLBITS_WEATHER_LOCATION_FILE;
    }
    return path.join(os.homedir(), '.local', 'state', 'omarchy', 'settings', 'weather.json');
}
/** Which senses the player allows. All off when desktop awareness is off. */
export function enabledSenses() {
    const none = { weather: false, media: false, app: false };
    if (process.env.SHELLBITS_DISABLE_DESKTOP_CONTEXT === '1')
        return none;
    let prefs = {};
    try {
        prefs = JSON.parse(fs.readFileSync(path.join(getDataDir(), 'omarchy-plugin-prefs.json'), 'utf8')) ?? {};
    }
    catch {
        // No preferences yet
    }
    if (prefs.desktopAwareness === false)
        return none;
    return {
        weather: prefs.weatherAwareness !== false,
        media: prefs.mediaAwareness !== false,
        app: prefs.appAwareness !== false,
    };
}
export function isDesktopAwarenessEnabled() {
    const senses = enabledSenses();
    return senses.weather || senses.media || senses.app;
}
export function getClockInfo(now = new Date()) {
    const hour = now.getHours();
    let timeOfDay = 'late night';
    if (hour >= 5 && hour < 12)
        timeOfDay = 'morning';
    else if (hour >= 12 && hour < 17)
        timeOfDay = 'afternoon';
    else if (hour >= 17 && hour < 21)
        timeOfDay = 'evening';
    else if (hour >= 21 || hour < 1)
        timeOfDay = 'night';
    const dayOfWeek = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(now);
    const dateLabel = new Intl.DateTimeFormat('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    }).format(now);
    const timeLabel = new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true,
    }).format(now);
    return { dayOfWeek, dateLabel, timeLabel, timeOfDay };
}
export function readOmarchyWeatherLocation(filePath = getWeatherLocationFile()) {
    try {
        if (!fs.existsSync(filePath))
            return null;
        const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const name = typeof raw.name === 'string' ? raw.name.trim() : '';
        const lat = typeof raw.latitude === 'number' && Number.isFinite(raw.latitude) ? raw.latitude : undefined;
        const lon = typeof raw.longitude === 'number' && Number.isFinite(raw.longitude) ? raw.longitude : undefined;
        const country = typeof raw.country === 'string' ? raw.country.trim().toUpperCase() : undefined;
        if (!name && (lat === undefined || lon === undefined))
            return null;
        return { name: name || `${lat},${lon}`, latitude: lat, longitude: lon, country };
    }
    catch {
        return null;
    }
}
export function parseWttrResponse(raw, locationName, fetchedAt = Date.now()) {
    const cleaned = String(raw || '').trim();
    if (!cleaned || cleaned.includes('<') || /unknown location|sorry/i.test(cleaned)) {
        return null;
    }
    const parts = cleaned.split('|').map((p) => p.trim());
    if (parts.length < 2)
        return null;
    const condition = parts[0] || undefined;
    const temp = (parts[1] || '').replace(/^\+/, '') || undefined;
    const feelsLike = (parts[2] || '').replace(/^\+/, '') || undefined;
    const wind = parts[3] || undefined;
    if (!temp && !condition)
        return null;
    return {
        location: locationName,
        condition,
        temp,
        feelsLike: feelsLike && feelsLike !== temp ? feelsLike : undefined,
        wind,
        fetchedAt,
    };
}
async function fetchLiveWeather(loc) {
    const query = loc.latitude !== undefined && loc.longitude !== undefined
        ? `${loc.latitude},${loc.longitude}`
        : encodeURIComponent(loc.name);
    const baseUrl = process.env.SHELLBITS_WEATHER_URL || `https://wttr.in/${query}?format=%C|%t|%f|%w`;
    try {
        const res = await fetch(baseUrl, {
            signal: AbortSignal.timeout(3500),
            headers: { 'User-Agent': 'curl/8.0' },
        });
        if (!res.ok)
            return null;
        const text = await res.text();
        return parseWttrResponse(text, loc.name);
    }
    catch {
        // Fallback to curl if system proxy/env requires it, still strictly bounded
        if (process.env.SHELLBITS_WEATHER_URL)
            return null;
        try {
            const { stdout } = await execFileAsync('curl', ['-fsS', '--max-time', '3', `https://wttr.in/${query}?format=%C|%t|%f|%w`], { timeout: 3500, maxBuffer: 8192 });
            return parseWttrResponse(stdout, loc.name);
        }
        catch {
            return null;
        }
    }
}
async function getWeatherInfo() {
    const loc = readOmarchyWeatherLocation();
    if (!loc)
        return undefined;
    const now = Date.now();
    if (cachedWeather && cachedWeather.location === loc.name && now - cachedWeather.fetchedAt < WEATHER_TTL_MS) {
        return cachedWeather;
    }
    // Avoid hammering wttr.in repeatedly if offline
    if (!weatherInFlight && now - lastWeatherAttemptAt >= WEATHER_FAIL_RETRY_MS) {
        lastWeatherAttemptAt = now;
        weatherInFlight = fetchLiveWeather(loc)
            .then((info) => {
            if (info)
                cachedWeather = info;
            return info;
        })
            .finally(() => {
            weatherInFlight = null;
        });
    }
    if (weatherInFlight) {
        let timer;
        const budget = new Promise((resolve) => {
            timer = setTimeout(() => resolve(null), WEATHER_INLINE_BUDGET_MS);
        });
        const fresh = await Promise.race([weatherInFlight, budget]);
        if (timer)
            clearTimeout(timer);
        if (fresh)
            return fresh;
    }
    if (cachedWeather && cachedWeather.location === loc.name) {
        return cachedWeather;
    }
    return { location: loc.name, fetchedAt: 0 };
}
function unwrapBusctlVariant(val) {
    if (val && typeof val === 'object' && 'data' in val && 'type' in val) {
        return val.data;
    }
    return val;
}
function inferMediaSourceAndKind(service, url) {
    const svc = service.toLowerCase();
    const u = url.toLowerCase();
    if (u.includes('music.youtube.com'))
        return { source: 'YouTube Music', kind: 'music', priority: 4 };
    if (u.includes('youtube.com') || u.includes('youtu.be'))
        return { source: 'YouTube', kind: 'video', priority: 4 };
    if (u.includes('twitch.tv'))
        return { source: 'Twitch', kind: 'video', priority: 4 };
    if (u.includes('netflix.com'))
        return { source: 'Netflix', kind: 'video', priority: 4 };
    if (u.includes('vimeo.com'))
        return { source: 'Vimeo', kind: 'video', priority: 4 };
    if (u.includes('crunchyroll.com'))
        return { source: 'Crunchyroll', kind: 'video', priority: 4 };
    if (u.includes('spotify.com'))
        return { source: 'Spotify', kind: 'music', priority: 4 };
    if (u.includes('soundcloud.com'))
        return { source: 'SoundCloud', kind: 'music', priority: 4 };
    if (u.includes('bandcamp.com'))
        return { source: 'Bandcamp', kind: 'music', priority: 4 };
    if (svc.includes('spotify'))
        return { source: 'Spotify', kind: 'music', priority: 3 };
    if (svc.includes('pocket_tv') || svc.includes('pocket-tv'))
        return { source: 'Pocket TV', kind: 'video', priority: 3 };
    if (svc.includes('mpv'))
        return { source: 'mpv', kind: 'video', priority: 3 };
    if (svc.includes('vlc'))
        return { source: 'VLC', kind: 'video', priority: 3 };
    if (svc.includes('amberol') || svc.includes('rhythmbox') || svc.includes('elisa') || svc.includes('clementine') || svc.includes('strawberry') || svc.includes('feishin') || svc.includes('ncspot') || svc.includes('mpd')) {
        return { source: 'Music Player', kind: 'music', priority: 3 };
    }
    if (svc.includes('chromium') || svc.includes('chrome'))
        return { source: 'Browser', kind: 'media', priority: 1 };
    if (svc.includes('firefox') || svc.includes('zen'))
        return { source: 'Browser', kind: 'media', priority: 1 };
    return { source: undefined, kind: 'media', priority: 0 };
}
function cleanMediaText(value, maxLen) {
    const s = value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (s.length <= maxLen)
        return s;
    return s.slice(0, maxLen - 1).trimEnd() + '…';
}
export function parseMprisMediaEntries(players) {
    const deduped = new Map();
    for (const player of players) {
        const statusRaw = String(player.status || '');
        if (statusRaw !== 'Playing' && statusRaw !== 'Paused')
            continue;
        const status = statusRaw;
        const meta = player.metadata || {};
        const titleRaw = unwrapBusctlVariant(meta['xesam:title']);
        const title = typeof titleRaw === 'string' ? cleanMediaText(titleRaw, 90) : '';
        if (!title)
            continue;
        const artistRaw = unwrapBusctlVariant(meta['xesam:artist']);
        let artist;
        if (Array.isArray(artistRaw)) {
            const joined = artistRaw
                .map((a) => (typeof a === 'string' ? a.trim() : ''))
                .filter(Boolean)
                .slice(0, 2)
                .join(', ');
            if (joined)
                artist = cleanMediaText(joined, 60);
        }
        else if (typeof artistRaw === 'string' && artistRaw.trim()) {
            artist = cleanMediaText(artistRaw, 60);
        }
        const albumRaw = unwrapBusctlVariant(meta['xesam:album']);
        const album = typeof albumRaw === 'string' && albumRaw.trim()
            ? cleanMediaText(albumRaw, 50)
            : undefined;
        const urlRaw = unwrapBusctlVariant(meta['xesam:url']);
        const url = typeof urlRaw === 'string' ? urlRaw : '';
        const inferred = inferMediaSourceAndKind(player.service, url);
        // Boost priority for Playing over Paused and richer metadata
        const score = (status === 'Playing' ? 10 : 0) + inferred.priority + (artist ? 1 : 0);
        const key = `${title.toLowerCase()}|${(artist || '').toLowerCase()}`;
        const info = {
            status,
            kind: inferred.kind,
            title,
            artist,
            album,
            source: inferred.source,
        };
        const prev = deduped.get(key);
        if (!prev || score > prev.priority) {
            deduped.set(key, { info, priority: score });
        }
    }
    const all = Array.from(deduped.values()).map((v) => v.info);
    const playing = all.filter((m) => m.status === 'Playing');
    if (playing.length > 0) {
        return playing.slice(0, 2);
    }
    const paused = all.filter((m) => m.status === 'Paused');
    return paused.slice(0, 1);
}
async function queryBusctlMpris() {
    try {
        const { stdout } = await execFileAsync('busctl', ['--user', 'list', '--no-legend'], { timeout: 1000, maxBuffer: 256 * 1024 });
        const services = stdout
            .split('\n')
            .map((line) => line.trim().split(/\s+/)[0] || '')
            .filter((name) => name.startsWith('org.mpris.MediaPlayer2.'))
            .slice(0, 6);
        if (services.length === 0)
            return [];
        const players = await Promise.all(services.map(async (service) => {
            try {
                const [statusRes, metaRes] = await Promise.all([
                    execFileAsync('busctl', ['--user', '--json=short', 'get-property', service, '/org/mpris/MediaPlayer2', 'org.mpris.MediaPlayer2.Player', 'PlaybackStatus'], { timeout: 800, maxBuffer: 16 * 1024 }),
                    execFileAsync('busctl', ['--user', '--json=short', 'get-property', service, '/org/mpris/MediaPlayer2', 'org.mpris.MediaPlayer2.Player', 'Metadata'], { timeout: 800, maxBuffer: 64 * 1024 }),
                ]);
                const statusJson = JSON.parse(statusRes.stdout);
                const metaJson = JSON.parse(metaRes.stdout);
                return {
                    service,
                    status: typeof statusJson?.data === 'string' ? statusJson.data : '',
                    metadata: metaJson?.data && typeof metaJson.data === 'object' ? metaJson.data : {},
                };
            }
            catch {
                return null;
            }
        }));
        return parseMprisMediaEntries(players.filter((p) => p !== null));
    }
    catch {
        return [];
    }
}
async function getMediaInfo() {
    const now = Date.now();
    if (now - cachedMediaAt < MEDIA_TTL_MS) {
        return cachedMedia;
    }
    const fresh = await queryBusctlMpris();
    cachedMedia = fresh;
    cachedMediaAt = Date.now();
    return fresh;
}
const APP_CLASS_LABELS = {
    antigravity: 'Antigravity',
    'google-chrome': 'Chrome',
    chromium: 'Chromium',
    firefox: 'Firefox',
    zen: 'Zen Browser',
    'zen-beta': 'Zen Browser',
    'com.mitchellh.ghostty': 'Ghostty terminal',
    ghostty: 'Ghostty terminal',
    kitty: 'Kitty terminal',
    alacritty: 'Alacritty terminal',
    foot: 'Foot terminal',
    wezterm: 'WezTerm terminal',
    code: 'VS Code',
    'code-oss': 'VS Code',
    spotify: 'Spotify',
    discord: 'Discord',
    vesktop: 'Discord',
    steam: 'Steam',
    obs: 'OBS Studio',
    'com.obsproject.studio': 'OBS Studio',
    mpv: 'mpv video player',
    vlc: 'VLC',
    obsidian: 'Obsidian',
    nautilus: 'Files',
    'org.gnome.nautilus': 'Files',
    thunar: 'Files',
};
const IGNORED_APP_CLASSES = new Set([
    '',
    'quickshell',
    'org.omarchy.shellbits-arcade',
    'omarchy-shell',
]);
export function formatActiveAppClass(rawClass) {
    const cleaned = String(rawClass || '').trim();
    const lower = cleaned.toLowerCase();
    if (!lower || IGNORED_APP_CLASSES.has(lower))
        return undefined;
    if (APP_CLASS_LABELS[lower])
        return APP_CLASS_LABELS[lower];
    // Clean reverse-DNS IDs like "org.mozilla.firefox" -> "firefox"
    const short = cleaned.includes('.') ? cleaned.split('.').pop() || cleaned : cleaned;
    const safe = short.replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 32);
    return safe || undefined;
}
async function getActiveAppInfo() {
    const now = Date.now();
    if (now - cachedActiveAppAt < ACTIVE_APP_TTL_MS) {
        return cachedActiveApp;
    }
    try {
        const { stdout } = await execFileAsync('hyprctl', ['activewindow', '-j'], {
            timeout: 800,
            maxBuffer: 32 * 1024,
        });
        const parsed = JSON.parse(stdout);
        const appClass = typeof parsed.class === 'string' && parsed.class
            ? parsed.class
            : (typeof parsed.initialClass === 'string' ? parsed.initialClass : '');
        cachedActiveApp = formatActiveAppClass(appClass);
    }
    catch {
        cachedActiveApp = undefined;
    }
    cachedActiveAppAt = Date.now();
    return cachedActiveApp;
}
export function formatMediaEntry(item) {
    const verb = item.status === 'Paused'
        ? 'Paused'
        : item.kind === 'video'
            ? 'Watching'
            : item.kind === 'music'
                ? 'Listening to'
                : 'Playing';
    const byPart = item.artist ? ` by ${item.artist}` : '';
    const srcPart = item.source ? ` (${item.source})` : '';
    return `${verb} "${item.title}"${byPart}${srcPart}`;
}
export function formatDesktopContextForPrompt(snapshot) {
    const lines = [
        `- Now: ${snapshot.dayOfWeek}, ${snapshot.dateLabel}, ${snapshot.timeLabel} (${snapshot.timeOfDay})`,
    ];
    if (snapshot.weather) {
        const w = snapshot.weather;
        const details = [];
        if (w.temp)
            details.push(w.temp);
        if (w.condition)
            details.push(w.condition);
        const extras = [];
        if (w.feelsLike)
            extras.push(`feels like ${w.feelsLike}`);
        if (w.wind)
            extras.push(`wind ${w.wind}`);
        const mainStr = details.length > 0 ? ` — ${details.join(', ')}` : '';
        const extraStr = extras.length > 0 ? ` (${extras.join(', ')})` : '';
        lines.push(`- Local Area & Weather: ${w.location}${mainStr}${extraStr}`);
    }
    if (snapshot.media.length > 0) {
        lines.push(`- Media: ${snapshot.media.map(formatMediaEntry).join('; ')}`);
    }
    else if (snapshot.mediaKnown !== false) {
        lines.push('- Media: nothing playing right now');
    }
    if (snapshot.activeApp) {
        lines.push(`- Active App: ${snapshot.activeApp}`);
    }
    return lines.join('\n');
}
export async function getDesktopContext() {
    const senses = enabledSenses();
    if (!senses.weather && !senses.media && !senses.app)
        return undefined;
    const clock = getClockInfo();
    const [weather, media, activeApp] = await Promise.all([
        senses.weather ? getWeatherInfo() : undefined,
        senses.media ? getMediaInfo() : [],
        senses.app ? getActiveAppInfo() : undefined,
    ]);
    return {
        ...clock,
        weather,
        media,
        mediaKnown: senses.media,
        activeApp,
    };
}
/** What the pets can sense right now, in words, for the Settings page. */
export async function describeSenses() {
    const now = await getDesktopContext();
    const place = readOmarchyWeatherLocation()?.name ?? '';
    const w = now?.weather;
    return {
        weather: w ? [w.location, w.temp, w.condition].filter(Boolean).join(', ') : '',
        media: now?.media[0] ? formatMediaEntry(now.media[0]) : '',
        app: now?.activeApp ?? '',
        place,
    };
}
export function warmupDesktopContext() {
    if (!enabledSenses().weather)
        return;
    void getWeatherInfo().catch(() => { });
}
