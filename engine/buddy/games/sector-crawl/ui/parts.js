import React from '../../../../vendor/react.js';
import { Box, Text } from '../../../../ink.js';
import { GachonBox } from '../../../components/GachonBox.js';
/** Rows the logo footer needs on top of the board; shorter windows drop it. */
const DECORATED_ROWS = 40;
export const FRAME_WIDTH = 96;
/** The window every Sector Crawl screen sits in. */
export function Frame({ children }) {
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "SECTOR_CRAWL", width: FRAME_WIDTH, borderColor: "cyan", headerVariant: "game", footerVariant: "game", padding: 0, decoratedRows: DECORATED_ROWS }, children),
        React.createElement(Box, { flexGrow: 1 })));
}
export function Card({ title, color, width, height, children }) {
    return (React.createElement(Box, { borderStyle: "round", borderColor: color, flexDirection: "column", paddingX: 2, width: width, height: height, overflow: "hidden", flexShrink: 0 },
        React.createElement(Text, { bold: true, color: color, wrap: "truncate-end" }, title),
        children));
}
/** A line that starts with the key that picks it. */
export function KeyLine({ k, color = 'cyan', dim, children }) {
    return (React.createElement(Text, { dimColor: dim, wrap: "truncate-end" },
        React.createElement(Text, { bold: true, color: dim ? undefined : color }, k),
        '  ',
        children));
}
export function wrapText(text, width) {
    const lines = [];
    let line = '';
    for (const word of text.split(' ')) {
        if (line && line.length + 1 + word.length > width) {
            lines.push(line);
            line = word;
        }
        else
            line = line ? `${line} ${word}` : word;
    }
    if (line)
        lines.push(line);
    return lines;
}
export const bar = (value, max, width) => {
    const full = Math.max(0, Math.min(width, Math.ceil((value / Math.max(1, max)) * width)));
    return '█'.repeat(full) + '░'.repeat(width - full);
};
export const count = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
