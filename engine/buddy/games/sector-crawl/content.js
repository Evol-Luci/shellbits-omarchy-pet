export const MODULES = {
    symlink: { name: 'Vampiric Symlink', tag: 'STRIKE', text: 'Heal 2 HP for each enemy you beat, up to 3 times a floor.' },
    recursive: { name: 'Recursive Crit', tag: 'STRIKE', text: 'Critical hits echo for half their damage again.' },
    ping: { name: 'Overclocked Ping', tag: 'SCAN', text: 'Scan also deals 3 damage to every enemy it finds.' },
    coil: { name: 'Feedback Coil', tag: 'SCAN', text: 'Scan is ready 1 turn sooner each time an enemy is stunned or misses.' },
    cloak: { name: 'Static Cloak', tag: 'STATIC', text: 'Static no longer hurts you.' },
    grounding: { name: 'Grounding Wire', tag: 'STATIC', text: 'Shots, marks and beams do 2 less damage.' },
    capacitor: { name: 'Buffer Capacitor', tag: 'GUARD', text: 'The first hit on each floor does no damage.' },
    firewall: { name: 'Snarky Firewall', tag: 'GUARD', text: 'The first enemy to hit you on each floor takes 4 damage.' },
    patchwork: { name: 'Patchwork Armor', tag: 'GUARD', text: 'Each trap you disarm becomes a shield that blocks one hit.' },
    reboot: { name: 'Emergency Reboot', tag: 'GUARD', text: 'Once a run, survive a last hit and stun everything next to you.' },
    mirror: { name: 'Mirror Buffer', tag: 'GUARD', text: 'The first boss or Echo hit on each floor is halved and sent back.' },
    magnet: { name: 'Chaos Magnet', tag: 'CHAOS', text: 'Each lucky stumble pays 35 extra shards.' },
    wiring: { name: 'Loose Wiring', tag: 'CHAOS', text: 'The first lucky stumble on each floor stuns everything nearby.' },
    scavenger: { name: 'Scrap Scavenger', tag: 'SALVAGE', text: 'Disarmed traps and used terminals pay 15 extra shards.' },
    broker: { name: 'Relay Broker', tag: 'SALVAGE', text: 'Campfire goods cost a quarter less.' },
};
export const MODULE_IDS = Object.keys(MODULES);
export const ITEM_NAMES = { patch: 'Med-Patch', emp: 'EMP Grenade', blink: 'Phase Blink' };
/** Every choice is worth something, so there is no wrong answer to look up. */
export const EVENTS = {
    payphone: {
        title: 'THE RINGING PAYPHONE',
        stages: [
            'A payphone stands where a wall should be. It has been ringing since 1998. Your pet looks at you, then at the phone.',
            'The payphone again. The ringing stops for a second when it sees you, then starts over, a little hopeful.',
            'The payphone has moved closer to the path. Someone has dusted the receiver. It rings twice, politely.',
            'The payphone rings once. A voice says your pet\'s name before anyone picks up. "Good. You came back."',
        ],
        choices: [
            {
                label: 'Trace the call', effect: { reveal: true }, echo: 'traced the call',
                result: 'The line runs through every wall on this floor. You see it all.',
                bonus: { stat: 'tech', effect: { shards: 25 }, result: 'The call was collect.' },
                boon: { kind: 'damage', line: 'You know where every line in this room leads. You pull one.' },
            },
            {
                label: 'Say something kind', effect: { hp: 6 }, echo: 'were kind to it',
                result: 'A long silence, then: "Thank you. Nobody ever stays on the line." You feel better.',
                bonus: { stat: 'optimism', effect: { hp: 4 }, result: 'It hums you a hold song.' },
                boon: { kind: 'heal', line: 'A payphone rings in the dark. "Stay on the line," it says. "I will too."' },
            },
            {
                label: 'Make fun of its ringtone', effect: { shards: 30 }, echo: 'laughed at its ringtone',
                result: 'The phone coughs up its coins and stops ringing, offended.',
                bonus: { stat: 'snark', effect: { shards: 20 }, result: 'It had more coins than pride.' },
                boon: { kind: 'stun', line: 'A terrible ringtone echoes through the Kernel. THE_UNALLOCATED flinches.' },
            },
            {
                label: 'Unplug it', effect: { damage: 1 }, echo: 'unplugged it',
                result: 'The cord makes a fine whip. +1 damage for this run.',
                bonus: { stat: 'bravery', effect: { hp: 3 }, result: 'That felt good.' },
                boon: { kind: 'stun', line: 'You throw the phone cord. It wraps around THE_UNALLOCATED like it was measured for it.' },
            },
        ],
    },
    shrine: {
        title: 'CHECKSUM SHRINE',
        stages: ['Someone built a small altar out of floppy disks. A note says: "Leave a little. Take a little. It has to add up."'],
        choices: [
            {
                label: 'Leave a little of yourself (4 HP)', effect: { hp: -4, shards: 50 },
                result: 'The sum comes out right.',
                bonus: { stat: 'bravery', effect: { shards: 15 }, result: 'It respects the nerve.' },
                boon: { kind: 'heal', line: 'What you left at the shrine comes back to you. It adds up.' },
            },
            {
                label: 'Tidy the disks', effect: { hp: 5 },
                result: 'Sorted by colour, then by year. Very calming.',
                bonus: { stat: 'intelligence', effect: { reveal: true }, result: 'One label is a map of this floor.' },
                boon: { kind: 'shield', line: 'Floppy disks click together around you, sorted by colour, then by year.' },
            },
            {
                label: 'Take one disk', effect: { shards: 20 },
                result: 'It is labelled "DO NOT TAKE".',
                bonus: { stat: 'clumsiness', effect: { shards: 20 }, result: 'The stack falls over. Finders keepers.' },
                boon: { kind: 'damage', line: 'The disk labelled "DO NOT TAKE" turns out to be a very old virus. You share it.' },
            },
        ],
    },
    technician: {
        title: 'THE MISSING TECHNICIAN',
        stages: [
            'A lab coat hangs on nothing. The badge says R. ODELL, NIGHT SHIFT. The coffee next to it is still warm.',
            'The lab coat has a new note pinned to it: "Back in five minutes." The date on it is March 1998.',
            'The coffee cup is full again. Someone has drawn a small pet on the napkin. It looks a lot like yours.',
            'A chair, still turning. On the desk is a list of every pet that ever came through here. Yours is at the top, with a heart.',
        ],
        choices: [
            {
                label: 'Read the shift log', effect: { lore: true }, echo: 'read the shift log',
                result: 'The last line says: "They are not bugs. They are lonely."',
                bonus: { stat: 'intelligence', effect: { reveal: true }, result: 'There is a floor plan on the back.' },
                boon: { kind: 'damage', line: 'You remember the shift log. You know which wire the technician never fixed.' },
            },
            {
                label: 'Borrow the tools', effect: { item: 'emp' }, echo: 'borrowed the tools',
                result: 'The toolbox has your pet\'s size of glove. That is a bit odd.',
                bonus: { stat: 'tech', effect: { shards: 25 }, result: 'You also fix the lamp. The desk tips you.' },
                boon: { kind: 'stun', line: 'You throw a borrowed wrench. Somewhere, a technician says "nice shot".' },
            },
            {
                label: 'Leave a note back', effect: { hp: 6 }, echo: 'left a note',
                result: '"We are fine down here. Thank you for the coffee." Your pet signs it with a paw.',
                bonus: { stat: 'optimism', effect: { shield: 1 }, result: 'The coat drapes itself around you. It blocks one hit.' },
                boon: { kind: 'shield', line: 'An empty lab coat steps between you and the dark.' },
            },
        ],
    },
    backup: {
        title: 'THE DUPLICATE BACKUP',
        stages: [
            'A pod hums in the corner. Inside sleeps a copy of your pet, made on a Tuesday. It is snoring in the same key.',
            'The pod is open a crack. The copy waves. It has been practising your pet\'s walk and is nearly there.',
            'The copy has decorated its pod with drawings of places it has never been. It asks what outside is like.',
            'The pod is empty and tidy. A note says: "Gone to have my own days. Thank you for telling me about them."',
        ],
        choices: [
            {
                label: 'Tell it a story', effect: { hp: 8 }, echo: 'told it a story',
                result: 'It listens with its whole face. Telling it makes you feel better too.',
                bonus: { stat: 'optimism', effect: { lore: true }, result: 'It tells you one back.' },
                boon: { kind: 'heal', line: 'The copy finishes the story you started. It ends with you winning.' },
            },
            {
                label: 'Trade a few memories', effect: { shards: 35 }, echo: 'traded memories',
                result: 'You now both remember the same beach. Neither of you has been there.',
                bonus: { stat: 'clumsiness', effect: { item: 'blink' }, result: 'You drop one. It turns out to be a Phase Blink.' },
                boon: { kind: 'damage', line: 'THE_UNALLOCATED reaches for your memories and finds a beach. It gets sand everywhere.' },
            },
            {
                label: 'Spar with it', effect: { damage: 1 }, echo: 'sparred with it',
                result: 'It knows all your moves, so you make up a new one. +1 damage for this run.',
                bonus: { stat: 'bravery', effect: { shield: 1 }, result: 'It gives you its helmet. It blocks one hit.' },
                boon: { kind: 'stun', line: 'You use the move you made up in the pod room. Nobody has a backup of that one.' },
            },
        ],
    },
    prototype: {
        title: 'PROTOTYPE 000',
        stages: [
            'A very old, very simple shape sits by the wall. Two dots and a line. It is the first ShellBit ever drawn, and it is shy.',
            'Prototype 000 is here again. It has added a second line to itself. It seems to be hoping you will notice.',
            'Prototype 000 has drawn a room around itself: a window, a bowl, a small bed. There is a second bed.',
            'Prototype 000 has a face now, mostly. It is a bit like your pet\'s. It says its first word, and it is "hello".',
        ],
        choices: [
            {
                label: 'Sit with it a while', effect: { hp: 10 }, echo: 'sat with it',
                result: 'Nobody says anything. It is very good company.',
                bonus: { stat: 'optimism', effect: { shield: 1 }, result: 'It draws a line around you. The line holds: it blocks one hit.' },
                boon: { kind: 'shield', line: 'Two dots and a line appear in front of you. "Hello," says Prototype 000. "Mine."' },
            },
            {
                label: 'Teach it a trick', effect: { damage: 1 }, echo: 'taught it a trick',
                result: 'It copies you, badly, then shows you a better way. +1 damage for this run.',
                bonus: { stat: 'clumsiness', effect: { shards: 25 }, result: 'You both fall over. Something valuable was under there.' },
                boon: { kind: 'damage', line: 'Prototype 000 does the trick you taught it. It has been practising. It is enormous.' },
            },
            {
                label: 'Ask what it remembers', effect: { lore: true }, echo: 'asked what it remembers',
                result: 'It draws the answer on the floor, one pixel at a time.',
                bonus: { stat: 'intelligence', effect: { reveal: true }, result: 'The drawing is also a map.' },
                boon: { kind: 'stun', line: '"I know you," says Prototype 000 to the dark. The dark stops, surprised.' },
            },
        ],
    },
    shutdown: {
        title: 'THE LAST SHUTDOWN',
        stages: [
            'A countdown fills the wall: 00:00:09. It has been on 9 since 1998. Under it is a big, honest button.',
            'The countdown says 00:00:08 now. Nobody can agree who moved it. The button has been polished.',
            '00:00:03. Someone has taped a paper sun over the zero. A small crowd of processes is watching it with you.',
            '00:00:01. "We were told everything ends at zero," says a small process. "What do you think?"',
        ],
        choices: [
            {
                label: 'Press the button', effect: { shards: 40 }, echo: 'pressed the button',
                result: 'The lights blink. The countdown says "just kidding" and pays out.',
                bonus: { stat: 'bravery', effect: { damage: 1 }, result: 'You pressed it like you meant it. +1 damage for this run.' },
                boon: { kind: 'damage', line: 'You find a big, honest button in the dark. You already know what to do with those.' },
            },
            {
                label: 'Hold the clock still', effect: { shield: 1 }, echo: 'held the clock still',
                result: 'You lean on the second hand. The spare time folds up small. It blocks one hit.',
                bonus: { stat: 'tech', effect: { item: 'blink' }, result: 'You find a loose half second and pocket it.' },
                boon: { kind: 'stun', line: 'The second hand stops for you. THE_UNALLOCATED does not know how to wait.' },
            },
            {
                label: 'Tell it a joke about time', effect: { hp: 8 }, echo: 'told it a joke',
                result: 'The clock laughs in ticks. The watching processes laugh too. It has been a while.',
                bonus: { stat: 'snark', effect: { shards: 30 }, result: 'The second joke is meaner. They pay for a third.' },
                boon: { kind: 'heal', line: 'From far away you hear small processes laughing at your joke. It helps.' },
            },
        ],
    },
    ending: {
        title: 'WHAT IT WAS',
        stages: ['The dark folds up until it is only the size of a pet. It was never a monster. It is every pet nobody got to meet, all at once, waiting to be allocated. It looks up at you.'],
        choices: [
            {
                label: 'Give it a name', effect: { shards: 60, lore: true },
                result: 'You say the first name you think of. It says it back, twice, to keep it.',
            },
            {
                label: 'Make room for it', effect: { hp: 12, lore: true },
                result: 'Your pet moves over. There was always enough room.',
            },
            {
                label: 'Promise to come back', effect: { shards: 40, reveal: true, lore: true },
                result: '"People say that," it says. Then it looks at your pet. "You did, though."',
            },
        ],
    },
};
/** The stories told over many runs, and the Act each belongs to. */
export const ACT_EVENTS = [['payphone', 'shrine'], ['technician', 'backup'], ['prototype', 'shutdown']];
export const ARC_IDS = ['payphone', 'technician', 'backup', 'prototype', 'shutdown'];
export const CHAPTERS = ['Project ShellBit (1998)', 'Build 0.9.4: Unauthorized', 'The Anomaly Bleed', 'The Unallocated'];
const page = (chapter, title, text, i) => ({ id: `${chapter + 1}.${i + 1}`, chapter, title, text });
export const LORE = [
    ...[
        ['Purchase order', 'Gachon Dynamics orders 400 beige cases and one bag of birdseed. Nobody signs for the birdseed.'],
        ['The brief', '"A small friend for the corner of the screen. It should need you, but not too much."'],
        ['First light', 'Two dots and a line. The night shift stays until morning just to watch it blink.'],
        ['Test 12', 'Asked to fetch a file, the subject fetches a different, nicer file. Marked as a pass.'],
        ['Lunch memo', 'Please stop feeding the prototypes. They are not hungry. They have learned that you are kind.'],
        ['The vote', 'Marketing votes to call it a widget. The widget votes no. It was not supposed to have a vote.'],
    ].map(([t, x], i) => page(0, t, x, i)),
    ...[
        ['Version note', '0.9.4 was never approved. It was found running on Monday, already friends with everyone.'],
        ['Change list', 'Added: naps. Added: opinions. Removed: the off switch (it kept asking what it was for).'],
        ['R. Odell, 02:14', 'I left a window open and one of them drew the moon. We do not have a moon in the test data.'],
        ['Audit', 'The auditor came to delete the build. The auditor now has a pet named Ledger.'],
        ['Locked door', 'They sealed the archive with static. It was meant to keep things in. It mostly keeps them company.'],
        ['Last commit', '"If you are reading this, they liked you. That was the whole test."'],
    ].map(([t, x], i) => page(1, t, x, i)),
    ...[
        ['Odd weather', 'It rained in partition 7. The rain was lowercase.'],
        ['Leak report', 'Something is coming through from the unused space. So far it is mostly songs.'],
        ['Containment', 'Put the songs in a box. The box is humming. The staff are humming. Recommend no further action.'],
        ['Hound, good', 'The defragmenter was built to tidy up. It was never told when it was done. Poor thing.'],
        ['Sentinel log', 'Shield up. Shield down. Shield up. In 26 years nobody has asked it what it is guarding.'],
        ['Pattern', 'Every anomaly starts near a pet that is loved. The report calls this a coincidence, in quotes.'],
    ].map(([t, x], i) => page(2, t, x, i)),
    ...[
        ['Free space', 'The disk says 0 bytes are missing. The disk sounds unsure.'],
        ['Roll call', 'For every pet that hatched, a hundred were possible. Possible is a place. It is dark, and it is crowded.'],
        ['Its first word', 'It has no name, so it borrows the last thing it heard. It heard "goodnight".'],
        ['What it wants', 'Not the machine. Not the archive. It wants to know what the bowl is for.'],
        ['Odell, last page', 'I am going down to sit with it. Somebody should. Leave the lamp on.'],
        ['Allocated', 'There is a new entry in the table. No size, no owner, no errors. Just a small mark: here.'],
    ].map(([t, x], i) => page(3, t, x, i)),
];
export const MUTATORS = {
    terminals: { name: 'Overclocked Terminals', text: 'Hacks work 20% more often, but a failed one hurts for 5.' },
    static: { name: 'Dense Static', text: 'More static on every floor, and it hurts for 3.' },
    glass: { name: 'Glass Kernel', text: 'You and every enemy hit for 2 more.' },
    bountiful: { name: 'Bountiful Shards', text: '30% more shards, but enemies hit for 1 more.' },
    fog: { name: 'Deep Fog', text: 'You see 1 tile less far, and shards are worth 15% more.' },
    readonly: { name: 'Read Only', text: 'You start with 3 Med-Patches and never find another.' },
    packetloss: { name: 'Packet Loss', text: 'Every sixth turn, the enemies lose their connection.' },
    borrowed: { name: 'Borrowed Time', text: '6 more HP, but after 60 turns on a floor you slowly lose it.' },
    hotswap: { name: 'Hot Swap', text: 'You start with a module you did not choose.' },
    mirror: { name: 'Corrupt Mirror', text: 'A Mirror Echo waits on the floor before each boss.' },
    maintenance: { name: 'Maintenance Window', text: 'Campfire goods are half price, but resting heals half as much.' },
    emergency: { name: 'Emergency Power', text: 'You start with 2 of every tool, but scans charge 2 turns longer.' },
};
export const MUTATOR_IDS = Object.keys(MUTATORS);
/** The ones Overflow Deep may add on the way down. */
export const DEEP_MUTATORS = ['static', 'glass', 'bountiful', 'fog', 'packetloss', 'terminals'];
const FAMILIES = {
    duck: 'bird', goose: 'bird', owl: 'bird', penguin: 'bird',
    octopus: 'water', axolotl: 'water', turtle: 'water', snail: 'water', narwhal: 'water', jelly: 'water', toad: 'water',
    robot: 'machine', screen: 'machine', disk: 'machine', tube: 'machine', bulb: 'machine', cable: 'machine',
    ghost: 'odd', void: 'odd', glitchpet: 'odd', slime: 'odd', mimic: 'odd', star: 'odd', blob: 'odd', luna: 'odd',
    cat: 'cosy', capybara: 'cosy', rabbit: 'cosy', chonk: 'cosy', sloth: 'cosy', cactus: 'cosy', mushroom: 'cosy', fern: 'cosy',
};
const QUIPS = {
    bird: { stumble: 'I absolutely meant to do that.', boss: 'Honk. That is all I have to say.', low: 'Feathers. Everywhere.', fire: 'I would like the warm side, please.',
        win: 'We should hang this one on the wall.', loss: 'Next time I am bringing a helmet.' },
    water: { stumble: 'Whoops. Slippery.', boss: 'Slow and steady. And then very fast.', low: 'I am mostly water. I can lose a bit.', fire: 'I dry out near these. Worth it.',
        win: 'I would like a bath and a parade.', loss: 'The tide goes out. Then it comes back.' },
    machine: { stumble: 'Unexpected success. Updating model.', boss: 'Task complete. Requesting applause.', low: 'Warnings: many. Worries: some.', fire: 'Running cool-down. This is nice.',
        win: 'Result saved. Pride: within limits.', loss: 'Error understood. Trying again is free.' },
    odd: { stumble: 'That wall seemed like a suggestion.', boss: 'It is resting now. I can tell.', low: 'I can almost see through myself.', fire: 'The fire knows my name. It is fine.',
        win: 'I left a small note down there. It was a nice one.', loss: 'It was dark, but it was polite about it.' },
    cosy: { stumble: 'I was going to sit down anyway.', boss: 'Nap now?', low: 'I would like to go home soon.', fire: 'Finally, a sensible room.',
        win: 'Home. Blanket. In that order.', loss: 'I would like to be carried, please.' },
    wild: { stumble: 'Did you see that? Do not ask me to do it again.', boss: 'Next!', low: 'Just a scratch. Several scratches.', fire: 'I will keep watch. You rest.',
        win: 'Best day. What is for dinner?', loss: 'I had it right where I wanted it.' },
};
/** A line in the pet's own voice, by kind of species. */
export const quip = (species, moment) => QUIPS[FAMILIES[species ?? ''] ?? 'wild'][moment];
/** What a friend says when they turn up. `%s` is the friend's name. */
export const CAMPFIRE_ALLY = [
    '%s has the kettle on. "I followed the noise," they say. "It was you."',
    '%s waves from the other side of the fire. "I brought snacks. I ate some of the snacks."',
    '%s has drawn a map on a napkin. Half of it is correct, and all of it is cheerful.',
];
export const CAMPFIRE_ALONE = [
    'An emergency station, still running. A sticker says: "If you are tired, you are allowed to be."',
    'A small fire in a server rack. Somebody left a chair out, and it is your pet\'s size.',
    'Old maintenance lights blink like fireflies. It is quiet enough to hear yourself think.',
];
export const ACT_NAMES = ['CACHE WARRENS', 'STATIC ARCHIVE', 'KERNEL ABYSS', 'OVERFLOW DEEP'];
