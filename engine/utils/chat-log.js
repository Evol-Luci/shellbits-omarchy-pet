import { getGlobalConfig, saveGlobalConfig } from './config.js';
import { MAX_CHAT_CHARS, MAX_CHATS, MAX_EVENTS, dropDamagedContexts, getPetContext, savePetContext } from './pet-context.js';
export const MAX_FACTS = 12;
const MAX_FACT_CHARS = 120;
export function pushEvent(ctx, ...lines) {
    const times = [...(ctx.memoryAt ?? [])];
    // Lines written before times were kept have none
    while (times.length < ctx.memory.length)
        times.unshift(0);
    ctx.memory = [...ctx.memory, ...lines].slice(-MAX_EVENTS);
    ctx.memoryAt = [...times, ...lines.map(() => Date.now())].slice(-ctx.memory.length);
}
export function rememberChat(petId, user, reply) {
    // Read again right before writing: a care action may have saved meanwhile
    const ctx = getPetContext(petId);
    ctx.chats = [...(ctx.chats ?? []), { t: Date.now(), user: user.slice(0, MAX_CHAT_CHARS), reply: reply.slice(0, MAX_CHAT_CHARS) }].slice(-MAX_CHATS);
    ctx.lastInteraction = Date.now();
    savePetContext(ctx);
}
/** False when they could not be removed. */
export function forgetChats(petId) {
    const ctx = getPetContext(petId);
    ctx.chats = [];
    if (!savePetContext(ctx))
        return false;
    dropDamagedContexts(petId);
    return true;
}
/** Chats and events in the order they happened, newest last. */
export function buildChatLog(ctx, limit = 40) {
    const times = ctx.memoryAt ?? [];
    const missing = ctx.memory.length - times.length;
    const events = ctx.memory.map((line, i) => ({ kind: 'event', t: times[i - missing] ?? 0, line }));
    const chats = (ctx.chats ?? []).map((c) => ({ kind: 'chat', ...c }));
    // Array sort is stable, so undated entries keep their own order at the top
    return [...events, ...chats].sort((a, b) => a.t - b.t).slice(-limit);
}
export const getFacts = () => getGlobalConfig().playerFacts ?? [];
/** Adds something every ShellBit should know about the player. */
export function addFact(raw) {
    const fact = raw.replace(/\s+/g, ' ').trim().slice(0, MAX_FACT_CHARS);
    const facts = getFacts();
    if (!fact || facts.length >= MAX_FACTS || facts.some((f) => f.toLowerCase() === fact.toLowerCase()))
        return false;
    const cfg = getGlobalConfig();
    cfg.playerFacts = [...facts, fact];
    saveGlobalConfig(cfg);
    return true;
}
export function removeFact(fact) {
    const cfg = getGlobalConfig();
    const next = getFacts().filter((f) => f !== fact);
    if (next.length === getFacts().length)
        return false;
    cfg.playerFacts = next;
    saveGlobalConfig(cfg);
    return true;
}
/** "Remember that I like tea" gives "I like tea"; anything else gives "". */
export function factFromMessage(message) {
    const match = /^(?:please\s+)?remember(?:\s+that\b|\s*:)?\s+(.{3,})$/i.exec(message.trim());
    // "Remember when we…" and "Remember me?" are conversation, not a note
    if (!match || message.trim().endsWith('?') || /^(when|how|the time|me\b)/i.test(match[1]))
        return '';
    return match[1].trim();
}
