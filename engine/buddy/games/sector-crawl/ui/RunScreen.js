import React from '../../../../vendor/react.js';
import { Box, Text } from '../../../../ink.js';
import { PetPanel } from '../../../components/PetPanel.js';
import { ENEMIES, LAST_FLOOR, MAX_MODULES, actOf, isBoss } from '../balance.js';
import { inView, interactable, me, threatened } from '../board.js';
import { ACT_NAMES, MODULES } from '../content.js';
import { blinkProblem, campfireOffers, currentEvent, hex } from '../engine.js';
import { key as tileKey } from '../generation.js';
import { arrivals, cellGlyph, describeTile, enemyColor, intentText } from './mapText.js';
import { Card, Frame, KeyLine, bar, count, wrapText } from './parts.js';
const MAIN_WIDTH = 64;
const SIDE_WIDTH = 26;
const CARD_HEIGHT = 17;
const LOG_ROWS = 4;
/** A row of cells, with neighbours of the same colour joined into one piece of text. */
function MapRow({ cells }) {
    const parts = [];
    for (const c of cells) {
        const last = parts[parts.length - 1];
        if (last && last.color === c.color && last.bold === c.bold && last.dim === c.dim)
            last.text += c.text;
        else
            parts.push({ ...c });
    }
    return (React.createElement(Box, { height: 1 }, parts.map((p, i) => React.createElement(Text, { key: i, color: p.color, bold: p.bold, dimColor: p.dim }, p.text))));
}
const HELP = [
    ['@', 'You'], ['!!  ::', 'You get caught here next turn. Something appears here'],
    ['letters', 'Enemies. Walk into one to fight. Green ones start stunned'],
    ['$  + e b', 'Cache (check its label), Med-Patch, EMP, Blink'], ['x', 'Known trap. E next to it tries to disarm it'],
    ['~~  ▒▒', 'Static hurts. Cracked walls break in two hits'], ['T  R  ?', 'Terminal, shield relay, event. Walk into them'],
    ['>  ^', 'Stairs down, beacon out. Press E on them'], ['G', 'EMP: stuns everything within 2 tiles'], ['B', 'Blink: jump up to 4 tiles, pick where'],
];
const MainCard = (props) => React.createElement(Card, { ...props, width: MAIN_WIDTH, height: CARD_HEIGHT });
function OverlayCard({ overlay, run }) {
    if (overlay === 'menu') {
        return (React.createElement(MainCard, { title: "PAUSED", color: "yellow" },
            React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                React.createElement(KeyLine, { k: "Esc", color: "yellow" }, "Keep going"),
                React.createElement(KeyLine, { k: "S", color: "yellow" }, "Save and quit. The run waits for you exactly like this"),
                React.createElement(KeyLine, { k: "L", color: "yellow" }, "End the run here"),
                React.createElement(KeyLine, { k: "?", color: "yellow" }, "How to read the map"))));
    }
    if (overlay === 'leave') {
        return (React.createElement(MainCard, { title: "END THE RUN?", color: "yellow" },
            React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                React.createElement(Text, null, `${run.pet.name} keeps the ${run.banked} shards that are safe and loses the`),
                React.createElement(Text, null, `other ${run.atRisk}. This run cannot be picked up again.`),
                React.createElement(Box, { marginTop: 1 },
                    React.createElement(Text, { bold: true }, "Y End it   Esc Keep going")))));
    }
    return (React.createElement(MainCard, { title: "HOW TO READ THE MAP", color: "cyan" },
        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
            HELP.map(([glyph, text]) => React.createElement(Box, { key: glyph },
                React.createElement(Box, { width: 11 },
                    React.createElement(Text, { bold: true, color: "cyan" }, glyph)),
                React.createElement(Text, { wrap: "truncate-end" }, text))),
            React.createElement(Text, null, " "),
            React.createElement(Text, null, "In battle every enemy shows its next move. Guard against"),
            React.createElement(Text, null, "the BIG ones, hit when it is open. Any key goes back."))));
}
function EventCard({ run }) {
    const event = currentEvent(run);
    if (!event)
        return null;
    return (React.createElement(MainCard, { title: event.title, color: "magenta" },
        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
            React.createElement(Text, null, event.text),
            event.echo && React.createElement(Text, { dimColor: true }, event.echo)),
        React.createElement(Box, { marginTop: 1, flexDirection: "column" }, event.choices.map((c, i) => React.createElement(KeyLine, { key: c.label, k: String(i + 1), color: "magenta" }, c.label)))));
}
function CampfireCard({ run, line }) {
    const offers = campfireOffers(run);
    const row = (o, i) => (React.createElement(KeyLine, { key: i, k: String(i + 1), color: "yellow", dim: !o.open }, `${o.label}${o.price ? `, ${o.price} shards` : ''}`));
    return (React.createElement(MainCard, { title: run.campfire?.ally ? `CAMPFIRE WITH ${run.campfire.ally.name.toUpperCase()}` : 'MAINTENANCE STATION', color: "yellow" },
        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
            React.createElement(Text, { dimColor: true }, run.campfire?.rested ? 'You have had your rest.' : 'Pick one of these:'),
            offers.slice(0, 2).map(row),
            React.createElement(Text, null, " "),
            React.createElement(Text, { dimColor: true }, `Trade loose shards (you have ${run.atRisk}):`),
            offers.slice(2).map((o, i) => row(o, i + 2)),
            React.createElement(Text, null, " "),
            React.createElement(KeyLine, { k: "Space", color: "yellow" }, "Move on"),
            line && React.createElement(Text, { italic: true, wrap: "truncate-end" }, `${run.pet.name}: "${line}"`))));
}
function ModuleLine({ k, id }) {
    return (React.createElement(Box, { flexDirection: "column", marginBottom: 1 },
        React.createElement(KeyLine, { k: k, color: "green" },
            MODULES[id].name,
            React.createElement(Text, { dimColor: true }, `  [${MODULES[id].tag}]`)),
        React.createElement(Box, { paddingLeft: 3 },
            React.createElement(Text, { dimColor: true }, MODULES[id].text))));
}
function DraftCard({ run }) {
    return (React.createElement(MainCard, { title: `SECTOR ${hex(run.floor.number)} CLEAR: PICK A PATCH MODULE`, color: "green" },
        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
            run.draft.map((id, i) => React.createElement(ModuleLine, { key: id, k: String(i + 1), id: id })),
            React.createElement(Text, null, `${run.canReroll ? 'R New offer (once)   ' : ''}K Skip`))));
}
function ReplaceCard({ run }) {
    return (React.createElement(MainCard, { title: `${MODULES[run.incoming].name.toUpperCase()} REPLACES WHICH ONE?`, color: "green" },
        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
            run.modules.map((id, i) => React.createElement(ModuleLine, { key: id, k: String(i + 1), id: id })),
            React.createElement(Text, null, "K Back to the offer"))));
}
function HomeCard({ run, note }) {
    return (React.createElement(MainCard, { title: "THE KERNEL IS QUIET", color: "green" },
        React.createElement(Box, { marginTop: 1, flexDirection: "column" },
            React.createElement(Text, null, `${run.pet.name} did it. All three Acts, and what was at the bottom.`),
            React.createElement(Text, { color: "yellow" }, note),
            React.createElement(Text, null, " "),
            React.createElement(KeyLine, { k: "1", color: "green" }, "Go home"),
            React.createElement(KeyLine, { k: "2", color: "green" }, "Go on into Overflow Deep"),
            React.createElement(Text, null, " "),
            React.createElement(Text, { dimColor: true }, "The Deep has no bottom and gets harder. It pays nothing more, but the archive keeps your deepest sector."))));
}
function MapBoard({ run, threats, cursor, low }) {
    const arriving = arrivals(run);
    return (React.createElement(Box, { borderStyle: "round", borderColor: low ? 'red' : 'cyan', flexDirection: "column", alignItems: "center", width: MAIN_WIDTH, flexShrink: 0 }, run.floor.tiles.map((row, y) => (React.createElement(MapRow, { key: y, cells: row.map((_, x) => {
            const g = cellGlyph(run, { x, y }, threats, arriving);
            return cursor?.x === x && cursor.y === y ? { text: `[${g.text[0]}`, color: 'white', bold: true } : g;
        }) })))));
}
function promptFor(run, threats) {
    const hit = threats.get(tileKey(run.player.x, run.player.y));
    if (hit)
        return 'It is about to catch you! Step away, or walk into it to strike first.';
    const use = interactable(run);
    const chance = Math.round(me(run).hackChance * 100);
    switch (use?.tile) {
        case '>': return 'E Go deeper. Half your loose shards become safe.';
        case '^': return run.floor.number === LAST_FLOOR ? 'E Go home.' : `E Leave now with all ${run.banked + run.atRisk} shards and a bonus.`;
        case 'T': return `E Hack the terminal (${chance}%, one try).`;
        case 'R': return `E Cut the shield relay (${Math.min(100, chance + 10)}%, only while the shield is up).`;
        case 'trap': return `E Disarm the trap (${Math.min(100, chance + 20)}%).`;
        case '?': return 'E Take a closer look.';
        default: return '';
    }
}
function Nearby({ run }) {
    const far = (e) => (isBoss(e.kind) ? 0 : Math.hypot(e.x - run.player.x, e.y - run.player.y));
    const near = run.floor.enemies.filter(e => !e.hidden && (e.awake || inView(run, e))).sort((a, b) => far(a) - far(b));
    return (React.createElement(Box, { borderStyle: "round", borderColor: "gray", paddingX: 1, flexDirection: "column", height: 6 },
        React.createElement(Text, { bold: true }, near.length > 3 ? `NEARBY (${near.length})` : 'NEARBY'),
        near.length === 0 && React.createElement(Text, { dimColor: true }, "All quiet."),
        near.slice(0, 3).map(e => (React.createElement(Text, { key: e.id, color: e.awake ? enemyColor(e) : 'gray', wrap: "truncate-end" }, `${ENEMIES[e.kind].glyph} ${e.hp}hp ${e.awake ? intentText(run, e) : 'asleep'}`)))));
}
function Sidebar({ run, companion, low }) {
    const { belt } = run;
    const hit = Math.max(1, me(run).damage + run.bonusDamage - (run.weakened > 0 ? 1 : 0));
    return (React.createElement(Box, { flexDirection: "column", marginLeft: 2, width: SIDE_WIDTH, flexShrink: 0 },
        React.createElement(PetPanel, { color: "cyan", width: SIDE_WIDTH, companion: companion, score: run.kills, lives: run.hp, danger: low }),
        React.createElement(Box, { borderStyle: "round", borderColor: low ? 'red' : 'cyan', paddingX: 1, flexDirection: "column" },
            React.createElement(Text, { bold: true, color: low ? 'red' : 'green', wrap: "truncate-end" }, `HP ${run.hp}/${run.maxHp} ${bar(run.hp, run.maxHp, 12)}`),
            React.createElement(Text, null,
                `Hit ${hit}`,
                run.shields > 0 && React.createElement(Text, { color: "blue" }, `   Shield ${run.shields}`)),
            React.createElement(Text, null, `Med ${belt.patch}  EMP ${belt.emp}  Blink ${belt.blink}`),
            React.createElement(Text, null, run.scanCooldown > 0 ? `Scan in ${run.scanCooldown}` : 'Scan ready'),
            React.createElement(Text, { wrap: "truncate-end" },
                React.createElement(Text, { color: "yellow" }, `${run.atRisk} loose`),
                '  ',
                React.createElement(Text, { color: "green" }, `${run.banked} safe`)),
            Array.from({ length: MAX_MODULES }, (_, i) => run.modules[i]).map((id, i) => (React.createElement(Text, { key: i, dimColor: !id, wrap: "truncate-end" }, id ? MODULES[id].name : '- empty module slot')))),
        React.createElement(Nearby, { run: run })));
}
const HINTS = {
    inspect: 'Arrows/WASD Move the marker  X or Esc Done',
    blink: 'Arrows/WASD Pick a tile  Enter Blink there  Esc Cancel',
};
export function RunScreen({ run, overlay, cursor, companion, line, homeNote, warning }) {
    const threats = threatened(run);
    const low = run.hp <= run.maxHp * 0.35;
    const marking = overlay === 'inspect' || overlay === 'blink';
    const looked = marking ? describeTile(run, cursor) : null;
    let main;
    if (overlay === 'menu' || overlay === 'leave' || overlay === 'help')
        main = React.createElement(OverlayCard, { overlay: overlay, run: run });
    else if (run.phase === 'event')
        main = React.createElement(EventCard, { run: run });
    else if (run.phase === 'campfire')
        main = React.createElement(CampfireCard, { run: run, line: line });
    else if (run.phase === 'draft')
        main = React.createElement(DraftCard, { run: run });
    else if (run.phase === 'replace')
        main = React.createElement(ReplaceCard, { run: run });
    else if (run.phase === 'home')
        main = React.createElement(HomeCard, { run: run, note: homeNote });
    else
        main = React.createElement(MapBoard, { run: run, threats: threats, cursor: marking ? cursor : null, low: low });
    let prompt = '';
    if (overlay === 'blink')
        prompt = blinkProblem(run, cursor) ?? 'Enter: land here.';
    else if (looked)
        prompt = looked.line;
    else if (run.phase === 'explore')
        prompt = promptFor(run, threats);
    const messages = looked?.tip ? [looked.tip] : run.log.slice(-LOG_ROWS);
    const lines = messages.flatMap((text, i) => wrapText(text, MAIN_WIDTH - 2).map(l => ({ text: l, fresh: i === messages.length - 1 }))).slice(-LOG_ROWS);
    while (lines.length < LOG_ROWS)
        lines.unshift({ text: ' ', fresh: false });
    const act = actOf(run.floor.number);
    const deep = run.mode === 'endless';
    const place = deep ? `OVERFLOW DEEP   SECTOR ${hex(run.floor.number)}` : `ACT ${'I'.repeat(act)}: ${ACT_NAMES[act - 1]}   SECTOR ${hex(run.floor.number)} OF ${hex(LAST_FLOOR)}`;
    return (React.createElement(Frame, null,
        React.createElement(Box, { flexDirection: "row", justifyContent: "center" },
            React.createElement(Box, { flexDirection: "column", width: MAIN_WIDTH, flexShrink: 0 },
                React.createElement(Box, { justifyContent: "space-between" },
                    React.createElement(Text, { bold: true, color: "cyan" }, place),
                    React.createElement(Text, { dimColor: true }, `${run.daily && !deep ? 'daily  ' : ''}${count(run.turn, 'turn')}`)),
                main,
                React.createElement(Box, { height: 1 },
                    React.createElement(Text, { bold: true, color: threats.has(tileKey(run.player.x, run.player.y)) && !marking ? 'red' : 'yellow', wrap: "truncate-end" }, prompt || ' ')),
                React.createElement(Box, { flexDirection: "column", height: LOG_ROWS }, lines.map((l, i) => React.createElement(Text, { key: i, dimColor: !l.fresh, wrap: "truncate-end" }, l.text))),
                warning
                    ? React.createElement(Text, { color: "red", wrap: "truncate-end" }, warning)
                    : React.createElement(Text, { dimColor: true, wrap: "truncate-end" }, HINTS[overlay] ?? (overlay !== 'none' || run.phase !== 'explore' ? ' ' : 'WASD Move .Wait F Scan I Heal G EMP B Blink X Look ? Help'))),
            React.createElement(Sidebar, { run: run, companion: companion, low: low }))));
}
