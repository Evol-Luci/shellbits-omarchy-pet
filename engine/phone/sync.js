/**
 * Joins a phone's save with the PC's after hours or days apart. The PC does
 * this (daemon/phoneSync.ts); the phone sends its save and `base`, the version
 * both last agreed on. configMerge.ts does the comparing. This file takes care
 * of what that merge was not made for: time that passed on both devices, pets
 * and eggs that both have, and settings that belong to one device.
 */
import { checkBondMilestones } from '../buddy/achievements.js';
import { tickCompanionBio } from '../buddy/metabolism.js';
import { clone, mergeConfig } from '../utils/configMerge.js';
/** Each device keeps its own. */
export const DEVICE_ONLY = [
    'activeCompanionIndex', 'favoritesOnly', 'minimalMode', 'uiColorMode', 'monoAccentColor', 'uiOpacity',
    'awaySummary', 'lastRecovery', 'phoneSyncs', 'phoneBought', 'syncedWith',
];
/** Clocks closer than this count as equal: the rest is time on the network. */
const SAME_CLOCK_MS = 5_000;
const DAY_MS = 86_400_000;
/** Moves every running clock in a save, for a device whose own clock is `by` ms ahead. */
export function shiftClocks(save, by) {
    if (Math.abs(by) < SAME_CLOCK_MS)
        return;
    const move = (owner, key) => { if (owner[key])
        owner[key] += by; };
    for (const pet of [...(save.companions ?? []), ...(save.meadowPets ?? [])]) {
        for (const key of ['lastUpdate', 'selfCareUntil', 'caretakerUntil'])
            move(pet, key);
        if (pet.digestionQueue)
            pet.digestionQueue = pet.digestionQueue.map((t) => t + by);
    }
    move(save, 'caretakerAllUntil');
    move(save, 'bioPausedAt');
}
/**
 * What a phone may spend while the PC is out of reach, so that no two devices
 * spend the same points: what it earned since `base`, without the rewards that
 * happen once, because the PC may have been paid for those too. Anything bigger
 * is bought by the PC, together with a sync.
 */
export function spendableAlone(save, base) {
    let points = (save.globalPoints ?? 0) - (base.globalPoints ?? 0);
    for (const [key, paid] of Object.entries(save.paidOnce ?? {})) {
        if (paid > 0 && base.paidOnce?.[key] === undefined)
            points -= paid;
    }
    return Math.max(0, points);
}
/** Lets the pets at home live until `now`, so the same hours are in every save and count once. */
function liveUntil(save, now) {
    if (save.tamagotchiMode === false || typeof save.bioPausedAt === 'number')
        return;
    for (const pet of save.companions)
        tickCompanionBio(pet, save, now, true);
}
function pets(save) {
    const all = new Map();
    for (const home of ['meadowPets', 'companions']) {
        for (const pet of save[home] ?? [])
            all.set(pet.id, { pet, home });
    }
    return all;
}
/** How a pet was on the day it hatched, for an egg that hatched on both devices. */
function newborn(pc, phone, base, now) {
    const pet = {
        ...clone(pc),
        name: 'Buddy', hunger: 0, health: 100, happiness: 100, isSick: false, isDeepSleep: false, isFavorite: false,
        poopCount: 0, digestionQueue: [], perks: [], ageMs: 0, bondLevel: 1, bondXP: 0,
        deepSleepCount: 0, deepSleepTimeMs: 0, criticalHungerEvents: 0, criticalHealthEvents: 0,
        lastUpdate: Math.min(pc.hatchedAt, phone.hatchedAt),
    };
    liveUntil({ ...clone(base), companions: [pet] }, now);
    return pet;
}
/** What a pet hatched with. The two devices can roll differently when only one has the Shiny Charm. */
const FROM_THE_EGG = ['species', 'rarity', 'shiny', 'stats', 'personality', 'interest', 'specialty', 'hatchedAt', 'diamondTier'];
function mergePet(base, phone, pc) {
    const pet = mergeConfig({ pet: base }, { pet: phone }, { pet: pc }).pet;
    for (const key of FROM_THE_EGG)
        if (pc[key] !== undefined)
            pet[key] = clone(pc[key]);
    for (const key of ['criticalHungerEvents', 'criticalHealthEvents']) {
        pet[key] = Math.max(0, (phone[key] ?? 0) + (pc[key] ?? 0) - (base[key] ?? 0));
    }
    // A mess lowers the mood for as long as it lies there. Two messes at the same
    // hours do that once, so when both sides lost more than an untouched pet, the losses do not add up.
    for (const key of ['happiness', 'health']) {
        if (Math.max(phone[key], pc[key]) < base[key] - 0.01)
            pet[key] = Math.max(phone[key], pc[key]);
    }
    pet.perks = [...new Set([...(pc.perks ?? []), ...(phone.perks ?? [])])];
    const older = (phone.lastAgeMilestone ?? 0) > (pc.lastAgeMilestone ?? 0) ? phone : pc;
    if (older.lastAgeMilestone) {
        pet.lastAgeMilestone = older.lastAgeMilestone;
        if (phone.lastAgeMilestone !== pc.lastAgeMilestone)
            pet.eye = older.eye;
    }
    // Asleep on one device and looked after on the other: the care counts
    if (pet.isDeepSleep && !(phone.isDeepSleep && pc.isDeepSleep) && pet.health > 0)
        pet.isDeepSleep = false;
    if (!pet.isDeepSleep)
        pet.health = Math.max(1, pet.health);
    return pet;
}
/** The last login on either device, and one streak when their days join up. */
function mergeLogins(out, phone, pc) {
    const [late, early] = (phone.lastLoginDate ?? '') > (pc.lastLoginDate ?? '') ? [phone, pc] : [pc, phone];
    const day = (save) => Math.round(Date.parse(save.lastLoginDate) / DAY_MS);
    const first = (save) => day(save) - (save.loginStreak || 1) + 1;
    out.lastLoginDate = late.lastLoginDate;
    out.loginStreak = late.loginStreak;
    if (Number.isFinite(day(late)) && Number.isFinite(day(early)) && day(early) >= first(late) - 1) {
        out.loginStreak = day(late) - Math.min(first(late), first(early)) + 1;
    }
}
/**
 * The save both devices should have at `now`. None of the three is changed.
 * `phone` and `base` must already be on the PC's clock (shiftClocks).
 */
