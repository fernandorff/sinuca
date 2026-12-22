// The numbers of now, the published ones and the history, asked again when the server says that one of them moved.
import { useEffect, useState } from 'react';
import type { DataAnswer } from '../lab/data.ts';

const numbersIn = (a: DataAnswer | null) => JSON.stringify(a && [a.now, a.published]);

// rev: goes up only when a number is another, so that the table is not loaded again for a file saved with nothing new
export function useData() {
  const [{ answer, rev }, setData] = useState<{ answer: DataAnswer | null; rev: number }>({ answer: null, rev: 0 });
  const [lost, setLost] = useState('');
  useEffect(() => {
    let asked = 0;
    const ask = async () => {
      const mine = ++asked;
      try {
        const res = await fetch('/lab/data');
        const next = await res.json();
        if (!res.ok) throw new Error(next);
        if (mine !== asked) return; // a newer question is on its way
        setLost('');
        // the numbers of before stay the same object when nothing in them moved: the shots are not played again
        setData((d) => (numbersIn(next) === numbersIn(d.answer) ? { rev: d.rev, answer: { ...d.answer!, errors: next.errors, history: next.history } } : { answer: next, rev: d.rev + 1 }));
      } catch (e) {
        if (mine === asked) setLost((e as Error).message);
      }
    };
    void ask();
    import.meta.hot?.on('lab:data', ask);
    // the server came back: something may have changed while it was away
    import.meta.hot?.on('vite:ws:connect', ask);
    return () => {
      import.meta.hot?.off('lab:data', ask);
      import.meta.hot?.off('vite:ws:connect', ask);
    };
  }, []);
  return { answer, rev, lost };
}
