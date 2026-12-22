// The shot of now beside the same shot in the published game.
import type { BallPos } from '../../src/shared/table.ts';
import type { Data } from './data.ts';
import { ballName, playShot, pocketName, withArticle, type Played, type Single } from './play.ts';
import { labShots, type LabShot } from './shots.ts';

const NEAR = 0.01; // 1 cm: nearer than that, nobody sees a ball in another place
const cm = (d: number) => `${(d * 100).toLocaleString('pt-BR', { maximumFractionDigits: d < 0.1 ? 1 : 0 })} cm`;

// same: every ball ends in the same place. result: what falls is another thing, in a few words
export type Difference = { same: boolean; result: string };

const endOf = (p: Played): BallPos[] => p.frames[p.frames.length - 1];
const pocketOf = (p: Played, ball: number) => p.potted.find((x) => x.ball === ball)?.pocket;

// the balls that fall only now, the ones that fall no more, and the ones that fall in another pocket
function fallsOf(now: Played, published: Played) {
  const after = now.potted.map((p) => p.ball);
  const before = published.potted.map((p) => p.ball);
  return {
    after,
    before,
    falls: after.filter((id) => !before.includes(id)),
    stays: before.filter((id) => !after.includes(id)),
    moved: after.filter((id) => before.includes(id) && pocketOf(now, id) !== pocketOf(published, id)),
  };
}

export function differenceOf(now: Played, published: Played): Difference {
  const { falls, stays, moved } = fallsOf(now, published);
  const other = falls.length && stays.length;
  const told = falls.length ? falls : stays.length ? stays : moved;
  // to lose the cue ball is bad, so a cue ball that falls no more must not read as a ball he missed
  const white = told.length === 1 && told[0] === 0 ? 'a branca ' : '';
  const verb = told.length > 1 ? 'caem' : 'cai';
  const result = other ? 'caem outras' : falls.length ? `${white}agora ${verb}` : stays.length ? `${white}não ${verb} mais` : moved.length ? `${white}${verb} em outra caçapa` : '';
  const was = endOf(published);
  return { same: !result && endOf(now).every((b, i) => b.pocketed || Math.hypot(b.x - was[i].x, b.y - was[i].y) <= NEAR), result };
}

// every test shot, for the marks of the list
export function compareAll(now: Data, published: Data): Map<string, Difference> {
  const old = labShots(published.tables);
  return new Map(labShots(now.tables).map((s, i) => [s.id, differenceOf(playShot(s, now), playShot(old[i], published))]));
}

// the list: first the shots with another result, then the others by subject. marks: null while the numbers are the published ones
export type ShotGroup = { name: string; shots: LabShot[]; changed?: boolean };

export function groupsOf(shots: LabShot[], marks: Map<string, Difference> | null): ShotGroup[] {
  const changed = shots.filter((s) => marks?.get(s.id)?.result);
  const rest = shots.filter((s) => !changed.includes(s));
  const names = [...new Set(rest.map((s) => s.group))];
  return [...(changed.length ? [{ name: 'Mudou o resultado', shots: changed, changed: true }] : []), ...names.map((name) => ({ name, shots: rest.filter((s) => s.group === name) }))];
}

// what each moment of now is in the published game: the first time the cue ball touches the top rail beside the first time there
export function besideOf(now: Played, published: Played): string[] {
  const left = new Map<string, Single[]>();
  for (const one of published.moments.flatMap((m) => m.all)) left.set(one.key, [...(left.get(one.key) ?? []), one]);
  return now.moments.map((m) => {
    const pairs = m.all.flatMap((one) => {
      const was = left.get(one.key)?.shift();
      return was ? [{ one, was }] : [];
    });
    if (!pairs.length) return m.kind === 'pocket' ? 'não cai' : 'não acontece';
    const elsewhere = m.kind === 'pocket' && pairs.find(({ one }) => pocketOf(now, one.ball) !== pocketOf(published, one.ball));
    if (elsewhere) return `cai ${pocketName(pocketOf(published, elsewhere.one.ball)!)}`;
    const far = Math.max(...pairs.map(({ one, was }) => Math.hypot(one.x - was.x, one.y - was.y)));
    const late = pairs.find(({ one, was }) => Math.abs(one.t - was.t) > 0.05);
    const parts = [
      pairs.length < m.all.length && `só ${pairs.length} de ${m.all.length}`,
      m.kind !== 'pocket' && far > NEAR && `${cm(far)} ao lado`,
      late && `aos ${late.was.t.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} s`,
    ];
    return parts.filter(Boolean).join(', ') || 'igual';
  });
}

// how far the cue ball stops from where it stops in the published game; null when it falls in one of the two
export const whiteApart = (now: Played, published: Played) => apart(now, published, 0);
function apart(now: Played, published: Played, ball: number): number | null {
  const [a, b] = [now, published].map((p) => endOf(p).find((x) => x.id === ball)!);
  return a.pocketed || b.pocketed ? null : Math.hypot(a.x - b.x, a.y - b.y);
}

// "A bola 3 agora cai no meio, embaixo." and "No jogo publicado, não cai."
export function verdictBeside({ mode, balls }: LabShot, now: Played, published: Played): [string, string] {
  const { after, before, falls, stays, moved } = fallsOf(now, published);
  const name = (id: number) => withArticle(ballName(mode, id));
  const where = (p: Played, id: number) => pocketName(pocketOf(p, id)!);
  if (falls.length === 1 && !stays.length) return [`${name(falls[0])} agora cai ${where(now, falls[0])}.`, 'No jogo publicado, não cai.'];
  if (stays.length === 1 && !falls.length) return [`${name(stays[0])} não cai mais.`, `No jogo publicado, cai ${where(published, stays[0])}.`];
  if (falls.length === stays.length && falls.length) return [after.length > 1 ? 'Agora caem outras bolas.' : 'Agora cai outra bola.', ''];
  if (falls.length || stays.length) return [`Agora ${after.length === 1 ? 'cai 1 bola' : after.length ? `caem ${after.length} bolas` : 'nenhuma bola cai'}.`, `No jogo publicado, ${before.length === 1 ? 'cai 1' : before.length ? `caem ${before.length}` : 'nenhuma'}.`];
  if (moved.length === 1) return [`${name(moved[0])} agora cai ${where(now, moved[0])}.`, `No jogo publicado, cai ${where(published, moved[0])}.`];
  if (moved.length) return ['Caem as mesmas bolas, em outras caçapas.', ''];
  // how far they stop: the cue ball and, on a table with few, the other one that went the farthest
  const far = (id: number) => apart(now, published, id) ?? 0;
  const other = balls.length > 4 ? undefined : balls.map((b) => b.id).filter((id) => id && far(id) > NEAR).sort((a, b) => far(b) - far(a))[0];
  const stops = [...(far(0) > NEAR ? [0] : []), ...(other === undefined ? [] : [other])].map((id, i) => (i ? `e ${name(id).toLowerCase()}, a ${cm(far(id))}` : `${name(id)} para a ${cm(far(id))} do ponto publicado`));
  return [after.length > 1 ? 'Caem as mesmas bolas.' : after.length ? 'Cai a mesma bola.' : 'Continua sem cair bola.', stops.length ? `${stops.join(', ')}.` : ''];
}
export { cm };
