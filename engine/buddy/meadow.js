import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
/**
 * Pets sent to the meadow leave the roster but are never deleted: they keep
 * their level, look and memories, need no care, and can be called back.
 */
/** Everyone the player has raised, at home or in the meadow. */
export function collectedPets(config) {
    return [...(config.companions ?? []), ...(config.meadowPets ?? [])];
}
export function sendToMeadow(id) {
    const config = getGlobalConfig();
    const pets = config.companions ?? [];
    const index = pets.findIndex((c) => c.id === id);
    if (index < 0)
        return { success: false, msg: 'That ShellBit is not in your roster.' };
    if (pets.length < 2)
        return { success: false, msg: 'Your last ShellBit has to stay with you.' };
    const active = pets[config.activeCompanionIndex];
    const [pet] = pets.splice(index, 1);
    config.meadowPets = [...(config.meadowPets ?? []), pet];
    // Stay with the same pet when another one leaves; otherwise move to a neighbour.
    const stillActive = active ? pets.indexOf(active) : -1;
    config.activeCompanionIndex = stillActive >= 0 ? stillActive : Math.min(index, pets.length - 1);
    saveGlobalConfig(config);
    return { success: true, msg: `${pet.name} moved to the meadow. You can call them back any time.` };
}
export function callFromMeadow(id) {
    const config = getGlobalConfig();
    const meadow = config.meadowPets ?? [];
    const index = meadow.findIndex((c) => c.id === id);
    if (index < 0)
        return { success: false, msg: 'That ShellBit is not in the meadow.' };
    const [pet] = meadow.splice(index, 1);
    // Time in the meadow does not count: no hunger to catch up on.
    pet.lastUpdate = Date.now();
    config.meadowPets = meadow;
    config.companions.push(pet);
    saveGlobalConfig(config);
    return { success: true, msg: `${pet.name} is back home!` };
}
