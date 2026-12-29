import React, { useState, useEffect } from '../../vendor/react.js';
import stringWidth from '../../vendor/string-width.js';
import { DECORATED_ROWS, useArcadeViewport } from './ArcadeViewport.js';
import { Box, Text } from '../../ink.js';
import { getGlobalConfig } from '../../utils/config.js';
export const LOGO_MAINFRAME = [
    '  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▒▒',
    '  ▓                                                                   ▓▒▒',
    '  ▓       ██████╗  █████╗  ██████╗██╗  ██╗ ██████╗ ███╗   ██╗         ▓▒▒',
    '  ▓      ██╔════╝ ██╔══██╗██╔════╝██║  ██║██╔═══██╗████╗  ██║         ▓▒▒',
    '  ▓      ██║  ███╗███████║██║     ███████║██║   ██║██╔██╗ ██║         ▓▒▒',
    '  ▓      ██║   ██║██╔══██║██║     ██╔══██║██║   ██║██║╚██╗██║         ▓▒▒',
    '  ▓      ╚██████╔╝██║  ██║╚██████╗██║  ██║╚██████╔╝██║ ╚████║         ▓▒▒',
    '  ▓       ╚═════╝ ╚═╝  ╚═╝ ╚═════╝╚═╝  ╚═╝ ╚═════╝ ╚═╝  ╚═══╝         ▓▒▒',
    '  ▓                                                                   ▓▒▒',
    '  ▓ ██████╗ ██╗   ██╗███╗   ██╗ █████╗ ███╗   ███╗██╗ ██████╗███████╗ ▓▒▒',
    '  ▓ ██╔══██╗╚██╗ ██╔╝████╗  ██║██╔══██╗████╗ ████║██║██╔════╝██╔════╝ ▓▒▒',
    '  ▓ ██║  ██║ ╚████╔╝ ██╔██╗ ██║███████║██╔████╔██║██║██║     ███████╗ ▓▒▒',
    '  ▓ ██║  ██║  ╚██╔╝  ██║╚██╗██║██╔══██║██║╚██╔╝██║██║██║     ╚════██║ ▓▒▒',
    '  ▓ ██████╔╝   ██║   ██║ ╚████║██║  ██║██║ ╚═╝ ██║██║╚██████╗███████║ ▓▒▒',
    '  ▓ ╚═════╝    ╚═╝   ╚═╝  ╚═══╝╚═╝  ╚═╝╚═╝     ╚═╝╚═╝ ╚═════╝╚══════╝ ▓▒▒',
    '  ▓                                                                   ▓▒▒',
    '  ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▒▒',
    '   ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒'
];
export const LOGO_WIREFRAME = [
    '    __   __   __   __   __   __   __   __   __   __   __',
    '   /  \\ /  \\ /  \\ /  \\ /  \\ /  \\ /  \\ /  \\ /  \\ /  \\ /  \\',
    '  | G  | A  | C  | H  | O  | N  | _  | D  | Y  | N  | A  |',
    '   \\__/ \\__/ \\__/ \\__/ \\__/ \\__/ \\__/ \\__/ \\__/ \\__/ \\__/',
    '            [ R & D _ D I V I S I O N _ v 1 9 ]'
];
export const LOGO_CIRCUIT = [
    '    ┌──────┐  ┌──────┐',
    '  ──┤ G  D ├──┤ 1998 ├──',
    '    └─┬──┬─┘  └─┬──┬─┘',
    '      │  │      │  │',
    '    ──┴──┴──────┴──┴──',
    '    GACHON_DYNAMICS_OS'
];
export const LOGO_MONOLITH = [
    '       ██████╗ ██████╗',
    '      ██╔════╝ ██╔══██╗',
    '      ██║  ███╗██║  ██║',
    '      ██║   ██║██║  ██║',
    '      ╚██████╔╝██████╔╝',
    '       ╚═════╝ ╚═════╝',
    '      GACHON  DYNAMICS'
];
export const LOGO_DATA_STREAM = [
    '   [G]',
    '   [A]',
    '   [C]',
    '   [H]',
    '   [O]',
    '   [N]',
    '   [::]',
    '   [D]',
    '   [Y]',
    '   [N]'
];
export const LOGO_RIBBON = [
    '  | G |',
    '  | D |',
    '  | R |',
    '  | & |',
    '  | D |'
];
export const LOGO_DOUBLE_TRACE = [
    '  ═══╦═══[ SYSTEM_SYNC ]═══╦═══',
    '     ║                     ║'
];
const BITSTREAM_TOTAL = 10;
const BITSTREAM_FRAMES = Array.from({ length: BITSTREAM_TOTAL + 1 }, (_, i) => '[' + '▓'.repeat(i) + '░'.repeat(BITSTREAM_TOTAL - i) + ']');
export function BitStreamLoader({ color = 'cyan' }) {
    const [frame, setFrame] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setFrame(f => (f + 1) % BITSTREAM_FRAMES.length), 150);
        return () => clearInterval(t);
    }, []);
    return React.createElement(Text, { color: color }, BITSTREAM_FRAMES[frame]);
}
const WAVE_FRAMES = [
    '─_─_─_─_─_─_─_─_─_─_─_─_─_─_',
    '_─_─_─_─_─_─_─_─_─_─_─_─_─_─',
    '__─_─_─_─_─_─_─_─_─_─_─_─_─_',
    '_─__─_─_─_─_─_─_─_─_─_─_─_─_',
    '─_─__─_─_─_─_─_─_─_─_─_─_─_─',
    '─_─_─__─_─_─_─_─_─_─_─_─_─_─',
    '─_─_─_─__─_─_─_─_─_─_─_─_─_─'
];
export function GachonWave({ color = 'cyan', dimColor = true, width = 28 }) {
    const [frame, setFrame] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setFrame(f => (f + 1) % WAVE_FRAMES.length), 200);
        return () => clearInterval(t);
    }, []);
    return React.createElement(Text, { color: color, dimColor: dimColor }, WAVE_FRAMES[frame]?.substring(0, width));
}
export function BinaryStream({ color = 'cyan', length = 5 }) {
    const [tick, setTick] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setTick(f => f + 1), 150);
        return () => clearInterval(t);
    }, []);
    const rows = [];
    for (let i = 0; i < length; i++) {
        const val = (tick + i) % 2 === 0 ? '1' : '0';
        rows.push(React.createElement(Text, { key: i, color: color, dimColor: true }, `[${val}]`));
    }
    return React.createElement(Box, { flexDirection: "column" }, rows);
}
export function GachonDoubleTrace({ color = 'cyan', dimColor = true }) {
    return (React.createElement(Box, { flexDirection: "column", alignItems: "center" }, LOGO_DOUBLE_TRACE.map((line, i) => (React.createElement(Text, { key: i, color: color, dimColor: dimColor }, line)))));
}
export function GachonRibbon({ color = 'cyan', dimColor = true }) {
    return (React.createElement(Box, { flexDirection: "column", alignItems: "center" }, LOGO_RIBBON.map((line, i) => (React.createElement(Text, { key: i, color: color, dimColor: dimColor }, line)))));
}
export function GachonWireframe({ color = 'cyan', dimColor = true }) {
    return (React.createElement(Box, { flexDirection: "column", alignItems: "center" }, LOGO_WIREFRAME.map((line, i) => (React.createElement(Text, { key: i, color: color, dimColor: dimColor }, line)))));
}
export function GachonCircuit({ color = 'cyan', dimColor = true }) {
    return (React.createElement(Box, { flexDirection: "column", alignItems: "center" }, LOGO_CIRCUIT.map((line, i) => (React.createElement(Text, { key: i, color: color, dimColor: dimColor }, line)))));
}
export function GachonMonolith({ color = 'cyan', dimColor = true }) {
    return (React.createElement(Box, { flexDirection: "column", alignItems: "center" }, LOGO_MONOLITH.map((line, i) => (React.createElement(Text, { key: i, color: color, dimColor: dimColor }, line)))));
}
export function GachonDataStream({ color = 'cyan', dimColor = true }) {
    return (React.createElement(Box, { flexDirection: "column", alignItems: "center" }, LOGO_DATA_STREAM.map((line, i) => (React.createElement(Text, { key: i, color: color, dimColor: dimColor }, line)))));
}
// Half-block GACH()N wordmark plaque (matches the Omarchy panel header logo).
const LOGO_BOX = [
    '  ┌────────────────────────────────┐',
    '  │ █▀▀  ▄▀█  █▀▀  █ █  ⎛ ⎞  █▄ █  │▒',
    '  │ █▄█  █▀█  █▄▄  █▀█  ⎝ ⎠  █ ▀█  │▒',
    '  │   D Y N A M I C S _ [ ]        │▒',
    '  └────────────────────────────────┘▒',
    '   ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒'
];
const LOGO_NEURAL = (title) => {
    const label = title.toUpperCase();
    const visualWidth = stringWidth(label);
    const targetWidth = 20;
    const paddingChars = Math.max(0, targetWidth - visualWidth);
    const paddedLabel = label + ' '.repeat(paddingChars);
    return [
        '   _________________________________________________',
        '  | [ SEC_CERT: 0x98_LOCAL ] [ ENCRYPTION: ACTIVE ] |',
        '  | [ GACHON DYNAMICS   (C) 1998  -  R&D DEPLOY ]   |',
        `  | [─{ GACHON_DYNAMICS // ${paddedLabel} }─] |`,
        '  |_________________________________________________|'
    ];
};
const LOGO_SIGIL = [
    '     / \\ / \\',
    '    ( G | D )',
    '     \\ / \\ /',
    '      \\ V /',
    '       " "'
];
const LOGO_SECURE = (name) => {
    const adminPart = `[ ADMIN: ${name.toUpperCase()} ]`;
    const systemPart = '// [ SYSTEM_STABLE ]';
    const content = `${adminPart} ${systemPart}`;
    const contentWidth = stringWidth(content);
    // Target width of content area is 41 chars to match the hexagon shape
    const totalWidth = 41;
    const paddingNeeded = Math.max(0, totalWidth - contentWidth);
    const leftPad = Math.floor(paddingNeeded / 2);
    const rightPad = paddingNeeded - leftPad;
    const paddedContent = ' '.repeat(leftPad) + content + ' '.repeat(rightPad);
    return [
        '   .-------------------------------------------.',
        `  /  ${paddedContent}  \\`,
        '  \\       \\\\ GACHON_DYNAMICS_OS_v1.9.9 //       /',
        "   '-------------------------------------------'"
    ];
};
const LOGO_DIAGNOSTIC = (name) => {
    const adminPart = `{ USER: ${name.toUpperCase()} }`;
    const mid = `  [ A U T H _ L E V E L: R E D A C T E D ${adminPart} ]`;
    const lineContent = mid.padEnd(68, ' ');
    return [
        ' ____________________________________________________________________',
        '|  [ GACHON DYNAMICS ] // R&D DIVISION // UNIT_ID: 0x53_48_45_4C_4C  |▓',
        '|  [ FOR LOCAL OPERATION ONLY ] // NETWORK: NONE CONFIGURED          |▓',
        `|${lineContent}|▓`,
        '|  [ G A C H O N ]  >>  S Y S T E M _ S T A T U S :  O P T I M A L   |▓',
        '|____________________________________________________________________|▓',
        ' ▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▒▓'
    ];
};
const A17_FRAMES = [
    [' ┌───┐         ', ' │ G │▒        ', ' └───┘▒        ', '   ▒▒▒▒        ', '               '],
    ['  ┌─┐          ', '  | |▒         ', '  └─┘▒         ', '   ▒▒▒         ', '               '],
    [' ┌───┐         ', ' │ D │▒        ', ' └───┘▒        ', '  ▒▒▒▒▒        ', '               '],
    ['  ┌─┐          ', '  | |▒         ', '  └─┘▒         ', '   ▒▒▒         ', '               '],
    [' ┌───┐         ', ' │ G │▒        ', ' └───┘▒        ', '  ▒▒▒▒▒        ', '               '],
    ['  ┌─┐          ', '  | |▒         ', '  └─┘▒         ', '   ▒▒▒         ', '               '],
    [' ┌───┐         ', ' │ D │▒        ', ' └───┘▒        ', '  ▒▒▒▒▒        ', '               '],
    ['  ┌─┐          ', '  | |▒         ', '  └─┘▒         ', '   ▒▒▒         ', '               '],
    [' ┌───┐         ', ' │ G │▒        ', ' └───┘▒        ', '  ▒▒▒▒▒        ', '               '],
    ['  ┌─┐          ', '  | |▒         ', '  └─┘▒         ', '   ▒▒▒         ', '               '],
    [' ┌───┐         ', ' │ D │▒        ', ' └───┘▒        ', '  ▒▒▒▒▒        ', '               '],
    ['  ┌─┐          ', '  | |▒         ', '  └─┘▒         ', '  ▒▒▒▒         ', '               '],
    [' ┌───┐         ', ' │ G │▒        ', ' └───┘▒        ', '  ▒▒▒▒▒        ', '               '],
    ['  ┌─┐          ', '  | |▒         ', '  └─┘▒         ', '  ▒▒▒▒         ', '               '],
    [' ┌───┐         ', ' │ D │▒        ', ' └───┘▒        ', '  ▒▒▒▒▒        ', '               '],
    ['  ┌─┐          ', '  | |▒         ', '  └─┘▒         ', '  ▒▒▒▒         ', '               '],
    ['  ┌──────────┐ ', '▒ │          │ ', '▒ │          │ ', '▒ └──────────┘ ', '▒▒▒▒▒▒▒▒▒▒▒▒▒  '],
    ['  ┌──────────┐ ', '▒ │ GACHON   │ ', '▒ │          │ ', '▒ └──────────┘ ', '▒▒▒▒▒▒▒▒▒▒▒▒▒  '],
    ['  ┌──────────┐ ', '▒ │ GACHON   │ ', '▒ │ DYNAMICS │ ', '▒ └──────────┘ ', '▒▒▒▒▒▒▒▒▒▒▒▒▒  '],
    ['  ┌──────────┐ ', '▒ │          │ ', '▒ │ DYNAMICS │ ', '▒ └──────────┘ ', '▒▒▒▒▒▒▒▒▒▒▒▒▒  '],
    ['  ┌──────────┐ ', '▒ │          │ ', '▒ │          │ ', '▒ └──────────┘ ', '▒▒▒▒▒▒▒▒▒▒▒▒▒  ']
];
const A19_FRAMES = [
    ['               ', '               ', ' \\───────────/ ', '               ', '               '],
    ['               ', '               ', ' ─\\─────────/─ ', '               ', '               '],
    ['               ', '               ', ' ──\\───────/── ', '               ', '               '],
    ['               ', '               ', ' ───\\─────/─── ', '               ', '               '],
    ['               ', '               ', ' ────\\───/──── ', '               ', '               '],
    ['               ', '               ', ' ─────\\─/───── ', '               ', '               ']
];
function AnimatedChatHeader({ isThinking, color }) {
    const [tick, setTick] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => setTick(t => t + 1), isThinking ? 600 : 1200);
        return () => clearInterval(timer);
    }, [isThinking]);
    const frames = isThinking ? A19_FRAMES : A17_FRAMES;
    const frame = frames[tick % frames.length];
    return (React.createElement(Box, { flexDirection: "column", marginRight: 2, width: 15 }, frame.map((line, i) => (React.createElement(Text, { key: i, color: color, dimColor: stringWidth(line.replace(/\\s/g, '').replace(/▒/g, '')) === 0 }, line)))));
}
/**
 * Reusable Gachon-styled box component
 * Calculates terminal width and pads everything manually
 * to prevent borders from jumping when text length changes
 */
