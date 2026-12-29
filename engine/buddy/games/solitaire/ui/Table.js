import React from '../../../../vendor/react.js';
import { Box, Text } from '../../../../ink.js';
import { formatSolveTime } from '../../../../utils/formatTime.js';
import { Clickable } from '../../../components/Mouse.js';
import { PetPanel } from '../../../components/PetPanel.js';
import { cardsHome, faceDown } from '../rules.js';
import { clockText, columnRows, topRows } from './cards.js';
import { Frame, MAIN_WIDTH, SIDE_WIDTH } from './Frame.js';
const MARK_COLORS = { '': 'gray', ' ': 'gray', '▸': 'cyan', '▌': 'yellow', '◆': 'green', '◇': 'green' };
function PieceRow({ pieces }) {
    return (React.createElement(Text, { wrap: "truncate-end" }, pieces.map(({ mark, text, ink }, i) => (React.createElement(React.Fragment, { key: i },
        React.createElement(Text, { bold: true, color: MARK_COLORS[mark] }, mark),
        React.createElement(Text, { color: ink }, text))))));
}
const KEYS = [
    '↑↓←→ WASD  Move', 'Space  Pick up, drop', '1-7    Same, by column', 'E      Draw cards',
    'T      Waste card', 'F      Send home', 'U H    Undo, hint', 'Esc    Menu',
];
/** The pet, this deal's numbers and the keys. */
function Side({ table, numbers, phase, worried }) {
    return (React.createElement(Box, { flexDirection: "column", width: SIDE_WIDTH, flexShrink: 0, marginLeft: 2 },
        React.createElement(PetPanel, { width: SIDE_WIDTH, score: cardsHome(table), phase: phase, danger: worried }),
        React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "cyan", paddingX: 1 },
            React.createElement(Text, { bold: true, color: "cyan" }, "THIS DEAL"),
            React.createElement(Text, null, `Stock ${table.stock.length}  Waste ${table.waste.length}`),
            React.createElement(Text, null, `Face down ${faceDown(table)}`),
            React.createElement(Text, null, `Cleared so far ${numbers.clears}`),
            React.createElement(Text, null, `Fastest ${numbers.fastestMs ? formatSolveTime(numbers.fastestMs) : '-'}`)),
        React.createElement(Box, { flexDirection: "column", borderStyle: "round", borderColor: "gray", paddingX: 1 },
            React.createElement(Text, { bold: true }, "KEYS"),
            KEYS.map(text => React.createElement(Text, { key: text, dimColor: true }, text)))));
}
const ACTIONS = [['e', 'E Draw'], ['t', 'T Waste'], ['f', 'F Home'], ['u', 'U Undo'], ['h', 'H Hint'], ['esc', 'Esc Menu']];
/** The table. `cover` replaces the cards while the menu, the help or the finale is up. */
export function Table({ table, marks, numbers, message, alert, phase, worried, cover, board, onKey }) {
    return (React.createElement(Frame, null,
        React.createElement(Box, { paddingX: 1 },
            React.createElement(Box, { ref: board, flexDirection: "column", width: MAIN_WIDTH, height: 28, flexShrink: 0 }, cover ?? (React.createElement(React.Fragment, null,
                React.createElement(Text, { bold: true, color: "cyan" }, ` DRAW ${table.draw}    TIME ${clockText(numbers.elapsedMs)}    MOVES ${numbers.moves}    HOME ${cardsHome(table)}/52`),
                topRows(table, marks).map((pieces, i) => React.createElement(PieceRow, { key: i, pieces: pieces })),
                React.createElement(Text, { dimColor: true }, ` ${table.columns.map((_, i) => `   [${i + 1}]   `).join('')}`),
                columnRows(table, marks).map((pieces, i) => React.createElement(PieceRow, { key: i, pieces: pieces })),
                React.createElement(Text, { color: alert ? 'red' : 'yellow', wrap: "truncate-end" }, ` ${message}`),
                React.createElement(Box, { marginLeft: 1 }, ACTIONS.map(([key, text]) => React.createElement(Clickable, { key: key, onClick: () => onKey(key) },
                    React.createElement(Text, { dimColor: true }, `${text}   `))))))),
            React.createElement(Side, { table: table, numbers: numbers, phase: phase, worried: worried }))));
}
