/**
 * Playdate rules, kept apart from the screen (PlaydateGame.tsx) so they can be
 * tested: who speaks next, activities, energy, when it ends and what it earns.
 */
import { getGlobalConfig, saveGlobalConfig } from '../../utils/config.js';
import { addPositiveInteraction, checkFriendshipMilestones } from '../../utils/friendship.js';
import { saveMemory } from '../../utils/important-memories.js';
import { getPetContext, savePetContext } from '../../utils/pet-context.js';
import { awardSocialMilestones } from '../achievements.js';
import { playdateSessionReward } from '../rewards.js';
export const MAX_GUESTS = 3;
export const MIN_SESSION_MS = 60_000;
export const TIRED_AT = 40;
export const LEAVE_AT = 20;
const ENERGY_PER_LINE = 5;
const COOLDOWN_MIN = 6_000;
const COOLDOWN_MAX = 14_000;
const ACTIVITY_GAP_MS = 8_000;
const POINTS_BASE = 200;
const POINTS_PER_LINE = 3;
export const ACTIVITIES = [
    { id: 'snacks', key: '1', label: 'Share snacks', energy: 12, limit: 2, scene: 'Everyone is sharing snacks.' },
    { id: 'tag', key: '2', label: 'Play tag', energy: -10, limit: 3, scene: 'Everyone is playing tag.' },
    { id: 'stories', key: '3', label: 'Tell stories', energy: -4, limit: 3, scene: 'Everyone is telling stories about their lives.' },
    { id: 'debate', key: '4', label: 'Debate', energy: -8, limit: 3, scene: 'Two of you are having a heated but friendly debate.' },
];
const DEBATE_TOPICS = [
    'whether tabs are better than spaces',
    'if a hot dog is a sandwich',
    'who has the best hat',
    'whether naps count as work',
    'the correct way to eat a snack',
    'if the cursor can see us',
    'who is the desktop favourite',
];
const FALLBACK = {
    chat: [
        'What should we do next, {other}?',
        'This is the best day!',
        'Did you see that, {other}? Wild.',
        'I like it here. The pixels are soft.',
        '{other}, you make me laugh every time.',
        'Can we do this again tomorrow?',
        'I found a really good corner of the screen earlier.',
        'Okay, new plan: we do everything at once.',
    ],
    tired: [
        'I might need a little rest soon.',
        'That was a lot of fun, but I am getting sleepy.',
        'Maybe one more thing and then I head home.',
        'My legs are buffering.',
    ],
    admin: [
        'Oh! We were just talking about you.',
        'Good point. What do you think, {other}?',
        'I will remember you said that!',
        'Ha! {other}, did you hear that?',
        'You should visit us more often.',
    ],
    snacks: ['Trade you half of mine, {other}?', 'Crumbs everywhere. No regrets.', 'This one tastes like static. I love it.', 'Save some for {other}!'],
    tag: ['Tag, {other}! You are it!', 'You will never catch me!', 'No fair, you cut through the taskbar!', 'I need a second to breathe!'],
    stories: ['So there I was, face to face with the recycle bin.', '{other}, tell the one about the update!', 'And that is how I learned to hide under windows.', 'Nobody believes me, but it is true.'],
    debate: ['That is simply not true, {other}!', 'I have done research. On vibes.', 'You take that back, {other}!', 'Fine, but I am still right.'],
};
const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const cooldown = (rng) => COOLDOWN_MIN + rng() * (COOLDOWN_MAX - COOLDOWN_MIN);
export function createSession(pets, rng = Math.random) {
    return {
        pets: pets.map((p, i) => ({
            ...p,
            intelligence: p.intelligence ?? 50,
            energy: 100,
            // Someone says hello within a few seconds; the rest follow.
            cooldownMs: 2_000 + i * 4_000 + rng() * 1_500,
            leaving: false,
        })),
        lines: [{ speaker: '', text: 'The playdate has started. Say hello, or pick something to do.', kind: 'system' }],
        elapsedMs: 0,
        pendingAdmin: null,
        scene: '',
        activityUses: {},
        activityWaitMs: 0,
        debates: 0,
        settled: false,
    };
}
const say = (s, speaker, text, kind) => {
    s.lines = [...s.lines.slice(-119), { speaker, text, kind }];
};
export const energyBlocks = (energy) => Math.max(0, Math.min(10, Math.ceil(energy / 10)));
function addEnergy(s, pet, delta) {
    pet.energy = Math.max(0, Math.min(100, pet.energy + delta));
    if (pet.energy <= LEAVE_AT && !pet.leaving) {
        pet.leaving = true;
        say(s, '', `${pet.name} is worn out and wants to go home.`, 'system');
    }
}
/** Everyone is worn out and the visit was long enough to count. */
export function isSessionOver(s) {
    return s.elapsedMs >= MIN_SESSION_MS && s.pets.every((p) => p.leaving);
}
function buildSpeech(s, pet, rng) {
    const others = s.pets.filter((p) => p !== pet);
    const other = pick(others.length ? others : [pet], rng);
    const tired = pet.energy <= TIRED_AT;
    const admin = s.pendingAdmin;
    const activity = ACTIVITIES.find((a) => a.scene === s.scene);
    const pool = admin ? 'admin' : tired ? 'tired' : activity ? activity.id : 'chat';
    const recent = s.lines.slice(-8).map((l) => l.text);
    const lines = FALLBACK[pool].map((l) => l.replaceAll('{other}', other.name));
    const fresh = lines.filter((l) => !recent.includes(l));
    const history = s.lines
        .filter((l) => l.kind !== 'system')
        .slice(-8)
        .map((l) => `${l.kind === 'admin' ? 'Human friend' : l.speaker}: ${l.text}`)
        .join('\n');
    const system = [
        `You are ${pet.name}, a ${pet.species} (${pet.personality}), on a playdate with ${others.map((p) => `${p.name} the ${p.species}`).join(' and ')}.`,
        'Rules: ONE short sentence only. Speak only as yourself. No name prefix, no quotation marks, no asterisk actions.',
        s.scene,
        tired ? 'You are getting sleepy.' : '',
        history ? `Recent chat:\n${history}` : '',
    ].filter(Boolean).join('\n');
    const prompt = admin
        ? `Your human friend just said: "${admin}". Answer them directly.`
        : `Say something to ${other.name}.`;
    return { pet, prompt, system, fallback: pick(fresh.length ? fresh : lines, rng) };
}
/**
 * Advances the clock. Returns the next thing to be said, if anyone is ready;
 * the caller fetches the words and passes them to `finishSpeech`.
 */
