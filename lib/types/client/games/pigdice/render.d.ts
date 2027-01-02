/**
 * Pig dice canvas renderer: two bank panels, a die with pips that shows the
 * last roll (a 1 flashes red), the current turn's running total, and the
 * next action prompts. Uses the shared visual kit (../theme.ts).
 */
import { type PigState, type Player } from './logic.ts';
export declare const HUD_H = 32;
export declare const W = 320;
export declare const H = 260;
export declare const LOGICAL_W = 320;
export declare const LOGICAL_H: number;
export declare const PLAYER_COLOR: Record<Player, string>;
export declare const PLAYER_NAME: Record<Player, string>;
export declare const DIE: {
    x: number;
    y: number;
    size: number;
};
/** Visual snapshot the glue hands to the renderer. */
export interface PigView {
    readonly state: PigState;
    readonly aiThinking: boolean;
}
/** Draw one frame. */
export declare function renderPig(ctx: CanvasRenderingContext2D, view: PigView, paused: boolean): void;
