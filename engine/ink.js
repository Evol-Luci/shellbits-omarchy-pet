import { useEffect, useRef } from './vendor/react.js';
import { Box, Text, useApp, useStdin, useStdout } from './vendor/ink.js';
import { HeldKeyTracker, parseTerminalKey, setKittyReleaseSupported, splitInputSequences, } from './utils/keyboard.js';
export { Box, Text, useApp, useStdin, useStdout };
/**
 * Drop-in replacement for Ink's `useInput` with:
 * - Multi-sequence chunk tokenization (never drops rapid/chorded keypresses)
 * - Full Kitty Keyboard Protocol support (press / repeat / release, associated text, Shift)
 * - Clean Ctrl+C exit handling under Kitty disambiguation (\x1b[99;5u)
 * - Stable ref-backed listener (zero listener churn during 60 FPS renders)
 */
export function useInput(inputHandler, options = {}) {
    const { setRawMode, internal_exitOnCtrlC, internal_eventEmitter } = useStdin();
    const { exit } = useApp();
    const isActive = options.isActive !== false;
    const handlerRef = useRef(inputHandler);
    handlerRef.current = inputHandler;
    const optionsRef = useRef(options);
    optionsRef.current = options;
    useEffect(() => {
        if (!isActive)
            return;
        setRawMode(true);
        return () => {
            setRawMode(false);
        };
    }, [isActive, setRawMode]);
    useEffect(() => {
        if (!isActive)
            return;
        const handleData = (raw) => {
            const chunk = typeof raw === 'string' ? raw : raw.toString('utf8');
            const tokens = splitInputSequences(chunk);
            const opts = optionsRef.current;
            for (const token of tokens) {
                const parsed = parseTerminalKey(token);
                if (!parsed)
                    continue;
                if (parsed.kind === 'kitty_flags') {
                    if ((parsed.flags & 2) !== 0) {
                        setKittyReleaseSupported(true);
                    }
                    continue;
                }
                if (parsed.kind === 'focus') {
                    opts.onFocusChange?.(parsed.focused);
                    continue;
                }
                const { input, key, fromKittyProtocol } = parsed;
                if (key.isRelease || (fromKittyProtocol && key.isRepeat)) {
                    setKittyReleaseSupported(true);
                }
                // Preserve Ink's exitOnCtrlC behavior even under Kitty CSI-u (\x1b[99;5u)
                if (internal_exitOnCtrlC && key.ctrl && input === 'c' && !key.isRelease) {
                    exit();
                    return;
                }
                if (key.isRelease && !opts.includeRelease)
                    continue;
                if (key.isModifierOnly && !opts.includeModifierOnly)
                    continue;
                if (key.isRepeat && opts.ignoreRepeats)
                    continue;
                handlerRef.current(input, key);
            }
        };
        internal_eventEmitter?.on('input', handleData);
        return () => {
            internal_eventEmitter?.removeListener('input', handleData);
        };
    }, [isActive, internal_exitOnCtrlC, internal_eventEmitter, exit]);
}
/**
 * Hook exposing a ref-backed `HeldKeyTracker` for smooth real-time movement & DAS/ARR.
 * Automatically listens to hardware key press/repeat/release events (Kitty protocol)
 * and focus-out events (clearing stuck keys on window switch), with graceful fallback
 * for legacy VT100 terminals.
 */
export function useHeldKeys(callbacks, options) {
    const trackerRef = useRef(null);
    if (!trackerRef.current) {
        trackerRef.current = new HeldKeyTracker();
    }
    const callbacksRef = useRef(callbacks);
    callbacksRef.current = callbacks;
    useEffect(() => {
        const tracker = trackerRef.current;
        return () => {
            tracker.dispose();
        };
    }, []);
    useInput((input, key) => {
        const tracker = trackerRef.current;
        const result = tracker.handleKeyEvent(key);
        if (result.pressed && !key.isModifierOnly) {
            callbacksRef.current?.onPress?.(input, key);
        }
        else if (result.released && !key.isModifierOnly) {
            callbacksRef.current?.onRelease?.(input, key);
        }
    }, {
        isActive: options?.isActive,
        includeRelease: true,
        includeModifierOnly: true,
        onFocusChange: (focused) => {
            if (!focused) {
                trackerRef.current?.clearAll();
                callbacksRef.current?.onFocusOut?.();
            }
        },
    });
    return trackerRef;
}