export function stepSession(s, elapsedMs, rng = Math.random) {
    s.elapsedMs += elapsedMs;
    s.activityWaitMs = Math.max(0, s.activityWaitMs - elapsedMs);
    for (const p of s.pets)
        p.cooldownMs -= elapsedMs;
    // A worn-out group still answers the player before going home.
    const awake = s.pets.filter((p) => !p.leaving);
    const candidates = awake.length ? awake : s.pendingAdmin ? s.pets : [];
    const addressed = s.pendingAdmin
        ? candidates.find((p) => s.pendingAdmin.toLowerCase().includes(p.name.toLowerCase()))
        : undefined;
    const pet = addressed ?? [...candidates].sort((a, b) => a.cooldownMs - b.cooldownMs)[0];
    if (!pet || (pet.cooldownMs > 0 && !(addressed && pet.cooldownMs < 3_000)))
        return null;
    pet.cooldownMs = cooldown(rng);
    const speech = buildSpeech(s, pet, rng);
    s.pendingAdmin = null;
    return speech;
}
export function finishSpeech(s, speech, text) {
    const clean = (text ?? '').replace(new RegExp(`^\\W*${speech.pet.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:\\s*`, 'i'), '').trim();
    say(s, speech.pet.name, clean || speech.fallback, 'pet');
    addEnergy(s, speech.pet, -ENERGY_PER_LINE);
}
export function hearAdmin(s, text) {
    const clean = text.trim();
    if (!clean)
        return;
    say(s, 'YOU', clean, 'admin');
    // Two quick messages are answered together rather than dropping the first
    s.pendingAdmin = s.pendingAdmin ? `${s.pendingAdmin} ${clean}`.slice(-240) : clean;
    for (const p of s.pets)
        p.cooldownMs = Math.min(p.cooldownMs, 1_000);
}
/** Starts an activity, or returns why it can't start. */
export function startActivity(s, id, rng = Math.random) {
    const activity = ACTIVITIES.find((a) => a.id === id);
    const awake = s.pets.filter((p) => !p.leaving);
    if (awake.length < 2)
        return 'They are too tired for that.';
    if (s.activityWaitMs > 0)
        return 'Let them catch their breath first.';
    const used = s.activityUses[id] ?? 0;
    if (used >= activity.limit)
        return id === 'snacks' ? 'No snacks left.' : 'They have done that enough for today.';
    s.activityUses[id] = used + 1;
    s.activityWaitMs = ACTIVITY_GAP_MS;
    s.scene = activity.scene;
    if (id === 'debate') {
        s.debates += 1;
        const a = pick(awake, rng);
        const b = pick(awake.filter((p) => p !== a), rng);
        const aWins = rng() * (a.intelligence + b.intelligence + 2) < a.intelligence + 1;
        say(s, '', `${a.name} and ${b.name} argue about ${pick(DEBATE_TOPICS, rng)}. ${aWins ? a.name : b.name} wins this one!`, 'system');
    }
    else {
        const text = { snacks: 'Snacks are passed around. Everyone perks up.', tag: 'Tag! Everyone scatters.', stories: 'Everyone settles down for a story.' }[id];
        say(s, '', text, 'system');
    }
    for (const p of awake) {
        addEnergy(s, p, activity.energy);
        p.cooldownMs = Math.min(p.cooldownMs, 1_000 + rng() * 3_000);
    }
    return '';
}
/** Friendship each pair gains: a visit is worth 2, plus 1 per kind of activity. */
export function friendshipGain(s) {
    return 2 + Object.keys(s.activityUses).length;
}
/** Pays out once; a second call returns null. */
export function settlePlaydate(s) {
    if (s.settled)
        return null;
    s.settled = true;
    const petLines = s.lines.filter((l) => l.kind === 'pet').length;
    const did = ACTIVITIES.filter((a) => s.activityUses[a.id]).map((a) => a.label.toLowerCase());
    const names = s.pets.map((p) => p.name);
    const who = `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
    const summary = did.length
        ? `${who} spent time together: ${did.join(', ')}.`
        : `${who} spent time together and talked.`;
    const now = Date.now();
    const fullLog = s.lines.filter((l) => l.kind !== 'system').map((l) => `${l.speaker}: ${l.text}`);
    for (const pet of s.pets) {
        saveMemory(pet.id, {
            type: 'playdate',
            timestamp: now,
            title: `Playdate with ${names.filter((n) => n !== pet.name).join(', ')}`,
            participants: names,
            participantIds: s.pets.map((p) => p.id),
            summary,
            fullLog,
            tags: ['playdate', ...Object.keys(s.activityUses)],
        });
        const ctx = getPetContext(pet.id);
        ctx.lastPlayed = now;
        ctx.lastInteraction = now;
        savePetContext(ctx);
    }
    const milestones = [];
    const friendship = friendshipGain(s);
    for (let i = 0; i < s.pets.length; i++) {
        for (let j = i + 1; j < s.pets.length; j++) {
            const record = addPositiveInteraction(s.pets[i].id, s.pets[j].id, friendship, { playdates: 1 });
            milestones.push(checkFriendshipMilestones(record));
        }
    }
    const cfg = getGlobalConfig();
    cfg.totalPlaydates = (cfg.totalPlaydates || 0) + 1;
    cfg.totalPlaydateFights = (cfg.totalPlaydateFights || 0) + s.debates;
    saveGlobalConfig(cfg);
    const points = POINTS_BASE + petLines * POINTS_PER_LINE;
    milestones.push(playdateSessionReward(s.pets.slice(1).map((p) => p.id), points, 50, 10));
    milestones.push(awardSocialMilestones());
    return { points, lines: petLines, friendship, summary, milestones: milestones.map((m) => m.trim()).filter(Boolean) };
}
