/**
 * Dots and Boxes canvas renderer: a 5x5 dot lattice with placed edges in the
 * owner's colour, filled boxes with an initial, a hovered edge preview, and a
 * score HUD. Uses the shared visual kit (../theme.ts).
 */
import { type DotsState, type Edge, type Player } from './logic.ts';
export declare const GAP = 56;
export declare const MARGIN = 18;
export declare const HUD_H = 32;
export declare const GRID_W: number;
export declare const BOARD_W: number;
export declare const BOARD_H: number;
export declare const LOGICAL_W: number;
export declare const LOGICAL_H: number;
/** Hit radius around an edge's midpoint. */
export declare const HIT_R = 12;
export declare const PLAYER_COLOR: Record<Player, string>;
/** Visual snapshot the glue hands to the renderer. */
export interface DotsView {
    readonly state: DotsState;
    readonly hover: Edge | null;
    readonly aiThinking: boolean;
}
/** Dot position (lattice coordinates 0..N). */
export declare function dot(col: number, row: number): {
    x: number;
    y: number;
};
/** Midpoint and orientation of an edge. */
export declare function edgeMid(edge: Edge): {
    x: number;
    y: number;
    horizontal: boolean;
};
/** Nearest unplaced edge within HIT_R of a logical point, or null. */
export declare function edgeAt(state: DotsState, x: number, y: number): Edge | null;
/** Draw one frame. */
export declare function renderDots(ctx: CanvasRenderingContext2D, view: DotsView, paused: boolean): void;
