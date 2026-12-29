import fs from 'fs';
import path from 'path';
import { getDataDir } from './paths.js';
import { writeFileAtomic } from './atomicWrite.js';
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
        const data = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(data);
        // Merge with defaults so new fields added later don't break old files
        return splitChats({ ...defaultContext(id), ...parsed });
    }
    catch {
        return defaultContext(id);
    }
}
export function savePetContext(context) {
    const filePath = path.join(dataDir(), `context-${context.id}.json`);
    writeFileAtomic(filePath, JSON.stringify(context, null, 2));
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
