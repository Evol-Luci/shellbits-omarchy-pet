/** The rules of BitCipher, its words, and which of them were used. */
import path from 'path';
import { writeFileAtomic } from '../../utils/atomicWrite.js';
import { readTextFile } from '../../utils/readTextFile.js';
import { getAppDir, getDataDir } from '../../utils/paths.js';
const WORDS_FILE = path.join(getAppDir(), 'bitcipher-words.json');
const LEGACY_WORDS_FILE = path.join(getAppDir(), 'wordle-words.json');
/** Words the model added. Kept with the save, because the app folder is replaced or checked by updates. */
const extraWordsFile = () => path.join(getDataDir(), 'bitcipher-extra-words.json');
const USED_FILE = path.join(getDataDir(), 'bitcipher-used.json');
const LEGACY_USED_FILE = path.join(getDataDir(), 'wordle-used.json');
export const MAX_GUESSES = 6;
export const WORD_LEN = 5;
export const KEYBOARD_ROWS = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];
const SPECIAL_VALID_WORDS = new Set([
    'adieu', 'angst', 'bayou', 'burqa', 'cinqs', 'crwth',
    'faqir', 'miaou', 'niqab', 'ouija', 'qanat', 'qophs',
    'queue', 'schwa', 'tranq',
]);
function loadShippedWords() {
    for (const file of [WORDS_FILE, LEGACY_WORDS_FILE]) {
        try {
            const parsed = JSON.parse(readTextFile(file));
            if (Array.isArray(parsed) && parsed.length > 0)
                return parsed;
        }
        catch { /* try next */ }
    }
    return [];
}
function loadExtraWords() {
    try {
        const parsed = JSON.parse(readTextFile(extraWordsFile()));
        return Array.isArray(parsed) ? parsed.filter(w => typeof w === 'string' && /^[a-z]{5}$/.test(w)) : [];
    }
    catch {
        return [];
    }
}
export function loadWords() {
    const shipped = loadShippedWords();
    const known = new Set(shipped.map(e => e.word));
    const extras = [...new Set(loadExtraWords())].filter(word => !known.has(word));
    return [...shipped, ...extras.map(word => ({ word, used: false }))];
}
export function loadUsed() {
    for (const file of [USED_FILE, LEGACY_USED_FILE]) {
        try {
            const parsed = JSON.parse(readTextFile(file));
            if (Array.isArray(parsed))
                return parsed;
        }
        catch { /* try next */ }
    }
    return [];
}
export function saveUsed(used) {
    try {
        writeFileAtomic(USED_FILE, JSON.stringify(used, null, 2));
    }
    catch { /* ignore */ }
}
export function saveExtraWords(words) {
    const all = [...new Set([...loadExtraWords(), ...words])];
    try {
        writeFileAtomic(extraWordsFile(), JSON.stringify(all, null, 2));
    }
    catch { /* ignore */ }
}
export function pickWord(entries, used) {
    const available = entries.filter(e => !used.includes(e.word) && e.word.length === WORD_LEN);
    if (available.length === 0)
        return null;
    return available[Math.floor(Math.random() * available.length)].word;
}
export function evaluateGuess(guess, answer) {
    const result = Array(WORD_LEN).fill('absent');
    const answerArr = answer.split('');
    const remaining = [...answerArr];
    // First pass: exact positions
    for (let i = 0; i < WORD_LEN; i++) {
        if (guess[i] === answer[i]) {
            result[i] = 'correct';
            remaining[i] = null;
        }
    }
    // Second pass: present in another position
    for (let i = 0; i < WORD_LEN; i++) {
        if (result[i] === 'correct')
            continue;
        const idx = remaining.indexOf(guess[i]);
        if (idx !== -1) {
            result[i] = 'present';
            remaining[idx] = null;
        }
    }
    return result;
}
export function isValidCipherGuess(word, knownWords) {
    const w = word.toLowerCase();
    if (!/^[a-z]{5}$/.test(w))
        return false;
    if (knownWords?.has(w) || SPECIAL_VALID_WORDS.has(w))
        return true;
    if (!/[aeiouy]/.test(w))
        return false;
    if (/(.)\1\1/.test(w))
        return false;
    if (/[^aeiouy]{4}/.test(w))
        return false;
    if (/[aeiou]{4}/.test(w))
        return false;
    if (/q(?!u)/.test(w))
        return false;
    return true;
}
const STATE_RANK = {
    empty: 0,
    absent: 1,
    present: 2,
    correct: 3,
};
export function computeLetterStates(guesses) {
    const map = {};
    for (const g of guesses) {
        for (let i = 0; i < g.letters.length; i++) {
            const ch = g.letters[i].toUpperCase();
            const next = g.states[i];
            const prev = map[ch] ?? 'empty';
            if (STATE_RANK[next] > STATE_RANK[prev]) {
                map[ch] = next;
            }
        }
    }
    return map;
}
export function startSolveTimer(t, now) {
    return t.startedAt === null ? { startedAt: now, stoppedAt: null } : t;
}
export function stopSolveTimer(t, now) {
    return t.startedAt !== null && t.stoppedAt === null ? { ...t, stoppedAt: now } : t;
}
export function solveTimerElapsed(t, now) {
    if (t.startedAt === null)
        return 0;
    return Math.max(0, (t.stoppedAt ?? now) - t.startedAt);
}
