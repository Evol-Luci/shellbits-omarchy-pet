import React from '../../../../vendor/react.js';
import { Box } from '../../../../ink.js';
import { GachonBox } from '../../../components/GachonBox.js';
export const MAIN_WIDTH = 64;
export const SIDE_WIDTH = 26;
/** Rows the logo footer needs below the 28 rows of the table. */
const DECORATED_ROWS = 43;
/** The window every Solitaire screen sits in. */
export function Frame({ children }) {
    return (React.createElement(Box, { flexDirection: "column", flexGrow: 1 },
        React.createElement(Box, { flexGrow: 1 }),
        React.createElement(GachonBox, { title: "SOLITAIRE", width: 96, borderColor: "cyan", headerVariant: "game", footerVariant: "game", padding: 0, decoratedRows: DECORATED_ROWS }, children),
        React.createElement(Box, { flexGrow: 1 })));
}
