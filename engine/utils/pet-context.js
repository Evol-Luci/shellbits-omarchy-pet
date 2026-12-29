import fs from 'fs';
import path from 'path';
import { getDataDir } from './paths.js';
import { isPlainObject } from './configMerge.js';
import { readStore, writeStore } from './jsonStore.js';
function dataDir() { return path.join(getDataDir(), 'pet-data'); }
function defaultContext(id) {
    return {
        id,
        memory: [],
        lastInteraction: 0,
        lastFed: 0,
        lastCleaned: 0,
        lastPlayed: 0,
        lastHealed: 0,
        lastPetted: 0,
    };
}
/** Chats used to sit in `memory` as "User: … | You: …"; give them their own list. */
/** Longest chat message and event kept. Answers are a sentence or two. */
export const MAX_CHAT_CHARS = 1500;
export const MAX_CHATS = 200;
export const MAX_EVENTS = 20;
const MAX_EVENT_CHARS = 500;
/** Old saves kept chats among the events, so look a little further back for those. */
const MAX_OLD_LINES = 1000;
const text = (value, max) => (typeof value === 'string' ? value.slice(0, max) : '');
const time = (value) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
/** What the file says, with anything damaged left out, so it can never stop the daemon. */
function repair(id, saved) {
    const ctx = { ...defaultContext(id), ...saved, id };
    for (const key of ['lastInteraction', 'lastFed', 'lastCleaned', 'lastPlayed', 'lastHealed', 'lastPetted'])
        ctx[key] = time(saved[key]);
    ctx.memory = Array.isArray(saved.memory) ? saved.memory.slice(-MAX_OLD_LINES).filter((line) => typeof line === 'string') : [];
    if (Array.isArray(saved.memoryAt))
        ctx.memoryAt = saved.memoryAt.slice(-MAX_EVENTS).map(time);
    else
        delete ctx.memoryAt;
    if (saved.lastChatReward !== undefined)
        ctx.lastChatReward = time(saved.lastChatReward);
    if (Array.isArray(saved.chats))
        ctx.chats = saved.chats.slice(-MAX_CHATS).filter((c) => c && typeof c === 'object');
    else
        delete ctx.chats;
    splitChats(ctx);
    ctx.memory = ctx.memory.slice(-MAX_EVENTS).map((line) => text(line, MAX_EVENT_CHARS));
    if (ctx.memoryAt)
        ctx.memoryAt = ctx.memory.length ? ctx.memoryAt.slice(-ctx.memory.length) : [];
    ctx.chats = ctx.chats.slice(-MAX_CHATS).map((c) => ({ t: time(c.t), user: text(c.user, MAX_CHAT_CHARS), reply: text(c.reply, MAX_CHAT_CHARS) }));
    return ctx;
}
function splitChats(ctx) {
    if (ctx.chats)
        return ctx;
    const isChat = (line) => /^User: .* \| You: /s.test(line);
    ctx.chats = ctx.memory.filter(isChat).map((line) => {
        const at = line.indexOf(' | You: ');
        return { t: 0, user: line.slice(6, at), reply: line.slice(at + 8) };
    });
    ctx.memory = ctx.memory.filter((line) => !isChat(line));
    return ctx;
}
export function getPetContext(id) {
    const filePath = path.join(dataDir(), `context-${id}.json`);
    try {
        const parsed = readStore(filePath);
        return repair(id, isPlainObject(parsed) ? parsed : {});
    }
    catch {
        return defaultContext(id);
    }
}
/** Removes the damaged copies of a pet's file, which hold chats too. */
export function dropDamagedContexts(id) {
    const start = `context-${id}.damaged-`;
    let names;
    try {
        names = fs.readdirSync(dataDir());
    }
    catch {
        return;
    }
    for (const name of names)
        if (name.startsWith(start))
            fs.rmSync(path.join(dataDir(), name), { force: true });
}
/** False when the file was left alone because it cannot be read. */
export function savePetContext(context) {
    const filePath = path.join(dataDir(), `context-${context.id}.json`);
    return writeStore(filePath, context, 2);
}
// Remove context files for IDs no longer in the active roster.
// No-op in the current system (companions are never deleted, only deep-sleep).
// Kept for future "release companion" feature.
export function prunePetContexts(activeIds) {
    try {
        const files = fs.readdirSync(dataDir());
        for (const file of files) {
            if (!file.startsWith('context-'))
                continue;
            const id = file.replace(/^context-/, '').replace(/\.json$/, '');
            if (!activeIds.includes(id)) {
                fs.unlinkSync(path.join(dataDir(), file));
            }
        }
    }
    catch { /* dataDir() may not exist yet — that's fine */ }
}
