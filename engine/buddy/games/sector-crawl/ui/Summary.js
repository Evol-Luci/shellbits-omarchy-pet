import React from '../../../../vendor/react.js';
import { Box, Text } from '../../../../ink.js';
import { getGlobalConfig } from '../../../../utils/config.js';
import { PetPose } from '../../../components/PetPanel.js';
import { nextMedal } from '../../medals.js';
import { BADGES } from '../../../sectorCrawlRecord.js';
import { LORE, quip } from '../content.js';
import { hex } from '../engine.js';
import { outcomeLine } from '../settlement.js';
import { Card, Frame, count } from './parts.js';
const HEADINGS = { cleared: 'EXPEDITION COMPLETE', extracted: 'SAFE AT HOME', lost: 'SIGNAL LOST', left: 'HOME EARLY' };
/** The points and XP of a pay message, which starts with a line about the pet. */
export const payLine = (reward) => reward.trim().split('\n').at(-1).trim();
export function Summary({ run, result, companion, line, ready }) {
    const outcome = run.outcome ?? 'left';
    const deep = run.mode === 'endless';
    const out = outcome === 'cleared' || outcome === 'extracted';
    const config = getGlobalConfig();
    const medal = deep ? undefined : nextMedal('sectorcrawl', config.highScores?.sectorcrawl);
    const titles = result.pages.map(id => LORE.find(p => p.id === id)?.title).filter(Boolean);
    const color = result.best ? 'yellow' : out ? 'green' : 'red';
    const news = [
        ...(result.badges.length ? [`★ ${result.badges.length === 1 ? 'Badge' : 'Badges'}: ${result.badges.map(id => BADGES[id].name).join(', ')}`] : []),
        ...result.milestones,
        ...(result.memory ? [`${run.pet.name} will remember this: ${result.memory}`] : []),
        ...(titles.length ? [`${count(titles.length, 'new Codex page')}: ${titles.join(', ')}`] : []),
    ];
    return (React.createElement(Frame, null,
        React.createElement(Box, { justifyContent: "center" },
            React.createElement(Card, { title: deep ? 'BACK FROM THE DEEP' : HEADINGS[outcome], color: color, width: 86, height: 23 },
                React.createElement(Box, { marginTop: 1 },
                    React.createElement(Box, { width: 22, flexShrink: 0, flexDirection: "column", alignItems: "center" },
                        React.createElement(PetPose, { companion: companion, reaction: out || result.best ? 'won' : 'lost' }),
                        React.createElement(Text, { bold: true }, run.pet.name)),
                    React.createElement(Box, { flexDirection: "column", marginLeft: 2, flexGrow: 1, flexShrink: 1 },
                        React.createElement(Text, null, outcomeLine({ ...run, outcome })),
                        React.createElement(Text, { italic: true }, `"${line ?? quip(run.pet.species, out ? 'win' : 'loss')}"`),
                        React.createElement(Text, null, " "),
                        deep
                            ? React.createElement(Text, { bold: true, color: "yellow" }, `Sector ${hex(run.floor.number)}${result.best ? ', your deepest yet!' : ''}`)
                            : React.createElement(Text, { bold: true, color: "yellow" }, `Score ${result.score.toLocaleString('en-US')}${result.best ? ', a new best!' : ''}`),
                        React.createElement(Text, { dimColor: true }, `${count(run.kills, 'enemy', 'enemies')} beaten, ${count(run.bosses.length, 'boss', 'bosses')}, ${count(run.turn, 'turn')}`),
                        !result.saved && React.createElement(Text, { color: "red" }, "This could not be saved, so nothing was paid yet. The run is kept and will be paid next time you open Sector Crawl."),
                        result.saved && result.repeat && React.createElement(Text, { dimColor: true }, "This run was already paid."),
                        result.reward !== '' && React.createElement(Text, { color: "green" }, payLine(result.reward)),
                        deep && result.saved && React.createElement(Text, { dimColor: true }, "The story part of this run was already paid."))),
                React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                    news.slice(0, 5).map((n, i) => React.createElement(Text, { key: i, color: "yellow" }, n)),
                    news.length > 5 && React.createElement(Text, { dimColor: true }, `and ${news.length - 5} more, see the archive.`),
                    medal && React.createElement(Text, { wrap: "truncate-end" },
                        `${medal.left.toLocaleString('en-US')} more for `,
                        React.createElement(Text, { bold: true, color: "cyan" }, medal.name),
                        ` (${medal.prize})`)))),
        React.createElement(Box, { justifyContent: "center" },
            React.createElement(Text, { bold: ready, color: ready ? 'cyan' : 'gray' }, ready ? 'R Go again   any other key Back' : 'One moment...'))));
}
