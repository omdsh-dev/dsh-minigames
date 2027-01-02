/**
 * Two-player Pig dice game: on a turn, roll a d6 — a 1 loses the turn's
 * points and passes; any other value adds to the turn total; holding banks
 * the turn total and passes. First to TARGET banked points wins.
 * The AI holds at HOLD_AT (or as soon as it can win, or when the opponent is
 * close to winning and every point matters). Deterministic with an injected rng.
 */
export type Player = 'A' | 'B';
export type RollResult = 'pig' | 'ok' | 'noop';
export declare const TARGET = 100;
/** The AI banks once its turn total reaches this many points. */
export declare const HOLD_AT = 20;
export interface PigState {
    readonly bank: Record<Player, number>;
    turn: Player;
    /** Points accumulated on the current turn (not yet banked). */
    turnTotal: number;
    /** Last die value, null before the first roll of the game. */
    lastRoll: number | null;
    /** Number of rolls taken on the current turn (for the HUD). */
    rolls: number;
    finished: boolean;
    winner: Player | null;
}
/** A fresh game; A (the player) starts. */
export declare function createState(): PigState;
/**
 * Roll for the current player. 'noop' when the game is over or it is not the
 * caller's turn (guard against double taps); 'pig' on a 1 (turn lost);
 * 'ok' otherwise with the value added to the turn total.
 */
export declare function roll(state: PigState, by: Player, rng?: () => number): RollResult;
/** Hold: bank the turn total and pass. 'noop' when nothing to bank or not allowed. */
export declare function hold(state: PigState, by: Player): RollResult;
/** The AI's decision for the current turn: keep rolling or hold. */
export declare function aiWantsRoll(state: PigState): boolean;
/** Margin by which the winner won (0 before the end). */
export declare function winningMargin(state: PigState): number;