export function mergePhoneSave(base, phone, pc, now) {
    [base, phone, pc] = [clone(base), clone(phone), clone(pc)];
    // Only the pets of `base` move on. Rewards its pets grow into were not paid to anyone.
    const then = clone(base);
    liveUntil(then, now);
    liveUntil(phone, now);
    liveUntil(pc, now);
    const withoutPets = (save) => ({ ...save, companions: [], meadowPets: [] });
    const out = mergeConfig(withoutPets(base), withoutPets(phone), withoutPets(pc));
    const [was, onPhone, onPc] = [pets(then), pets(phone), pets(pc)];
    for (const id of new Set([...onPc.keys(), ...onPhone.keys()])) {
        const [b, m, d] = [was.get(id), onPhone.get(id), onPc.get(id)];
        // ShellBits never deletes a pet, so one that is missing on a side was lost there, not removed
        if (!m || !d) {
            const only = (m ?? d);
            out[only.home].push(only.pet);
            continue;
        }
        if (!b) {
            // The same egg hatched on both, and both counted it
            out.totalCompanionsEverHatched = Math.max(1, out.totalCompanionsEverHatched - 1);
            if (m.pet.shiny)
                out.totalShiniesEver = Math.max(d.pet.shiny ? 1 : 0, out.totalShiniesEver - 1);
        }
        const home = b && m.home !== b.home ? m.home : d.home;
        out[home].push(mergePet(b?.pet ?? newborn(d.pet, m.pet, base, now), m.pet, d.pet));
    }
    if (out.companions.length === 0 && out.meadowPets.length) {
        // Each device sent a different one of the last two away
        const id = pc.companions[pc.activeCompanionIndex]?.id;
        const stays = Math.max(0, out.meadowPets.findIndex((pet) => pet.id === id));
        out.companions.push(...out.meadowPets.splice(stays, 1));
    }
    for (const key of DEVICE_ONLY) {
        if (pc[key] === undefined)
            delete out[key];
        else
            out[key] = pc[key];
    }
    const shown = pc.companions[pc.activeCompanionIndex]?.id;
    out.activeCompanionIndex = Math.max(0, out.companions.findIndex((pet) => pet.id === shown));
    mergeLogins(out, phone, pc);
    // 0 moves means solved before moves were kept, so any number is better
    for (const [level, moves] of Object.entries(out.sokobanBest ?? {})) {
        const known = [moves, phone.sokobanBest?.[level], pc.sokobanBest?.[level]].filter((n) => !!n);
        out.sokobanBest[level] = known.length ? Math.min(...known) : 0;
    }
    if (out.tamagotchiMode !== false) {
        delete out.bioPausedAt;
        for (const pet of out.companions)
            pet.lastUpdate = now;
    }
    else
        out.bioPausedAt ??= now;
    return out;
}
/** Levels that both devices reached only together. Saves, so only for the save in use. */
export function settleBonds(save) {
    let news = '';
    for (const pet of [...save.companions, ...(save.meadowPets ?? [])]) {
        while (pet.bondXP >= pet.bondLevel * 100) {
            pet.bondXP -= pet.bondLevel * 100;
            pet.bondLevel++;
            news += checkBondMilestones(pet, save);
        }
    }
    return news.trim();
}
