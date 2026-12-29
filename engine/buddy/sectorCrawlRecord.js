/**
 * What Sector Crawl remembers between runs. It is part of the main save, so
 * backups cover it and it is written together with the points. The daemon reads
 * it too, which is why it is not in games/ (that folder is not shipped with it).
 */
export function sectorCrawlRecord(config) {
    return { settled: [], runs: 0, lore: [], arcs: {}, badges: {}, pets: {}, dailies: [], deepest: 0, ...config.sectorCrawl };
}
export const BADGES = {
    archivist: { name: 'Sector Archivist', text: 'One pet finds 3 pages of the Lore Codex.' },
    ghost: { name: 'Ghost Protocol', text: 'Hack 3 terminals or relays in a run without a failure.' },
    sentinel: { name: 'Sentinel Slayer', text: 'Beat SENTINEL_0xF.' },
    witness: { name: 'Kernel Witness', text: 'Beat THE_UNALLOCATED.' },
    stumble: { name: 'Stumble Saint', text: 'Have 8 lucky stumbles in a run.' },
    lastbyte: { name: 'Last Byte', text: 'Get out with 3 HP or less.' },
    pacifist: { name: 'Pacifist Process', text: 'Leave by a beacon without beating a single enemy.' },
    nobackup: { name: 'No Backup', text: 'Clear all three Acts without being rescued.' },
    baremetal: { name: 'Bare Metal', text: 'Beat a boss with no modules installed.' },
    static: { name: 'Static Engineer', text: 'Let static finish off 3 enemies in a run.' },
    firstgen: { name: 'First Generation', text: 'Meet Prototype 000 four times.' },
    perfect: { name: 'Perfect Signal', text: 'Finish an Act without losing any health.' },
};
export const BADGE_IDS = Object.keys(BADGES);
