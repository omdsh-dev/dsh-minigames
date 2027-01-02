/**
 * Dots and Boxes game definition: the player (A) clicks an edge on a 4x4 box
 * lattice; completing a box grants another turn, otherwise the greedy AI (B)
 * replies after a short delay. Most boxes wins. R restarts, P pauses.
 */
import type { MiniGameDefinition } from '../types.ts';
export declare const dotsAndBoxesGame: MiniGameDefinition;
