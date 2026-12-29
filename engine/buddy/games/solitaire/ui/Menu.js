import React from '../../../../vendor/react.js';
import { Box, Text } from '../../../../ink.js';
import { Clickable } from '../../../components/Mouse.js';
import { Card, KeyLine, count, wrapText } from '../../sector-crawl/ui/parts.js';
import { MAIN_WIDTH } from './Frame.js';
const HELP = [
    'Bring all 52 cards home: four piles, one per suit, from Ace to King.',
    'A card goes on one that is one higher and of the other colour, with the cards on top of it. Solid ♠ ♣ are black, hollow ♡ ♢ are red. Only a King goes in an empty column.',
    'Two keys make a move: 5 2 takes the cards of column 5 to column 2. If only the lower part of them fits, that part goes. T 2 plays the waste card on column 2.',
    'E draws. When the stock is empty it turns the waste over, as often as you like. With Draw 3 only the front card can be played.',
    'F sends a card home, or drop it there with ↑ and Space.',
    'Mouse: drag cards, or click them and then the target. Click the stock to draw. A double or right click sends a card home.',
    'Every deal can be won. Undo and hints cost nothing.',
];
const CHOICES = [
    ['Esc', 'Keep going'],
    ['S', 'Save and quit. The deal waits exactly like this'],
    ['R', 'Start this deal over. Same cards, the clock goes on'],
    ['G', 'Give up'],
    ['?', 'How to play'],
];
/** What covers the cards while the game is paused. */
export function Menu({ overlay, home, onKey }) {
    if (overlay === 'help') {
        return (React.createElement(Card, { title: "HOW TO PLAY", color: "cyan", width: MAIN_WIDTH, height: 28 },
            React.createElement(Box, { marginTop: 1, flexDirection: "column" }, HELP.map(text => (React.createElement(Box, { key: text, flexDirection: "column", marginBottom: 1 }, wrapText(text, MAIN_WIDTH - 6).map(line => React.createElement(Text, { key: line }, line)))))),
            React.createElement(Text, { bold: true }, "Any key goes back.")));
    }
    if (overlay === 'giveup') {
        return (React.createElement(Card, { title: "GIVE UP THIS DEAL?", color: "yellow", width: MAIN_WIDTH, height: 24 },
            React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                React.createElement(Text, null, home ? `You are paid for the ${count(home, 'card')} at home.` : 'No card is home yet, so there is nothing to pay.'),
                React.createElement(Text, null, "This deal cannot be picked up again."),
                React.createElement(Box, { marginTop: 1 },
                    React.createElement(Clickable, { onClick: () => onKey('y') },
                        React.createElement(Text, { bold: true }, 'Y End it   ')),
                    React.createElement(Clickable, { onClick: () => onKey('esc') },
                        React.createElement(Text, { bold: true }, "Esc Keep going"))))));
    }
    return (React.createElement(Card, { title: "PAUSED", color: "yellow", width: MAIN_WIDTH, height: 24 },
        React.createElement(Box, { marginTop: 1, flexDirection: "column" }, CHOICES.map(([k, text]) => (React.createElement(Clickable, { key: k, onClick: () => onKey(k.toLowerCase()) },
            React.createElement(KeyLine, { k: k, color: "yellow" }, text)))))));
}
