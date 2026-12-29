/** Everything that talks to the local Ollama server, with failures the UI can explain. */
import { getGlobalConfig } from '../utils/config.js';
import { limitedChunks, readLimited } from '../utils/readLimited.js';
const DEFAULT_OLLAMA_API = 'http://localhost:11434/api/generate';
export const DEFAULT_MODEL = 'llama3.2:3b';
/** Far more than any answer or model list needs; a bigger one is cut off, not kept in memory. */
export const MAX_REPLY_BYTES = 1024 * 1024;
export const MAX_MODEL_LIST_BYTES = 1024 * 1024;
export function getOllamaApiUrl() {
    return process.env.SHELLBITS_OLLAMA_URL || DEFAULT_OLLAMA_API;
}
export const currentModel = () => getGlobalConfig().ollamaModel || DEFAULT_MODEL;
let statusListener = null;
/** Every request reports whether the model answered, so the status shown is never stale. */
export function onOllamaStatus(listener) {
    statusListener = listener;
}
const report = (result) => {
    // An empty reply or a cancel says nothing about the server
    if (result.ok)
        statusListener?.(null);
    else if (result.problem !== 'cancelled' && result.problem !== 'empty')
        statusListener?.(result.problem);
    return result;
};
async function readReply(response, onText) {
    let text = '';
    let failed = false;
    const take = (line) => {
        if (!line.trim())
            return;
        const part = JSON.parse(line);
        if (part.error)
            failed = true;
        if (typeof part.response === 'string' && part.response) {
            text += part.response;
            onText?.(text);
        }
    };
    let buffer = '';
    const decoder = new TextDecoder();
    for await (const chunk of limitedChunks(response, MAX_REPLY_BYTES)) {
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';
        lines.forEach(take);
    }
    take(buffer);
    if (failed)
        throw new Error('Ollama reported an error');
    return text.trim();
}
export async function generate(req) {
    const timeout = AbortSignal.timeout(req.timeoutMs);
    const signal = req.signal ? AbortSignal.any([timeout, req.signal]) : timeout;
    try {
        const response = await fetch(getOllamaApiUrl(), {
            method: 'POST',
            signal,
            redirect: 'error', // chats go to the address that was set, nowhere else
            body: JSON.stringify({
                model: currentModel(),
                prompt: req.prompt,
                ...(req.system ? { system: req.system } : {}),
                stream: Boolean(req.onText),
                keep_alive: -1,
                ...(req.options ? { options: req.options } : {}),
            }),
        });
        if (!response.ok) {
            await response.body?.cancel().catch(() => { });
            return report({ ok: false, problem: response.status === 404 ? 'model-missing' : 'failed' });
        }
        const text = await readReply(response, req.onText);
        return report(text || !req.prompt ? { ok: true, text } : { ok: false, problem: 'empty' });
    }
    catch (err) {
        if (req.signal?.aborted)
            return report({ ok: false, problem: 'cancelled' });
        if (timeout.aborted)
            return report({ ok: false, problem: 'timeout' });
        // fetch() wraps connection errors in a TypeError with the system error as its cause
        const offline = err instanceof TypeError && Boolean(err.cause);
        return report({ ok: false, problem: offline ? 'offline' : 'failed' });
    }
}
/** Names of the models installed on this computer, or null when Ollama can't be reached. */
export async function listModels() {
    try {
        const url = new URL('/api/tags', getOllamaApiUrl());
        const response = await fetch(url, { signal: AbortSignal.timeout(3000), redirect: 'error' });
        if (!response.ok) {
            await response.body?.cancel().catch(() => { });
            return null;
        }
        const data = JSON.parse(await readLimited(response, MAX_MODEL_LIST_BYTES));
        return (data.models ?? []).map((m) => String(m.name ?? '').slice(0, 200)).filter(Boolean).slice(0, 40);
    }
    catch {
        return null;
    }
}
