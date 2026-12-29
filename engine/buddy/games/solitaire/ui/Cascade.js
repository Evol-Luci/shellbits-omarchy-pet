import React, { useEffect, useState } from '../../../../vendor/react.js';
import { Box, Text } from '../../../../ink.js';
import { mulberry32 } from '../../../../utils/rng.js';
import { DECK, isRed, nameOf } from '../rules.js';
import { MAIN_WIDTH } from './Frame.js';
const ROWS = 26;
const STEP_MS = 40;
export const CASCADE_MS = 4000;
const STEPS = CASCADE_MS / STEP_MS;
/** Half a card, so 52 trails stay readable. */
const WIDTH = 5;
/** The board after `step` steps: every card so far, bouncing away from its home pile and leaving a trail. */
export function cascadeCells(step, seed = 7) {
    const cells = Array.from({ length: ROWS }, () => Array(MAIN_WIDTH).fill(null));
    const random = mulberry32(seed);
    for (let n = 0; n < DECK; n++) {
        // Kings leave first, one suit after the other.
        const card = (n % 4) * 13 + 12 - Math.floor(n / 4);
        const speed = (random() < 0.5 ? -1 : 1) * (0.7 + random() * 1.8);
        let x = 28 + (n % 4) * 9;
        let y = 0;
        let fall = random() * 0.4;
        const start = Math.floor(n * 1.5);
        for (let t = start; t < step && x > -WIDTH && x < MAIN_WIDTH; t++) {
            const label = nameOf(card);
            const text = isRed(card) ? `╞${label.padEnd(3, '═')}╡` : `├${label.padEnd(3, '─')}┤`;
            [...text].forEach((char, i) => {
                const column = Math.round(x) + i;
                if (column >= 0 && column < MAIN_WIDTH)
                    cells[Math.round(y)][column] = { text: char, red: isRed(card) };
            });
            x += speed;
            y += fall;
            fall += 0.22;
            if (y >= ROWS - 1) {
                y = ROWS - 1;
                fall *= -0.75;
            }
            else if (y < 0)
                y = 0;
        }
    }
    return cells;
}
/** The finale. It ends by itself after CASCADE_MS. */
export function Cascade({ onDone }) {
    const [step, setStep] = useState(1);
    const done = step >= STEPS;
    useEffect(() => {
        const started = Date.now();
        const timer = setInterval(() => setStep(Math.min(STEPS, Math.floor((Date.now() - started) / STEP_MS) + 1)), STEP_MS);
        return () => clearInterval(timer);
    }, []);
    useEffect(() => { if (done)
        onDone(); }, [done]);
    return (React.createElement(Box, { flexDirection: "column" },
        cascadeCells(step).map((row, y) => {
            // Neighbours of the same colour are drawn as one piece of text.
            const parts = [];
            for (const cell of row) {
                const last = parts.at(-1);
                if (last && (!cell || last.red === cell.red))
                    last.text += cell?.text ?? ' ';
                else
                    parts.push(cell ? { ...cell } : { text: ' ', red: false });
            }
            return React.createElement(Text, { key: y }, parts.map((p, i) => React.createElement(Text, { key: i, color: p.red ? 'red' : 'white' }, p.text)));
        }),
        React.createElement(Box, { justifyContent: "center" },
            React.createElement(Text, { bold: true, color: "green" }, "ALL 52 CARDS ARE HOME")),
        React.createElement(Box, { justifyContent: "center" },
            React.createElement(Text, { dimColor: true }, "Any key goes on"))));
}
