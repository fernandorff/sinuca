// The messages between the shell (tools/ide) and the table in its iframe (tools/lab), typed once for both sides.
import type { Shot } from '../../src/shared/physics.ts';
import type { BallPos } from '../../src/shared/table.ts';

export type View = 'top' | 'aim';
// follow: in "Eu jogo", aim from where the balls stopped. There, stop aims again from the same place and play shoots
export type LabCommand = { cmd: 'play' | 'stop' | 'toggle' | 'follow' } | { cmd: 'step'; by: 1 | -1 } | { cmd: 'seek'; t: number } | { cmd: 'speed'; value: number } | { cmd: 'view'; value: View };
// play: the page is in "Eu jogo". aiming: he is aiming, and there is no shot to show. badCue: the cue ball is where it cannot be
export type LabState = { shot: string; play: boolean; aiming: boolean; badCue: boolean; running: boolean; paused: boolean; speed: number; view: View; t: number; fps: number };
export type CmdMessage = LabCommand & { lab: 'cmd' };
export type StateMessage = LabState & { lab: 'state' };
// the shot he took, for the panels
export type ShotMessage = { lab: 'shot'; balls: BallPos[]; shot: Shot };
export type ErrorMessage = { lab: 'error'; text: string };

export const SPEEDS = [0.1, 0.25, 1, 2];
