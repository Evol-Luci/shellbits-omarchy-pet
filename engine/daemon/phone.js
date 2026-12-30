import http from 'http';
import path from 'path';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { chatWithBuddy, sayInCharacter } from '../ai/ollama.js';
import { getAllCompanions, getCompanion } from '../buddy/roster.js';
import { processChatReward } from '../buddy/rewards.js';
import { addFact, factFromMessage } from '../utils/chat-log.js';
import { isPlainObject } from '../utils/configMerge.js';
import { isBlocked, readStore, writeStore } from '../utils/jsonStore.js';
import { getDataDir } from '../utils/paths.js';
import { getPetContext } from '../utils/pet-context.js';
import { forgetPhone, saveForPhone, syncPhone } from './phoneSync.js';
import { PHONE_PROTOCOL } from '../phone/protocol.js';
/**
 * The phone door: a second port, also on 127.0.0.1 only, that `tailscale serve`
 * can pass a phone's requests to. It is closed until a phone is paired, knows
 * six routes, and every phone has a key of its own. The panel's port and its
 * key are never involved.
 */
const DEFAULT_PORT = 40441;
const PAIRING_MS = 10 * 60_000;
const MAX_WRONG_CODES = 5;
const MAX_PHONES = 5;
const MAX_BODY_BYTES = 4096;
/** Two saves. A large one is about 200 KB. */
const MAX_SYNC_BYTES = 4 * 1024 * 1024;
const MAX_MESSAGE_CHARS = 500;
/** For a line in a playdate: who the pet is, and the last few lines of the others. */
const MAX_LINE_BYTES = 16_384;
/** Chats the phone gets to show. */
const RECENT_CHATS = 20;
/** No letters or digits that look alike. */
const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const phonesFile = () => path.join(getDataDir(), 'phones.json');
const hash = (text) => createHash('sha256').update(text).digest('hex');
const sameHash = (a, b) => timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
function readPhones() {
    const saved = readStore(phonesFile(), 65_536);
    const phones = isPlainObject(saved) && Array.isArray(saved.phones) ? saved.phones : [];
    return phones.filter((p) => isPlainObject(p) && typeof p.id === 'string' && typeof p.name === 'string'
        && /^[0-9a-f]{64}$/.test(p.keyHash) && Number.isFinite(p.pairedAt));
}
function doorPort() {
    const raw = process.env.SHELLBITS_PHONE_PORT;
    const port = Number(raw);
    return raw && Number.isInteger(port) && port >= 0 && port <= 65535 ? port : DEFAULT_PORT;
}
export function createPhoneDoor(events) {
    let server = null;
    let opening = null;
    let pairing = null;
    let pairingTimer = null;
    let stopped = false;
    const syncing = new Set();
    /** Phones waiting for an answer: one question at a time each. */
    const talking = new Set();
    const port = () => {
        const address = server?.listening ? server.address() : null;
        return address && typeof address === 'object' ? address.port : null;
    };
    function open() {
        if (stopped)
            return Promise.resolve(false);
        if (server?.listening)
            return Promise.resolve(true);
        opening ??= new Promise((resolve) => {
            const next = http.createServer((req, res) => {
                answer(req, res).catch((err) => {
                    console.error('[Phone] Request failed:', err);
                    if (res.headersSent)
                        res.end();
                    else
                        send(res, 500, { ok: false, error: 'failed' });
                });
            });
            next.headersTimeout = 10_000;
            next.requestTimeout = 15_000;
            next.maxConnections = 20;
            next.once('listening', () => { server = next; opening = null; resolve(true); });
            next.on('error', (err) => {
                console.error('[Phone] The phone port has a problem:', err);
                if (!next.listening) {
                    opening = null;
                    resolve(false);
                }
            });
            next.listen(doorPort(), '127.0.0.1');
        });
        return opening;
    }
    function close() {
        const old = server;
        server = null;
        old?.close();
        // An answer on its way is still delivered
        old?.closeIdleConnections();
    }
    function endPairing() {
        pairing = null;
        if (pairingTimer)
            clearTimeout(pairingTimer);
        pairingTimer = null;
        if (readPhones().length === 0)
            close();
    }
    async function answer(req, res) {
        // The app never sends these; a web page always does.
        if (req.headers.origin !== undefined || (req.headers['sec-fetch-site'] ?? 'none') !== 'none') {
            return refuse(res, 403, 'forbidden');
        }
        const route = `${req.method} ${(req.url ?? '').split('?')[0]}`;
        if (route === 'POST /phone/v1/pair')
            return pair(req, res);
        const phone = whoIs(req);
        if (!phone)
            return refuse(res, 401, 'not-paired');
        const chatsOf = /^GET \/phone\/v1\/chats\/([\w-]+)$/.exec(route)?.[1];
        if (chatsOf)
            return sendChats(res, chatsOf);
        if (route === 'GET /phone/v1/save')
            return sendOutcome(res, saveForPhone());
        if (route === 'POST /phone/v1/sync')
            return sync(req, res, phone);
        if (route === 'POST /phone/v1/talk')
            return talk(req, res, phone);
        if (route === 'POST /phone/v1/say')
            return say(req, res, phone);
        return refuse(res, 404, 'not-found');
    }
    function whoIs(req) {
        const key = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.authorization ?? '')?.[1];
        if (!key)
            return undefined;
        const shown = hash(key);
        return readPhones().find((p) => sameHash(p.keyHash, shown));
    }
    async function pair(req, res) {
        const body = await readBody(req, res);
        if (!body)
            return;
        if (!pairing || Date.now() > pairing.expiresAt)
            return refuse(res, 403, 'no-pairing');
        const code = typeof body.code === 'string' ? body.code.toUpperCase().replace(/[\s-]/g, '') : '';
        if (!sameHash(hash(code), pairing.codeHash)) {
            pairing.wrong += 1;
            refuse(res, 403, 'wrong-code');
            if (pairing.wrong >= MAX_WRONG_CODES)
                endPairing();
            return;
        }
        const phones = readPhones();
        if (phones.length >= MAX_PHONES)
            return refuse(res, 409, 'too-many-phones');
        const key = randomBytes(32).toString('hex');
        const name = (typeof body.name === 'string' ? body.name : '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 40) || 'Android phone';
        const phone = { id: `ph_${randomBytes(6).toString('hex')}`, name, keyHash: hash(key), pairedAt: Date.now() };
        if (isBlocked(phonesFile()) || !writeStore(phonesFile(), { phones: [...phones, phone] }, 2))
            return refuse(res, 500, 'failed');
        endPairing();
        send(res, 200, { ok: true, protocol: PHONE_PROTOCOL, key });
    }
    function sendChats(res, petId) {
        const pet = getAllCompanions().find((c) => c.id === petId);
        if (!pet)
            return refuse(res, 404, 'no-pet');
        send(res, 200, { ok: true, chats: (getPetContext(petId).chats ?? []).slice(-RECENT_CHATS) });
    }
    async function sync(req, res, phone) {
        if (syncing.has(phone.id))
            return refuse(res, 429, 'busy');
        syncing.add(phone.id);
        try {
            const body = await readBody(req, res, MAX_SYNC_BYTES);
            if (!body)
                return;
            // Removed while the upload was on its way
            if (!whoIs(req))
                return refuse(res, 401, 'not-paired');
            sendOutcome(res, syncPhone(phone.id, body));
        }
        finally {
            syncing.delete(phone.id);
        }
    }
    function sendOutcome(res, outcome) {
        if ('error' in outcome)
            return refuse(res, { 'bad-save': 400, 'other-save': 409, 'other-version': 409, failed: 500 }[outcome.error], outcome.error);
        if (outcome.milestone)
            events.onMilestone(outcome.milestone);
        events.onSync();
        send(res, 200, outcome.answer);
    }
    async function talk(req, res, phone) {
        if (talking.has(phone.id))
            return refuse(res, 429, 'busy');
        talking.add(phone.id);
        try {
            const body = await readBody(req, res);
            if (!body)
                return;
            const message = typeof body.message === 'string' ? body.message.trim() : '';
            if (!message || message.length > MAX_MESSAGE_CHARS)
                return refuse(res, 400, 'bad-message');
            const pet = getAllCompanions().find((c) => c.id === body.petId);
            if (!pet)
                return refuse(res, 404, 'no-pet');
            const fact = factFromMessage(message);
            if (fact)
                addFact(fact);
            const cancel = new AbortController();
            res.on('close', () => { if (!res.writableEnded)
                cancel.abort(); });
            const result = await chatWithBuddy(message, { companion: pet, signal: cancel.signal });
            if (!result.ok)
                return send(res, 200, { ok: false, error: 'model', problem: result.problem });
            // Points go to the pet on the PC's screen, so only that one is paid
            const rewards = getCompanion()?.id === pet.id ? processChatReward() : undefined;
            if (rewards?.milestone)
                events.onMilestone(rewards.milestone);
            events.onChat();
            send(res, 200, { ok: true, reply: result.reply });
        }
        finally {
            talking.delete(phone.id);
        }
    }
    /** One line for a pet on a playdate on the phone. Nothing here remembers it. */
    async function say(req, res, phone) {
        if (talking.has(phone.id))
            return refuse(res, 429, 'busy');
        talking.add(phone.id);
        try {
            const body = await readBody(req, res, MAX_LINE_BYTES);
            if (!body)
                return;
            const { prompt, system } = body;
            if (typeof prompt !== 'string' || typeof system !== 'string' || !prompt.trim())
                return refuse(res, 400, 'bad-message');
            send(res, 200, { ok: true, text: await sayInCharacter(prompt, system, 50) });
        }
        finally {
            talking.delete(phone.id);
        }
    }
    return {
        port,
        openIfPaired: async () => readPhones().length > 0 && open(),
        /** A new code replaces the last one. Null when the port cannot be opened. */
        async startPairing() {
            if (!await open())
                return null;
            const code = Array.from({ length: 8 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('');
            const expiresAt = Date.now() + PAIRING_MS;
            if (pairingTimer)
                clearTimeout(pairingTimer);
            pairing = { codeHash: hash(code), expiresAt, wrong: 0 };
            pairingTimer = setTimeout(endPairing, PAIRING_MS);
            pairingTimer.unref();
            return { code: `${code.slice(0, 4)}-${code.slice(4)}`, expiresAt, port: port() };
        },
        /** Whether a code still waits for a phone. */
        waiting: () => pairing !== null && Date.now() < pairing.expiresAt,
        list: () => readPhones().map(({ id, name, pairedAt }) => ({ id, name, pairedAt })),
        remove(id) {
            const phones = readPhones();
            const left = phones.filter((p) => p.id !== id);
            if (left.length === phones.length || !writeStore(phonesFile(), { phones: left }, 2))
                return false;
            forgetPhone(id);
            if (left.length === 0 && !pairing)
                close();
            return true;
        },
        stop() {
            stopped = true;
            if (pairingTimer)
                clearTimeout(pairingTimer);
            close();
        },
    };
}
function send(res, status, body) {
    if (res.writableEnded || res.destroyed)
        return;
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
}
function refuse(res, status, error) {
    if (!res.headersSent)
        res.setHeader('Connection', 'close');
    send(res, status, { ok: false, error });
}
async function readBody(req, res, limit = MAX_BODY_BYTES) {
    if (!/^application\/json\b/i.test(String(req.headers['content-type'] ?? ''))) {
        refuse(res, 415, 'json-only');
        return null;
    }
    const chunks = [];
    let size = 0;
    try {
        for await (const chunk of req.iterator({ destroyOnReturn: false })) {
            size += chunk.length;
            if (size > limit) {
                refuse(res, 413, 'too-long');
                return null;
            }
            chunks.push(chunk);
        }
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (isPlainObject(body))
            return body;
    }
    catch { /* cut off, or not JSON */ }
    refuse(res, 400, 'bad-json');
    return null;
}
