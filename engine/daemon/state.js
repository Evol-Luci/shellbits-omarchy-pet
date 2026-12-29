import { JOY_EYE, moodEye, petMood } from '../buddy/mood.js';
import { MEMORY_UNLOCK, SECTOR_CRAWL_UNLOCK, SOLITAIRE_UNLOCK, isUnlocked, unlockHintWithProgress } from '../buddy/gameUnlocks.js';
import { describeRunRule } from '../buddy/runRewards.js';
import path from 'path';
import { getDataDir } from '../utils/paths.js';
import { getGlobalConfig, getSaveError, saveGlobalConfig } from '../utils/config.js';
import { getSeasonalEvent, getBuddyBirthdayEvent } from '../utils/events.js';
import { FRIENDSHIP_LABELS, friendshipProgress } from '../utils/friendship.js';
import { buildChatLog, getFacts } from '../utils/chat-log.js';
import { currentModel } from '../ai/ollamaClient.js';
import { getMemories } from '../utils/important-memories.js';
import { getPetContext } from '../utils/pet-context.js';
import { isPlainObject } from '../utils/configMerge.js';
import { isBlocked, readStore, writeStore } from '../utils/jsonStore.js';
import { getCompanion, getAllCompanions, getActiveCompanionIndex } from '../buddy/roster.js';
import { renderSprite, renderFace, getHatPreview } from '../buddy/sprites.js';
import { collectedPets } from '../buddy/meadow.js';
import { buildEffectPreview } from '../buddy/anomalyRewards.js';
import { careCoverage, careRemaining, selfCareWindowMs } from '../buddy/selfCare.js';
import { hatProgress, shopCatalog } from './shopCatalog.js';
import { describeCareActions } from '../buddy/careActions.js';
import { HATS, RARITY_STARS, SPECIES, titleName } from '../buddy/types.js';
import { buildLockedSpecies, buildNextMilestones, buildSpeciesCatalog, buildStampDetails, buildAchievementsCatalog, } from './catalog.js';
export const VALID_OVERLAY_CORNERS = [
    'bottom-right',
    'bottom-left',
    'top-left',
    'top-right',
];
export const VALID_OVERLAY_LAYERS = ['top', 'bottom'];
export const EGG_TYPES = [
    'mystery',
    'prism',
    'ancient',
    'moth',
    'diamond',
];
const ALERT_LOG_MAX = 40;
const DEFAULT_PREFS = {
    overlayVisible: false,
    overlayCorner: 'bottom-right',
    overlayLayer: 'top',
    overlayOpacity: 85,
    notificationsEnabled: true,
    desktopAwareness: true,
    weatherAwareness: true,
    mediaAwareness: true,
    appAwareness: true,
    bootAnimation: true,
    guideDone: false,
    overlaySeen: false,
};
/** On/off preferences, all handled the same way by loadPrefs and /api/prefs. */
export const BOOLEAN_PREFS = [
    'overlayVisible', 'notificationsEnabled', 'desktopAwareness', 'weatherAwareness',
    'mediaAwareness', 'appAwareness', 'bootAnimation', 'guideDone',
];
const HAT_DISPLAY_NAMES = {
    none: 'None',
    crown: 'Crown',
    tophat: 'Top Hat',
    propeller: 'Propeller',
    halo: 'Halo',
    wizard: 'Wizard Hat',
    beanie: 'Beanie',
    tinyduck: 'Tiny Duck',
    soul: 'Soul',
    harddrive: 'Hard Drive',
    chef: 'Chef Toque',
    cowboy: 'Cowboy Hat',
    viking: 'Viking Helm',
    deerstalker: 'Deerstalker',
    spacehelmet: 'Space Helmet',
    pirate: 'Pirate Hat',
    froggy: 'Froggy Hat',
    kabuto: 'Kabuto',
    birthday: 'Birthday Hat',
    headset: 'Headset',
    paperboat: 'Paper Boat',
    thorns: 'Crown of Thorns',
    mining: 'Mining Helm',
    catears: 'Cat Ears',
    glitch: 'Glitch Crown',
};
const HAT_UNLOCK_HINTS = {
    none: 'Default',
    tophat: 'Mystery Hat Box',
    halo: 'Mystery Hat Box',
    wizard: 'Mystery Hat Box',
    beanie: 'Mystery Hat Box',
    tinyduck: 'Mystery Hat Box',
    propeller: 'Avian Trio (collect duck, goose, owl)',
    crown: 'Gamer or Rhythm Master (Speed Typer 20 / Dance Party 15)',
    headset: 'Dance Party score 50',
    viking: 'Parrot Protocol sequence 30',
    kabuto: 'Parrot Protocol sequence 50',
    pirate: 'Fleet Commander (15 Packet Armada wins)',
    harddrive: 'ByteStack (100 total lines cleared)',
    soul: 'Soulbound (Bond Level 20)',
    spacehelmet: 'Robot companion Bond Level 20',
    birthday: 'Companion reaches 365 days of uptime (Bio on)',
    thorns: 'Death-Cheater (50 deep sleep recoveries)',
    chef: 'Head Chef (500 feeds)',
    froggy: 'Neat Freak (100 cleans)',
    catears: 'Cat Person (500 pets)',
    mining: 'Mogul (500,000 lifetime pts)',
    deerstalker: 'Psychologist (all 10 personality traits)',
    paperboat: 'Sink 100 ships in Packet Armada',
    cowboy: 'Win 50 Worm Races',
    glitch: 'Dismiss 10 anomalies',
};
export const ARCADE_GAMES = [
    {
        id: 'snack',
        configKey: 'snack',
        scoreKey: 'snack',
        name: 'Snack Catcher',
        description: 'Catch falling snacks by moving left and right. Miss one and the run is over! Speed ramps up the longer you last — how many can you grab?',
        controls: '← → or A / D Move  |  Shift Slow  |  P Pause  |  Esc Quit',
        rewards: describeRunRule('snack'),
        unlockHint: 'Always unlocked',
    },
    {
        id: 'typing',
        configKey: 'typing',
        scoreKey: 'typing',
        name: 'Speed Typer',
        description: 'Type letters, words, and sentences before the timer bar drains. Mistypes flash red without wiping your progress. Chain hits to build your streak and rack up bonus points.',
        controls: 'Type the highlighted character  |  Esc Quit',
        rewards: describeRunRule('typing'),
        unlockHint: 'Always unlocked',
    },
    {
        id: 'dance',
        configKey: 'dance',
        scoreKey: 'dance',
        name: 'Dance Party',
        description: 'Arrows scroll down four rhythm lanes — press the matching key when they reach the [brackets] at the bottom. Chain hits for streaks; you have 3 lives!',
        controls: '← ↓ ↑ → or A S W D Match  |  P Pause  |  Esc Quit',
        rewards: describeRunRule('dance'),
        unlockHint: 'Always unlocked',
    },
    {
        id: 'racing',
        configKey: 'wormtrack',
        name: 'Worm Racing',
        description: 'Bet on your favorite worms from the seasonal stable. Background simulations decide the winners. Place a wager to win big payouts!',
        controls: '1/2/3/Tab Tabs  |  ↑↓ Nav  |  ←→/AD Worm  |  W Wager  |  Enter Bet',
        rewards: 'Bet 100–2,500 pts. 1st pays the odds, 2nd returns your bet, 3rd returns half.',
        unlockHint: 'Always unlocked',
    },
    {
        id: 'breakout',
        configKey: 'breakout',
        scoreKey: 'breakout',
        name: 'Pet Bash',
        description: 'Bounce the ball using your pet to break blocks! Angle shots off paddle edges and catch falling treats (@) for bonus points.',
        controls: '← → or A / D Move  |  Shift Slow  |  Space Launch  |  P Pause  |  Esc Quit',
        rewards: describeRunRule('breakout'),
        unlockHint: 'Always unlocked',
    },
    {
        id: 'hangman',
        configKey: 'hangman',
        scoreKey: 'hangman',
        name: 'Hangman',
        description: "Guess the hidden word one letter at a time. Seven wrong guesses end the run. Solved words add up over time.",
        controls: 'A–Z Guess letter  |  Esc Quit',
        rewards: describeRunRule('hangman'),
        unlockHint: 'Silver on Snack Catcher, Speed Typer, Dance Party & Pet Bash + 50 worm bets (Arcade Master)',
    },
    {
        id: 'snake',
        configKey: 'snake',
        scoreKey: 'snake',
        name: 'Snake',
        description: "Guide your companion through a grid, eating snacks to grow longer. Don't hit the walls or your own tail — the longer you survive, the higher your score!",
        controls: '↑ ↓ ← → or W A S D Steer  |  P Pause  |  Esc Quit',
        rewards: describeRunRule('snake'),
        unlockHint: 'Snack Catcher Silver (25 catches)',
    },
    {
        id: 'memory',
        configKey: 'memory',
        scoreKey: 'memory',
        name: 'Memory Match',
        description: 'Flip tiles to find matching pairs of companion faces. The board resets each round with fresh tiles. How sharp is your memory?',
        controls: '↑ ↓ ← → or W A S D Move  |  Space / Enter Flip  |  Esc Quit',
        rewards: describeRunRule('memory'),
        unlockHint: MEMORY_UNLOCK,
    },
    {
        id: 'blackjack',
        configKey: 'blackjack',
        scoreKey: 'blackjack',
        name: 'Blackjack',
        description: 'Play cards against the house using your global points as currency. Hit, stand, or double down — beat the dealer without going over 21.',
        controls: '↑↓/Shift Wager  M Max  |  H Hit  S Stand  D Double  |  Space/Enter Deal',
        rewards: 'Wager 15–500 pts. A win pays 1:1, a blackjack 3:2.',
        unlockHint: 'Place 10 worm race bets (WormTrack Bronze)',
    },
    {
        id: 'minesweeper',
        configKey: 'minesweeper',
        scoreKey: 'minesweeper',
        name: 'Minesweeper',
        description: 'Reveal tiles on a grid without detonating mines. Use number clues to flag danger zones, and press Reveal on satisfied numbers to quick-clear neighbors!',
        controls: '↑↓←→ / WASD Move  |  Space/Enter Reveal/Chord  |  F Flag  |  Esc Quit',
        rewards: describeRunRule('minesweeper'),
        unlockHint: 'Pet Bash Silver (score 800)',
    },
    {
        id: 'tiles',
        configKey: 'tiles',
        scoreKey: 'tiles',
        name: '2048',
        description: 'Slide numbered tiles to merge matching pairs. Combine tiles to reach 2048 — or higher. Simple rules, deep strategy.',
        controls: '↑ ↓ ← → or W A S D Slide tiles  |  Esc Quit',
        rewards: describeRunRule('tiles'),
        unlockHint: 'Snack Catcher Bronze (10 catches)',
    },
    {
        id: 'bitcipher',
        configKey: 'bitcipher',
        scoreKey: 'bitcipher',
        name: 'BitCipher',
        description: "Decrypt a hidden 5-letter word in 6 tries. Solid green double-box = exact spot. Yellow single-box = wrong spot. Solved ciphers add up over time.",
        controls: 'A–Z Type  |  Backspace Delete  |  Enter Submit  |  Esc Quit',
        rewards: describeRunRule('bitcipher'),
        unlockHint: 'Speed Typer Silver (score 20)',
    },
    {
        id: 'mastermind',
        configKey: 'mastermind',
        scoreKey: 'mastermind',
        name: 'Sigil Cracker',
        description: 'Crack a hidden sequence of symbols in limited attempts. Black pegs mean right position, white pegs mean right symbol wrong place. Logic is your weapon.',
        controls: '1–6 Pick symbol  |  ←→/AD Slot  ↑↓/WS Cycle  |  Enter Submit  |  Esc Quit',
        rewards: describeRunRule('mastermind'),
        unlockHint: 'Reach Bond Level 10 with any companion',
    },
    {
        id: 'simon',
        configKey: 'simon',
        scoreKey: 'simon',
        name: 'Parrot Protocol',
        description: 'Watch a growing sequence of symbols and repeat it back. Each round adds one more step — how long can your memory hold?',
        controls: '↑ ↓ ← → or W A S D Repeat  |  Esc Quit',
        rewards: describeRunRule('simon'),
        unlockHint: 'Dance Party Silver (score 15)',
    },
    {
        id: 'sokoban',
        configKey: 'sokoban',
        scoreKey: 'sokoban',
        name: 'Cargo Kernel',
        description: 'Push boxes onto target squares without getting them stuck. Every puzzle is solvable and open from the start, so skip any that stumps you and come back later.',
        controls: '↑↓←→ / WASD Push  |  U Undo  |  R Restart  |  N Skip  |  L Puzzles  |  Esc Quit',
        rewards: describeRunRule('sokoban'),
        unlockHint: 'Unlock Arcade Master title',
    },
    {
        id: 'battleship',
        configKey: 'battleship',
        scoreKey: 'battleship',
        name: 'Packet Armada',
        description: 'Fire coordinates to sink the enemy ships before they sink yours. Your ShellBit is the admiral.',
        controls: '↑↓←→ / WASD Aim  |  Space / Enter Fire  |  Esc Quit',
        rewards: describeRunRule('battleship'),
        unlockHint: 'Place 50 worm race bets (WormTrack Silver)',
    },
    {
        id: 'slots',
        configKey: 'slots',
        scoreKey: 'slots',
        name: 'Slot Machine',
        description: 'Pull the lever and hope the reels align. Wager your points for a chance at a jackpot. Lady luck decides the rest.',
        controls: 'Enter/Space Spin  |  ↑↓/Shift Wager  M Max  |  Esc Quit',
        rewards: 'Wager 15–500 pts. Any pair pays 2x, triples pay 4x to 50x.',
        unlockHint: 'Reach Tycoon wealth title (100k lifetime pts)',
    },
    {
        id: 'bytestack',
        configKey: 'bytestack',
        scoreKey: 'bytestack',
        name: 'ByteStack',
        description: 'Sort fragmented data blocks to help your companion maintain the terminal database. Clear lines to score points and help your Co-Processor.',
        controls: '←→/AD Move  ↑/W/X Spin  Z CCW  ↓/S Soft  Space Drop  C Hold  P Pause',
        rewards: `${describeRunRule('bytestack')} Lines also give Bond XP.`,
        unlockHint: 'Buy Arcade Expansion Pack OR 2 companions at Bond Level 8',
    },
    {
        id: 'sectorcrawl',
        configKey: 'sectorcrawl',
        scoreKey: 'sectorcrawl',
        name: 'Sector Crawl',
        description: 'Take your pet into a broken memory sector. Walk into an enemy and a battle begins: attack, use skills, guard or run. Three Acts, three bosses, and a beacon if you want out. Close the window any time: the run waits for you.',
        controls: '↑↓←→ / WASD Move, Fight  |  . Wait  F Scan  I Heal  G EMP  B Blink  E Use  X Look  |  Esc Menu',
        rewards: describeRunRule('sectorcrawl'),
        unlockHint: SECTOR_CRAWL_UNLOCK,
    },
    {
        id: 'solitaire',
        configKey: 'solitaire',
        scoreKey: 'solitaire',
        name: 'Solitaire',
        description: 'The classic card game, with the mouse or the number keys: 5 2 moves cards from column 5 to column 2. Every deal can be won, undo and hints are free, and a deal waits for you when you close the window.',
        controls: '1-7 or Mouse Pick, Drop  |  E Draw  T Waste  F Home  U Undo  H Hint  |  Esc Menu',
        rewards: describeRunRule('solitaire'),
        unlockHint: SOLITAIRE_UNLOCK,
    },
    {
        id: 'playdate',
        configKey: 'playdate',
        name: 'Playdate',
        description: 'Invite up to three of your pets over, share snacks, play tag, tell stories or start a debate. Every visit builds friendships and leaves a memory to look back on.',
        controls: '1-4 Activities  |  Type + Enter Talk  |  Ctrl+U Clear  |  Esc End',
        rewards: '200 pts + 3 per line, 50 Bond XP each, and 2 to 6 friendship per visit.',
        unlockHint: 'Hatch at least 2 companions',
    },
];
function prefsFilePath() {
    return path.join(getDataDir(), 'omarchy-plugin-prefs.json');
}
export function loadPrefs() {
    const stored = readStore(prefsFilePath(), 65_536);
    const parsed = isPlainObject(stored) ? stored : {};
    // The weather lookup sends a location to the internet, so new players switch
    // it on themselves. Anyone who already has pets keeps what they had.
    const hasPets = (getGlobalConfig().companions?.length ?? 0) > 0;
    const prefs = { ...DEFAULT_PREFS, weatherAwareness: hasPets, guideDone: hasPets };
    for (const key of [...BOOLEAN_PREFS, 'overlaySeen']) {
        if (typeof parsed[key] === 'boolean')
            prefs[key] = parsed[key];
    }
    if (VALID_OVERLAY_CORNERS.includes(parsed.overlayCorner))
        prefs.overlayCorner = parsed.overlayCorner;
    if (VALID_OVERLAY_LAYERS.includes(parsed.overlayLayer))
        prefs.overlayLayer = parsed.overlayLayer;
    if (typeof parsed.overlayOpacity === 'number' && Number.isFinite(parsed.overlayOpacity)) {
        prefs.overlayOpacity = Math.max(0, Math.min(100, Math.round(parsed.overlayOpacity)));
    }
    // Both follow from whether there were pets, which changes: settle them now
    if (parsed.weatherAwareness === undefined || parsed.guideDone === undefined)
        savePrefs(prefs);
    return prefs;
}
/** Whether the settings file could be read. While it cannot, changes would be lost. */
export const prefsReachable = () => !isBlocked(prefsFilePath());
export function savePrefs(prefs) {
    return writeStore(prefsFilePath(), prefs, 2);
}
export function getBondTitle(bondLevel) {
    if (bondLevel >= 20)
        return 'Soulbound';
    if (bondLevel >= 15)
        return 'Mythic';
    if (bondLevel >= 10)
        return 'Eternal';
    if (bondLevel >= 5)
        return 'Trusted';
    if (bondLevel >= 3)
        return 'Companion';
    return 'Newborn';
}
/** Health below this makes a pet's alert urgent. */
export const URGENT_HEALTH = 25;
export function computeAttention(c, config, now = Date.now()) {
    const reasons = [];
    if (c.isDeepSleep)
        reasons.push('deep_sleep');
    // A pet under self-care or a caretaker is fine on its own.
    const covered = !c.isDeepSleep && config && careCoverage(c, config, now) !== null;
    if (!covered) {
        if (c.isSick)
            reasons.push('sick');
        if ((c.health ?? 100) < 50)
            reasons.push('low_health');
        if ((c.hunger ?? 0) >= 70)
            reasons.push('hungry');
        if ((c.poopCount ?? 0) >= 1)
            reasons.push('messy');
        if ((c.happiness ?? 100) < 40)
            reasons.push('lonely');
    }
    const urgent = Boolean(c.isDeepSleep) || (!covered && (c.health ?? 100) < URGENT_HEALTH);
    return { needsAttention: reasons.length > 0, attentionReasons: reasons, urgent };
}
const CARE_REASON_WORDS = {
    deep_sleep: 'in deep sleep',
    sick: 'sick',
    low_health: 'weak',
    hungry: 'hungry',
    lonely: 'lonely',
};
/** "Mochi is hungry, lonely and needs cleaning" (no closing punctuation). */
export function describeCareNeed(name, reasons) {
    const states = reasons.filter((r) => r !== 'messy').map((r) => CARE_REASON_WORDS[r] ?? r);
    const clauses = states.map((s, i) => (i === 0 ? `is ${s}` : s));
    if (reasons.includes('messy'))
        clauses.push('needs cleaning');
    if (clauses.length === 0)
        return `${name} needs you`;
    if (clauses.length === 1)
        return `${name} ${clauses[0]}`;
    return `${name} ${clauses.slice(0, -1).join(', ')} and ${clauses[clauses.length - 1]}`;
}
/**
 * Announce off-screen pets that newly need attention: a quiet in-panel notice
 * the first time (never a desktop popup), and a pinned urgent reaction when health gets critical.
 * Each pet is announced once per level until it recovers.
 */
