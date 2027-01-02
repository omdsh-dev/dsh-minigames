/**
 * Tic-tac-toe canvas renderer: a 3x3 grid with hand-drawn X / O marks, a
 * hover highlight on the hovered empty cell, the win line struck through,
 * and a W/D/L record HUD. Uses the shared visual kit (../theme.ts).
 */
import { type Board, type Outcome } from './logic.ts';
export declare const CELL = 72;
export declare const HUD_H = 32;
export declare const PAD = 8;
export declare const BOARD_W: number;
export declare const BOARD_H: number;
export declare const LOGICAL_W: number;
export declare const LOGICAL_H: number;
/** Visual snapshot the glue hands to the renderer. */
export interface TicTacToeView {
    readonly board: Board;
    readonly outcome: Outcome;
    readonly hover: number;
    readonly record: {
        readonly w: number;
        readonly d: number;
        readonly l: number;
    };
    readonly aiThinking: boolean;
}
/** Cell index under a logical point, or -1 outside the grid. */
export declare function cellAt(x: number, y: number): number;
/** Cell centre in logical coordinates. */
export declare function cellCenter(index: number): {
    x: number;
    y: number;
};
/** Draw one frame. */
export declare function renderTicTacToe(ctx: CanvasRenderingContext2D, view: TicTacToeView, paused: boolean): void;
