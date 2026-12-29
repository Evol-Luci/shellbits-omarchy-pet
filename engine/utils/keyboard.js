// Kitty keyboard protocol flags:
// 1 = Disambiguate escape codes
// 2 = Report event types (press=1, repeat=2, release=3)
// 8 = Report all keys as escape codes (ensures release events for letters & Shift)
// 16 = Report associated text (preserves shifted/localized chars like ?, !, A)
const KITTY_ENABLE_SEQ = '\x1b[>27u\x1b[?u\x1b[?1004h';
const KITTY_DISABLE_SEQ = '\x1b[?1004l\x1b[<u';
// Kitty PUA functional key codepoints (modifier-only & numpad & navigation)
const KITTY_SHIFT_CODES = new Set([57441, 57447]);
const KITTY_CTRL_CODES = new Set([57442, 57448]);
const KITTY_ALT_CODES = new Set([57443, 57449]);
const KITTY_SUPER_CODES = new Set([57444, 57450, 57445, 57451, 57446, 57452]);
const KITTY_LOCK_CODES = new Set([57358, 57359, 57360]); // Caps/Scroll/Num lock
const KITTY_MODIFIER_CODES = new Set([
    ...KITTY_SHIFT_CODES,
    ...KITTY_CTRL_CODES,
    ...KITTY_ALT_CODES,
    ...KITTY_SUPER_CODES,
    ...KITTY_LOCK_CODES,
]);
let enhancedKeyboardEnabled = false;
let kittyReleaseSupported = false;
let exitHookInstalled = false;
export function isKittyReleaseSupported() {
    return kittyReleaseSupported;
}
export function setKittyReleaseSupported(supported) {
    kittyReleaseSupported = supported;
}
export function enableEnhancedKeyboard(stdout = process.stdout, stdin = process.stdin) {
    if (enhancedKeyboardEnabled)
        return true;
    if (!stdout?.isTTY || !stdin?.isTTY)
        return false;
    try {
        // Enter raw mode before querying: otherwise the terminal's replies
        // (CSI ?27u flags, CSI O focus) are echoed as "^[[?27u^[[O" over the
        // first row of the UI before Ink takes over stdin.
        if (typeof stdin.setRawMode === 'function' && !stdin.isRaw)
            stdin.setRawMode(true);
        stdout.write(KITTY_ENABLE_SEQ);
        enhancedKeyboardEnabled = true;
        if (!exitHookInstalled) {
            exitHookInstalled = true;
            process.on('exit', () => {
                disableEnhancedKeyboard(stdout);
            });
        }
        return true;
    }
    catch {
        return false;
    }
}
export function disableEnhancedKeyboard(stdout = process.stdout) {
    if (!enhancedKeyboardEnabled)
        return;
    enhancedKeyboardEnabled = false;
    try {
        if (stdout?.isTTY) {
            stdout.write(KITTY_DISABLE_SEQ);
        }
    }
    catch {
        // Ignore errors during teardown
    }
}
function makeEmptyKey() {
    return {
        upArrow: false,
        downArrow: false,
        leftArrow: false,
        rightArrow: false,
        pageDown: false,
        pageUp: false,
        return: false,
        escape: false,
        ctrl: false,
        shift: false,
        tab: false,
        backspace: false,
        delete: false,
        meta: false,
        home: false,
        end: false,
        eventType: 'press',
        isRepeat: false,
        isRelease: false,
        isModifierOnly: false,
        keyId: '',
    };
}
function applyKittyModifiers(key, modParam) {
    const bits = Math.max(0, (modParam || 1) - 1);
    key.shift = Boolean(bits & 1);
    key.meta = Boolean(bits & 2) || Boolean(bits & 8);
    key.ctrl = Boolean(bits & 4);
}
function parseEventType(raw) {
    if (raw === '2')
        return { eventType: 'repeat', explicit: true };
    if (raw === '3')
        return { eventType: 'release', explicit: true };
    if (raw === '1')
        return { eventType: 'press', explicit: true };
    return { eventType: 'press', explicit: false };
}
/**
 * Splits a raw terminal stdin chunk into discrete escape sequences and characters.
 * Prevents Ink's default single-match parser from dropping rapid or simultaneous keys
 * when multiple sequences arrive in the same read() buffer.
 */
