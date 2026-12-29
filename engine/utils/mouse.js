// 1002 = presses, releases and movement with a button down. 1006 = positions as plain numbers, past column 223 too.
const ENABLE = '\x1b[?1002h\x1b[?1006h';
const DISABLE = '\x1b[?1006l\x1b[?1002l';
const BUTTONS = ['left', 'middle', 'right'];
/** Null for anything that is not a button: keys, the wheel, damaged reports. */
export function parseMouse(sequence) {
    const match = /^\x1b\[<(\d+);(\d+);(\d+)([Mm])$/.exec(sequence);
    if (!match)
        return null;
    const code = Number(match[1]);
    const button = BUTTONS[code & 3];
    // From 64 on it is the wheel or an extra button.
    if (code >= 64 || !button)
        return null;
    return { kind: match[4] === 'm' ? 'release' : code & 32 ? 'drag' : 'press', button, x: Number(match[2]) - 1, y: Number(match[3]) - 1 };
}
let users = 0;
let exitHookInstalled = false;
/** Turns mouse reports on until the returned function is called. Text can still be selected with Shift held. */
export function trackMouse(stdout) {
    if (!stdout.isTTY)
        return () => { };
    if (users++ === 0)
        stdout.write(ENABLE);
    if (!exitHookInstalled) {
        exitHookInstalled = true;
        // A shell that stays open must not be left printing mouse reports.
        process.on('exit', () => { if (users > 0)
            stdout.write(DISABLE); });
    }
    return () => { if (--users === 0)
        stdout.write(DISABLE); };
}
