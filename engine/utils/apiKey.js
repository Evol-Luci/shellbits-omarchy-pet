import fs from 'fs';
import http from 'http';
import path from 'path';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { getDataDir } from './paths.js';
import { writeFileAtomic } from './atomicWrite.js';
/**
 * The key ShellBits' own parts show the daemon. It is kept as a ready-made
 * header line in a file only the owner can read, so curl can take it from there
 * and it never shows up in a list of running programs.
 */
export const API_KEY_HEADER = 'X-ShellBits-Key';
const KEY_LINE = /^X-ShellBits-Key: ([0-9a-f]{64})\n$/;
/** The panel's limit for a whole state is half of this. */
const MAX_ANSWER_CHARS = 1024 * 1024;
const CHALLENGE = /^[0-9a-f]{32,64}$/;
export const apiKeyFile = () => path.join(getDataDir(), 'api-key.header');
/** The stored key, or null when there is none or others could have read or written it. */
export function readApiKey() {
    let fd;
    try {
        fd = fs.openSync(apiKeyFile(), fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    }
    catch {
        return null;
    }
    try {
        const stat = fs.fstatSync(fd);
        if (!stat.isFile() || stat.mode & 0o077 || stat.uid !== process.getuid?.() || stat.size > 200)
            return null;
        return KEY_LINE.exec(fs.readFileSync(fd, 'utf8'))?.[1] ?? null;
    }
    catch {
        return null;
    }
    finally {
        fs.closeSync(fd);
    }
}
/** For the daemon that owns the port: the stored key, or a new one. */
export function ensureApiKey() {
    const stored = readApiKey();
    if (stored)
        return stored;
    const key = randomBytes(32).toString('hex');
    writeFileAtomic(apiKeyFile(), `${API_KEY_HEADER}: ${key}\n`);
    return key;
}
export function isApiKey(shown, key) {
    if (!key || typeof shown !== 'string')
        return false;
    const a = Buffer.from(shown);
    const b = Buffer.from(key);
    return a.length === b.length && timingSafeEqual(a, b);
}
/**
 * Shows that the daemon knows the key without sending it. Clients ask for this
 * first, so a stranger that took the port gets neither the key nor a message.
 */
export function proveKey(challenge, key) {
    if (!key || !challenge || !CHALLENGE.test(challenge))
        return undefined;
    return createHmac('sha256', key).update(challenge).digest('hex');
}
/** POST to the daemon from another ShellBits program. False when it isn't running or isn't ours. */
export async function postToDaemon(port, apiPath, body, timeoutMs = 1000) {
    return (await askDaemon(port, apiPath, body, timeoutMs))?.ok ?? false;
}
/** Like postToDaemon, with the answer. Null when there is no daemon of ours to ask. */
export async function askDaemon(port, apiPath, body, timeoutMs = 1000) {
    const key = readApiKey();
    if (!key || !/^\d{1,5}$/.test(String(port)) || Number(port) < 1 || Number(port) > 65535)
        return null;
    const challenge = randomBytes(16).toString('hex');
    const deadline = AbortSignal.timeout(timeoutMs);
    const hello = await ask({ port, path: `/healthz?challenge=${challenge}`, signal: deadline });
    const { proof } = JSON.parse(hello.text);
    if (!isApiKey(proof, proveKey(challenge, key)))
        return null;
    const headers = { 'Content-Type': 'application/json', [API_KEY_HEADER]: key };
    return ask({ port, path: apiPath, method: 'POST', headers, signal: deadline }, JSON.stringify(body));
}
/** Node's own http with its own agent: unlike fetch it never goes through a proxy, which would see the key. */
function ask(options, body = '') {
    return new Promise((resolve, reject) => {
        const req = http.request({ host: '127.0.0.1', agent: new http.Agent(), ...options }, (res) => {
            let text = '';
            res.setEncoding('utf8');
            res.on('data', (part) => {
                text += part;
                if (text.length > MAX_ANSWER_CHARS)
                    req.destroy(new Error('The answer is too long'));
            });
            res.on('end', () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, text }));
            res.on('error', reject);
        });
        req.on('error', reject);
        req.end(body);
    });
}
