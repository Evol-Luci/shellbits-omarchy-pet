import { getGlobalConfig } from '../../../utils/config.js';
import { clone } from '../../../utils/configMerge.js';
import { getFriendsOf } from '../../../utils/friendship.js';
import { hashString } from '../../../utils/rng.js';
import { collectedPets } from '../../meadow.js';
import { getCompanion } from '../../roster.js';
import { sectorCrawlRecord } from '../../sectorCrawlRecord.js';
import { MUTATOR_IDS } from './content.js';
import { createRun } from './engine.js';
import { today } from './settlement.js';
/** Turns the save into what a run needs to know. A run never looks at the save again after this. */
const AVERAGE = { bravery: 30, intelligence: 30, clumsiness: 30, optimism: 30, snark: 30, tech: 30 };
const friend = (pet) => (pet?.id ? { id: pet.id, name: pet.name } : undefined);
export function petSheet(pet = getCompanion()) {
    if (!pet)
        return { name: 'Your ShellBit', stats: { ...AVERAGE }, wellRested: false };
    const others = collectedPets(getGlobalConfig()).filter(p => p.id !== pet.id);
    // The closest friend comes to the campfire. Without one, someone from the roster drops by.
    const closest = getFriendsOf(pet.id ?? '')
        .sort((a, b) => b.positiveInteractions - a.positiveInteractions)
        .map(f => others.find(p => p.id && f.ids.includes(p.id)))
        .find(Boolean);
    return {
        id: pet.id, name: pet.name, species: pet.species, hat: pet.hat, stats: { ...AVERAGE, ...pet.stats },
        wellRested: !pet.isSick && (pet.happiness ?? 0) >= 70 && (pet.hunger ?? 0) <= 25,
        ally: friend(closest ?? others[0]),
        bestFriend: friend(pet.bestFriendId ? others.find(p => p.id === pet.bestFriendId) : undefined),
    };
}
/** The same map and rule for everyone on a date (UTC). */
export function dailyFor(date = today()) {
    return { date, mutator: MUTATOR_IDS[hashString(`daily-rule:${date}`) % MUTATOR_IDS.length] };
}
export function startRun(kind, seed) {
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    const { lore, arcs } = sectorCrawlRecord(getGlobalConfig());
    const past = clone({ lore, arcs });
    const daily = kind === 'daily' ? dailyFor() : undefined;
    return createRun(petSheet(), seed ?? (daily ? `daily:${daily.date}` : id), { id, past, daily });
}
