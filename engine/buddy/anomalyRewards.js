import { pushEvent } from '../utils/chat-log.js';
import { getGlobalConfig, saveGlobalConfig } from '../utils/config.js';
import { getCompanion } from './roster.js';
import { getPetContext, savePetContext } from '../utils/pet-context.js';
import { HATS } from './types.js';
export function applyAnomalyEffects(def) {
    const config = getGlobalConfig();
    const companion = getCompanion();
    const result = { pointsAdded: 0, stampAdded: false };
    for (const effect of def.effects) {
        // Roll chance
        if (effect.chance !== undefined && Math.random() > effect.chance)
            continue;
        switch (effect.type) {
            case 'points': {
                const pts = effect.value;
                config.globalPoints = (config.globalPoints || 0) + pts;
                config.lifetimePoints = (config.lifetimePoints || 0) + pts;
                result.pointsAdded += pts;
                break;
            }
            case 'bond_xp': {
                if (!companion)
                    break;
                const xp = effect.value;
                companion.bondXP = (companion.bondXP || 0) + xp;
                // Level-up loop (same pattern as rewards.ts)
                while (companion.bondXP >= (companion.bondLevel * 100)) {
                    const needed = companion.bondLevel * 100;
                    companion.bondLevel++;
                    companion.bondXP -= needed;
                    const msg = `Bond level up! ${companion.name} is now level ${companion.bondLevel}!`;
                    result.milestone = result.milestone ? `${result.milestone}\n${msg}` : msg;
                }
                break;
            }
            case 'happiness': {
                if (!companion)
                    break;
                companion.happiness = Math.min(100, Math.max(0, (companion.happiness ?? 100) + effect.value));
                break;
            }
            case 'hunger': {
                if (!companion)
                    break;
                companion.hunger = Math.min(100, Math.max(0, (companion.hunger || 0) + effect.value));
                break;
            }
            case 'health': {
                if (!companion)
                    break;
                // health effects on anomalies are positive only
                const delta = Math.abs(effect.value);
                companion.health = Math.min(100, (companion.health ?? 100) + delta);
                break;
            }
            case 'memory': {
                if (!companion?.id)
                    break;
                const ctx = getPetContext(companion.id);
                const entry = `[anomaly] ${effect.value}`;
                pushEvent(ctx, entry);
                ctx.lastInteraction = Date.now();
                savePetContext(ctx);
                break;
            }
            case 'stamp': {
                const stamp = effect.value;
                if (!config.eventStamps)
                    config.eventStamps = [];
                if (!config.eventStamps.includes(stamp)) {
                    config.eventStamps.push(stamp);
                    result.stampAdded = true;
                    result.milestone = result.milestone
                        ? `${result.milestone}\nStamp unlocked: ${stamp}!`
                        : `Stamp unlocked: ${stamp}!`;
                }
                break;
            }
            case 'hat_unlock': {
                if (!config.unlockedHats)
                    config.unlockedHats = ['none'];
                let hat;
                if (effect.value === 'random') {
                    const locked = HATS.filter(h => h !== 'none' && !config.unlockedHats.includes(h));
                    if (locked.length > 0) {
                        hat = locked[Math.floor(Math.random() * locked.length)];
                    }
                }
                else {
                    const candidate = effect.value;
                    if (!config.unlockedHats.includes(candidate))
                        hat = candidate;
                }
                if (hat) {
                    config.unlockedHats.push(hat);
                    result.hatUnlocked = hat;
                    result.milestone = result.milestone
                        ? `${result.milestone}\nHat unlocked: ${hat}!`
                        : `Hat unlocked: ${hat}!`;
                }
                break;
            }
            case 'milestone': {
                const msg = effect.value;
                result.milestone = result.milestone ? `${result.milestone}\n${msg}` : msg;
                break;
            }
        }
    }
    saveGlobalConfig(config);
    return result;
}
/** Build a short human-readable effect preview for the anomaly popup. */
export function buildEffectPreview(def) {
    const lines = [];
    for (const e of def.effects) {
        const maybe = e.chance !== undefined && e.chance < 1 ? 'maybe: ' : '';
        switch (e.type) {
            case 'points':
                lines.push(`✦ ${maybe}+${e.value} pts`);
                break;
            case 'bond_xp':
                lines.push(`✦ ${maybe}+${e.value} bond XP`);
                break;
            case 'happiness':
                lines.push(e.value >= 0 ? `✦ ${maybe}+${e.value} happiness` : `✦ ${maybe}${e.value} happiness`);
                break;
            case 'hunger':
                lines.push(e.value >= 0 ? `✦ ${maybe}hunger +${e.value}` : `✦ ${maybe}hunger ${e.value} (fed!)`);
                break;
            case 'health':
                lines.push(`✦ ${maybe}+${e.value} health`);
                break;
            case 'memory':
                lines.push(`✦ ${maybe}memory entry`);
                break;
            case 'stamp':
                lines.push(`✦ ${maybe}STAMP: ${e.value}`);
                break;
            case 'hat_unlock':
                lines.push(`✦ ${maybe}hat unlock`);
                break;
            case 'milestone': break; // internal, not shown
        }
    }
    return lines;
}
