import { once } from 'events';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { ensureApiKey } from '../utils/apiKey.js';
import { getDataDir } from '../utils/paths.js';
import { protectDataDir } from '../utils/privateData.js';
import { initConfig, getGlobalConfig, reloadGlobalConfig, getExternalRevision, } from '../utils/config.js';
import { initRacingConfig, autoResolveRaces } from '../utils/racing.js';
import { checkLoginStreak } from '../buddy/rewards.js';
import { checkCollectorSets, checkSpecialtyMastery } from '../buddy/achievements.js';
import { tickMetabolism, catchUpTimeAway, BIO_TICK_MS } from '../buddy/metabolism.js';
import { getCompanion } from '../buddy/roster.js';
import { pickAnomaly, ANOMALY_ROLL_CHANCE } from '../buddy/anomalyEvents.js';
import { awardSocialMilestones } from '../buddy/achievements.js';
import { triggerDMExchange } from '../buddy/socialEvents.js';
import { getFriendsOf } from '../utils/friendship.js';
import { commentOnAction, warmupOllama } from '../ai/ollama.js';
import { onOllamaStatus } from '../ai/ollamaClient.js';
import { warmupDesktopContext } from '../utils/desktop-context.js';
import { startServer } from '../server/server.js';
import { announceSaveRecovery, buildStateSnapshot, clearReactionTimer, createDaemonRuntime, enqueueMilestone, getPendingEgg, notifyCareAlerts, setReaction, SseHub, } from './state.js';
import { createApiHandler } from './routes.js';
import { createPhoneDoor } from './phone.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
// Configure data/asset directories before initializing config
if (!process.env.BUDDY_DATA_DIR) {
    process.env.SHELLBITS_USE_USER_DATA = '1';
}
if (!process.env.BUDDY_APP_DIR) {
    process.env.BUDDY_APP_DIR = REPO_ROOT;
}
/** Exit code when the port is taken. Service.qml explains it to the player. */
const EXIT_PORT_TAKEN = 3;
function resolvePort() {
    const raw = process.env.SHELLBITS_PORT;
    if (raw === undefined || raw === '')
        return 40440;
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed) || parsed < 0 || parsed > 65535)
        return 40440;
    return parsed;
}
async function main() {
    // Take the port before touching anything: when it is in use this process
    // stops, and two daemons would tick every pet twice.
    let apiHandler = () => false;
    let getCtx = () => ({}); // the health check needs none of it
    let apiKey = null; // until it is set, every caller is refused
    const port = resolvePort();
    const server = startServer(() => getCtx(), { port, host: '127.0.0.1', apiHandler: (...args) => apiHandler(...args), apiKey: () => apiKey });
    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.error(`[Daemon] Port ${port} is already in use, by another ShellBits or another program.`);
            process.exit(EXIT_PORT_TAKEN);
        }
        if (!server.listening) {
            console.error('[Daemon] Could not listen:', err);
            process.exit(1);
        }
    });
    await once(server, 'listening');
    protectDataDir();
    await initConfig();
    const dataDir = getDataDir();
    const runtime = createDaemonRuntime();
    const sseHub = new SseHub(() => buildStateSnapshot(runtime));
    runtime.onReactionCleared = () => sseHub.broadcastState();
    // Startup checks
    const cfg = getGlobalConfig();
    initRacingConfig(cfg);
    await autoResolveRaces().catch(() => { });
    const { streakMsg } = checkLoginStreak();
    const setMsg = checkCollectorSets();
    const specMsg = checkSpecialtyMastery();
    const { milestoneMsg: awayMsg } = catchUpTimeAway();
    for (const m of [streakMsg, setMsg, specMsg, awayMsg]) {
        if (m)
            enqueueMilestone(runtime, sseHub, m);
    }
    announceSaveRecovery(runtime, sseHub);
    let shuttingDown = false;
    let stopPhone = () => { };
    let keepAliveTimer = null;
    let metabolismTimer = null;
    let anomalyTimer = null;
    let watchDebounceTimer = null;
    let fsWatcher = null;
    const shutdown = () => {
        if (shuttingDown)
            return;
        shuttingDown = true;
        if (keepAliveTimer) {
            clearInterval(keepAliveTimer);
            keepAliveTimer = null;
        }
        if (metabolismTimer) {
            clearInterval(metabolismTimer);
            metabolismTimer = null;
        }
        if (anomalyTimer) {
            clearInterval(anomalyTimer);
            anomalyTimer = null;
        }
        if (watchDebounceTimer) {
            clearTimeout(watchDebounceTimer);
            watchDebounceTimer = null;
        }
        clearReactionTimer(runtime);
        if (fsWatcher) {
            try {
                fsWatcher.close();
            }
            catch { }
            fsWatcher = null;
        }
        try {
            tickMetabolism();
        }
        catch { }
        sseHub.closeAll();
        stopPhone();
        if (server) {
            const s = server;
            const forceTimer = setTimeout(() => process.exit(0), 1500);
            forceTimer.unref();
            try {
                s.close(() => {
                    clearTimeout(forceTimer);
                    process.exit(0);
                });
                s.closeIdleConnections?.();
                s.closeAllConnections?.();
            }
            catch {
                process.exit(0);
            }
        }
        else {
            process.exit(0);
        }
    };
    getCtx = () => ({
        showMenu: false,
        showShop: false,
        showWardrobe: false,
        showAchievements: false,
        showTalk: false,
        isPlaying: false,
        showSocial: false,
        isSocializing: false,
        reaction: runtime.reaction?.text,
        minimalMode: Boolean(getGlobalConfig().minimalMode),
        pendingHatchType: getPendingEgg(getGlobalConfig()),
        setAppState: (updater) => {
            const patch = typeof updater === 'function' ? updater({}) : updater;
            if (!patch || typeof patch !== 'object')
                return;
            if ('companionReaction' in patch) {
                setReaction(runtime, patch.companionReaction, Boolean(patch.companionIsProactive));
            }
            sseHub.broadcastState();
        },
        queueMilestone: (msg) => {
            enqueueMilestone(runtime, sseHub, msg);
        },
        sendToRenderer: () => { },
        setWindowLayer: () => { },
        exit: shutdown,
    });
    const phone = createPhoneDoor({ onChat: () => sseHub.broadcastState(), onSync: () => sseHub.broadcastState(), onMilestone: (msg) => enqueueMilestone(runtime, sseHub, msg) });
    apiHandler = createApiHandler(runtime, sseHub, phone);
    try {
        apiKey = ensureApiKey();
    }
    catch (err) {
        console.error('[Daemon] Cannot save the access key in the data folder:', err);
        process.exit(1);
    }
    stopPhone = phone.stop;
    // Stays closed until a phone is paired
    void phone.openIfPaired();
    process.stdout.write(`SHELLBITS_DAEMON_READY port=${server.address().port}\n`);
    // Async Ollama warmup + 4-minute keepalive
    onOllamaStatus((problem) => {
        if (shuttingDown)
            return;
        const changed = runtime.ollamaWarm !== !problem || (runtime.ollamaProblem ?? null) !== problem;
        runtime.ollamaWarm = !problem;
        runtime.ollamaProblem = problem;
        if (changed)
            sseHub.broadcastState();
    });
    const runWarmup = () => { void warmupOllama(); };
    runWarmup();
    warmupDesktopContext();
    keepAliveTimer = setInterval(runWarmup, 4 * 60 * 1000);
    // 60-second (BIO_TICK_MS) metabolism + race + proactive spark + DM tick
    let lastKnownDate = new Date().toISOString().slice(0, 10);
    metabolismTimer = setInterval(() => {
        if (shuttingDown)
            return;
        const today = new Date().toISOString().slice(0, 10);
        if (today !== lastKnownDate) {
            lastKnownDate = today;
            const { streakMsg: newStreakMsg } = checkLoginStreak();
            if (newStreakMsg)
                enqueueMilestone(runtime, sseHub, newStreakMsg);
        }
        const result = tickMetabolism();
        autoResolveRaces().catch(() => { });
        if (result?.milestoneMsg) {
            enqueueMilestone(runtime, sseHub, result.milestoneMsg);
        }
        try {
            notifyCareAlerts(runtime, sseHub);
        }
        catch { }
        try {
            const awards = awardSocialMilestones();
            if (awards)
                enqueueMilestone(runtime, sseHub, awards);
        }
        catch { }
        if (result?.proactiveSpark) {
            const buddy = getCompanion();
            const inNeed = (result.hunger ?? 0) >= 70
                || (result.happiness ?? 100) < 40
                || (result.health ?? 100) < 50
                || (result.poopCount ?? 0) >= 2;
            let dmTriggered = false;
            if (!inNeed && buddy?.id) {
                const friends = getFriendsOf(buddy.id, 'friend');
                if (friends.length > 0 && Math.random() < 0.25) {
                    const targetRecord = friends[Math.floor(Math.random() * friends.length)];
                    const partnerId = targetRecord.ids.find((id) => id !== buddy.id);
                    const cfg2 = getGlobalConfig();
                    const partner = cfg2.companions.find((c) => c.id === partnerId);
                    if (partner) {
                        dmTriggered = true;
                        triggerDMExchange(buddy, partner, (msg) => enqueueMilestone(runtime, sseHub, msg))
                            .then((lastMsg) => {
                            if (shuttingDown || !lastMsg)
                                return;
                            setReaction(runtime, `[DM from ${partner.name}]: ${lastMsg}`, true);
                            sseHub.broadcastState();
                        })
                            .catch(() => { });
                    }
                }
            }
            if (!dmTriggered) {
                commentOnAction('proactive', undefined, {
                    hunger: result.hunger,
                    happiness: result.happiness,
                    health: result.health,
                })
                    .then((response) => {
                    if (shuttingDown || !response)
                        return;
                    setReaction(runtime, response, true);
                    sseHub.broadcastState();
                })
                    .catch(() => { });
            }
        }
        sseHub.broadcastState();
    }, BIO_TICK_MS);
    // 2-minute anomaly roll (5% chance when idle, companion exists & awake, no active anomaly)
    anomalyTimer = setInterval(() => {
        if (shuttingDown)
            return;
        const buddy = getCompanion();
        if (!buddy || buddy.isDeepSleep || runtime.activeAnomaly)
            return;
        if (Math.random() < ANOMALY_ROLL_CHANCE) {
            const anom = pickAnomaly();
            runtime.activeAnomaly = anom;
            sseHub.broadcastEvent('anomaly', {
                id: anom.id,
                rarity: anom.rarity,
                message: anom.message(buddy.name),
            });
            sseHub.broadcastState();
        }
    }, 120_000);
    // Inode-safe parent directory watch on buddy-config.json. The config module
    // merges external saves by itself; this only pushes them to the panel.
    let broadcastRevision = getExternalRevision();
    try {
        fsWatcher = fs.watch(dataDir, (_eventType, filename) => {
            if (shuttingDown)
                return;
            if (filename && filename.toString() !== 'buddy-config.json')
                return;
            if (watchDebounceTimer)
                clearTimeout(watchDebounceTimer);
            watchDebounceTimer = setTimeout(() => {
                watchDebounceTimer = null;
                if (shuttingDown)
                    return;
                reloadGlobalConfig();
                if (getExternalRevision() === broadcastRevision)
                    return; // our own save
                broadcastRevision = getExternalRevision();
                sseHub.broadcastState();
            }, 250);
        });
        fsWatcher.on('error', () => {
            // ignore transient watcher errors
        });
    }
    catch (err) {
        console.error('[Daemon] Failed to watch data directory:', err);
    }
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}
main().catch((err) => {
    console.error('[Daemon] Fatal startup error:', err);
    process.exit(1);
});