export function splitInputSequences(chunk) {
    if (!chunk)
        return [];
    const tokens = [];
    let i = 0;
    const len = chunk.length;
    while (i < len) {
        const ch = chunk[i];
        if (ch === '\x1b') {
            if (i + 1 >= len) {
                tokens.push('\x1b');
                i += 1;
                continue;
            }
            const next = chunk[i + 1];
            // CSI sequence: ESC [ <params 0x30-0x3f>* <intermediates 0x20-0x2f>* <final 0x40-0x7e>
            if (next === '[') {
                let j = i + 2;
                while (j < len) {
                    const code = chunk.charCodeAt(j);
                    if (code >= 0x40 && code <= 0x7e) {
                        j += 1;
                        break;
                    }
                    if (code < 0x20 || code > 0x3f) {
                        break;
                    }
                    j += 1;
                }
                tokens.push(chunk.slice(i, j));
                i = j;
                continue;
            }
            // SS3 sequence: ESC O <final>
            if (next === 'O' && i + 2 < len) {
                tokens.push(chunk.slice(i, i + 3));
                i += 3;
                continue;
            }
            // Double-ESC + CSI (e.g. Option+Arrow on macOS: \x1b\x1b[A)
            if (next === '\x1b' && i + 2 < len && chunk[i + 2] === '[') {
                let j = i + 3;
                while (j < len) {
                    const code = chunk.charCodeAt(j);
                    if (code >= 0x40 && code <= 0x7e) {
                        j += 1;
                        break;
                    }
                    if (code < 0x20 || code > 0x3f) {
                        break;
                    }
                    j += 1;
                }
                tokens.push(chunk.slice(i, j));
                i = j;
                continue;
            }
            // Meta + single character (e.g. \x1b + 'a', \x1b + '\x7f', \x1b + '\b')
            tokens.push(chunk.slice(i, i + 2));
            i += 2;
            continue;
        }
        // Standard UTF-16 surrogate pair handling for non-escape Unicode chars
        const cp = chunk.codePointAt(i);
        const step = cp > 0xffff ? 2 : 1;
        tokens.push(chunk.slice(i, i + step));
        i += step;
    }
    return tokens;
}
/**
 * Parses a single tokenized terminal sequence into a structured event.
 * Supports full Kitty Keyboard Protocol (CSI u, functional event types, associated text,
 * bare modifier press/release), DEC focus reporting, and all legacy VT100/xterm keys.
 */
