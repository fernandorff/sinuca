// The shell's remote control: sends commands to the table in its iframe and keeps the state it reports. The table owns the time.
import { useEffect, useState, type RefObject } from 'react';
import type { CmdMessage, ErrorMessage, LabCommand, LabState, ShotMessage, StateMessage } from '../lab/protocol.ts';

export function useLab(frame: RefObject<HTMLIFrameElement | null>) {
  const [state, setState] = useState<LabState | null>(null); // null until the table answers
  const [error, setError] = useState('');
  const [mine, setMine] = useState<Omit<ShotMessage, 'lab'> | null>(null); // the last shot he took in "Eu jogo"
  useEffect(() => {
    const onMessage = (e: MessageEvent<StateMessage | ShotMessage | ErrorMessage>) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.lab === 'state') setState(e.data);
      else if (e.data?.lab === 'shot') setMine({ balls: e.data.balls, shot: e.data.shot });
      else if (e.data?.lab === 'error') setError(e.data.text);
    };
    addEventListener('message', onMessage);
    return () => removeEventListener('message', onMessage);
  }, [frame]);
  return {
    state,
    error,
    mine,
    send: (m: LabCommand) => frame.current?.contentWindow?.postMessage({ lab: 'cmd', ...m } satisfies CmdMessage, location.origin),
    clearError: () => setError(''),
  };
}
