import React from '../../../../vendor/react.js';
import { Box, Text } from '../../../../ink.js';
import { formatSolveTime } from '../../../../utils/formatTime.js';
import { Clickable } from '../../../components/Mouse.js';
import { PetPose } from '../../../components/PetPanel.js';
import { getCompanion } from '../../../roster.js';
import { Card, count } from '../../sector-crawl/ui/parts.js';
import { cardsHome } from '../rules.js';
import { clockText } from './cards.js';
import { Frame } from './Frame.js';
/** A paused deal comes first. While another window plays, there is nothing to start here. */
export const lobbyItems = (slot) => (slot.status === 'busy'
    ? ['back']
    : [...(slot.status === 'ok' ? ['continue'] : []), 'draw1', 'draw3', 'back']);
const NOTES = {
    busy: 'This deal is open in another window. Close it there first.',
    unreadable: 'The paused deal could not be read. It was put aside and nothing else was touched.',
};
export function Lobby({ slot, selected, confirming, problem, clears, fastestMs, controls, reward, onPick, onKey }) {
    const home = slot.status === 'ok' ? cardsHome(slot.table) : 0;
    const text = {
        continue: slot.status === 'ok' ? ['Continue', `Draw ${slot.deal.draw}, ${count(home, 'card')} home, ${clockText(slot.deal.elapsedMs)}`] : ['', ''],
        draw1: ['New deal, Draw 1', 'One card at a time. The gentler game.'],
        draw3: ['New deal, Draw 3', 'Three at a time, only the front one plays. A real puzzle.'],
        back: ['Back', 'To the arcade'],
    };
    const note = problem ?? NOTES[slot.status];
    return (React.createElement(Frame, null,
        React.createElement(Box, { justifyContent: "center" },
            React.createElement(Card, { title: (getCompanion()?.name ?? 'Solitaire').toUpperCase(), color: "cyan", width: 26, height: 21 },
                React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                    React.createElement(PetPose, { reaction: "watching" }),
                    React.createElement(Text, null, " "),
                    React.createElement(Text, null,
                        count(clears, 'deal'),
                        " cleared"),
                    React.createElement(Text, null, fastestMs ? `Fastest ${formatSolveTime(fastestMs)}` : 'No time to beat yet'),
                    React.createElement(Text, null, " "),
                    React.createElement(Text, { color: "green" }, "Every deal"),
                    React.createElement(Text, { color: "green" }, "can be won."))),
            React.createElement(Box, { marginLeft: 1 },
                React.createElement(Card, { title: "SOLITAIRE", color: "cyan", width: 65, height: 21 }, confirming ? (React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                    React.createElement(Text, null, home ? `This ends your paused deal and pays for its ${count(home, 'card')} home.` : 'This ends your paused deal. No card is home, so it pays nothing.'),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Clickable, { onClick: () => onKey('y') },
                            React.createElement(Text, { bold: true }, 'Y Deal new cards   ')),
                        React.createElement(Clickable, { onClick: () => onKey('esc') },
                            React.createElement(Text, { bold: true }, "Esc Keep it"))))) : (React.createElement(React.Fragment, null,
                    React.createElement(Box, { marginTop: 1, flexDirection: "column" }, lobbyItems(slot).map((item, i) => (React.createElement(Clickable, { key: item, onClick: () => onPick(item) },
                        React.createElement(Text, { bold: true, color: i === selected ? 'cyan' : undefined }, `${i === selected ? '▶' : ' '} ${text[item][0]}`),
                        item !== 'back' && React.createElement(Box, { paddingLeft: 2 },
                            React.createElement(Text, { dimColor: true }, text[item][1])))))),
                    React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "cyan" }, "CONTROLS"),
                        React.createElement(Text, { dimColor: true }, controls)),
                    React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                        React.createElement(Text, { bold: true, color: "yellow" }, "REWARDS"),
                        React.createElement(Text, { dimColor: true }, reward))))))),
        React.createElement(Box, { justifyContent: "center" },
            React.createElement(Text, { color: note ? 'red' : undefined, dimColor: !note, wrap: "truncate-end" }, note ?? 'Up/Down Choose   Space Start   Esc Back   or click. Close the window any time.'))));
}
