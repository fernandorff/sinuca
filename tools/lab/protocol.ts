// The messages between the shell (tools/ide) and the table in its iframe (tools/lab), typed once for both sides.
export type View = 'top' | 'aim';
export type LabCommand = { cmd: 'play' | 'stop' | 'toggle' } | { cmd: 'step'; by: 1 | -1 } | { cmd: 'seek'; t: number } | { cmd: 'speed'; value: number } | { cmd: 'view'; value: View };
export type LabState = { shot: string; running: boolean; paused: boolean; speed: number; view: View; t: number; fps: number };
export type CmdMessage = LabCommand & { lab: 'cmd' };
export type StateMessage = LabState & { lab: 'state' };
export type ErrorMessage = { lab: 'error'; text: string };

export const SPEEDS = [0.1, 0.25, 1, 2];
