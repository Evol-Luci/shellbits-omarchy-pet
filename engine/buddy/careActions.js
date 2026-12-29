// Shared list of care actions the admin can take on the active pet. The daemon
// sends this list in /api/state so every panel (INFO, NEURAL, future ones)
// draws the same buttons from one place. Add a new care action here (and its
// /api/action/<id> route) and it shows up everywhere the list is rendered.
//
// Availability comes from careRules.ts, so a button is marked "blocked" in
// exactly the cases where the game would refuse it.
import { canClean, canFeed, canHeal, isTooFullToEat, isTooMessyToEat } from './careRules.js';
const ASLEEP_HINT = 'In deep sleep. Only medicine can wake it.';
export const CARE_ACTIONS = [
    {
        id: 'feed',
        label: 'Feed',
        hotkey: 'F',
        memoryTags: ['feed', 'feed_full', 'feed_messy'],
        logVerb: 'fed',
        evaluate: (c) => {
            if (c.isDeepSleep)
                return { state: 'blocked', tone: 'normal', hint: ASLEEP_HINT };
            if (isTooMessyToEat(c))
                return { state: 'blocked', tone: 'warning', hint: 'Too messy to eat. Clean up first.' };
            if (isTooFullToEat(c))
                return { state: 'blocked', tone: 'normal', hint: 'Still full. Feeding would be refused.' };
            if (canFeed(c) && (c.hunger ?? 0) >= 50)
                return { state: 'needed', tone: 'warning', hint: 'Hungry. Feed companion (F)' };
            return { state: 'ready', tone: 'normal', hint: 'Feed companion (F)' };
        },
    },
    {
        id: 'pet',
        label: 'Pet',
        hotkey: 'P',
        memoryTags: ['pet'],
        logVerb: 'petted',
        evaluate: (c) => c.isDeepSleep
            ? { state: 'blocked', tone: 'normal', hint: ASLEEP_HINT }
            : { state: 'ready', tone: 'normal', hint: 'Pet companion (P)' },
    },
    {
        id: 'clean',
        label: 'Clean',
        hotkey: 'X',
        memoryTags: ['clean'],
        logVerb: 'cleaned up after',
        evaluate: (c) => {
            if (c.isDeepSleep)
                return { state: 'blocked', tone: 'normal', hint: ASLEEP_HINT };
            if (!canClean(c))
                return { state: 'blocked', tone: 'normal', hint: 'Spotless. No messes to clean (X)' };
            return { state: 'needed', tone: 'warning', hint: 'Clean messes (X)' };
        },
    },
    {
        id: 'meds',
        label: 'Meds',
        hotkey: 'M',
        memoryTags: ['heal', 'heal_deep', 'no_meds'],
        logVerb: 'gave medicine to',
        evaluate: (c) => {
            if (c.isDeepSleep || c.isSick)
                return { state: 'needed', tone: 'urgent', hint: 'Give medicine (M)' };
            if (!canHeal(c))
                return { state: 'blocked', tone: 'normal', hint: 'At full health (M)' };
            return { state: 'ready', tone: 'normal', hint: 'Give medicine (M)' };
        },
    },
];
export function isCareActionId(id) {
    return CARE_ACTIONS.some((a) => a.id === id);
}
export function describeCareActions(c) {
    return CARE_ACTIONS.map((a) => {
        const ev = c ? a.evaluate(c) : { state: 'blocked', tone: 'normal', hint: 'No ShellBit found' };
        return {
            id: a.id,
            label: a.label,
            hotkey: a.hotkey,
            state: ev.state,
            tone: ev.tone,
            hint: ev.hint,
            memoryTags: [...a.memoryTags],
            logVerb: a.logVerb,
        };
    });
}
