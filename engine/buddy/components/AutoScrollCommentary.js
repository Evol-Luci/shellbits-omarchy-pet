import React, { useEffect, useMemo, useState } from '../../vendor/react.js';
import { Box, Text } from '../../ink.js';
import { wrap } from '../../utils/wrap.js';
/**
 * Fixed-height commentary strip that NEVER expands vertically.
 * When wrapped commentary exceeds `visibleLines`, it smoothly auto-scrolls
 * line-by-line through the text and loops back to the top after a brief pause.
 */
export function AutoScrollCommentary({ text, placeholder = 'Awaiting companion commentary...', prefix, prefixColor = 'green', width, visibleLines = 2, borderColor = 'gray', textColor, dimText = true, italic = true, stepIntervalMs = 1700, }) {
    // Inner text width accounts for border (2), paddingX (2), optional prefix + gap, and scroll badge (5)
    const prefixBlockWidth = prefix ? Math.min(12, prefix.length + 2) : 0;
    const scrollBadgeWidth = 5;
    const innerWidth = Math.max(20, width - 4 - prefixBlockWidth - scrollBadgeWidth);
    const normalized = (text || '').replace(/\s+/g, ' ').trim();
    const lines = useMemo(() => {
        const source = normalized !== '' ? normalized : placeholder;
        return wrap(source, innerWidth).map((l) => l.slice(0, innerWidth));
    }, [normalized, placeholder, innerWidth]);
    const maxOffset = Math.max(0, lines.length - visibleLines);
    const [offset, setOffset] = useState(0);
    // Reset scroll position whenever commentary text changes
    useEffect(() => {
        setOffset(0);
    }, [normalized]);
    // Smooth auto-scroll loop when commentary overflows visibleLines
    useEffect(() => {
        if (maxOffset <= 0)
            return;
        // Pause slightly longer at the start (offset === 0) and end (offset === maxOffset)
        const delay = offset === 0 || offset === maxOffset ? Math.round(stepIntervalMs * 1.35) : stepIntervalMs;
        const timer = setTimeout(() => {
            setOffset((prev) => (prev >= maxOffset ? 0 : prev + 1));
        }, delay);
        return () => clearTimeout(timer);
    }, [offset, maxOffset, stepIntervalMs, normalized]);
    const displayed = [];
    for (let i = 0; i < visibleLines; i++) {
        displayed.push(lines[offset + i] ?? '');
    }
    const isScrolling = maxOffset > 0;
    const scrollTag = isScrolling ? `${offset + 1}/${maxOffset + 1}` : '';
    return (React.createElement(Box, { flexDirection: "row", borderStyle: "single", borderColor: borderColor, paddingX: 1, width: width, height: visibleLines + 2, overflow: "hidden" },
        prefix ? (React.createElement(Box, { width: prefixBlockWidth, flexShrink: 0 },
            React.createElement(Text, { color: prefixColor }, prefix))) : null,
        React.createElement(Box, { flexDirection: "column", flexGrow: 1, overflow: "hidden" }, displayed.map((line, i) => (React.createElement(Text, { key: i, color: normalized === '' ? undefined : textColor, dimColor: normalized === '' ? true : dimText, italic: italic, wrap: "truncate-end" }, line || ' ')))),
        React.createElement(Box, { width: scrollBadgeWidth, flexShrink: 0, flexDirection: "column", alignItems: "flex-end", justifyContent: "space-between" },
            React.createElement(Text, { dimColor: true }, isScrolling ? '↕' : ' '),
            visibleLines >= 2 && React.createElement(Text, { dimColor: true }, scrollTag || ' '))));
}