export function notifyCareAlerts(runtime, sseHub, now = Date.now()) {
    const config = getGlobalConfig();
    const companions = config.companions || [];
    const activeIndex = companions.length > 0 ? Math.min(getActiveCompanionIndex(), companions.length - 1) : 0;
    const alerts = buildCareAlerts(config, activeIndex, now);
    const seen = runtime.careAlertSeen ?? (runtime.careAlertSeen = {});
    const current = new Set(alerts.map((a) => a.id));
    for (const id of Object.keys(seen))
        if (!current.has(id))
            delete seen[id];
    if (!runtime.prefs.notificationsEnabled) {
        for (const a of alerts)
            seen[a.id] = a.urgent ? 'urgent' : (seen[a.id] ?? 'need');
        return;
    }
    for (const a of alerts) {
        const prev = seen[a.id];
        if (a.urgent && prev !== 'urgent') {
            seen[a.id] = 'urgent';
            const need = describeCareNeed(a.name, a.reasons);
            setReaction(runtime, `🚨 ${need}! Switch to them in the Roster.`, true, true);
            enqueueNotice(runtime, sseHub, 'urgent', `${need}.`);
        }
        else if (!prev) {
            seen[a.id] = 'need';
            enqueueNotice(runtime, sseHub, 'care', `${describeCareNeed(a.name, a.reasons)}.`);
        }
    }
}
/** Off-screen pets that need the player, for the bar badge and INFO alert strip. */
export function buildCareAlerts(config, activeIndex, now = Date.now()) {
    if (config?.tamagotchiMode === false)
        return [];
    const alerts = [];
    (config?.companions || []).forEach((c, idx) => {
        if (!c || idx === activeIndex)
            return;
        const { attentionReasons, urgent } = computeAttention(c, config, now);
        // One fresh mess is normal after a meal; alert from the second.
        const reasons = (c.poopCount ?? 0) >= 2 ? attentionReasons : attentionReasons.filter((r) => r !== 'messy');
        if (reasons.length === 0)
            return;
        alerts.push({ id: c.id ?? `comp-${idx}`, index: idx, name: c.name, reasons, urgent });
    });
    // Urgent first, then roster order.
    return alerts.sort((a, b) => Number(b.urgent) - Number(a.urgent) || a.index - b.index);
}
/** Eyes follow the mood. Only the eye slots change, so art that shares the glyph stays intact. */
function renderCompanionFrames(c, eye) {
    return [0, 1, 2].map((frame) => renderSprite(c, frame, eye));
}
/** Oldest paid egg still waiting to hatch. Eggs live in the save, so a restart keeps them. */
export function getPendingEgg(config) {
    const type = config?.pendingEggs?.[0]?.type;
    return EGG_TYPES.includes(type) ? type : undefined;
}
/** Tell the player once when a damaged save was replaced at startup. */
export function announceSaveRecovery(runtime, sseHub) {
    const config = getGlobalConfig();
    const rec = config.lastRecovery;
    if (!rec || rec.announced)
        return;
    rec.announced = true;
    saveGlobalConfig(config);
    const when = rec.backupTime ? new Date(rec.backupTime).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : '';
    const msg = rec.backup
        ? `Your save file was damaged. Restored the backup from ${when}.`
        : `Your save file was damaged and no backup was found. The old file was kept as ${rec.corruptFile}.`;
    enqueueNotice(runtime, sseHub, 'system', msg);
    setReaction(runtime, msg, false, true);
}
export function createDaemonRuntime() {
    return {
        reaction: null,
        reactionTimer: null,
        milestoneQueue: [],
        alertLog: [],
        latestMilestone: null,
        activeAnomaly: null,
        ollamaWarm: false,
        prefs: loadPrefs(),
    };
}
export function clearReactionTimer(runtime) {
    if (runtime.reactionTimer) {
        clearTimeout(runtime.reactionTimer);
        runtime.reactionTimer = null;
    }
}
export function setReaction(runtime, text, isProactive = false, forceUrgent = false) {
    clearReactionTimer(runtime);
    if (!text) {
        runtime.reaction = null;
        return;
    }
    const companion = getCompanion();
    const urgent = forceUrgent || Boolean(companion?.isDeepSleep || companion?.isSick);
    runtime.reaction = {
        text,
        isProactive,
        urgent,
        timestamp: Date.now(),
    };
    if (!urgent) {
        const envTtl = Number(process.env.SHELLBITS_REACTION_TTL_MS);
        const ttlMs = Number.isFinite(envTtl) && envTtl > 0
            ? envTtl
            : (isProactive || text.length > 65 ? 18_000 : 8_000);
        runtime.reactionTimer = setTimeout(() => {
            runtime.reactionTimer = null;
            runtime.reaction = null;
            runtime.onReactionCleared?.();
        }, ttlMs);
        runtime.reactionTimer.unref?.();
    }
}
function logAlert(runtime, kind, text) {
    runtime.alertLog = [...runtime.alertLog, { time: Date.now(), kind, text, seen: false }].slice(-ALERT_LOG_MAX);
}
/** Something to know inside the panel only: status line and alert log, no desktop popup. */
export function enqueueNotice(runtime, sseHub, kind, text) {
    logAlert(runtime, kind, text);
    sseHub.broadcastEvent('notice', { kind, text });
}
/** An achievement worth a desktop notification. */
export function enqueueMilestone(runtime, sseHub, msg) {
    if (!msg || !msg.trim())
        return;
    const clean = msg.trim();
    runtime.milestoneQueue.push(clean);
    if (runtime.milestoneQueue.length > 20) {
        runtime.milestoneQueue = runtime.milestoneQueue.slice(-20);
    }
    runtime.latestMilestone = clean;
    logAlert(runtime, 'milestone', clean);
    sseHub.broadcastEvent('milestone', { text: clean });
}
export function buildStateSnapshot(runtime) {
    const config = getGlobalConfig();
    const companions = getAllCompanions();
    const activeIndex = companions.length > 0 ? Math.min(getActiveCompanionIndex(), companions.length - 1) : 0;
    const companion = getCompanion();
    const hasCompanion = Boolean(companion);
    let companionPayload = null;
    if (companion) {
        const { needsAttention, attentionReasons } = computeAttention(companion, config);
        const cover = careRemaining(companion, config);
        const bondLevel = companion.bondLevel ?? 1;
        const bondXp = companion.bondXP ?? 0;
        const bondXpMax = Math.max(100, bondLevel * 100);
        const bondXpPercent = Math.max(0, Math.min(100, Math.round((bondXp / bondXpMax) * 100)));
        const ageMs = companion.ageMs ?? 0;
        companionPayload = {
            id: companion.id ?? `comp-${activeIndex}`,
            index: activeIndex,
            name: companion.name,
            species: companion.species,
            rarity: companion.rarity,
            rarityStars: RARITY_STARS[companion.rarity] ?? '★',
            diamondTier: companion.diamondTier ?? null,
            shiny: Boolean(companion.shiny),
            eye: companion.eye,
            faceGlyph: renderFace(companion),
            hat: companion.hat ?? 'none',
            personality: companion.personality,
            specialty: companion.specialty ?? 'none',
            hunger: Math.round(companion.hunger ?? 0),
            happiness: Math.round(companion.happiness ?? 100),
            health: Math.round(companion.health ?? 100),
            poopCount: companion.poopCount ?? 0,
            isSick: Boolean(companion.isSick),
            isDeepSleep: Boolean(companion.isDeepSleep),
            recoveries: companion.recoveryCount ?? 0,
            bondLevel,
            bondXp,
            bondXpMax,
            bondXpPercent,
            bondTitle: getBondTitle(bondLevel),
            ageDays: Math.floor(ageMs / 86_400_000),
            ageHours: Math.floor((ageMs / 3_600_000) % 24),
            favorite: Boolean(companion.isFavorite),
            needsAttention,
            attentionReasons,
            selfCareMs: cover.selfCareMs,
            caretakerMs: cover.caretakerMs,
            selfCareWindowMs: selfCareWindowMs(bondLevel),
            nextMilestones: buildNextMilestones(companion, collectedPets(config), config),
            stats: {
                bravery: companion.stats?.bravery ?? 0,
                intelligence: companion.stats?.intelligence ?? 0,
                clumsiness: companion.stats?.clumsiness ?? 0,
                optimism: companion.stats?.optimism ?? 0,
                snark: companion.stats?.snark ?? 0,
                tech: companion.stats?.tech ?? 0,
            },
            mood: petMood(companion),
            spriteFrames: renderCompanionFrames(companion, moodEye(petMood(companion))),
            joyFrames: renderCompanionFrames(companion, JOY_EYE),
        };
    }
    const seasonalEvent = getSeasonalEvent();
    const birthdayEvent = companion ? getBuddyBirthdayEvent(companion.hatchedAt) : null;
    const ev = birthdayEvent || seasonalEvent;
    const activeEvent = ev && ev.name
        ? {
            id: birthdayEvent
                ? 'birthday'
                : ev.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
            name: ev.name,
            badge: ev.spriteDecor ?? '',
        }
        : { id: 'none', name: '', badge: '' };
    const anomalyPayload = companion && runtime.activeAnomaly
        ? {
            id: runtime.activeAnomaly.id,
            rarity: runtime.activeAnomaly.rarity,
            message: runtime.activeAnomaly.message(companion.name),
            previewLines: buildEffectPreview(runtime.activeAnomaly),
        }
        : null;
    const rosterPayload = companions.map((c, idx) => {
        const { needsAttention, attentionReasons, urgent } = computeAttention(c, config);
        const cover = careRemaining(c, config);
        return {
            id: c.id ?? `comp-${idx}`,
            index: idx,
            name: c.name,
            species: c.species,
            rarity: c.rarity,
            diamondTier: c.diamondTier ?? null,
            shiny: Boolean(c.shiny),
            bondLevel: c.bondLevel ?? 1,
            favorite: Boolean(c.isFavorite),
            isActive: idx === activeIndex,
            needsAttention,
            attentionReasons,
            urgent,
            selfCareMs: cover.selfCareMs,
            caretakerMs: cover.caretakerMs,
            faceGlyph: renderFace(c),
            specialty: c.specialty ?? 'none',
            hat: c.hat ?? 'none',
            spritePreview: renderCompanionFrames(c, moodEye(petMood(c)))[0],
        };
    });
    const globalPoints = config.globalPoints ?? 0;
    const unlockedHats = config.unlockedHats ?? ['none'];
    const shopPayload = shopCatalog(config, companion);
    const wardrobePayload = HATS.map((hat) => ({
        id: hat,
        name: HAT_DISPLAY_NAMES[hat] ?? hat,
        unlocked: unlockedHats.includes(hat),
        equipped: companion ? (companion.hat ?? 'none') === hat : hat === 'none',
        description: HAT_UNLOCK_HINTS[hat] ?? 'Mystery Hat Box',
        unlockHint: HAT_UNLOCK_HINTS[hat] ?? 'Mystery Hat Box',
        progress: unlockedHats.includes(hat) ? null : hatProgress(hat, config),
        previewLines: getHatPreview(hat),
        mountedPreview: companion ? renderSprite({ ...companion, hat }, 0) : getHatPreview(hat),
    }));
    const highScores = config.highScores ?? {};
    const highScoreTimes = config.highScoreTimes ?? {};
    const gamesPayload = ARCADE_GAMES.map((g) => {
        const unlocked = isUnlocked(g.id, g.configKey, config);
        const highScore = g.scoreKey ? (highScores[g.scoreKey] ?? 0) : 0;
        const bestTimeMs = g.scoreKey ? (highScoreTimes[g.scoreKey] ?? null) : null;
        let lifetimeNet = null;
        if (g.id === 'racing') {
            lifetimeNet = (config.totalBetWinnings || 0) - (config.totalWormTrackWagered || 0);
        }
        else if (g.id === 'blackjack') {
            lifetimeNet = (config.totalBlackjackWon || 0) - (config.totalBlackjackWagered || 0);
        }
        else if (g.id === 'slots') {
            lifetimeNet = (config.totalSlotsWon || 0) - (config.totalSlotsWagered || 0);
        }
        return {
            id: g.id,
            configKey: g.configKey,
            name: g.name,
            description: g.description,
            controls: g.controls,
            rewards: g.rewards,
            unlocked,
            highScore,
            bestTimeMs,
            lifetimeNet,
            unlockHint: unlocked ? g.unlockHint : unlockHintWithProgress(g.id, g.unlockHint, config),
        };
    });
    const speciesCatalog = buildSpeciesCatalog(collectedPets(config), config);
    const stampDetails = buildStampDetails(config);
    const achievementsCatalog = buildAchievementsCatalog(config);
    const uniqueSpeciesCount = new Set(collectedPets(config).map((c) => c.species)).size;
    const achievementsPayload = {
        unlockedTitles: (config.unlockedTitles ?? []).map(titleName),
        eventStamps: [...(config.eventStamps ?? [])],
        stampDetails,
        unlockedHatsCount: unlockedHats.filter((h) => h !== 'none').length,
        totalHatsCount: HATS.length - 1,
        companionsCount: companions.length,
        uniqueSpeciesCount,
        totalSpeciesCount: SPECIES.length,
        lockedSpecies: buildLockedSpecies(collectedPets(config), config),
        gamesUnlockedCount: gamesPayload.filter((g) => g.unlocked).length,
        totalGamesCount: gamesPayload.length,
        totalRaceWins: config.totalRaceWins ?? 0,
        totalAnomalyDismissals: config.totalAnomalyDismissals ?? 0,
        totalDone: achievementsCatalog.totalDone,
        totalAll: achievementsCatalog.totalAll,
        percent: achievementsCatalog.percent,
        categories: achievementsCatalog.categories,
        closest: achievementsCatalog.closest,
    };
    const bonds = companion?.id ? buildBonds(companion.id, companions) : [];
    const keepsakes = companion?.id ? buildKeepsakes(companion.id) : [];
    const chatLog = companion?.id ? buildChatLog(getPetContext(companion.id)) : [];
    return {
        version: '1.0.2',
        timestamp: Date.now(),
        hasCompanion,
        pendingHatchType: getPendingEgg(config) ?? null,
        pendingEggCount: config.pendingEggs?.length ?? 0,
        saveError: getSaveError(),
        companion: companionPayload,
        economy: {
            playerName: (config.playerName || 'ADMIN').toUpperCase(),
            globalPoints,
            lifetimePoints: config.lifetimePoints ?? 0,
            loginStreak: config.loginStreak ?? 0,
            tamagotchiMode: config.tamagotchiMode ?? true,
            favoritesOnly: config.favoritesOnly ?? false,
            minimalMode: config.minimalMode ?? false,
        },
        ollama: {
            model: currentModel(),
            warm: runtime.ollamaWarm,
            problem: runtime.ollamaProblem ?? '',
        },
        activeEvent,
        reaction: runtime.reaction,
        milestone: runtime.latestMilestone,
        anomaly: anomalyPayload,
        roster: rosterPayload,
        meadow: (config.meadowPets ?? []).map((c) => ({
            id: c.id,
            name: c.name,
            species: c.species,
            rarity: c.rarity,
            diamondTier: c.diamondTier ?? null,
            shiny: Boolean(c.shiny),
            bondLevel: c.bondLevel ?? 1,
            faceGlyph: renderFace(c),
        })),
        careAlerts: buildCareAlerts(config, activeIndex),
        awaySummary: config.awaySummary ?? null,
        alertLog: [...runtime.alertLog].reverse(),
        careActions: describeCareActions(hasCompanion ? companion : null),
        speciesCatalog,
        shop: shopPayload,
        wardrobe: wardrobePayload,
        games: gamesPayload,
        achievements: achievementsPayload,
        chatLog,
        facts: getFacts(),
        bonds,
        keepsakes,
        guide: buildGuide(runtime.prefs, config, companion?.id),
        prefs: { ...runtime.prefs },
    };
}
/** First steps for a new player, or null once they are done with them. */
function buildGuide(prefs, config, companionId) {
    if (prefs.guideDone || !companionId)
        return null;
    return {
        fed: (config.totalFeeds ?? 0) > 0,
        talked: (getPetContext(companionId).chats?.length ?? 0) > 0,
        overlay: prefs.overlaySeen || prefs.overlayVisible,
    };
}
/** How the on-screen pet gets along with everyone else, closest first. */
function buildBonds(companionId, companions) {
    return companions
        .filter((c) => c.id && c.id !== companionId)
        .map((c) => {
        const { stage, score, nextAt, percent, record } = friendshipProgress(companionId, c.id);
        return {
            id: c.id,
            name: c.name,
            species: c.species,
            faceGlyph: renderFace(c),
            stage,
            label: FRIENDSHIP_LABELS[stage],
            score,
            nextAt,
            percent,
            playdates: record?.playdatesShared ?? 0,
            dms: record?.dmExchanges ?? 0,
            asleep: Boolean(c.isDeepSleep),
        };
    })
        .sort((a, b) => b.score - a.score);
}
/** Playdates and DMs worth looking back on, newest first. */
function buildKeepsakes(companionId) {
    return getMemories(companionId).slice(-20).reverse().map((m) => ({
        id: m.id,
        type: m.type,
        title: m.title,
        summary: m.summary.slice(0, 1500),
        timestamp: m.timestamp,
        reflected: Boolean(m.reflectedAt),
        log: (m.fullLog ?? []).slice(-8).map((l) => l.slice(0, 160)),
    }));
}
/** How much may wait for a client that stopped reading. */
const MAX_UNREAD_BYTES = 4 * 1024 * 1024;
export class SseHub {
    maxClients = 16;
    clients = new Set();
    keepaliveTimer = null;
    getSnapshot;
    constructor(getSnapshot) {
        this.getSnapshot = getSnapshot;
    }
    addClient(req, res) {
        if (this.clients.size >= this.maxClients) {
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ ok: false, error: 'Too many SSE clients' }));
            return;
        }
        res.writeHead(200, {
            'Content-Type': 'text/event-stream; charset=utf-8',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no',
        });
        res.flushHeaders?.();
        this.clients.add(res);
        this.ensureKeepalive();
        const cleanup = () => {
            this.clients.delete(res);
            if (this.clients.size === 0 && this.keepaliveTimer) {
                clearInterval(this.keepaliveTimer);
                this.keepaliveTimer = null;
            }
        };
        req.on('close', cleanup);
        res.on('close', cleanup);
        res.on('error', cleanup);
        try {
            res.write(`event: state\ndata: ${JSON.stringify(this.getSnapshot())}\n\n`);
        }
        catch {
            cleanup();
        }
    }
    broadcastEvent(eventName, payload) {
        if (this.clients.size === 0)
            return;
        const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
        for (const client of [...this.clients]) {
            try {
                if (client.writableLength > MAX_UNREAD_BYTES) {
                    // Nobody is reading; the panel connects again by itself
                    client.destroy();
                    this.clients.delete(client);
                }
                else if (!client.writableEnded && !client.destroyed) {
                    client.write(frame);
                }
                else {
                    this.clients.delete(client);
                }
            }
            catch {
                this.clients.delete(client);
            }
        }
    }
    broadcastState() {
        if (this.clients.size === 0)
            return;
        let snapshot;
        try {
            snapshot = this.getSnapshot();
        }
        catch (err) {
            console.error('[Daemon] Could not describe the state:', err);
            return;
        }
        this.broadcastEvent('state', snapshot);
    }
    closeAll() {
        if (this.keepaliveTimer) {
            clearInterval(this.keepaliveTimer);
            this.keepaliveTimer = null;
        }
        for (const client of [...this.clients]) {
            try {
                client.end();
                client.socket?.destroy();
            }
            catch {
                // ignore close errors during shutdown
            }
        }
        this.clients.clear();
    }
    ensureKeepalive() {
        if (this.keepaliveTimer)
            return;
        this.keepaliveTimer = setInterval(() => {
            for (const client of [...this.clients]) {
                try {
                    if (!client.writableEnded && !client.destroyed) {
                        client.write(': ping\n\n');
                    }
                    else {
                        this.clients.delete(client);
                    }
                }
                catch {
                    this.clients.delete(client);
                }
            }
        }, 25_000);
    }
}
