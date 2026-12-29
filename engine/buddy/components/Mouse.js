import React, { createContext, useContext, useEffect, useRef } from '../../vendor/react.js';
import { Box, useStdin, useStdout } from '../../ink.js';
import { splitInputSequences } from '../../utils/keyboard.js';
import { parseMouse, trackMouse } from '../../utils/mouse.js';
import { useStageHidden } from './ArcadeViewport.js';
const Areas = createContext(null);
/**
 * The cell of `box` under the pointer, or null when it is elsewhere. This works
 * because the arcade always fills its window, so Ink's first row is the
 * terminal's first row.
 */
export function cellIn(box, { x, y }) {
    if (!box?.yogaNode)
        return null;
    let left = x;
    let top = y;
    for (let node = box; node; node = node.parentNode) {
        left -= node.yogaNode?.getComputedLeft() ?? 0;
        top -= node.yogaNode?.getComputedTop() ?? 0;
    }
    const inside = left >= 0 && top >= 0 && left < box.yogaNode.getComputedWidth() && top < box.yogaNode.getComputedHeight();
    return inside ? { x: left, y: top } : null;
}
/** Turns the mouse on for a screen. `onMouse` gets everything that no `Clickable` inside it took. */
export function MouseStage({ onMouse, children }) {
    const { internal_eventEmitter: input } = useStdin();
    const { stdout } = useStdout();
    const hidden = useStageHidden();
    const areas = useRef(new Set()).current;
    const latest = useRef(onMouse);
    latest.current = onMouse;
    useEffect(() => trackMouse(stdout), [stdout]);
    useEffect(() => {
        const read = (raw) => {
            for (const sequence of splitInputSequences(raw.toString())) {
                const event = parseMouse(sequence);
                if (!event || hidden.current)
                    continue;
                const area = event.kind === 'press' && event.button === 'left' && [...areas].find(a => cellIn(a.box.current, event));
                if (area)
                    area.onClick();
                else
                    latest.current(event);
            }
        };
        input?.on('input', read);
        return () => { input?.removeListener('input', read); };
    }, [input]);
    return React.createElement(Areas.Provider, { value: areas }, children);
}
/** Something to click, inside a `MouseStage`. */
export function Clickable({ onClick, children }) {
    const areas = useContext(Areas);
    const box = useRef(null);
    const latest = useRef(onClick);
    latest.current = onClick;
    useEffect(() => {
        const area = { box, onClick: () => latest.current() };
        areas?.add(area);
        return () => { areas?.delete(area); };
    }, [areas]);
    return React.createElement(Box, { ref: box, flexDirection: "column", flexShrink: 0 }, children);
}
