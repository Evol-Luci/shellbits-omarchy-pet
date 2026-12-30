import { randomBytes } from 'crypto';
import { SHOP_ITEM_IDS, buyItem } from '../buddy/shop.js';
import { SPECIES } from '../buddy/types.js';
import { chipsIn, payForChips } from '../phone/chips.js';
import { PHONE_PROTOCOL } from '../phone/protocol.js';
import { DEVICE_ONLY, mergePhoneSave, settleTogether, shiftClocks } from '../phone/sync.js';
import { getGlobalConfig, getSaveError, saveGlobalConfig, saveTogether } from '../utils/config.js';
import { parseSave } from '../utils/configBackup.js';
import { applyInPlace, clone, isPlainObject } from '../utils/configMerge.js';
import { migrateConfig } from '../utils/configMigrate.js';
const NUMBERS = ['hunger', 'health', 'happiness', 'bondLevel', 'bondXP', 'lastUpdate', 'hatchedAt'];
/** A save from a phone, or null when any of it could harm the one here. */
function readPhoneSave(value) {
    try {
        const save = parseSave(JSON.stringify(value));
        if (save.meadowPets !== undefined && !Array.isArray(save.meadowPets))
            return null;
        if (!Array.isArray(save.companions))
            return null;
        const ids = new Set();
        for (const pet of [...save.companions, ...(save.meadowPets ?? [])]) {
            // The id becomes part of a file name
            if (typeof pet.id !== 'string' || !/^[\w-]{1,80}$/.test(pet.id) || ids.has(pet.id))
                return null;
            ids.add(pet.id);
            if (typeof pet.name !== 'string' || !SPECIES.includes(pet.species))
                return null;
            if (!NUMBERS.every((key) => Number.isFinite(pet[key])) || pet.bondLevel < 1)
                return null;
            if (!['digestionQueue', 'perks'].every((key) => pet[key] === undefined || Array.isArray(pet[key])))
                return null;
            if (pet.digestionQueue?.some((t) => !Number.isFinite(t)))
                return null;
        }
        for (const key of ['globalPoints', 'lifetimePoints'])
            if (!Number.isFinite(save[key]) || save[key] < 0)
                return null;
        if (save.paidOnce !== undefined && !(isPlainObject(save.paidOnce) && Object.values(save.paidOnce).every(Number.isFinite)))
            return null;
        return migrateConfig(save);
    }
    catch {
        return null;
    }
}
/** The same field must hold the same kind of thing, or the merge would put nonsense in the save. */
function sameShape(phone, pc) {
    return Object.keys(pc).every((key) => {
        const [a, b] = [phone[key], pc[key]];
        if (a === undefined || a === null || b === null)
            return true;
        return typeof a === typeof b && Array.isArray(a) === Array.isArray(b) && (!isPlainObject(b) || sameShape(a, b));
    });
}
function samePets(phone, pc) {
    const here = new Map([...pc.companions, ...(pc.meadowPets ?? [])].map((pet) => [pet.id, pet]));
    return [...phone.companions, ...(phone.meadowPets ?? [])].every((pet) => !here.has(pet.id) || sameShape(pet, here.get(pet.id)));
}
function answerNow() {
    const save = clone(getGlobalConfig());
    for (const key of DEVICE_ONLY)
        delete save[key];
    return { ok: true, protocol: PHONE_PROTOCOL, now: Date.now(), save };
}
/** Buys for the pet on the phone's screen, and leaves the PC's own on screen here. */
function buyForPhone(config, buy) {
    const chips = chipsIn(buy.item);
    // The chips themselves stay on the phone
    if (chips)
        return payForChips(config, chips) ? { ok: true, msg: `${chips.toLocaleString('en-US')} chips are on your table.` } : { ok: false, msg: 'There are not enough points for that any more.' };
    const shown = config.companions[config.activeCompanionIndex]?.id;
    const show = (id) => { config.activeCompanionIndex = Math.max(0, config.companions.findIndex((pet) => pet.id === id)); };
    if (!config.companions.some((pet) => pet.id === buy.petId))
        return { ok: false, msg: 'That pet is not at home any more.' };
    show(buy.petId);
    const { success, msg } = buyItem(buy.item);
    show(shown);
    return { ok: success, msg };
}
/** The whole save, for a phone that has none of this PC's yet. */
export function saveForPhone() {
    const { saved } = saveTogether(() => {
        const config = getGlobalConfig();
        // Tells this save from a new one after a reset, so a fresh start never empties a phone
        config.saveId ??= randomBytes(12).toString('hex');
    });
    return saved && !getSaveError() ? { answer: answerNow(), milestone: '' } : { error: 'failed' };
}
/**
 * Joins what a phone sends with the save here. `id` names the upload: one that
 * arrives again, because the phone never got the answer, changes nothing. The
 * last id per phone is in the save itself, so the two cannot come apart. The
 * save's own hourly backups are made before it is written, as always.
 */
export function syncPhone(phoneId, upload) {
    // Nothing is joined between versions that could read the save differently
    if (upload.protocol !== PHONE_PROTOCOL)
        return { error: 'other-version' };
    const { id, now: phoneNow } = upload;
    if (typeof id !== 'string' || !/^[\w-]{8,80}$/.test(id) || typeof phoneNow !== 'number' || !Number.isFinite(phoneNow))
        return { error: 'bad-save' };
    const base = readPhoneSave(upload.base);
    const phone = readPhoneSave(upload.save);
    if (!base || !phone)
        return { error: 'bad-save' };
    const buy = upload.buy;
    if (buy !== undefined && !(isPlainObject(buy) && (SHOP_ITEM_IDS.includes(buy.item) || chipsIn(buy.item)) && typeof buy.petId === 'string'))
        return { error: 'bad-save' };
    let refused = null;
    let milestone = '';
    let bought;
    try {
        const { saved } = saveTogether(() => {
            const config = getGlobalConfig();
            if (!config.saveId || base.saveId !== config.saveId || phone.saveId !== config.saveId) {
                refused = 'other-save';
                return;
            }
            if (config.phoneSyncs?.[phoneId] === id) {
                const last = config.phoneBought?.[phoneId];
                if (last?.id === id)
                    bought = { ok: last.ok, msg: last.msg };
                return;
            }
            if (![base, phone].every((save) => sameShape(save, config) && samePets(save, config))) {
                refused = 'bad-save';
                return;
            }
            const now = Date.now();
            shiftClocks(base, now - phoneNow);
            shiftClocks(phone, now - phoneNow);
            const merged = mergePhoneSave(base, phone, config, now);
            merged.phoneSyncs = { ...config.phoneSyncs, [phoneId]: id };
            applyInPlace(config, merged);
            milestone = settleTogether(config);
            if (buy) {
                bought = buyForPhone(config, buy);
                // For a phone that never got the answer and asks again
                config.phoneBought = { ...config.phoneBought, [phoneId]: { id, ...bought } };
            }
            saveGlobalConfig(config);
        });
        if (refused)
            return { error: refused };
        if (!saved)
            return { error: 'failed' };
    }
    catch (err) {
        console.error('[Phone] Sync failed, nothing was changed:', err);
        return { error: 'failed' };
    }
    return { answer: { ...answerNow(), ...(bought && { bought }) }, milestone };
}
/** A removed phone leaves nothing behind in the save. */
export function forgetPhone(phoneId) {
    const config = getGlobalConfig();
    if (config.phoneSyncs?.[phoneId] === undefined)
        return;
    delete config.phoneSyncs[phoneId];
    delete config.phoneBought?.[phoneId];
    saveGlobalConfig(config);
}
