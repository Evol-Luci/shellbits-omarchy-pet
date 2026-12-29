import React from '../vendor/react.js';
import { Box, Text } from '../ink.js';
export function ProgressBar({ value, color, width = 20, showPercent = true }) {
    const filledWidth = Math.max(0, Math.min(width, Math.round((value / 100) * width)));
    const emptyWidth = width - filledWidth;
    return (React.createElement(Box, null,
        React.createElement(Text, { color: color }, '█'.repeat(filledWidth)),
        React.createElement(Text, { color: "#333333" }, '█'.repeat(emptyWidth)),
        showPercent && React.createElement(Text, null,
            " ",
            Math.round(value),
            "%")));
}
