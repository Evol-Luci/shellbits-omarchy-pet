import { randomUUID } from 'crypto';
import { getGlobalConfig, getSaveError, saveGlobalConfig, reloadGlobalConfig, restoreBackup } from '../utils/config.js';
import { listBackups } from '../utils/configBackup.js';
import { getCompanion, getAllCompanions, cycleCompanion, renameBuddy, toggleFavorite, toggleFavoritesOnly, toggleTamagotchiMode, } from '../buddy/roster.js';
import { feedBuddy, petBuddy, cleanBuddy, healBuddy } from '../buddy/interactions.js';
import { callFromMeadow, sendToMeadow } from '../buddy/meadow.js';
import { buyEgg, buyHatBox, setBuddyHat } from '../buddy/shop.js';
import { hatchNewCompanion } from '../buddy/generation.js';
import { processChatReward } from '../buddy/rewards.js';
import { applyAnomalyEffects } from '../buddy/anomalyRewards.js';
import { addPersonalEnrichment, checkFriendshipMilestones } from '../utils/friendship.js';
import { markReflected } from '../utils/important-memories.js';
import { chatWithBuddy, commentOnAction, warmupOllama } from '../ai/ollama.js';
import { describeSenses } from '../utils/desktop-context.js';
import { currentModel, listModels } from '../ai/ollamaClient.js';
import { MAX_CHAT_CHARS } from '../utils/pet-context.js';
import { MAX_FACTS, addFact, factFromMessage, forgetChats, removeFact } from '../utils/chat-log.js';
import { HATS } from '../buddy/types.js';
import { invite, readTailnet, serveCommand } from './tailnet.js';
import { BOOLEAN_PREFS, buildStateSnapshot, enqueueMilestone, getPendingEgg, loadPrefs, prefsReachable, savePrefs, setReaction, EGG_TYPES, VALID_OVERLAY_CORNERS, VALID_OVERLAY_LAYERS, } from './state.js';
const MAX_BODY_BYTES = 16384;
const ALLOWED_BUY_EGG_TYPES = [
    'mystery',
    'prism',
    'ancient',
    'moth',
    'diamond',
    'arcade-pack',
    'golden-ram',
    'auto-feeder',
    'cron-caretaker',
    'sanitation',
];
function sendJson(res, status, payload) {
    if (res.writableEnded || res.destroyed)
        return;
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(payload));
}
/** One request that goes wrong must not take the daemon down. */
function failed(res, err) {
    console.error('[Daemon] Request failed:', err);
    if (res.headersSent)
        res.end();
    else
        sendJson(res, 500, { ok: false, error: 'Internal error' });
}
function readJsonBody(req, res) {
    return new Promise((resolve) => {
        const chunks = [];
        let totalBytes = 0;
        let settled = false;
        const finish = (val) => {
            if (settled)
                return;
            settled = true;
            resolve(val);
        };
        req.on('data', (chunk) => {
            if (settled)
                return;
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            totalBytes += buf.length;
            if (totalBytes > MAX_BODY_BYTES) {
                sendJson(res, 413, { ok: false, error: 'Payload Too Large' });
                req.resume();
                finish(null);
                return;
            }
            chunks.push(buf);
        });
        req.on('end', () => {
            if (settled)
                return;
            const raw = Buffer.concat(chunks).toString('utf8').trim();
            if (!raw) {
                finish({});
                return;
            }
            try {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    finish(parsed);
                }
                else {
                    sendJson(res, 400, { ok: false, error: 'JSON body must be an object' });
                    finish(null);
                }
            }
            catch {
                sendJson(res, 400, { ok: false, error: 'Invalid JSON body' });
                finish(null);
            }
        });
        req.on('error', () => {
            if (!settled) {
                sendJson(res, 400, { ok: false, error: 'Request stream error' });
                finish(null);
            }
        });
    });
}
function isEggType(value) {
    return EGG_TYPES.includes(value);
}
export function createApiHandler(runtime, sseHub, phone) {
    const fireCommentAsync = (action, rewards, statCtx) => {
        commentOnAction(action, rewards, statCtx)
            .then((reply) => {
            if (reply) {
                setReaction(runtime, reply, false);
                sseHub.broadcastState();
            }
        })
            .catch(() => { });
    };
    return (url, req, res) => {
        const pathname = url.pathname;
        // GET /api/state
        if (pathname === '/api/state') {
            if (req.method !== 'GET') {
                sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
                return true;
            }
            try {
                sendJson(res, 200, buildStateSnapshot(runtime));
            }
            catch (err) {
                failed(res, err);
            }
            return true;
        }
        // GET /api/events
        if (pathname === '/api/events') {
            if (req.method !== 'GET') {
                sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
                return true;
            }
            sseHub.addClient(req, res);
            return true;
        }
        // GET /api/settings: what the Settings page shows beyond the live state
        if (pathname === '/api/settings') {
            if (req.method !== 'GET') {
                sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
                return true;
            }
            void Promise.all([listModels(), describeSenses()]).then(([models, senses]) => {
                sendJson(res, 200, { ok: true, models, senses, backups: listBackups() });
            }).catch((err) => failed(res, err));
            return true;
        }
        // GET /api/save/backups
        if (pathname === '/api/save/backups') {
            if (req.method !== 'GET') {
                sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
                return true;
            }
            sendJson(res, 200, { ok: true, backups: listBackups() });
            return true;
        }
        // All remaining /api/* endpoints require POST
        const postRoutes = new Set([
            '/api/action/feed',
            '/api/action/pet',
            '/api/action/clean',
            '/api/action/meds',
            '/api/action/toggle-mode',
            '/api/action/cycle',
            '/api/action/select',
            '/api/action/rename',
            '/api/action/toggle-favorite',
            '/api/action/toggle-favs-only',
            '/api/action/meadow',
            '/api/action/reflect',
            '/api/talk',
            '/api/chat/forget',
            '/api/facts',
            '/api/shop/buy-egg',
            '/api/shop/hatch',
            '/api/shop/buy-hat',
            '/api/introduce',
            '/api/wardrobe/equip',
            '/api/anomaly/dismiss',
            '/api/reaction/clear',
            '/api/prefs',
            '/api/arcade/notify-exit',
            '/api/save/restore',
            '/api/away/dismiss',
            '/api/alerts/seen',
            '/api/phone/pair',
            '/api/phone/list',
            '/api/phone/remove',
        ]);
        if (!postRoutes.has(pathname)) {
            sendJson(res, 404, { ok: false, error: 'Not Found' });
            return true;
        }
        if (req.method !== 'POST') {
            sendJson(res, 405, { ok: false, error: 'Method Not Allowed' });
            return true;
        }
        // A form or script on a web page can only send text or form types unasked
        const contentType = String(req.headers['content-type'] ?? '');
        if (contentType && !/^application\/json\b/i.test(contentType)) {
            sendJson(res, 415, { ok: false, error: 'Content-Type must be application/json' });
            return true;
        }
        void (async () => {
            const body = await readJsonBody(req, res);
            if (body === null)
                return;
            switch (pathname) {
                case '/api/action/feed': {
                    if (!getCompanion()) {
                        sendJson(res, 400, { ok: false, msg: 'No ShellBit found!', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const result = feedBuddy();
                    if (result.milestone)
                        enqueueMilestone(runtime, sseHub, result.milestone);
                    const buddy = getCompanion();
                    const action = result.refused
                        ? (result.msg.includes('messy') ? 'feed_messy' : 'feed_full')
                        : 'feed';
                    const rewardMatch = result.msg.match(/\+(\d+) pts, \+(\d+) xp/);
                    const rewards = rewardMatch
                        ? { points: parseInt(rewardMatch[1], 10), xp: parseInt(rewardMatch[2], 10) }
                        : undefined;
                    setReaction(runtime, result.msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, {
                        ok: !result.refused,
                        msg: result.msg,
                        refused: Boolean(result.refused),
                        milestone: result.milestone ?? null,
                        state: snapshot,
                    });
                    fireCommentAsync(action, rewards, { hunger: buddy?.hunger, happiness: buddy?.happiness });
                    return;
                }
                case '/api/action/pet': {
                    if (!getCompanion()) {
                        sendJson(res, 400, { ok: false, msg: 'No ShellBit found!', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const result = petBuddy();
                    if (result.milestone)
                        enqueueMilestone(runtime, sseHub, result.milestone);
                    const buddy = getCompanion();
                    setReaction(runtime, result.msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, {
                        ok: true,
                        cooldown: Boolean(result.cooldown),
                        msg: result.msg,
                        milestone: result.milestone ?? null,
                        state: snapshot,
                    });
                    if (!result.cooldown) {
                        fireCommentAsync('pet', undefined, { happiness: buddy?.happiness });
                    }
                    return;
                }
                case '/api/action/clean': {
                    if (!getCompanion()) {
                        sendJson(res, 400, { ok: false, msg: 'No ShellBit found!', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const result = cleanBuddy();
                    if (result.milestone)
                        enqueueMilestone(runtime, sseHub, result.milestone);
                    const buddy = getCompanion();
                    const rewardMatch = result.msg.match(/\+(\d+) pts, \+(\d+) xp/);
                    const rewards = rewardMatch
                        ? { points: parseInt(rewardMatch[1], 10), xp: parseInt(rewardMatch[2], 10) }
                        : undefined;
                    setReaction(runtime, result.msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, {
                        ok: !result.refused,
                        refused: Boolean(result.refused),
                        msg: result.msg,
                        milestone: result.milestone ?? null,
                        state: snapshot,
                    });
                    if (!result.refused) {
                        fireCommentAsync('clean', rewards, { health: buddy?.health, happiness: buddy?.happiness });
                    }
                    return;
                }
                case '/api/action/meds': {
                    const before = getCompanion();
                    if (!before) {
                        sendJson(res, 400, { ok: false, msg: 'No ShellBit found!', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const action = before.isDeepSleep
                        ? 'heal_deep'
                        : (before.isSick || (before.health ?? 100) < 100)
                            ? 'heal'
                            : 'no_meds';
                    const { msg, milestone } = healBuddy();
                    if (milestone)
                        enqueueMilestone(runtime, sseHub, milestone);
                    const after = getCompanion();
                    setReaction(runtime, msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg, state: snapshot });
                    fireCommentAsync(action, undefined, { health: after?.health });
                    return;
                }
                case '/api/action/toggle-mode': {
                    const msg = toggleTamagotchiMode();
                    setReaction(runtime, msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg, state: snapshot });
                    return;
                }
                case '/api/action/cycle': {
                    if (!getCompanion()) {
                        sendJson(res, 400, { ok: false, msg: 'No ShellBit found!', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    cycleCompanion();
                    const buddy = getCompanion();
                    const cfg = getGlobalConfig();
                    const msg = buddy
                        ? `Swapped to ${buddy.name}! (${buddy.rarity} ${buddy.species}${cfg.favoritesOnly ? ' · FAVS' : ''})`
                        : 'No ShellBit found!';
                    setReaction(runtime, msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg, state: snapshot });
                    return;
                }
                case '/api/action/select': {
                    const cfg = getGlobalConfig();
                    const companions = cfg.companions || [];
                    let targetIndex = -1;
                    if (typeof body.id === 'string' && body.id.trim().length > 0) {
                        targetIndex = companions.findIndex((c) => c.id === body.id.trim());
                    }
                    else if (typeof body.index === 'number' && Number.isInteger(body.index)) {
                        targetIndex = body.index;
                    }
                    else {
                        sendJson(res, 400, { ok: false, msg: 'Provide either id or integer index', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    if (targetIndex < 0 || targetIndex >= companions.length) {
                        sendJson(res, 404, { ok: false, msg: 'Companion not found', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    cfg.activeCompanionIndex = targetIndex;
                    saveGlobalConfig(cfg);
                    const buddy = getCompanion();
                    const msg = buddy ? `Selected ${buddy.name}!` : 'Selected companion.';
                    setReaction(runtime, msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg, state: snapshot });
                    return;
                }
                case '/api/action/rename': {
                    if (!getCompanion()) {
                        sendJson(res, 400, { ok: false, msg: 'No ShellBit found!', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    if (typeof body.name !== 'string') {
                        sendJson(res, 400, { ok: false, msg: 'Name must be a string', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const trimmed = body.name.trim();
                    if (trimmed.length < 1 || trimmed.length > 32) {
                        sendJson(res, 400, { ok: false, msg: 'Name must be 1–32 characters', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const msg = renameBuddy(trimmed);
                    setReaction(runtime, msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg, state: snapshot });
                    return;
                }
                case '/api/action/toggle-favorite': {
                    if (body.id !== undefined) {
                        if (typeof body.id !== 'string' || body.id.trim().length === 0) {
                            sendJson(res, 400, { ok: false, msg: 'Invalid companion id', state: buildStateSnapshot(runtime) });
                            return;
                        }
                        const targetId = body.id.trim();
                        const companions = getAllCompanions();
                        const target = companions.find((c, idx) => (c.id ?? `comp-${idx}`) === targetId);
                        if (!target) {
                            sendJson(res, 404, { ok: false, msg: 'Companion not found', state: buildStateSnapshot(runtime) });
                            return;
                        }
                        target.isFavorite = !target.isFavorite;
                        saveGlobalConfig(getGlobalConfig());
                        const msg = target.isFavorite
                            ? `Favorited ${target.name}! ⭐`
                            : `Removed ${target.name} from favorites.`;
                        setReaction(runtime, msg, false);
                        const snapshot = buildStateSnapshot(runtime);
                        sseHub.broadcastState();
                        sendJson(res, 200, { ok: true, msg, state: snapshot });
                        return;
                    }
                    if (!getCompanion()) {
                        sendJson(res, 400, { ok: false, msg: 'No ShellBit found!', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const msg = toggleFavorite() ?? '';
                    setReaction(runtime, msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg, state: snapshot });
                    return;
                }
                case '/api/action/reflect': {
                    const buddy = getCompanion();
                    const memoryId = typeof body.id === 'string' ? body.id.slice(0, 64) : '';
                    const memory = buddy?.id ? markReflected(buddy.id, memoryId) : null;
                    if (!buddy?.id || !memory) {
                        sendJson(res, 409, { ok: false, msg: 'They have already looked back on that one.', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const cfg = getGlobalConfig();
                    const others = (cfg.companions || []).filter((c) => c.id && c.id !== buddy.id
                        && (memory.participantIds ? memory.participantIds.includes(c.id) : memory.participants?.includes(c.name)));
                    buddy.happiness = Math.min(100, (buddy.happiness ?? 0) + 3);
                    saveGlobalConfig(cfg);
                    for (const other of others) {
                        const milestone = checkFriendshipMilestones(addPersonalEnrichment(buddy.id, other.id, 2).record);
                        if (milestone)
                            enqueueMilestone(runtime, sseHub, milestone);
                    }
                    const names = others.map((c) => c.name).join(', ') || 'a friend';
                    const msg = `${buddy.name} thinks back on it. +2 friendship with ${names}, +3 happiness.`;
                    fireCommentAsync('memory_reflection', undefined, { label: `${names} (${memory.summary})` });
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg, state: snapshot });
                    return;
                }
                case '/api/action/meadow': {
                    const id = typeof body.id === 'string' ? body.id.trim() : '';
                    if (!id || typeof body.home !== 'boolean') {
                        sendJson(res, 400, { ok: false, msg: 'Provide a pet id and whether they come home', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const result = body.home ? callFromMeadow(id) : sendToMeadow(id);
                    if (result.success)
                        setReaction(runtime, result.msg, false);
                    sseHub.broadcastState();
                    sendJson(res, result.success ? 200 : 409, { ok: result.success, msg: result.msg, state: buildStateSnapshot(runtime) });
                    return;
                }
                case '/api/action/toggle-favs-only': {
                    const msg = toggleFavoritesOnly();
                    setReaction(runtime, msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg, state: snapshot });
                    return;
                }
                case '/api/talk': {
                    if (!getCompanion()) {
                        sendJson(res, 400, { ok: false, msg: 'No ShellBit found!', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    if (typeof body.message !== 'string') {
                        sendJson(res, 400, { ok: false, msg: 'Message must be a string', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const trimmed = body.message.trim();
                    if (trimmed.length < 1 || trimmed.length > 500) {
                        sendJson(res, 400, { ok: false, msg: 'Message must be 1–500 characters', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const speaker = getCompanion();
                    const prevLevel = speaker?.bondLevel ?? 1;
                    const fact = factFromMessage(trimmed);
                    if (fact)
                        addFact(fact);
                    // The panel closing the request is the player pressing Stop
                    const cancel = new AbortController();
                    res.on('close', () => { if (!res.writableEnded)
                        cancel.abort(); });
                    let lastPush = 0;
                    const result = await chatWithBuddy(trimmed, {
                        signal: cancel.signal,
                        onText: (text) => {
                            const now = Date.now();
                            if (now - lastPush < 80)
                                return;
                            lastPush = now;
                            sseHub.broadcastEvent('chat', { text: text.slice(0, MAX_CHAT_CHARS) });
                        },
                    });
                    if (!result.ok) {
                        sendJson(res, 200, {
                            ok: false,
                            problem: result.problem,
                            model: currentModel(),
                            state: buildStateSnapshot(runtime),
                        });
                        return;
                    }
                    // Switching pets mid-reply must not pay the wrong one
                    const rewards = getCompanion()?.id === speaker?.id ? processChatReward() : undefined;
                    const leveledUp = (rewards?.newLevel ?? prevLevel) > prevLevel;
                    if (rewards?.milestone)
                        enqueueMilestone(runtime, sseHub, rewards.milestone);
                    setReaction(runtime, result.reply, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, {
                        ok: true,
                        reply: result.reply,
                        rewards: rewards ? { points: rewards.points, xp: rewards.xp, newLevel: rewards.newLevel } : null,
                        leveledUp,
                        state: snapshot,
                    });
                    return;
                }
                case '/api/chat/forget': {
                    const buddy = getCompanion();
                    if (buddy?.id && !forgetChats(buddy.id)) {
                        sendJson(res, 500, { ok: false, msg: 'The conversations could not be removed: the file cannot be read.', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg: `${buddy?.name ?? 'ShellBit'} forgot your conversations.`, state: buildStateSnapshot(runtime) });
                    return;
                }
                case '/api/facts': {
                    const add = typeof body.add === 'string' ? body.add : '';
                    const remove = typeof body.remove === 'string' ? body.remove : '';
                    const ok = add ? addFact(add) : removeFact(remove);
                    sseHub.broadcastState();
                    sendJson(res, ok ? 200 : 409, {
                        ok,
                        msg: ok ? (add ? 'Noted. Every ShellBit will remember that.' : 'Forgotten.') : `Nothing changed. Up to ${MAX_FACTS} notes, each one different.`,
                        state: buildStateSnapshot(runtime),
                    });
                    return;
                }
                case '/api/shop/buy-egg': {
                    const type = body.type;
                    if (typeof type !== 'string' || !ALLOWED_BUY_EGG_TYPES.includes(type)) {
                        sendJson(res, 400, { ok: false, msg: 'Invalid shop item type', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const itemType = type;
                    const result = buyEgg(itemType);
                    if (!result.success) {
                        setReaction(runtime, result.msg, false);
                        const snapshot = buildStateSnapshot(runtime);
                        sseHub.broadcastState();
                        sendJson(res, 200, { ok: false, msg: result.msg, state: snapshot });
                        return;
                    }
                    if (isEggType(itemType)) {
                        const autoHatch = body.autoHatch !== false;
                        if (autoHatch) {
                            const { companion: hatched, milestoneMsg } = hatchNewCompanion(itemType);
                            if (milestoneMsg)
                                enqueueMilestone(runtime, sseHub, milestoneMsg);
                            const msg = `Hatched ${hatched.name} (${hatched.rarity} ${hatched.species})!`;
                            setReaction(runtime, msg, false);
                            const snapshot = buildStateSnapshot(runtime);
                            sseHub.broadcastState();
                            sendJson(res, 200, {
                                ok: true,
                                msg,
                                hatched: {
                                    id: hatched.id,
                                    name: hatched.name,
                                    species: hatched.species,
                                    rarity: hatched.rarity,
                                },
                                milestone: milestoneMsg || null,
                                state: snapshot,
                            });
                            return;
                        }
                        else {
                            const cfg = getGlobalConfig();
                            cfg.pendingEggs = [...(cfg.pendingEggs ?? []), { id: `egg_${randomUUID()}`, type: itemType }];
                            saveGlobalConfig(cfg);
                            // Eggs hatch in the order they were bought
                            const nextEgg = getPendingEgg(cfg) ?? itemType;
                            setReaction(runtime, result.msg, false);
                            const snapshot = buildStateSnapshot(runtime);
                            sseHub.broadcastState();
                            sendJson(res, 200, {
                                ok: true,
                                msg: result.msg,
                                pendingHatchType: nextEgg,
                                state: snapshot,
                            });
                            return;
                        }
                    }
                    // Non-egg purchases (arcade-pack, golden-ram, care items): never hatch
                    setReaction(runtime, result.msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg: result.msg, state: snapshot });
                    return;
                }
                case '/api/shop/hatch': {
                    const cfg = getGlobalConfig();
                    const hasAnyCompanion = (cfg.companions?.length ?? 0) > 0;
                    let eggToHatch;
                    let eggId;
                    if (!hasAnyCompanion) {
                        // Only the free starter Mystery Egg is allowed without a prior paid purchase
                        const reqType = body.type ?? 'mystery';
                        if (reqType !== 'mystery') {
                            sendJson(res, 403, { ok: false, msg: 'Starter hatch must be a Mystery Egg', state: buildStateSnapshot(runtime) });
                            return;
                        }
                        eggToHatch = 'mystery';
                    }
                    else if (getPendingEgg(cfg)) {
                        // Consume strictly the paid pending egg (ignore any forged body.type)
                        eggToHatch = getPendingEgg(cfg);
                        eggId = cfg.pendingEggs[0].id;
                        // Saved together with the new pet by hatchNewCompanion
                        cfg.pendingEggs = cfg.pendingEggs.slice(1);
                    }
                    else {
                        sendJson(res, 403, { ok: false, msg: 'Purchase an egg in the Shop first!', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const { companion: hatched, milestoneMsg } = hatchNewCompanion(eggToHatch, eggId);
                    if (milestoneMsg)
                        enqueueMilestone(runtime, sseHub, milestoneMsg);
                    const msg = `Hatched ${hatched.name} (${hatched.rarity} ${hatched.species})!`;
                    setReaction(runtime, msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, {
                        ok: true,
                        msg,
                        companion: {
                            id: hatched.id,
                            name: hatched.name,
                            species: hatched.species,
                            rarity: hatched.rarity,
                        },
                        milestone: milestoneMsg || null,
                        state: snapshot,
                    });
                    return;
                }
                case '/api/introduce': {
                    const cfg = getGlobalConfig();
                    if (body.name !== undefined) {
                        if (typeof body.name !== 'string') {
                            sendJson(res, 400, { ok: false, msg: 'Name must be a string', state: buildStateSnapshot(runtime) });
                            return;
                        }
                        const trimmed = body.name.trim();
                        if (trimmed.length >= 1 && trimmed.length <= 32) {
                            cfg.playerName = trimmed;
                            saveGlobalConfig(cfg);
                        }
                    }
                    const buddy = getCompanion();
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, playerName: cfg.playerName || 'ADMIN', state: snapshot });
                    if (buddy) {
                        commentOnAction('introduce')
                            .then((intro) => {
                            if (intro) {
                                setReaction(runtime, intro, false);
                                sseHub.broadcastState();
                            }
                        })
                            .catch(() => { });
                    }
                    return;
                }
                case '/api/shop/buy-hat': {
                    const result = buyHatBox();
                    setReaction(runtime, result.msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: result.success, msg: result.msg, hat: result.hat ?? null, state: snapshot });
                    return;
                }
                case '/api/wardrobe/equip': {
                    if (!getCompanion()) {
                        sendJson(res, 400, { ok: false, msg: 'No ShellBit found!', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    if (typeof body.hat !== 'string' || !HATS.includes(body.hat)) {
                        sendJson(res, 400, { ok: false, msg: 'Invalid hat', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const hat = body.hat;
                    const cfg = getGlobalConfig();
                    const unlockedHats = cfg.unlockedHats ?? ['none'];
                    if (!unlockedHats.includes(hat)) {
                        sendJson(res, 400, { ok: false, msg: `Hat '${hat}' is not unlocked`, state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const msg = setBuddyHat(hat) ?? '';
                    setReaction(runtime, msg, false);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg, state: snapshot });
                    return;
                }
                case '/api/anomaly/dismiss': {
                    const anomaly = runtime.activeAnomaly;
                    const companion = getCompanion();
                    if (!anomaly || !companion) {
                        sendJson(res, 404, { ok: false, msg: 'No active anomaly', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    runtime.activeAnomaly = null;
                    const result = applyAnomalyEffects(anomaly);
                    const cfg = getGlobalConfig();
                    cfg.totalAnomalyDismissals = (cfg.totalAnomalyDismissals || 0) + 1;
                    if ((cfg.totalAnomalyDismissals || 0) >= 10 && !cfg.unlockedHats?.includes('glitch')) {
                        if (!cfg.unlockedHats)
                            cfg.unlockedHats = ['none'];
                        cfg.unlockedHats.push('glitch');
                    }
                    saveGlobalConfig(cfg);
                    if (result.milestone)
                        enqueueMilestone(runtime, sseHub, result.milestone);
                    const eventDescription = anomaly.message(companion.name);
                    const fallbackLabel = anomaly.dismissLine(companion.name);
                    let timeoutHandle;
                    const timeoutPromise = new Promise((resolve) => {
                        timeoutHandle = setTimeout(() => resolve(fallbackLabel), 5000);
                    });
                    const reply = await Promise.race([
                        commentOnAction('anomaly_discovery', undefined, { label: eventDescription }).catch(() => fallbackLabel),
                        timeoutPromise,
                    ]);
                    if (timeoutHandle)
                        clearTimeout(timeoutHandle);
                    setReaction(runtime, reply, true);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, result, reply, state: snapshot });
                    return;
                }
                case '/api/prefs': {
                    // Read again: the file may have been out of reach when the daemon started
                    const stored = loadPrefs();
                    if (!prefsReachable()) {
                        sendJson(res, 500, { ok: false, msg: 'Settings could not be saved: the file cannot be read.', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const nextPrefs = { ...stored };
                    let prefsChanged = false;
                    let configChanged = false;
                    for (const key of BOOLEAN_PREFS) {
                        if (body[key] === undefined)
                            continue;
                        if (typeof body[key] !== 'boolean') {
                            sendJson(res, 400, { ok: false, msg: `${key} must be a boolean`, state: buildStateSnapshot(runtime) });
                            return;
                        }
                        nextPrefs[key] = body[key];
                        prefsChanged = true;
                    }
                    if (nextPrefs.overlayVisible)
                        nextPrefs.overlaySeen = true;
                    if (body.playerName !== undefined) {
                        const name = typeof body.playerName === 'string' ? body.playerName.trim() : '';
                        if (name.length < 1 || name.length > 32) {
                            sendJson(res, 400, { ok: false, msg: 'Your name must be 1 to 32 characters', state: buildStateSnapshot(runtime) });
                            return;
                        }
                        const cfg = getGlobalConfig();
                        cfg.playerName = name;
                        saveGlobalConfig(cfg);
                        configChanged = true;
                    }
                    if (body.overlayCorner !== undefined) {
                        if (typeof body.overlayCorner !== 'string' || !VALID_OVERLAY_CORNERS.includes(body.overlayCorner)) {
                            sendJson(res, 400, { ok: false, msg: 'Invalid overlayCorner', state: buildStateSnapshot(runtime) });
                            return;
                        }
                        nextPrefs.overlayCorner = body.overlayCorner;
                        prefsChanged = true;
                    }
                    if (body.overlayLayer !== undefined) {
                        if (typeof body.overlayLayer !== 'string' || !VALID_OVERLAY_LAYERS.includes(body.overlayLayer)) {
                            sendJson(res, 400, { ok: false, msg: 'Invalid overlayLayer', state: buildStateSnapshot(runtime) });
                            return;
                        }
                        nextPrefs.overlayLayer = body.overlayLayer;
                        prefsChanged = true;
                    }
                    if (body.overlayOpacity !== undefined) {
                        if (typeof body.overlayOpacity !== 'number' || !Number.isFinite(body.overlayOpacity)) {
                            sendJson(res, 400, { ok: false, msg: 'overlayOpacity must be a number', state: buildStateSnapshot(runtime) });
                            return;
                        }
                        nextPrefs.overlayOpacity = Math.max(0, Math.min(100, Math.round(body.overlayOpacity)));
                        prefsChanged = true;
                    }
                    if (body.ollamaModel !== undefined) {
                        if (typeof body.ollamaModel !== 'string') {
                            sendJson(res, 400, { ok: false, msg: 'ollamaModel must be a string', state: buildStateSnapshot(runtime) });
                            return;
                        }
                        const model = body.ollamaModel.trim();
                        if (model.length < 1 || model.length > 128) {
                            sendJson(res, 400, { ok: false, msg: 'ollamaModel must be 1–128 characters', state: buildStateSnapshot(runtime) });
                            return;
                        }
                        const cfg = getGlobalConfig();
                        cfg.ollamaModel = model;
                        saveGlobalConfig(cfg);
                        configChanged = true;
                        // Load it now, and find out whether it is installed
                        void warmupOllama();
                    }
                    if (prefsChanged) {
                        runtime.prefs = nextPrefs;
                        savePrefs(nextPrefs);
                    }
                    const snapshot = buildStateSnapshot(runtime);
                    if (prefsChanged || configChanged) {
                        sseHub.broadcastState();
                    }
                    sendJson(res, 200, {
                        ok: true,
                        prefs: { ...runtime.prefs },
                        ollamaModel: currentModel(),
                        state: snapshot,
                    });
                    return;
                }
                case '/api/phone/pair': {
                    // Opens the phone port and gives a code that works once
                    const pairing = await phone?.startPairing();
                    if (!pairing) {
                        sendJson(res, 503, { ok: false, msg: 'The phone port could not be opened. Another program may be using it.' });
                        return;
                    }
                    const tailnet = await readTailnet(pairing.port);
                    sendJson(res, 200, { ok: true, ...pairing, tailnet, command: serveCommand(pairing.port), ...invite(tailnet.name, pairing.code), phones: phone?.list() ?? [] });
                    return;
                }
                case '/api/phone/list': {
                    const port = phone?.port() ?? null;
                    const tailnet = await readTailnet(port);
                    sendJson(res, 200, { ok: true, port, tailnet, waiting: phone?.waiting() ?? false, phones: phone?.list() ?? [] });
                    return;
                }
                case '/api/phone/remove': {
                    const removed = typeof body.id === 'string' && Boolean(phone?.remove(body.id));
                    sendJson(res, removed ? 200 : 404, { ok: removed, phones: phone?.list() ?? [] });
                    return;
                }
                case '/api/reaction/clear': {
                    setReaction(runtime, undefined);
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, state: snapshot });
                    return;
                }
                case '/api/away/dismiss': {
                    const cfg = getGlobalConfig();
                    delete cfg.awaySummary;
                    saveGlobalConfig(cfg);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, state: buildStateSnapshot(runtime) });
                    return;
                }
                case '/api/alerts/seen': {
                    for (const entry of runtime.alertLog)
                        entry.seen = true;
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, state: buildStateSnapshot(runtime) });
                    return;
                }
                case '/api/save/restore': {
                    const known = typeof body.id === 'string' && listBackups().some((b) => b.id === body.id);
                    if (!known) {
                        sendJson(res, 404, { ok: false, msg: 'Backup not found', state: buildStateSnapshot(runtime) });
                        return;
                    }
                    const ok = restoreBackup(body.id);
                    const msg = ok ? 'Backup restored. Your previous save was backed up first.' : (getSaveError() || 'That backup is damaged.');
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok, msg, state: snapshot });
                    return;
                }
                case '/api/arcade/notify-exit': {
                    reloadGlobalConfig();
                    const snapshot = buildStateSnapshot(runtime);
                    sseHub.broadcastState();
                    sendJson(res, 200, { ok: true, msg: 'State reloaded', state: snapshot });
                    return;
                }
            }
        })().catch((err) => failed(res, err));
        return true;
    };
}
