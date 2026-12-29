import React, { useEffect, useRef, useState } from '../../vendor/react.js';
import { Box, Text } from '../../ink.js';
import { getCompanion } from '../roster.js';
import { renderCropped, spriteFrameCount } from '../sprites.js';
import { RARITY_COLORS } from '../types.js';
import { REACTION_MS, currentReaction, momentReaction, reactionEye, reactionLine, } from '../games/petReaction.js';
const FRAME_MS = 600;
const SPRITE_ROWS = 5;
/** The active pet (or the given one), drawn with the eyes and bounce that fit a reaction. */
export function PetPose({ reaction, line, companion = getCompanion() }) {
    const [frame, setFrame] = useState(0);
    useEffect(() => {
        const t = setInterval(() => setFrame(f => f + 1), FRAME_MS);
        return () => clearInterval(t);
    }, []);
    if (!companion)
        return null;
    const still = reaction === 'paused' || reaction === 'lost';
    const spriteFrame = still ? 0 : frame % spriteFrameCount(companion.species);
    const sprite = renderCropped(companion, spriteFrame, SPRITE_ROWS, reactionEye(reaction));
    const color = companion.shiny ? 'yellow' : RARITY_COLORS[companion.rarity];
    return (React.createElement(Box, { flexDirection: "column", alignItems: "center" },
        React.createElement(Box, { flexDirection: "column", height: SPRITE_ROWS, justifyContent: "flex-end" }, sprite.map((row, i) => React.createElement(Text, { key: i, color: color }, row))),
        line !== undefined && React.createElement(Text, { wrap: "truncate-end" }, line)));
}
/**
 * The pet's seat beside a game. Games pass their numbers; the panel works out
 * when to cheer, wince or worry.
 */
export function PetPanel({ color = 'cyan', width, companion = getCompanion(), ...signals }) {
    const prev = useRef(signals);
    const seed = useRef(Math.floor(Math.random() * 100));
    const lastReaction = useRef('watching');
    const [moment, setMoment] = useState(null);
    const timer = useRef(null);
    useEffect(() => {
        const happened = momentReaction(prev.current, signals);
        prev.current = signals;
        if (!happened)
            return;
        setMoment(happened);
        if (timer.current)
            clearTimeout(timer.current);
        timer.current = setTimeout(() => setMoment(null), REACTION_MS);
    }, [signals.score, signals.lives]);
    useEffect(() => () => {
        if (timer.current)
            clearTimeout(timer.current);
    }, []);
    const reaction = currentReaction(signals, moment);
    // A new line per change of feeling, not per redraw.
    if (reaction !== lastReaction.current) {
        lastReaction.current = reaction;
        seed.current++;
    }
    if (!companion)
        return null;
    const border = reaction === 'ouch' || reaction === 'worried' || reaction === 'lost'
        ? 'red'
        : reaction === 'cheer' || reaction === 'won' ? 'green' : color;
    return (React.createElement(Box, { borderStyle: "round", borderColor: border, flexDirection: "column", alignItems: "center", paddingX: 1, width: width, flexShrink: 0 },
        React.createElement(Text, { bold: true, color: color, wrap: "truncate-end" }, companion.name),
        React.createElement(PetPose, { companion: companion, reaction: reaction, line: width !== undefined && width < 20 ? undefined : reactionLine(reaction, seed.current) })));
}
