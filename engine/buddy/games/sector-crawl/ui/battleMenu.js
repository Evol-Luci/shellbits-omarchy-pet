import { MAX_CHARGE, commandProblem, runChance, skillsOf } from '../battle.js';
import { ITEM_NAMES } from '../content.js';
import { SKILLS } from '../moves.js';
/** What is on a menu now, in the order of the number keys. */
export function menuEntries(run, menu) {
    const entry = (command, label, hint) => ({ command, label, hint, blocked: commandProblem(run, command) });
    if (menu === 'skill') {
        return skillsOf(run.pet).map(id => entry(id, `${SKILLS[id].name.padEnd(14)}${'●'.repeat(SKILLS[id].cost)}`, SKILLS[id].text));
    }
    if (menu === 'item') {
        return [
            entry('patch', `${ITEM_NAMES.patch.padEnd(14)}${run.belt.patch}`, 'Heals you.'),
            entry('emp', `${ITEM_NAMES.emp.padEnd(14)}${run.belt.emp}`, 'Stuns every enemy, and drops shields.'),
            entry('blink', `${ITEM_NAMES.blink.padEnd(14)}${run.belt.blink}`, 'Gets you out of here for certain.'),
        ];
    }
    return [
        entry('attack', 'Attack', 'A plain hit. Costs nothing.'),
        { label: 'Skill', opens: 'skill', hint: `Your pet's own moves. You get 1 charge a turn, ${MAX_CHARGE} at most.` },
        { label: 'Item', opens: 'item', hint: 'Med-Patches, EMPs and Blinks. Using one takes your turn.' },
        entry('guard', 'Guard', 'Takes a third of the damage and gives 1 extra charge. Holding against a big move throws them off balance.'),
        entry('run', 'Run', `${Math.round(runChance(run) * 100)}% to get away. Every try makes the next one easier.`),
    ];
}
