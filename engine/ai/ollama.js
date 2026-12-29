import { generate } from './ollamaClient.js';
import { getFacts, pushEvent, rememberChat } from '../utils/chat-log.js';
import { collectedPets } from '../buddy/meadow.js';
import { getCompanion } from '../buddy/roster.js';
import { getGlobalConfig } from '../utils/config.js';
import { getSeasonalEvent, getBuddyBirthdayEvent } from '../utils/events.js';
import { MAX_CHAT_CHARS, getPetContext, savePetContext } from '../utils/pet-context.js';
import { formatMemoriesForPrompt } from '../utils/important-memories.js';
import { getDesktopContext, formatDesktopContextForPrompt, } from '../utils/desktop-context.js';
import { describeCareLimits, isTooFullToEat } from '../buddy/careRules.js';
const PROMPT_MEMORY_LIMIT = 8;
const PROMPT_MEMORY_LINE_MAX_CHARS = 180;
const OLLAMA_NUM_CTX = 2048;
const OLLAMA_NUM_PREDICT = 90;
// The model may have to load first; the reply streams in as it is written
const CHAT_TIMEOUT_MS = 75_000;
const PROMPT_CHAT_LIMIT = 6;
function getTimeOfDay() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12)
        return 'morning';
    if (hour >= 12 && hour < 17)
        return 'afternoon';
    if (hour >= 17 && hour < 21)
        return 'evening';
    if (hour >= 21 || hour < 1)
        return 'night';
    return 'late night';
}
function formatRelativeTime(ts) {
    if (ts === 0)
        return 'never';
    const diffMs = Date.now() - ts;
    const mins = Math.floor(diffMs / 60_000);
    if (mins < 2)
        return 'just now';
    if (mins < 60)
        return `${mins} minutes ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24)
        return `${hours} hour${hours > 1 ? 's' : ''} ago`;
    const days = Math.floor(hours / 24);
    return `${days} day${days > 1 ? 's' : ''} ago`;
}
function statLine(companion) {
    const hunger = Math.round(companion.hunger ?? 0);
    const health = Math.round(companion.health ?? 100);
    const happiness = Math.round(companion.happiness ?? 100);
    const cleanliness = companion.poopCount && companion.poopCount > 0
        ? Math.max(0, 100 - companion.poopCount * 25)
        : 100;
    const flags = [];
    if (hunger >= 80)
        flags.push('VERY HUNGRY');
    if (companion.isSick)
        flags.push('SICK');
    if (health < 40)
        flags.push('FEELING SICK');
    if (cleanliness < 50)
        flags.push('DIRTY');
    if (happiness < 40)
        flags.push('LONELY/SAD');
    const needsNote = flags.length ? ` — URGENT NEEDS: ${flags.join(', ')}` : '';
    return `Hunger: ${hunger}/100 (0 = stuffed, 100 = starving) | Health: ${health}/100 | Happiness: ${happiness}/100 | Cleanliness: ${cleanliness}/100${needsNote}`;
}
export function formatRecentMemoriesForPrompt(memory, limit = PROMPT_MEMORY_LIMIT) {
    const recent = memory.slice(-limit);
    if (recent.length === 0)
        return '(none yet)';
    return recent
        .map((entry) => {
        const oneLine = String(entry ?? '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
        if (oneLine.length <= PROMPT_MEMORY_LINE_MAX_CHARS)
            return oneLine;
        return oneLine.slice(0, PROMPT_MEMORY_LINE_MAX_CHARS - 1).trimEnd() + '…';
    })
        .filter(Boolean)
        .join('\n');
}
const clip = (text, max) => {
    const oneLine = text.replace(/\s+/g, ' ').trim();
    return oneLine.length <= max ? oneLine : `${oneLine.slice(0, max - 1).trimEnd()}…`;
};
/** Both sides are cut on their own, so a long question can't erase the answer. */
export function formatRecentChatsForPrompt(chats = []) {
    const recent = chats.slice(-PROMPT_CHAT_LIMIT);
    if (recent.length === 0)
        return '(you have not talked yet)';
    return recent.map((c) => `Them: ${clip(c.user, 120)}\nYou: ${clip(c.reply, 160)}`).join('\n');
}
export function cleanOllamaReply(raw) {
    // A sentence or two is asked for; a model that never stops is cut off
    let text = raw.slice(0, MAX_CHAT_CHARS).replace(/\r\n?/g, '\n').trim();
    // Strip outer quotation marks if the model wrapped its entire dialogue line in quotes
    if (text.length >= 2 &&
        ((text.startsWith('"') && text.endsWith('"')) || (text.startsWith('“') && text.endsWith('”')))) {
        const inner = text.slice(1, -1).trim();
        if (inner && !inner.includes('"')) {
            text = inner;
        }
    }
    // Collapse multi-paragraph outputs into a compact single block for speech bubbles
    text = text.replace(/\n{2,}/g, ' ').replace(/\s*\n\s*/g, ' ').trim();
    return text;
}
export function buildSystemPrompt(companion, ctx, seasonalRule, desktopCtx) {
    const timeOfDay = desktopCtx?.timeOfDay ?? getTimeOfDay();
    const config = getGlobalConfig();
    const playerName = config.playerName?.trim();
    const ownerName = playerName || 'your admin';
    const ownerPossessive = playerName ? `${playerName}'s` : "the user's";
    const bettingRep = (config.wormWinStreak || 0) > 0 || (config.lifetimePoints || 0) > 0
        ? `\nBetting Reputation: Lifetime Points ${config.lifetimePoints || 0} | Win Streak ${config.wormWinStreak || 0}`
        : '';
    const rpgStats = Object.entries(companion.stats || {})
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | ');
    const hatLine = companion.hat && companion.hat !== 'none'
        ? `\nWearing: ${companion.hat} hat`
        : '';
    const importantMemories = companion.id ? formatMemoriesForPrompt(companion.id, 3) : '';
    const known = getFacts();
    const facts = known.length
        ? `THINGS ${ownerName} ASKED YOU TO REMEMBER (in their words, "I" is ${ownerName}):\n${known.map((f) => `- ${f}`).join('\n')}\n\n`
        : '';
    const desktopSection = desktopCtx
        ? `\n\nDESKTOP & LOCAL CONTEXT (live from ${ownerPossessive} OS):\n${formatDesktopContextForPrompt(desktopCtx)}`
        : `\nTime of Day: ${timeOfDay}`;
    const contextRule = desktopCtx
        ? `You can sense the real day, time, local weather, currently playing music/videos, and active app in DESKTOP & LOCAL CONTEXT. Use them naturally when relevant or asked (never mention bright sunshine at night, and never force every detail into every reply or invent media/weather not listed above).`
        : `Match the current time of day (${timeOfDay}); never mention sunshine or bright daylight during evening, night, or late night.`;
    return `IDENTITY:
You are ${companion.name}, a ${companion.species} desktop companion (a ShellBit created by Gachon Dynamics, living on ${ownerPossessive} Linux desktop).
Name: ${companion.name}
Species: ${companion.species}
Personality: ${companion.personality}${hatLine}
Rarity: ${companion.rarity} | Specialty: ${companion.specialty}
Traits: ${rpgStats}${bettingRep}

CURRENT STATE:
${statLine(companion)}
${describeCareLimits(companion).join('\n')}
Care History: Fed ${formatRelativeTime(ctx.lastFed)} | Cleaned ${formatRelativeTime(ctx.lastCleaned)} | Played ${formatRelativeTime(ctx.lastPlayed)} | Healed ${formatRelativeTime(ctx.lastHealed)} | Last chat ${formatRelativeTime(ctx.lastInteraction)}${desktopSection}

${facts}RECENT CONVERSATION WITH ${ownerName}:
${formatRecentChatsForPrompt(ctx.chats)}

RECENT EVENTS:
${formatRecentMemoriesForPrompt(ctx.memory, 4)}${importantMemories}

RULES:
1. Keep every reply to 1-2 short sentences MAX (under 35 words). Never ramble.
2. You ARE ${companion.name}. Speak directly to ${ownerName} in first person ("I", "me"). Never talk about ${companion.name} as a separate person or narrate in third person.
3. Stay strictly in character as a ${companion.species} living inside a Linux desktop widget. Only describe traits/behaviors that fit a ${companion.species} — never pretend to be a different animal or a human (no human hands, brewing tea, hiking outdoors, or inventing physical objects in ${ownerPossessive} room).
4. Write plain dialogue only — no outer quotation marks and no multi-sentence *action* roleplay paragraphs. An occasional cute ASCII face like (◉v◉) is welcome.
5. ${contextRule}
6. Express your hunger, health, cleanliness, and mood naturally through feelings — never recite raw numbers like "40/100".
7. CURRENT STATE is the truth right now. Never ask for, or complain about lacking, something it says you do not need (food when full, cleaning when spotless, medicine when healthy). If an older memory says otherwise, it is out of date.
8. Reference recent memories only when naturally relevant.${seasonalRule}`;
}
async function callOllama(prompt, systemPrompt, fallback, opts) {
    const result = await generate({
        prompt,
        system: systemPrompt,
        timeoutMs: opts?.timeoutMs ?? 15_000,
        signal: opts?.signal,
        options: {
            num_predict: opts?.numPredict ?? OLLAMA_NUM_PREDICT,
            num_ctx: opts?.numCtx ?? OLLAMA_NUM_CTX,
            num_gpu: 99,
        },
    });
    if (!result.ok)
        return fallback;
    return opts?.raw ? result.text : (cleanOllamaReply(result.text) || fallback);
}
export async function generateWormNames(count, existingNames) {
    try {
        const prompt = `Generate exactly ${count} unique, creative, and funny names for racing worms (insects or small bugs). Do not use these existing names: ${existingNames.join(', ')}. Return ONLY a comma-separated list of names, nothing else. No numbers.`;
        const response = await callOllama(prompt, 'You are a creative naming assistant.', '', { numPredict: 120, numCtx: 1024, raw: true });
        if (!response)
            throw new Error('No response');
        const names = response.split(',').map(n => n.trim().replace(/^['"]|['"]$/g, '').slice(0, 40)).filter(Boolean);
        if (names.length >= count)
            return names.slice(0, count);
        throw new Error('Not enough names');
    }
    catch {
        return Array.from({ length: count }, () => `Worm ${Math.floor(Math.random() * 1000)}`);
    }
}
export async function generateBitCipherWords(excludedWords, count = 20) {
    const prompt = `Generate exactly ${count} unique 5-letter English words suitable for a word puzzle game. Words must not be in this list: ${excludedWords.join(', ')}. Reply with ONLY the ${count} words separated by commas, nothing else.`;
    const response = await callOllama(prompt, 'You are a concise word list generator.', '', { numPredict: 120, numCtx: 2048, raw: true });
    if (!response)
        return [];
    const excludedSet = new Set(excludedWords.map(w => w.toLowerCase()));
    return response
        .replace(/[^a-zA-Z,]/g, '')
        .split(',')
        .map(w => w.trim().toLowerCase())
        .filter(w => w.length === 5 && !excludedSet.has(w));
}
/** One short in-character line, or null when the model can't be reached. */
export async function sayInCharacter(prompt, system, numPredict = 60) {
    return (await callOllama(prompt, system, '', { numPredict, numCtx: 1024 })) || null;
}
/**
 * A line from the pet that is on a Sector Crawl run, which may not be the
 * active one. Null when the model is away, slow or the screen has moved on.
 */
export async function commentOnExpedition({ companionId, stage, about, signal }) {
    const pet = collectedPets(getGlobalConfig()).find(p => p.id === companionId);
    if (!pet)
        return null;
    const system = `You are ${pet.name}, a small ${pet.species} who lives on a computer. ${pet.personality ?? ''} Answer with one short sentence in your own voice, under 15 words. No quotes, no emoji, no asterisks.`;
    const prompt = stage === 'campfire'
        ? `You are resting by a campfire in the middle of an adventure. ${about} What do you say?`
        : `Your adventure just ended. ${about} What do you say?`;
    return (await callOllama(prompt, system, '', { numPredict: 40, numCtx: 1024, timeoutMs: 5_000, signal })) || null;
}
/** Loads the model so the first chat is quick. A cold start can take a while. */
export async function warmupOllama() {
    return (await generate({ prompt: '', timeoutMs: 60_000 })).ok;
}
const ACTION_PROMPTS = {
    introduce: (ctx) => `You just hatched! Introduce yourself by name (${ctx.name}) to your new Administrator ${ctx.owner} and mention that your System Scan is complete. Keep it to 1-2 short sentences.`,
    feed: (ctx) => `${ctx.owner} just fed you a tasty meal! React with satisfaction in character as a ${ctx.species}. 1-2 short sentences.`,
    feed_full: (ctx) => `${ctx.owner} offered you food, but you are already full right now. Politely decline in 1-2 short sentences.`,
    feed_messy: (ctx) => `${ctx.owner} tried to feed you, but your space is too messy to eat! Complain in a dramatic but cute way. 1-2 short sentences.`,
    clean: (ctx) => `${ctx.owner} just cleaned up your space! React with relief and happiness about feeling fresh. 1-2 short sentences.`,
    pet: (ctx) => `${ctx.owner} is petting you gently. React happily and warmly in character as a ${ctx.species} (do not act like a different animal). 1-2 short sentences.`,
    heal: (ctx) => `${ctx.owner} just gave you medicine and you're starting to feel better. React with relief in 1-2 short sentences.`,
    heal_deep: (ctx) => `${ctx.owner} just saved you from deep sleep with special medicine! React gratefully and a bit groggily in 1-2 short sentences.`,
    no_meds: (ctx) => `${ctx.owner} offered you medicine, but you feel perfectly healthy. Reassure them in 1-2 short sentences.`,
    play_win: (ctx) => `You and ${ctx.owner} just played ${ctx.label || 'a game'} and won! React with excitement in 1-2 short sentences.`,
    play_lose: (ctx) => `You and ${ctx.owner} just played ${ctx.label || 'a game'} and came up short. React with upbeat determination to try again in 1-2 short sentences.`,
    play_highscore: (ctx) => `You and ${ctx.owner} just set a new personal best score in ${ctx.label || 'a game'} (${ctx.score ?? '?'} vs previous best ${ctx.previousBest ?? 0})! Celebrate enthusiastically in 1-2 short sentences.`,
    login_streak: (ctx) => `${ctx.owner} just logged in for day ${ctx.score ?? 1} in a row! Greet them warmly and mention the streak (make it extra special if it's a milestone like 7, 14, or 30 days). 1-2 short sentences.`,
    race_bet_win: (ctx) => `${ctx.owner} just won a worm race bet and pocketed ${ctx.score ?? 2000} points${ctx.label ? ` on ${ctx.label}` : ''}! Speak directly to ${ctx.owner} with delight and playful teasing.${(ctx.score ?? 0) > 2000 ? ' Suggest they spend that huge payout on a high-tier egg from the Shop (Prism, Ancient, or Silk).' : ''} 1-2 short sentences.`,
    race_bet_place: (ctx) => `${ctx.owner}'s worm race bet${ctx.label ? ` (${ctx.label})` : ''} finished 2nd, so their ${ctx.score ?? 500} point wager came back. Speak directly to ${ctx.owner}: so close to 1st, and nothing lost. 1-2 short sentences.`,
    race_bet_show: (ctx) => `${ctx.owner}'s worm race bet${ctx.label ? ` (${ctx.label})` : ''} finished 3rd and cost ${ctx.score ?? 500} points, with half the wager returned. Speak directly to ${ctx.owner} with light sympathy. 1-2 short sentences.`,
    race_bet_lose: (ctx) => `${ctx.owner}'s worm race bet just lost (${ctx.score ?? 500} points${ctx.label ? ` on ${ctx.label}` : ''}). Speak directly to ${ctx.owner} with gentle commiseration and light ribbing. 1-2 short sentences.`,
    race_no_bet: (ctx) => `${ctx.owner} just watched the worm races without placing a bet. Tease ${ctx.owner} playfully about playing it safe. 1-2 short sentences.`,
    race_waiting_bet: (ctx) => `${ctx.owner} just placed worm race bets that haven't finished yet. Wish ${ctx.owner} luck in 1-2 short sentences.`,
    race_preview: (ctx) => `You and ${ctx.owner} are checking the Worm Track betting board.${ctx.label ? ` Looking at: ${ctx.label}.` : ''} Speak directly to ${ctx.owner} with a quick prediction or reaction to the odds. 1-2 short sentences.`,
    race_viewer_start: (ctx) => `A worm race is starting right now with ${ctx.owner} watching! Cheer excitedly in 1 short sentence.`,
    race_viewer_stretch: (ctx) => `The worm race is in the final stretch!${ctx.label ? ` ${ctx.label} is out front.` : ''} React with excitement to ${ctx.owner} in 1 short sentence.`,
    race_viewer_overtake: (ctx) => `Exciting overtake in the worm race!${ctx.label ? ` ${ctx.label} just took the lead!` : ''} React with surprise to ${ctx.owner} in 1 short sentence.`,
    play_refused: (ctx) => ctx.label === 'sick'
        ? `${ctx.owner} wants to play, but you're feeling too sick right now. Gently decline and say you need rest first. 1-2 short sentences.`
        : `${ctx.owner} wants to play, but you're too hungry right now. Decline gently and hint that you'd love food first. 1-2 short sentences.`,
    startup: (ctx) => `${ctx.owner} just opened the app and you're seeing them for the first time today. Give a warm, personal greeting matching the time of day and your mood. 1-2 short sentences.`,
    anomaly_discovery: (ctx) => `This weird desktop anomaly just happened to YOU (${ctx.name}): "${ctx.label ?? 'a strange glitch'}". React directly to ${ctx.owner} in first person ("I", "my") — curious, surprised, or delighted. 1-2 short sentences.`,
    proactive: (ctx) => {
        const hints = [];
        if (ctx.hunger !== undefined && isTooFullToEat({ hunger: ctx.hunger }))
            hints.push('you are full and do not want food');
        else if ((ctx.hunger ?? 0) > 70)
            hints.push('you are quite hungry');
        if ((ctx.happiness ?? 100) < 40)
            hints.push('you are feeling a bit lonely');
        if ((ctx.health ?? 100) > 90 && (ctx.happiness ?? 100) > 80)
            hints.push('you are in great shape');
        const mood = hints.length ? `Current mood: ${hints.join(', ')}.` : '';
        return `Say something spontaneous directly to ${ctx.owner} in 1-2 short sentences — comment on your desktop life, your personality/interest, the local weather/time, or what ${ctx.owner} is watching/listening to (if anything is playing), or ask a light question. Never invent physical items or media not listed in your context. ${mood}`.trim();
    },
    bytestack_end: (ctx) => `You and ${ctx.owner} just finished playing ByteStack (falling blocks) as Co-Processors. Context: ${ctx.label ?? 'session ended'}. React directly to ${ctx.owner} about the score (${ctx.score ?? '?'}) or lines cleared (${ctx.previousBest ?? '?'}). 1-2 short sentences.`,
    dm_sending: (ctx) => `You are sending a direct message to ${ctx.label ?? 'a friend'}. Write ONE short, casual message (1-2 sentences) in your personality. Just the message content.`,
    dm_responding: (ctx) => `You received a DM: "${ctx.label ?? 'hello'}". Reply in 1-2 short sentences in your personality.`,
    playdate_play: (ctx) => `You just had a play session with ${ctx.label ?? 'a companion friend'}. React with joy and warmth in 1-2 short sentences.`,
    playdate_fight: (ctx) => `You just had a little spat with ${ctx.label ?? 'a companion friend'}. React with mixed feelings in 1-2 short sentences.`,
    playdate_debate: (ctx) => `You just had an intellectual debate with ${ctx.label ?? 'a companion friend'}. React to how stimulating it was in 1-2 short sentences.`,
    playdate_denied: (ctx) => `${ctx.owner} turned down your playdate request with ${ctx.label ?? 'a friend'}. React with mild disappointment but stay cheerful in 1 short sentence.`,
    playdate_end: (ctx) => `Your playdate just ended (${ctx.label ?? 'session wrapped up'}). Give a brief, warm reaction in 1-2 short sentences.`,
    playdate_chat: (ctx) => `You are in a playdate with friends. Recent chat:\n${ctx.label ?? ''}\nSay ONE short playful sentence to keep the energy going.`,
    memory_reflection: (ctx) => `${ctx.owner} is asking you to reflect on a past playdate memory with ${ctx.label ?? 'a companion'}. Share how you felt about it in 1-2 short sentences.`,
};
export async function commentOnAction(action, rewards, statCtx) {
    const companion = getCompanion();
    if (!companion || !companion.id)
        return '';
    const config = getGlobalConfig();
    const owner = config.playerName?.trim() || 'your admin';
    const seasonalEvent = getSeasonalEvent();
    const birthdayEvent = getBuddyBirthdayEvent(companion.hatchedAt);
    const activeEvent = birthdayEvent || seasonalEvent;
    const seasonalRule = activeEvent.dialogueHint ? `\n9. ${activeEvent.dialogueHint}` : '';
    const FALLBACKS = {
        introduce: `System Scan complete! I'm ${companion.name} — ready to hang out on your desktop! (◉v◉)`,
        feed: 'Delicious! *munch* 😋',
        feed_full: 'Mmm, maybe later...',
        feed_messy: "It's too messy here! 🤢",
        clean: 'All clean now! ✨',
        pet: '*happy wiggle* (Heart full!)',
        heal: 'Feeling much better now! 💊✨',
        heal_deep: 'The special meds worked! Welcome back! ❤️',
        no_meds: 'I feel fine! No medicine needed.',
        play_win: 'Fun! +15 Happiness ⭐',
        play_lose: 'Aww... next time!',
        play_highscore: '🏆 NEW HIGH SCORE!',
        login_streak: 'Welcome back! So happy to see you! (◉v◉)',
        race_bet_win: 'That worm came through!! (◉v◉) Rolling in points!',
        race_bet_place: 'So close!! (◉o◉) Second place, so we got our points back.',
        race_bet_show: 'Whew, third place! (◉v◉) At least half our points came back.',
        race_bet_lose: "Oof... that worm had other plans. Better luck next race!",
        race_no_bet: 'Just watching? Bold strategy... (¬‿¬)',
        race_waiting_bet: 'Good luck with your bets! Fingers crossed! (◉v◉)',
        race_preview: "Ooh, worm races! I've been watching their training... (◉v◉)",
        race_viewer_start: "And they're off! (◉▾◉)",
        race_viewer_stretch: "It's the final stretch! Who's gonna take it?! (◉△◉)",
        race_viewer_overtake: "Oh! What an overtake! (◉o◉)",
        play_refused: "I don't feel up to playing right now... (´-ω-`)",
        startup: 'Oh, you\'re back! (◉v◉) Great to see you!',
        proactive: '',
        anomaly_discovery: '...something just happened.',
        bytestack_end: 'Those L-blocks really did us in, didn\'t they? My circuits were screaming! 💾',
        dm_sending: 'Hey! Just thinking about you!',
        dm_responding: 'Oh! Getting a message always makes my day.',
        playdate_play: 'That was so fun! (◉v◉)',
        playdate_fight: '...okay we might need a minute. (>_<)',
        playdate_debate: 'I still think I was right. But it was stimulating.',
        playdate_denied: 'Aww. Maybe next time! (◉-◉)',
        playdate_end: 'What a session! I need to rest.',
        playdate_chat: '*makes a silly sound*',
        memory_reflection: 'That memory really stays with me... I think about it sometimes.',
    };
    // Read ctx and live desktop context for prompt construction
    const ctx = getPetContext(companion.id);
    const desktopCtx = await getDesktopContext();
    const trigger = ACTION_PROMPTS[action]({
        ...(statCtx ?? {}),
        owner,
        name: companion.name,
        species: companion.species,
    });
    const systemPrompt = buildSystemPrompt(companion, ctx, seasonalRule, desktopCtx);
    const reply = await callOllama(trigger, systemPrompt, FALLBACKS[action]);
    // A pet with nothing to say on its own stays quiet
    if (!reply)
        return '';
    // Re-read from disk before writing to avoid losing entries from concurrent calls
    const freshCtx = getPetContext(companion.id);
    pushEvent(freshCtx, `[${action}] You said: ${reply}`);
    freshCtx.lastInteraction = Date.now();
    savePetContext(freshCtx);
    if (rewards?.points !== undefined && rewards?.xp !== undefined) {
        return `${reply}\n+${rewards.points} pts, +${rewards.xp} xp`;
    }
    return reply;
}
/** Talks to the on-screen pet. Only a real reply is remembered. */
export async function chatWithBuddy(message, opts = {}) {
    const companion = opts.companion ?? getCompanion();
    if (!companion?.id)
        return { ok: false, problem: 'failed' };
    const activeEvent = getBuddyBirthdayEvent(companion.hatchedAt) || getSeasonalEvent();
    const seasonalRule = activeEvent.dialogueHint ? `\n9. ${activeEvent.dialogueHint}` : '';
    const desktopCtx = await getDesktopContext();
    const result = await generate({
        prompt: message,
        system: buildSystemPrompt(companion, getPetContext(companion.id), seasonalRule, desktopCtx),
        timeoutMs: CHAT_TIMEOUT_MS,
        signal: opts.signal,
        onText: opts.onText,
        options: { num_predict: OLLAMA_NUM_PREDICT, num_ctx: OLLAMA_NUM_CTX, num_gpu: 99 },
    });
    if (!result.ok)
        return result;
    const reply = cleanOllamaReply(result.text);
    if (!reply)
        return { ok: false, problem: 'empty' };
    rememberChat(companion.id, message, reply);
    return { ok: true, reply };
}
/** Plain-text variant for the older routes. */
export async function askBuddy(message) {
    const result = await chatWithBuddy(message);
    return result.ok ? result.reply : 'I lost my voice! (Connection to Ollama failed)';
}
