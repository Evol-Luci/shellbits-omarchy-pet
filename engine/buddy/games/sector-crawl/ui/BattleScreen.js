import React from '../../../../vendor/react.js';
import { Box, Text } from '../../../../ink.js';
import { ENEMIES, actOf } from '../balance.js';
import { foesOf, stageOf } from '../battle.js';
import { FIGHTERS, SKILLS } from '../moves.js';
import { menuEntries } from './battleMenu.js';
import { IMPACT, STAGE_WIDTH, drawStage } from './battleStage.js';
import { Frame, wrapText } from './parts.js';
const PANEL_ROWS = 5;
const TALK_WIDTH = 58;
export function BattleScreen({ run, companion, beat, t, tick, menu, selected, target, warning }) {
    const weak = Object.fromEntries((run.known ?? []).map(kind => [kind, SKILLS[FIGHTERS[kind].weak].name]));
    const picture = drawStage({ stage: stageOf(run), beat, t, tick, pet: companion, petName: run.pet.name, act: actOf(run.floor.number), target, weak });
    const entries = beat ? [] : menuEntries(run, menu);
    const chosen = entries[selected];
    const foe = foesOf(run).find(e => e.id === target);
    const talk = beat
        // What came of it is told when it lands, not before.
        ? (t < IMPACT ? beat.said.slice(0, 1) : beat.said).flatMap(s => wrapText(s, TALK_WIDTH - 4)).slice(-PANEL_ROWS)
        : [`What will ${run.pet.name} do?`, ...wrapText(chosen?.blocked ?? chosen?.hint ?? '', TALK_WIDTH - 4)];
    const several = !beat && foesOf(run).length > 1 && foe;
    return (React.createElement(Frame, null,
        React.createElement(Box, { flexDirection: "column", alignItems: "center" },
            React.createElement(Box, { borderStyle: "round", borderColor: run.hp <= run.maxHp * 0.35 ? 'red' : 'cyan', flexDirection: "column", width: STAGE_WIDTH + 2, flexShrink: 0 }, picture.map((row, y) => (React.createElement(Box, { key: y, height: 1 }, row.map((s, i) => React.createElement(Text, { key: i, color: s.color, bold: s.bold, dimColor: s.dim }, s.text)))))),
            React.createElement(Box, { width: STAGE_WIDTH + 2 },
                React.createElement(Box, { borderStyle: "round", borderColor: "gray", paddingX: 1, width: TALK_WIDTH, height: PANEL_ROWS + 2, flexDirection: "column", flexShrink: 0, overflow: "hidden" },
                    talk.map((l, i) => React.createElement(Text, { key: i, bold: !beat && i === 0, color: !beat && i > 0 && chosen?.blocked ? 'red' : undefined, wrap: "truncate-end" }, l)),
                    several && React.createElement(Text, { color: "cyan" }, `Target: ${ENEMIES[foe.kind].name}   Left/Right to switch`)),
                React.createElement(Box, { borderStyle: "round", borderColor: beat ? 'gray' : 'cyan', paddingX: 1, width: STAGE_WIDTH + 2 - TALK_WIDTH, height: PANEL_ROWS + 2, flexDirection: "column", flexShrink: 0, overflow: "hidden" }, entries.map((e, i) => (React.createElement(Text, { key: e.label, bold: i === selected, color: i === selected ? 'cyan' : undefined, dimColor: Boolean(e.blocked) && i !== selected, wrap: "truncate-end" }, `${i === selected ? '▶' : ' '} ${i + 1} ${e.label}`))))),
            warning
                ? React.createElement(Text, { color: "red", wrap: "truncate-end" }, warning)
                : React.createElement(Text, { dimColor: true }, beat ? 'Any key Skip' : `Up/Down or 1-5 Choose   Enter OK   Esc ${menu === 'main' ? 'Menu' : 'Back'}`))));
}
