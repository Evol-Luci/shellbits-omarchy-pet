import React from '../../../../vendor/react.js';
import { Box, Text } from '../../../../ink.js';
import { getGlobalConfig } from '../../../../utils/config.js';
import { PetPose } from '../../../components/PetPanel.js';
import { getCompanion } from '../../../roster.js';
import { sectorCrawlRecord } from '../../../sectorCrawlRecord.js';
import { WELL_RESTED_HP, maxHpFor, perkOf, PERK_TEXT, derive } from '../balance.js';
import { MUTATORS } from '../content.js';
import { hex } from '../engine.js';
import { dailyFor, petSheet } from '../expedition.js';
import { Card, Frame, count } from './parts.js';
/** What the lobby offers. A paused run comes first, so Enter picks it up. */
export const lobbyItems = (slot) => [...(slot.status === 'ok' ? ['continue'] : []), 'new', 'daily', 'archive', 'back'];
const NOTES = {
    busy: 'A run is open in another window. Close it there first, or look around in the archive.',
    unreadable: 'The paused run could not be read. It was put aside and nothing else was touched.',
};
export function Lobby({ slot, selected, confirming, problem }) {
    const config = getGlobalConfig();
    const record = sectorCrawlRecord(config);
    const pet = petSheet();
    const daily = dailyFor();
    const todayBest = record.dailies.find(d => d.date === daily.date)?.score;
    const stats = derive(pet);
    const text = {
        continue: slot.status === 'ok'
            ? ['Continue', `${slot.run.pet.name}, sector ${hex(slot.run.floor.number)}, ${slot.run.hp}/${slot.run.maxHp} HP, ${slot.run.banked + slot.run.atRisk} shards${slot.run.daily ? `, daily ${slot.run.daily.date}` : ''}`]
            : ['', ''],
        new: ['New expedition', 'Nine sectors, three bosses. Leave by any beacon.'],
        daily: ['Daily run', `${MUTATORS[daily.mutator].name}: ${MUTATORS[daily.mutator].text}`],
        archive: ['Archive', `${record.lore.length}/24 Codex pages, ${Object.keys(record.badges).length}/12 badges, journal, records`],
        back: ['Back', 'To the arcade'],
    };
    const items = lobbyItems(slot);
    return (React.createElement(Frame, null,
        React.createElement(Box, { justifyContent: "center" },
            React.createElement(Card, { title: pet.name.toUpperCase(), color: "cyan", width: 32, height: 19 },
                React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                    React.createElement(PetPose, { companion: getCompanion(), reaction: "watching" }),
                    React.createElement(Text, null, " "),
                    React.createElement(Text, null, `${maxHpFor(pet)} HP, hits for ${stats.damage}, sees ${stats.vision}`),
                    React.createElement(Text, { color: pet.wellRested ? 'green' : undefined, dimColor: !pet.wellRested }, pet.wellRested ? `Well rested: +${WELL_RESTED_HP} HP` : `Fed and happy pets get +${WELL_RESTED_HP} HP`),
                    React.createElement(Text, null, " "),
                    React.createElement(Text, { bold: true }, pet.hat && pet.hat !== 'none' ? 'Hat perk' : 'Perk (no hat)'),
                    React.createElement(Text, null, PERK_TEXT[perkOf(pet)]))),
            React.createElement(Box, { marginLeft: 1 },
                React.createElement(Card, { title: "SECTOR CRAWL", color: "cyan", width: 60, height: 19 }, confirming && slot.status === 'ok' ? (React.createElement(Box, { marginTop: 1, flexDirection: "column" },
                    React.createElement(Text, null, `${slot.run.pet.name} is still in sector ${hex(slot.run.floor.number)}.`),
                    React.createElement(Text, null, `Starting another run ends that one. Its ${slot.run.banked} safe shards are paid out, and the other ${slot.run.atRisk} are lost.`),
                    React.createElement(Box, { marginTop: 1 },
                        React.createElement(Text, { bold: true }, "Y Start another run   Esc Keep it")))) : (React.createElement(Box, { marginTop: 1, flexDirection: "column" }, items.map((item, i) => (React.createElement(Box, { key: item, flexDirection: "column", marginBottom: item === 'back' ? 0 : 1 },
                    React.createElement(Text, { bold: true, color: i === selected ? 'cyan' : undefined },
                        `${i === selected ? '▶' : ' '} ${text[item][0]}`,
                        item === 'daily' && todayBest !== undefined && React.createElement(Text, { color: "yellow" }, `   today's best ${todayBest.toLocaleString('en-US')}`)),
                    item !== 'back' && React.createElement(Box, { paddingLeft: 2 },
                        React.createElement(Text, { dimColor: true }, text[item][1])))))))))),
        React.createElement(Box, { flexDirection: "column", alignItems: "center" },
            React.createElement(Text, { color: "yellow" }, `Best ${(config.highScores?.sectorcrawl ?? 0).toLocaleString('en-US')}   ${count(record.runs, 'run')}${record.deepest ? `   Deepest ${hex(record.deepest)}` : ''}`),
            React.createElement(Text, { color: problem || NOTES[slot.status] ? 'red' : undefined, dimColor: !problem && !NOTES[slot.status], wrap: "truncate-end" }, problem ?? NOTES[slot.status] ?? 'Up/Down Choose   Enter Start   Esc Back. You can close the window during a run.'))));
}
