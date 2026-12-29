import React, { createContext, useContext, useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text, useStdout } from '../../ink.js';
/** Smallest window every single game fits in without its decorations. */
export const MIN_STAGE = { columns: 90, rows: 31 };
/** Below this many rows, frames drop their logo header and footer. */
export const DECORATED_ROWS = 38;
export function fitsStage(size, min = MIN_STAGE) {
    return size.columns >= min.columns && size.rows >= min.rows;
}
/**
 * Cells left for a game's own layout inside its frame, given the stage size.
 * 14 rows go to the logo header, frame, padding and footer; 6 without the logos.
 */
export function gameRoom(size) {
    if (!size)
        return { columns: 84, rows: 25 };
    return {
        columns: Math.max(84, size.columns - 6),
        rows: size.rows - (size.rows < DECORATED_ROWS ? 6 : 14),
    };
}
const ArcadeViewportContext = createContext(null);
const StageHiddenContext = createContext(false);
/** Size of the stream Ink renders to, kept current across window resizes. */
function useStageSize() {
    const { stdout } = useStdout();
    const read = () => ({ columns: stdout.columns || 80, rows: stdout.rows || 24 });
    const [size, setSize] = useState(read);
    useEffect(() => {
        const onResize = () => setSize(read());
        stdout.on('resize', onResize);
        return () => {
            stdout.off('resize', onResize);
        };
    }, [stdout]);
    return size;
}
/** Returns the arcade viewport, or `null` outside the floating TUI arcade. */
export function useArcadeViewport() {
    return useContext(ArcadeViewportContext);
}
/** Room for the board, measured once so a board never changes size mid-run. */
export function useGameRoom() {
    const viewport = useContext(ArcadeViewportContext);
    const [room] = useState(() => gameRoom(viewport));
    return room;
}
/** True while the "window too small" card covers the game. */
export function useStageHidden() {
    const hidden = useContext(StageHiddenContext);
    const ref = useRef(hidden);
    ref.current = hidden;
    return ref;
}
/** Runs `pause` when the window becomes too small to see the game. */
export function usePauseWhenHidden(pause) {
    const hidden = useContext(StageHiddenContext);
    useEffect(() => {
        if (hidden)
            pause();
    }, [hidden]);
}
/**
 * Full-window stage for the standalone arcade. Every screen (menu, start gate,
 * game board, game over) is centred in it, and `GachonBox` frames with a
 * `game` / `menu` header stretch to fill it, so no screen sits in the top-left
 * corner of a larger window.
 *
 * `reservedRows` is taken off the top for banners rendered above the stage.
 */
export function ArcadeViewport({ children, reservedRows = 0, min = MIN_STAGE }) {
    const { columns, rows } = useStageSize();
    const stageRows = Math.max(1, rows - 1 - reservedRows);
    const size = { columns, rows: stageRows };
    // Judged without the banner, so an award never hides the game it came from.
    const hidden = !fitsStage({ columns, rows }, min);
    return (React.createElement(ArcadeViewportContext.Provider, { value: size },
        React.createElement(Box, { width: columns, height: stageRows, flexDirection: "column", alignItems: "center", justifyContent: "center", overflow: "hidden", flexShrink: 0 },
            hidden && (React.createElement(Box, { flexDirection: "column", alignItems: "center", borderStyle: "round", borderColor: "yellow", paddingX: 2 },
                React.createElement(Text, { bold: true, color: "yellow" }, "This window is too small"),
                React.createElement(Text, null,
                    "Now ",
                    columns,
                    " x ",
                    rows,
                    ", needs ",
                    min.columns,
                    " x ",
                    min.rows,
                    "."),
                React.createElement(Text, { dimColor: true }, "Make it bigger or zoom out."),
                React.createElement(Text, { dimColor: true }, "Esc goes back."))),
            React.createElement(Box, { flexDirection: "column", display: hidden ? 'none' : 'flex', flexShrink: 0 },
                React.createElement(StageHiddenContext.Provider, { value: hidden }, children)))));
}