export function GachonBox({ title, titleMeta = '', children, borderColor = 'cyan', borderStyle = 'double', width = 80, minHeight, padding = 1, headerVariant = 'default', footerVariant = 'none', isThinking = false, decoratedRows = DECORATED_ROWS, }) {
    const config = getGlobalConfig();
    const playerName = config.playerName || 'ADMIN';
    // Inside the floating arcade, full-screen frames stretch to fill the window and
    // keep the game's own layout (designed for `width`) centred inside them.
    const viewport = useArcadeViewport();
    const fillsViewport = viewport !== null && (headerVariant === 'game' || headerVariant === 'menu');
    // Short windows spend every row on the game itself.
    const plainHeader = fillsViewport && viewport.rows < DECORATED_ROWS;
    const plainFooter = fillsViewport && viewport.rows < decoratedRows;
    const headerRows = plainHeader ? 0 : headerVariant === 'game' ? LOGO_CIRCUIT.length : headerVariant === 'menu' ? LOGO_BOX.length + 1 : 0;
    const frameWidth = fillsViewport ? Math.max(width, viewport.columns - 4) : width;
    const frameMinHeight = fillsViewport
        ? Math.max(minHeight ?? 0, viewport.rows - headerRows - 1)
        : minHeight;
    const contentWidth = Math.max(1, width - 2 - padding * 2);
    // Center or adjust the title with technical annotations
    const gachonTitle = `─[ GACHON_DYNAMICS // ${title.toUpperCase()} ${titleMeta} ]─`;
    const renderHeaderExternal = () => {
        if (plainHeader)
            return null;
        if (headerVariant === 'menu') {
            return (React.createElement(Box, { flexDirection: "row", marginBottom: 1, alignItems: "center", justifyContent: "center" },
                React.createElement(Box, { flexDirection: "column", marginRight: 2 }, LOGO_BOX.map((line, i) => {
                    // Plaque face in full color; only the ▒ drop-shadow is dimmed.
                    const face = line.replace(/▒+$/, '');
                    const shade = line.slice(face.length);
                    return (React.createElement(Text, { key: i },
                        React.createElement(Text, { color: borderColor, bold: i === 1 || i === 2 }, face),
                        React.createElement(Text, { color: "gray", dimColor: true }, shade)));
                })),
                React.createElement(Box, { flexDirection: "column" }, LOGO_NEURAL(title).map((line, i) => (React.createElement(Text, { key: i, color: borderColor }, line))))));
        }
        if (headerVariant === 'game') {
            return (React.createElement(Box, { flexDirection: "row", marginBottom: 0, alignItems: "center", paddingX: 1 },
                React.createElement(Box, { flexDirection: "column", marginRight: 3, flexShrink: 0 }, LOGO_CIRCUIT.map((line, i) => (React.createElement(Text, { key: i, color: borderColor, dimColor: true }, line)))),
                React.createElement(Box, { flexDirection: "column" },
                    React.createElement(Text, { color: borderColor, bold: true }, "\u2500[ GACHON_DYNAMICS // ARCADE_TERMINAL ]\u2500"),
                    React.createElement(Text, { color: borderColor },
                        "\u2500[ GAME_MODULE: ",
                        title.toUpperCase(),
                        " ]\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500"),
                    React.createElement(Text, { color: borderColor, dimColor: true }, "  [ SEC: LOCAL ] [ BUILD: UNAUTHORIZED_0.9.4 ]"))));
        }
        if (headerVariant === 'chat') {
            return (React.createElement(Box, { flexDirection: "row", marginBottom: 1, alignItems: "flex-end", justifyContent: "flex-start", paddingX: 1 },
                React.createElement(AnimatedChatHeader, { isThinking: isThinking, color: borderColor }),
                React.createElement(Box, { flexDirection: "column" }, LOGO_NEURAL(title).map((line, i) => (React.createElement(Text, { key: i, color: borderColor }, line))))));
        }
        return null;
    };
    const renderHeaderInternal = () => {
        if (headerVariant === 'menu' || headerVariant === 'chat' || headerVariant === 'game')
            return null;
        return (React.createElement(Box, { marginX: 1 },
            React.createElement(Text, { bold: true, color: "white" }, gachonTitle)));
    };
    const renderFooter = () => {
        if (plainFooter)
            return null;
        if (footerVariant === 'menu') {
            return (React.createElement(Box, { flexDirection: "row", marginTop: 1, alignItems: "center", justifyContent: "center" },
                React.createElement(Box, { flexDirection: "column", marginRight: 4 }, LOGO_SIGIL.map((line, i) => (React.createElement(Text, { key: i, color: borderColor }, line)))),
                React.createElement(Box, { flexDirection: "column" }, LOGO_SECURE(playerName).map((line, i) => (React.createElement(Text, { key: i, color: borderColor }, line))))));
        }
        if (footerVariant === 'game') {
            // In the stretched arcade frame the wireframe is centred under the game
            // instead of hugging the left border.
            return (React.createElement(Box, { flexDirection: "column", marginTop: 1, paddingX: 1, alignItems: fillsViewport ? 'center' : 'flex-start' },
                React.createElement(Box, { flexDirection: "column" },
                    React.createElement(Text, { color: borderColor, dimColor: true }, LOGO_WIREFRAME[0]),
                    React.createElement(Text, { color: borderColor, dimColor: true }, LOGO_WIREFRAME[4]))));
        }
        if (footerVariant === 'chat') {
            return (React.createElement(Box, { flexDirection: "column", marginTop: 1, alignItems: "center" }, LOGO_DIAGNOSTIC(playerName).map((line, i) => (React.createElement(Text, { key: i, color: borderColor, dimColor: stringWidth(line.replace(/\\s/g, '').replace(/▒/g, '').replace(/▓/g, '')) === 0 }, line)))));
        }
        return null;
    };
    return (React.createElement(Box, { flexDirection: "column" },
        renderHeaderExternal(),
        React.createElement(Box, { flexDirection: "column", width: frameWidth + 2, flexShrink: 0 },
            React.createElement(Box, { flexDirection: "row", position: "relative" },
                React.createElement(Box, { borderStyle: borderStyle, borderColor: borderColor, flexDirection: "column", width: frameWidth, minHeight: frameMinHeight, flexShrink: 0 },
                    renderHeaderInternal(),
                    fillsViewport ? (React.createElement(Box, { paddingX: padding, paddingY: padding, flexDirection: "column", flexGrow: 1, justifyContent: "center", alignItems: "center", overflow: "hidden" },
                        React.createElement(Box, { flexDirection: "column", width: contentWidth, flexShrink: 0 }, children))) : (React.createElement(Box, { paddingX: padding, paddingY: padding, flexDirection: "column", flexGrow: minHeight ? 1 : 0, overflow: "hidden" }, children)),
                    renderFooter()),
                React.createElement(Box, { position: "absolute", marginLeft: frameWidth, marginTop: 1, width: 2, height: "100%", overflow: "hidden", flexDirection: "column" }, Array.from({ length: 150 }).map((_, i) => (React.createElement(Text, { key: i, color: "gray", dimColor: true }, "\u2592\u2592"))))),
            React.createElement(Box, { marginLeft: 2, width: frameWidth, overflow: "hidden", flexDirection: "row" },
                React.createElement(Text, { color: "gray", dimColor: true }, '▒'.repeat(frameWidth))))));
}
