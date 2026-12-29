import { execFile } from 'child_process';
import { qrRows } from '../utils/qr.js';
/** Where `tailscale serve` lets phones in. */
const TAILNET_PORT = 8440;
/** Only looks. ShellBits never changes Tailscale's settings: the player runs `serveCommand` once. */
export async function readTailnet(port) {
    const [status, serve] = await Promise.all([ask('status', '--json', '--peers=false'), ask('serve', 'status', '--json')]);
    const found = String(status?.Self?.DNSName ?? '').replace(/\.$/, '');
    const name = status?.BackendState === 'Running' && /^[a-z0-9.-]+\.ts\.net$/i.test(found) ? found : null;
    const proxy = name && serve?.Web?.[`${name}:${TAILNET_PORT}`]?.Handlers?.['/']?.Proxy;
    return { name, open: port !== null && typeof proxy === 'string' && /^http:\/\/(127\.0\.0\.1|localhost):(\d+)\/?$/.exec(proxy)?.[2] === String(port) };
}
export const serveCommand = (port) => `tailscale serve --bg --https=${TAILNET_PORT} ${port}`;
/** What the phone needs to find this computer, also as a picture to scan. */
export function invite(name, code) {
    if (!name)
        return { address: null, qr: null };
    const address = `${name}:${TAILNET_PORT}`;
    return { address, qr: qrRows(`shellbits://pair?${new URLSearchParams({ address, code })}`) };
}
function ask(...args) {
    return new Promise((resolve) => {
        execFile('tailscale', args, { timeout: 4000, maxBuffer: 1024 * 1024 }, (err, stdout) => {
            try {
                resolve(err ? null : JSON.parse(stdout));
            }
            catch {
                resolve(null);
            }
        });
    });
}
