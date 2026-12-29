import React from '../../../../vendor/react.js';
import { Box, Text } from '../../../../ink.js';
import { getGlobalConfig } from '../../../../utils/config.js';
import { getCompanion } from '../../../roster.js';
import { BADGES, BADGE_IDS, sectorCrawlRecord } from '../../../sectorCrawlRecord.js';
import { CHAPTERS, LORE } from '../content.js';
import { hex } from '../engine.js';
import { Card, Frame, count } from './parts.js';
export const TABS = ['Codex', 'Journal', 'Badges', 'Records'];
const WIDTH = 92;
const HEIGHT = 19;
const day = (ms) => new Date(ms).toLocaleDateString('en-CA');
function Codex({ found, page }) {
    const current = LORE[page];
    const pages = LORE.filter(p => p.chapter === current.chapter);
    const known = found.includes(current.id);
    return (React.createElement(React.Fragment, null,
        React.createElement(Text, { bold: true }, `Chapter ${current.chapter + 1}: ${CHAPTERS[current.chapter]}`),
        React.createElement(Text, null, " "),
        pages.map(p => (React.createElement(Text, { key: p.id, color: p === current ? 'cyan' : undefined, dimColor: !found.includes(p.id) && p !== current }, `${p === current ? '▶' : ' '} ${p.id}  ${found.includes(p.id) ? p.title : 'not found yet'}`))),
        React.createElement(Text, null, " "),
        React.createElement(Text, null, known ? current.text : 'Pages turn up in terminals, events and behind bosses.')));
}
export function Archive({ tab, page }) {
    const config = getGlobalConfig();
    const record = sectorCrawlRecord(config);
    const pet = getCompanion();
    const journal = [...(record.pets[pet?.id ?? '']?.journal ?? [])].reverse();
    const shown = Object.keys(record.badges).length;
    const title = {
        Codex: `LORE CODEX  ${record.lore.length}/${LORE.length}`,
        Journal: `${(pet?.name ?? 'Your pet').toUpperCase()}'S JOURNAL`,
        Badges: `BADGES  ${shown}/${BADGE_IDS.length}`,
        Records: 'RECORDS',
    };
    return (React.createElement(Frame, null,
        React.createElement(Box, { justifyContent: "center" }, TABS.map((t, i) => React.createElement(Box, { key: t, marginRight: 3 },
            React.createElement(Text, { bold: t === tab, color: t === tab ? 'cyan' : undefined, dimColor: t !== tab }, `${i + 1} ${t}`)))),
        React.createElement(Box, { justifyContent: "center" },
            React.createElement(Card, { title: title[tab], color: "cyan", width: WIDTH, height: HEIGHT },
                React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                    tab === 'Codex' && React.createElement(Codex, { found: record.lore, page: page }),
                    tab === 'Journal' && (journal.length
                        ? journal.map((j, i) => React.createElement(Text, { key: i, wrap: "truncate-end" },
                            React.createElement(Text, { dimColor: true }, `${day(j.at)}  `),
                            j.line))
                        : React.createElement(Text, { dimColor: true }, "Nothing written yet. Every run adds a line.")),
                    tab === 'Badges' && BADGE_IDS.map(id => (React.createElement(Text, { key: id, dimColor: !record.badges[id], wrap: "truncate-end" },
                        React.createElement(Text, { color: record.badges[id] ? 'yellow' : undefined }, record.badges[id] ? '★ ' : '· '),
                        React.createElement(Text, { bold: true }, BADGES[id].name.padEnd(20)),
                        BADGES[id].text))),
                    tab === 'Records' && (React.createElement(React.Fragment, null,
                        React.createElement(Text, null, `Best expedition   ${(config.highScores?.sectorcrawl ?? 0).toLocaleString('en-US')}`),
                        React.createElement(Text, null, `Expeditions       ${record.runs.toLocaleString('en-US')}`),
                        React.createElement(Text, null, `Overflow Deep     ${record.deepest ? `sector ${hex(record.deepest)}` : 'not reached yet'}`),
                        React.createElement(Text, null, " "),
                        React.createElement(Text, { bold: true }, "Daily runs"),
                        record.dailies.length === 0 && React.createElement(Text, { dimColor: true }, "None yet."),
                        record.dailies.slice(-8).reverse().map(d => React.createElement(Text, { key: d.date }, `${d.date}   ${count(d.score, 'point')}`))))))),
        React.createElement(Box, { justifyContent: "center" },
            React.createElement(Text, { dimColor: true }, `Left/Right or 1-4 Switch${tab === 'Codex' ? '   Up/Down Pages' : ''}   Esc Back`))));
}