export function parseTerminalKey(seq) {
    if (!seq)
        return null;
    // Focus In / Focus Out (DECSET 1004)
    if (seq === '\x1b[I')
        return { kind: 'focus', focused: true };
    if (seq === '\x1b[O')
        return { kind: 'focus', focused: false };
    // The mouse is not a key (see mouse.ts)
    if (seq.startsWith('\x1b[<'))
        return null;
    // Kitty protocol capability query response: CSI ? <flags> u
    const flagsMatch = /^\x1b\[\?(\d+)u$/.exec(seq);
    if (flagsMatch) {
        return { kind: 'kitty_flags', flags: Number(flagsMatch[1]) || 0 };
    }
    // Kitty CSI u sequence:
    // CSI <codepoint>[:<shifted>[:<base>]][;<modifiers>[:<event-type>]][;<text-cps>]u
    const kittyU = /^\x1b\[(\d+)(?::(\d*))?(?::(\d*))?(?:;(\d*)(?::(\d+))?)?(?:;([0-9:]*))?u$/.exec(seq);
    if (kittyU) {
        const codepoint = Number(kittyU[1]);
        const shiftedCp = kittyU[2] ? Number(kittyU[2]) : undefined;
        const baseCp = kittyU[3] ? Number(kittyU[3]) : undefined;
        const modParam = kittyU[4] ? Number(kittyU[4]) : 1;
        const { eventType, explicit } = parseEventType(kittyU[5]);
        const textField = kittyU[6];
        const key = makeEmptyKey();
        applyKittyModifiers(key, modParam);
        key.eventType = eventType;
        key.isRepeat = eventType === 'repeat';
        key.isRelease = eventType === 'release';
        // Handle bare modifier keys (Shift, Ctrl, Alt, Super, Locks)
        if (KITTY_MODIFIER_CODES.has(codepoint)) {
            key.isModifierOnly = true;
            if (KITTY_SHIFT_CODES.has(codepoint)) {
                key.keyId = 'shift';
                key.shift = eventType !== 'release';
            }
            else if (KITTY_CTRL_CODES.has(codepoint)) {
                key.keyId = 'ctrl';
                key.ctrl = eventType !== 'release';
            }
            else if (KITTY_ALT_CODES.has(codepoint)) {
                key.keyId = 'meta';
                key.meta = eventType !== 'release';
            }
            else if (KITTY_SUPER_CODES.has(codepoint)) {
                key.keyId = 'super';
            }
            else {
                key.keyId = 'lock';
            }
            return { kind: 'key', input: '', key, fromKittyProtocol: true };
        }
        // Special control/navigation codepoints
        let input = '';
        if (codepoint === 27) {
            key.escape = true;
            key.keyId = 'escape';
        }
        else if (codepoint === 13 || codepoint === 57414) {
            key.return = true;
            key.keyId = 'return';
        }
        else if (codepoint === 9) {
            key.tab = true;
            key.keyId = 'tab';
        }
        else if (codepoint === 127 || codepoint === 8) {
            key.backspace = true;
            key.keyId = 'backspace';
        }
        else if (codepoint === 57417) {
            key.leftArrow = true;
            key.keyId = 'left';
        }
        else if (codepoint === 57418) {
            key.rightArrow = true;
            key.keyId = 'right';
        }
        else if (codepoint === 57419) {
            key.upArrow = true;
            key.keyId = 'up';
        }
        else if (codepoint === 57420) {
            key.downArrow = true;
            key.keyId = 'down';
        }
        else if (codepoint === 57421) {
            key.pageUp = true;
            key.keyId = 'pageup';
        }
        else if (codepoint === 57422) {
            key.pageDown = true;
            key.keyId = 'pagedown';
        }
        else if (codepoint === 57423) {
            key.home = true;
            key.keyId = 'home';
        }
        else if (codepoint === 57424) {
            key.end = true;
            key.keyId = 'end';
        }
        else if (codepoint === 57426) {
            key.delete = true;
            key.keyId = 'delete';
        }
        else if (codepoint >= 57399 && codepoint <= 57408) {
            // Keypad 0-9
            const digit = String(codepoint - 57399);
            input = digit;
            key.keyId = digit;
        }
        else if (codepoint >= 32 && codepoint < 57344) {
            const identityCp = baseCp ?? codepoint;
            if (identityCp === 32) {
                key.keyId = 'space';
            }
            else {
                key.keyId = String.fromCodePoint(identityCp).toLowerCase();
            }
            if (key.ctrl) {
                input = String.fromCodePoint(codepoint).toLowerCase();
            }
            else if (textField) {
                const cps = textField
                    .split(':')
                    .map(Number)
                    .filter(n => Number.isFinite(n) && n > 0);
                if (cps.length > 0) {
                    input = String.fromCodePoint(...cps);
                }
            }
            if (!input) {
                if (key.shift && shiftedCp && shiftedCp >= 32 && shiftedCp < 57344) {
                    input = String.fromCodePoint(shiftedCp);
                }
                else if (key.shift && codepoint >= 97 && codepoint <= 122) {
                    input = String.fromCodePoint(codepoint - 32);
                }
                else {
                    input = String.fromCodePoint(codepoint);
                }
            }
        }
        else {
            // Unknown PUA key (e.g. media key, F13+) — ignore gracefully
            return null;
        }
        return {
            kind: 'key',
            input,
            key,
            fromKittyProtocol: explicit || true,
        };
    }
    // CSI functional keys (arrows, home, end, Shift+Tab, tilde keys) — with optional Kitty event type
    const csiArrow = /^\x1b(\x1b)?\[(?:(\d+))?(?:;(\d*)(?::(\d+))?)?([A-Za-z~])$/.exec(seq);
    if (csiArrow) {
        const doubleEsc = Boolean(csiArrow[1]);
        const firstNum = csiArrow[2] ? Number(csiArrow[2]) : undefined;
        const modParam = csiArrow[3] ? Number(csiArrow[3]) : 1;
        const { eventType, explicit } = parseEventType(csiArrow[4]);
        const finalChar = csiArrow[5];
        const key = makeEmptyKey();
        if (csiArrow[3])
            applyKittyModifiers(key, modParam);
        if (doubleEsc)
            key.meta = true;
        key.eventType = eventType;
        key.isRepeat = eventType === 'repeat';
        key.isRelease = eventType === 'release';
        if (finalChar === 'A') {
            key.upArrow = true;
            key.keyId = 'up';
        }
        else if (finalChar === 'B') {
            key.downArrow = true;
            key.keyId = 'down';
        }
        else if (finalChar === 'C') {
            key.rightArrow = true;
            key.keyId = 'right';
        }
        else if (finalChar === 'D') {
            key.leftArrow = true;
            key.keyId = 'left';
        }
        else if (finalChar === 'H') {
            key.home = true;
            key.keyId = 'home';
        }
        else if (finalChar === 'F') {
            key.end = true;
            key.keyId = 'end';
        }
        else if (finalChar === 'Z') {
            key.tab = true;
            key.shift = true;
            key.keyId = 'tab';
        }
        else if (finalChar === '~') {
            if (firstNum === 3) {
                key.delete = true;
                key.keyId = 'delete';
            }
            else if (firstNum === 5) {
                key.pageUp = true;
                key.keyId = 'pageup';
            }
            else if (firstNum === 6) {
                key.pageDown = true;
                key.keyId = 'pagedown';
            }
            else if (firstNum === 1 || firstNum === 7) {
                key.home = true;
                key.keyId = 'home';
            }
            else if (firstNum === 4 || firstNum === 8) {
                key.end = true;
                key.keyId = 'end';
            }
            else
                return null;
        }
        else if (finalChar === 'a') {
            key.upArrow = true;
            key.shift = true;
            key.keyId = 'up';
        }
        else if (finalChar === 'b') {
            key.downArrow = true;
            key.shift = true;
            key.keyId = 'down';
        }
        else if (finalChar === 'c') {
            key.rightArrow = true;
            key.shift = true;
            key.keyId = 'right';
        }
        else if (finalChar === 'd') {
            key.leftArrow = true;
            key.shift = true;
            key.keyId = 'left';
        }
        else {
            return null;
        }
        return { kind: 'key', input: '', key, fromKittyProtocol: explicit };
    }
    // SS3 sequences (application cursor mode arrows / home / end)
    if (seq.length === 3 && seq.startsWith('\x1bO')) {
        const code = seq[2];
        const key = makeEmptyKey();
        if (code === 'A') {
            key.upArrow = true;
            key.keyId = 'up';
        }
        else if (code === 'B') {
            key.downArrow = true;
            key.keyId = 'down';
        }
        else if (code === 'C') {
            key.rightArrow = true;
            key.keyId = 'right';
        }
        else if (code === 'D') {
            key.leftArrow = true;
            key.keyId = 'left';
        }
        else if (code === 'H') {
            key.home = true;
            key.keyId = 'home';
        }
        else if (code === 'F') {
            key.end = true;
            key.keyId = 'end';
        }
        else
            return null;
        return { kind: 'key', input: '', key, fromKittyProtocol: false };
    }
    // Legacy single-byte & Meta sequences
    const key = makeEmptyKey();
    if (seq === '\r' || seq === '\n') {
        key.return = true;
        key.keyId = 'return';
        return { kind: 'key', input: '', key, fromKittyProtocol: false };
    }
    if (seq === '\t') {
        key.tab = true;
        key.keyId = 'tab';
        return { kind: 'key', input: '', key, fromKittyProtocol: false };
    }
    if (seq === '\b' || seq === '\x1b\b') {
        key.backspace = true;
        key.meta = seq.length === 2;
        key.keyId = 'backspace';
        return { kind: 'key', input: '', key, fromKittyProtocol: false };
    }
    if (seq === '\x7f' || seq === '\x1b\x7f') {
        // Match Ink legacy compatibility: DEL triggers backspace/delete checks cleanly
        key.backspace = true;
        key.delete = true;
        key.meta = seq.length === 2;
        key.keyId = 'backspace';
        return { kind: 'key', input: '', key, fromKittyProtocol: false };
    }
    if (seq === '\x1b' || seq === '\x1b\x1b') {
        key.escape = true;
        key.meta = seq.length === 2;
        key.keyId = 'escape';
        return { kind: 'key', input: '', key, fromKittyProtocol: false };
    }
    if (seq.length === 1 && seq.charCodeAt(0) >= 1 && seq.charCodeAt(0) <= 26) {
        const letter = String.fromCharCode(seq.charCodeAt(0) + 96);
        key.ctrl = true;
        key.keyId = letter;
        return { kind: 'key', input: letter, key, fromKittyProtocol: false };
    }
    if (seq.length === 2 && seq[0] === '\x1b') {
        const ch = seq[1];
        key.meta = true;
        key.shift = /^[A-Z]$/.test(ch);
        key.keyId = ch === ' ' ? 'space' : ch.toLowerCase();
        return { kind: 'key', input: ch, key, fromKittyProtocol: false };
    }
    // Plain printable character
    if (seq === ' ') {
        key.keyId = 'space';
        return { kind: 'key', input: ' ', key, fromKittyProtocol: false };
    }
    const isUpper = seq.length === 1 && seq >= 'A' && seq <= 'Z';
    key.shift = isUpper;
    key.keyId = seq.toLowerCase();
    return { kind: 'key', input: seq, key, fromKittyProtocol: false };
}
/**
 * Dual-mode held-key tracker:
 * - Kitty mode (Alacritty, Foot, Kitty, Ghostty, WezTerm): true hardware press/release,
 *   zero repeat-delay stutter, zero drift on release, real-time Shift tracking, focus-out safety.
 * - Legacy VT100 fallback (xterm.js / older terminals): crisp discrete tap on first press with
 *   zero ice-skating drift, smoothly engaging continuous hold once OS key-repeat arrives and
 *   stopping cleanly within 85ms of release.
 */
export class HeldKeyTracker {
    heldOrder = new Map();
    legacyLastPress = new Map();
    legacyReleaseTimers = new Map();
    shiftHeld = false;
    seq = 0;
    legacyRepeatWindowMs;
    legacyReleaseTimeoutMs;
    nowFn;
    useHardwareReleaseFn;
    constructor(options) {
        this.legacyRepeatWindowMs = options?.legacyRepeatWindowMs ?? 480;
        this.legacyReleaseTimeoutMs = options?.legacyReleaseTimeoutMs ?? 85;
        this.nowFn = options?.now ?? (() => Date.now());
        this.useHardwareReleaseFn = options?.useHardwareRelease ?? isKittyReleaseSupported;
    }
    handleKeyEvent(key) {
        const keyId = key.keyId;
        if (!keyId)
            return { pressed: false, released: false, keyId: '' };
        // Bare Shift press/release from Kitty protocol
        if (key.isModifierOnly && keyId === 'shift') {
            this.shiftHeld = !key.isRelease;
            return {
                pressed: key.eventType === 'press',
                released: key.isRelease,
                keyId: 'shift',
            };
        }
        if (key.isModifierOnly) {
            return { pressed: false, released: false, keyId };
        }
        // Update shift state from modified key events (important when terminal doesn't emit bare Shift)
        if (!key.isRelease) {
            this.shiftHeld = key.shift;
        }
        // Hardware release mode (Kitty protocol)
        if (this.useHardwareReleaseFn()) {
            if (key.isRelease) {
                const wasHeld = this.heldOrder.delete(keyId);
                return { pressed: false, released: wasHeld, keyId };
            }
            if (key.eventType === 'press') {
                this.heldOrder.set(keyId, ++this.seq);
                return { pressed: true, released: false, keyId };
            }
            // Repeat: ensure key is marked held (defensive against missed initial press)
            if (!this.heldOrder.has(keyId)) {
                this.heldOrder.set(keyId, ++this.seq);
            }
            return { pressed: false, released: false, keyId };
        }
        // Legacy VT100 fallback (no hardware release events)
        const now = this.nowFn();
        const prevTime = this.legacyLastPress.get(keyId);
        this.legacyLastPress.set(keyId, now);
        const isLikelyRepeat = prevTime !== undefined && (now - prevTime) <= this.legacyRepeatWindowMs;
        if (isLikelyRepeat) {
            if (!this.heldOrder.has(keyId)) {
                this.heldOrder.set(keyId, ++this.seq);
            }
            const existing = this.legacyReleaseTimers.get(keyId);
            if (existing)
                clearTimeout(existing);
            this.legacyReleaseTimers.set(keyId, setTimeout(() => {
                this.heldOrder.delete(keyId);
                this.legacyReleaseTimers.delete(keyId);
            }, this.legacyReleaseTimeoutMs));
            return { pressed: false, released: false, keyId };
        }
        // Initial discrete tap: do NOT leave stuck in heldOrder (prevents ice-skating drift)
        return { pressed: true, released: false, keyId };
    }
    isHeld(keyId) {
        return this.heldOrder.has(keyId);
    }
    isAnyHeld(keyIds) {
        for (const id of keyIds) {
            if (this.heldOrder.has(id))
                return true;
        }
        return false;
    }
    isShiftHeld() {
        return this.shiftHeld;
    }
    /**
     * Resolves a 1D movement axis (e.g., left vs right) with most-recently-pressed priority.
     * Holding Left then pressing Right smoothly switches to Right; releasing Right while
     * still holding Left immediately resumes moving Left.
     */
    getAxis(negKeys, posKeys) {
        let negMax = -1;
        let posMax = -1;
        for (const id of negKeys) {
            const ord = this.heldOrder.get(id);
            if (ord !== undefined && ord > negMax)
                negMax = ord;
        }
        for (const id of posKeys) {
            const ord = this.heldOrder.get(id);
            if (ord !== undefined && ord > posMax)
                posMax = ord;
        }
        if (negMax === -1 && posMax === -1)
            return 0;
        return posMax > negMax ? 1 : -1;
    }
    clearAll() {
        this.heldOrder.clear();
        this.legacyLastPress.clear();
        this.shiftHeld = false;
        for (const timer of this.legacyReleaseTimers.values()) {
            clearTimeout(timer);
        }
        this.legacyReleaseTimers.clear();
    }
    dispose() {
        this.clearAll();
    }
}
