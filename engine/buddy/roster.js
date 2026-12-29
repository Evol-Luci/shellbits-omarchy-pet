import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { pauseBioProcesses, resumeBioProcesses } from './metabolism.js';
export function getCompanion() {
    const config = getGlobalConfig();
    if (config.companions && config.companions.length > 0)
        return config.companions[config.activeCompanionIndex];
    return undefined;
}
export function getAllCompanions() { return getGlobalConfig().companions || []; }
export function getActiveCompanionIndex() { return getGlobalConfig().activeCompanionIndex || 0; }
export function cycleCompanion() {
    const config = getGlobalConfig();
    if (!config.companions || config.companions.length <= 1)
        return;
    if (config.favoritesOnly) {
        const favorites = config.companions.map((c, i) => ({ ...c, originalIndex: i })).filter((c) => c.isFavorite);
        if (favorites.length > 0) {
            const currentInFavs = favorites.findIndex((f) => f.originalIndex === config.activeCompanionIndex);
            config.activeCompanionIndex = favorites[(currentInFavs + 1) % favorites.length].originalIndex;
        }
        else
            config.activeCompanionIndex = (config.activeCompanionIndex + 1) % config.companions.length;
    }
    else
        config.activeCompanionIndex = (config.activeCompanionIndex + 1) % config.companions.length;
    saveGlobalConfig(config);
}
export function renameBuddy(newName) {
    const config = getGlobalConfig();
    const buddy = getCompanion();
    if (!buddy)
        return 'No ShellBit found!';
    buddy.name = newName.trim();
    saveGlobalConfig(config);
    return `Renamed to ${buddy.name}! ✨`;
}
export function toggleFavorite() {
    const config = getGlobalConfig();
    const buddy = getCompanion();
    if (!buddy)
        return;
    buddy.isFavorite = !buddy.isFavorite;
    saveGlobalConfig(config);
    return buddy.isFavorite ? 'Favorited! ⭐' : 'Removed from favorites.';
}
export function toggleFavoritesOnly() {
    const config = getGlobalConfig();
    getCompanion();
    config.favoritesOnly = !config.favoritesOnly;
    saveGlobalConfig(config);
    return config.favoritesOnly ? 'Cycle: FAVS ONLY ⭐' : 'Cycle: ALL 🌍';
}
export function toggleTamagotchiMode() {
    const config = getGlobalConfig();
    config.tamagotchiMode = !config.tamagotchiMode;
    // Off means truly off, and turning back on must not replay the paused time.
    if (config.tamagotchiMode)
        resumeBioProcesses(config);
    else
        pauseBioProcesses(config);
    saveGlobalConfig(config);
    return config.tamagotchiMode ? 'Bio Processes: ON 🧬' : 'Bio Processes: OFF 💤';
}
export function toggleMinimalMode() {
    const config = getGlobalConfig();
    config.minimalMode = !config.minimalMode;
    saveGlobalConfig(config);
    return config.minimalMode ? 'Minimal Mode: ON 👻' : 'Minimal Mode: OFF 🪟';
}
