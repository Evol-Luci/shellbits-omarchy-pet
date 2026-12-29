/**
 * Important Memories — per-companion store for significant events.
 *
 * Format: pet-data/memories-<id>.json
 *
 * searchMemories() currently does string matching.  The function signature
 * is intentionally stable so a vector DB can replace the body later without
 * touching callers.
 */
import fs from 'fs';
import path from 'path';
import { getDataDir } from './paths.js';
import { writeFileAtomic } from './atomicWrite.js';
const MAX_MEMORIES = 50;
const MILESTONE_TYPES = ['milestone'];
function memoriesPath(companionId) {
    return path.join(getDataDir(), 'pet-data', `memories-${companionId}.json`);
}
export function getMemories(companionId) {
    try {
        const raw = fs.readFileSync(memoriesPath(companionId), 'utf8');
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    }
    catch {
        return [];
    }
}
export function saveMemory(companionId, memory) {
    const full = { ...memory, id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` };
    const existing = getMemories(companionId);
    const same = memory.dedupeKey && existing.find(m => m.dedupeKey === memory.dedupeKey);
    if (same)
        return same;
    const updated = [...existing, full];
    // Prune to MAX_MEMORIES — drop oldest non-milestone entries first
    if (updated.length > MAX_MEMORIES) {
        const milestones = updated.filter(m => MILESTONE_TYPES.includes(m.type));
        const nonMilestones = updated.filter(m => !MILESTONE_TYPES.includes(m.type));
        // Milestones are always kept, even when they fill the whole list. slice(-0) would keep everything.
        const room = Math.max(0, MAX_MEMORIES - milestones.length);
        const trimmed = room > 0 ? nonMilestones.slice(-room) : [];
        const final = [...milestones, ...trimmed].sort((a, b) => a.timestamp - b.timestamp);
        writeFileAtomic(memoriesPath(companionId), JSON.stringify(final, null, 2));
        return full;
    }
    writeFileAtomic(memoriesPath(companionId), JSON.stringify(updated, null, 2));
    return full;
}
/** Marks a memory as looked back on. Returns it, or null when gone or already done. */
export function markReflected(companionId, memoryId) {
    const all = getMemories(companionId);
    const memory = all.find(m => m.id === memoryId);
    if (!memory || memory.reflectedAt)
        return null;
    memory.reflectedAt = Date.now();
    writeFileAtomic(memoriesPath(companionId), JSON.stringify(all, null, 2));
    return memory;
}
export function getRecentMemories(companionId, n) {
    const all = getMemories(companionId);
    return all.slice(-n);
}
/**
 * Search memories by query string.
 * TODO: Replace body with vector DB similarity search when that system is implemented.
 * The function signature and return type must remain stable.
 */
export function searchMemories(companionId, query) {
    const all = getMemories(companionId);
    const q = query.toLowerCase();
    return all.filter(m => m.title.toLowerCase().includes(q) ||
        m.summary.toLowerCase().includes(q) ||
        (m.tags || []).some(t => t.toLowerCase().includes(q)) ||
        (m.participants || []).some(p => p.toLowerCase().includes(q)));
}
export function formatMemoriesForPrompt(companionId, maxEntries = 3) {
    const recent = getRecentMemories(companionId, maxEntries);
    if (recent.length === 0)
        return '';
    const lines = recent.map(m => {
        const date = new Date(m.timestamp).toISOString().slice(0, 10);
        const who = m.participants && m.participants.length > 0
            ? ` (with ${m.participants.join(', ')})`
            : '';
        return `- [${date}] ${m.title}${who}: ${m.summary}`;
    });
    return `\nIMPORTANT MEMORIES:\n${lines.join('\n')}`;
}
