// The shell's remote control: sends commands to the table in its iframe and keeps the state it reports. The table owns the time.
import { useEffect, useState, type RefObject } from 'react';
import type { CmdMessage, ErrorMessage, LabCommand, LabState, StateMessage } from '../lab/protocol.ts';

export function useLab(frame: RefObject<HTMLIFrameElement | null>) {
  const [state, setState] = useState<LabState | null>(null); // null until the table answers
  const [error, setError] = useState('');
  useEffect(() => {
    const onMessage = (e: MessageEvent<StateMessage | ErrorMessage>) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.lab === 'state') setState(e.data);
      else if (e.data?.lab === 'error') setError(e.data.text);
    };
    addEventListener('message', onMessage);
    return () => removeEventListener('message', onMessage);
  }, [frame]);
  return {
    state,
    error,
    send: (m: LabCommand) => frame.current?.contentWindow?.postMessage({ lab: 'cmd', ...m } satisfies CmdMessage, location.origin),
    clearError: () => setError(''),
  };
}
