// Still picture of the shot lab, for approval. Writes shot-lab.html beside it; nothing here is product code.
// stage.png is a capture of the game's own scene, and every time, speed and place below came out of the game's simulate(),
// once with the numbers of today and once with the cushion giving back 0.80. Only the agent's change is an example.
import { writeFileSync } from 'node:fs';

const L = {
  shots: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  stop: '<rect width="18" height="18" x="3" y="3" rx="2"/>',
  pause: '<rect x="14" y="4" width="4" height="16" rx="1"/><rect x="6" y="4" width="4" height="16" rx="1"/>',
  next: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>',
  prev: '<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/>',
  chev: '<path d="m9 18 6-6-6-6"/>',
  loop: '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  hand: '<path d="M4 4l7.1 17 2.5-7.4L21 11.1z"/>',
  full: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  bot: '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>',
  path: '<circle cx="6" cy="19" r="3"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.500 0 0 1 0-7H15"/><circle cx="18" cy="5" r="3"/>',
};
const ic = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${L[n]}</svg>`;
const kbd = (t) => `<kbd>${t}</kbd>`;

// a ball falls, or stops falling: these come first. moved = the balls only stop somewhere else
const PICKED = 'Uma tabela para o meio';
const FIRST = [[PICKED, 'agora cai'], ['Tabela com efeito', 'não cai mais'], ['Rente à tabela', 'não cai mais'], ['Bola explosiva', 'não cai mais']];
const GROUPS = [
  ['Básicas', [['Parada no meio', 1], ['Seguida', 1], ['Puxada', 1], ['Corte de 30°', 1], ['Corte fino', 1]]],
  ['Tabela', [['Branca em três tabelas', 1]]],
  ['Caçapa', [['Reta no canto', 0], ['Reta no meio', 0], ['Canto com força máxima', 0]]],
  ['Saída', [['Bola 8', 1], ['Mata-mata', 1], ['Sinuca brasileira', 1], ['Snooker', 1]]],
  ['Poderes', [['Caçapa gigante', 1], ['Mesa de gelo', 1]]],
];
const list = `<div class="h hot"><span>Mudou o resultado</span><span class="mono">${FIRST.length}</span></div>` +
  FIRST.map(([n, note]) => `<div class="row big${n === PICKED ? ' on' : ''}"><span>${n}</span><span class="end"><em>${note}</em></span></div>`).join('') +
  GROUPS.map(([g, rows]) => `<div class="h"><span>${g}</span><span class="mono">${rows.length}</span></div>` +
    rows.map(([n, moved]) => `<div class="row"><span>${n}</span><span class="end">${moved ? '' : '<small>igual</small>'}</span></div>`).join('')).join('');

const val = (l, v, u = '', was) => `<div class="val${was ? ' ch' : ''}"><span class="l">${was ? '<i class="dot"></i>' : ''}${l}</span><b>${was ? `<s>${was}</s> → ` : ''}${v}</b><span class="u">${u}</span></div>`;
const grp = (t, ...rows) => `<div class="grp"><h2>${t}</h2>${rows.join('')}</div>`;

const END = 1994 / 240, AT = 1.62;
const pct = (s) => ((s / END) * 100).toFixed(2) + '%';
const EVENTS = [
  [0.32, 'Branca bateu na bola 3', '1,80', 'igual', 'hit'],
  [1.02, 'Bola 3 na tabela da direita', '1,18', 'igual', 'rail'],
  [1.10, 'Branca na tabela de cima', '0,67', 'igual', 'rail'],
  [1.90, 'Branca na tabela da direita', '0,59', 'bate 2,6 cm ao lado', 'rail'],
  [2.49, 'Bola 3 cai no meio, embaixo', '', 'bate na tabela e volta', 'pocket'],
  [3.80, 'Branca na tabela de baixo', '0,36', 'bate 2,5 cm ao lado, aos 4,07 s', 'rail'],
];
const num = (n) => n.toFixed(2).replace('.', ',');
const ticks = EVENTS.map(([s, , , , k]) => `<i class="tick ${k}" style="left:${pct(s)}"></i>`).join('');
const rows = EVENTS.map(([s, t, v, was, k]) => `<div class="ln${s > AT && k !== 'pocket' ? ' later' : ''}"><span>${num(s)} s</span><b>${t}</b><span>${v ? v + ' m/s' : ''}</span><span class="${was === 'igual' ? '' : 'diff'}">${was}</span></div>`).join('');

const CSS = `
:root{color-scheme:dark;--ground:#15171c;--panel:#1c1f26;--raised:#252933;--hover:#2c313c;--line:#2f3440;--field:#6b7384;--text:#e7e9ee;--muted:#a3a9b5;--stage:#0e1014;--edit:#5aa2ff;--edit-bg:#1c3150;--play:#43d197;--bad:#ff7a7a;--on-bad:#2a0d0d;--sans:"IBM Plex Sans",system-ui,sans-serif;--mono:"IBM Plex Mono",monospace}
*{box-sizing:border-box}body{margin:0;width:1920px;height:1080px;overflow:hidden;background:var(--ground);color:var(--text);font:400 14px/1.45 var(--sans)}
svg{flex:none;display:block}.mono{font-family:var(--mono);font-variant-numeric:tabular-nums}h2,p{margin:0}
.ide{display:grid;height:100%;grid-template:48px 1fr 30px/68px 272px 1fr 340px}
.top{grid-column:1/-1;display:flex;align-items:center;background:var(--panel);border-bottom:1px solid var(--line);color:var(--muted)}
.brand{width:67px;display:grid;place-items:center}.eight{width:28px;height:28px;border-radius:50%;background:#0b0b0b;border:1px solid var(--line);display:grid;place-items:center}.eight i{width:14px;height:14px;border-radius:50%;background:#f4f1e8;color:#111;font:700 10px/14px var(--sans);text-align:center}
.crumb{width:408px;display:flex;align-items:center;gap:8px;padding-left:16px}.crumb b{color:var(--text);font-weight:600}
kbd{font:400 12px var(--mono);padding:1px 5px;border:1px solid var(--line);border-radius:4px}.stop kbd{border-color:currentColor}
.right{margin-left:auto;display:flex;align-items:center;gap:14px;padding-right:16px}.set{display:flex;gap:4px;padding:3px;border:1px solid var(--line);border-radius:8px;background:var(--ground)}
.btn{height:32px;display:inline-flex;align-items:center;gap:6px;padding:0 10px;border-radius:6px;white-space:nowrap;color:var(--muted)}.btn.stop{color:var(--bad);box-shadow:inset 0 0 0 1px var(--bad);font-weight:600}.btn.on{background:var(--edit-bg);color:var(--text)}.sep{width:1px;margin:4px 2px;background:var(--line)}
.badge{display:inline-flex;align-items:center;gap:8px;font-weight:600;color:var(--play)}.badge i{width:8px;height:8px;border-radius:50%;background:var(--play)}
.bar{background:var(--panel);border-right:1px solid var(--line);display:flex;flex-direction:column;align-items:center;padding:8px 0}.tool{width:62px;height:54px;border-radius:6px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font-size:12px;background:var(--raised)}
.list{background:var(--panel);border-right:1px solid var(--line);min-width:0}
.h{display:flex;justify-content:space-between;padding:14px 14px 5px;font-size:12px;font-weight:600;color:var(--muted)}.h .mono{font-weight:400}
.row{height:32px;display:flex;align-items:center;padding:0 14px;color:var(--muted);white-space:nowrap}.row.on{background:var(--edit-bg);color:var(--text)}.end{margin-left:auto;display:flex;align-items:center;gap:8px}.end em{font-style:normal;font-size:12px;color:var(--edit)}
.dot{width:7px;height:7px;border-radius:50%;background:var(--edit);flex:none;display:block}
.row.on em{color:var(--text)}.row small{font-size:12px;color:var(--muted)}.h.hot{color:var(--edit)}.row.big{color:var(--text)}.key{margin:12px 14px;padding-top:10px;border-top:1px solid var(--line);font-size:12px;color:var(--muted)}
.verdict{height:54px;display:flex;align-items:center;gap:14px;padding:0 14px;border-bottom:1px solid var(--line);font-size:19px;font-weight:600}.verdict span{font-size:14px;font-weight:400;color:var(--muted);margin-left:auto;display:flex;align-items:center;gap:8px}.verdict span b{color:var(--edit);font:500 14px var(--mono)}.verdict i{font-style:normal;font-weight:400;color:var(--muted)}
.now{margin:12px 14px;padding:10px 12px 12px;border-radius:8px;background:var(--edit-bg)}.now h2{font-size:12px;font-weight:600;color:var(--muted)}.now p{margin-top:2px}.now b{display:block;font:500 24px/1.3 var(--mono);color:var(--edit)}.now s{text-decoration:none;color:var(--muted);font-weight:400}
main{display:grid;grid-template-rows:44px 690px 1fr;min-width:0;min-height:0}
.strip{display:flex;align-items:center;gap:12px;padding:0 10px;background:var(--panel);border-bottom:1px solid var(--line)}.strip .set{padding:2px}.strip .btn{height:28px}.strip .mid{margin:0 auto;display:flex;gap:22px;color:var(--muted);font-size:13px}.mid span{display:flex;align-items:center;gap:8px}.mid i{width:34px;border-top:3px solid var(--text)}.mid i.was{border-top:3px dotted var(--muted)}
.stage{position:relative;background:var(--stage) url(stage.png) center/cover}.stage:after{content:"";position:absolute;inset:0;border:2px solid var(--play)}
.under{display:flex;flex-direction:column;background:var(--panel);border-top:1px solid var(--line);min-height:0}
.time{display:flex;align-items:center;gap:14px;padding:0 14px;height:44px;border-bottom:1px solid var(--line);font:400 13px var(--mono);color:var(--muted)}.time b{font-weight:500;color:var(--text);width:52px;text-align:right}
.track{position:relative;flex:1;height:26px}.track:before{content:"";position:absolute;left:0;right:0;top:11px;height:4px;border-radius:2px;background:var(--hover)}.done{position:absolute;left:0;top:11px;height:4px;border-radius:2px;background:var(--play)}
.head{position:absolute;top:2px;width:4px;height:22px;margin-left:-2px;border-radius:2px;background:var(--text)}.tick{position:absolute;top:8px;width:3px;height:10px;margin-left:-1px;background:var(--muted)}.tick.hit{width:10px;height:10px;margin-left:-5px;border-radius:50%}.tick.pocket{width:12px;height:12px;top:7px;margin-left:-6px;border-radius:50%;background:var(--ground);border:3px solid var(--edit)}
.ln{display:grid;grid-template-columns:82px 330px 130px 1fr;padding:0 14px;font:400 13px/23px var(--mono);font-variant-numeric:tabular-nums;color:var(--muted)}.ln b{font:500 13px/23px var(--sans);color:var(--text)}.ln.hd{font:600 12px/26px var(--sans)}.ln.later b{color:var(--muted);font-weight:400}.ln .diff{color:var(--edit);font-family:var(--sans)}.ln>:last-child{font-family:var(--sans)}
.insp{background:var(--panel);border-left:1px solid var(--line);min-width:0}.ttl{padding:14px 14px 12px}.ttl b{font-weight:600;font-size:15px}.cap{font-size:12px;color:var(--muted)}
.tabs{display:grid;grid-template-columns:1fr 1fr;height:36px;border-block:1px solid var(--line);text-align:center;line-height:35px;color:var(--muted)}.tabs .on{color:var(--text);box-shadow:inset 0 -2px var(--edit)}
.grp{border-top:1px solid var(--line);padding:9px 14px 8px}.tabs+.grp{border-top:0}.grp h2{font-size:12px;font-weight:600;color:var(--muted);margin-bottom:3px}
.val{height:28px;display:grid;grid-template-columns:1fr auto 34px;align-items:center;column-gap:6px;color:var(--muted)}.val b{font:400 14px var(--mono);color:var(--text)}.val .u{font-size:12px}.val .l{display:flex;align-items:center;gap:7px}.val.ch .l{color:var(--text)}.val.ch b{color:var(--edit);font-weight:500}.val s{text-decoration:none;color:var(--muted);font-weight:400}
table{width:100%;border-collapse:collapse;font-size:13px}td,th{height:28px;text-align:right;font-weight:400;padding:0;color:var(--muted)}th{font-size:12px;height:22px}td:first-child{text-align:left;font-size:14px}tr:nth-child(2) td:nth-child(2){color:var(--edit);font-weight:500}td:nth-child(2){color:var(--text)}tr+tr td{border-top:1px solid var(--line)}tr:nth-child(2) td{border-top:0}
.status{grid-column:1/-1;display:flex;align-items:center;gap:24px;padding:0 12px;background:var(--panel);border-top:1px solid var(--line);font-size:12px;color:var(--muted)}.status span{display:inline-flex;align-items:center;gap:6px}`;

writeFileSync(new URL('./shot-lab.html', import.meta.url), `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Shot lab</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=IBM+Plex+Sans:wght@400;500;600;700&display=swap"><style>${CSS}</style></head><body><div class="ide">
<div class="top"><div class="brand"><span class="eight"><i>8</i></span></div><div class="crumb"><b>Tacadas</b>${ic('chev', 14)}<span>${PICKED}</span></div>
<div class="right"><div class="set"><span class="btn stop">${ic('stop', 16)}Parar ${kbd('Ctrl Enter')}</span><span class="btn">${ic('pause')}Pausar ${kbd('Espaço')}</span><span class="btn">${ic('prev')}Voltar um passo</span><span class="btn">${ic('next')}Um passo</span><i class="sep"></i><span class="btn mono">0,1x</span><span class="btn mono">0,25x</span><span class="btn mono on">1x</span><span class="btn mono">2x</span></div><span class="badge"><i></i>Rodando</span></div></div>
<div class="bar"><span class="tool">${ic('shots', 20)}Tacadas</span></div>
<div class="list">${list}<div class="key">Nas outras 12, as bolas caem igual, mas param em outro lugar.</div></div>
<main><div class="strip"><div class="set"><span class="btn on">${ic('loop', 16)}Automático</span><span class="btn">${ic('hand', 16)}Eu jogo</span></div><div class="mid"><span><i></i>Agora</span><span><i class="was"></i>Publicado</span></div><div class="set"><span class="btn on">Vista de cima</span><span class="btn">Vista de mira</span></div><span class="btn">${ic('full', 16)}Tela cheia</span></div>
<div class="stage"></div>
<div class="under"><div class="verdict">A bola 3 agora cai no meio.<i>No jogo publicado, não cai.</i><span>${ic('bot', 16)}Um agente mudou quanto a tabela devolve: <b>0,75 → 0,80</b></span></div><div class="time"><b>${num(AT)} s</b><div class="track"><i class="done" style="width:${pct(AT)}"></i>${ticks}<i class="head" style="left:${pct(AT)}"></i></div><span>${num(END)} s</span></div>
<div class="ln hd"><span>Tempo</span><span>O que acontece</span><span>Velocidade</span><span>No jogo publicado</span></div>${rows}</div></main>
<div class="insp"><div class="ttl"><b>${PICKED}</b><div class="cap">Mesa de pool · força 45% · sem efeito</div></div><div class="tabs"><span class="on">Números</span><span>Histórico</span></div>
<div class="now"><h2>Mudou agora</h2><p>Quanto a tabela devolve</p><b><s>0,75 →</s> 0,80</b></div>
<div class="grp"><h2>Resultado desta tacada</h2><table><tr><th></th><th>Agora</th><th>Publicado</th></tr><tr><td>Bola 3</td><td>cai no meio</td><td>não cai</td></tr><tr><td>Duração</td><td>8,31 s</td><td>9,02 s</td></tr></table><div class="val"><span class="l">A branca fica a 29 cm do ponto publicado</span></div></div>
${grp('Tabela', val('Efeito na saída', '0,60'))}
${grp('Pano e bolas', val('Atrito deslizando', '0,20'), val('Atrito rolando', '0,010'), val('Quanto a batida devolve', '0,95'), val('Atrito entre bolas', '0,06'))}
${grp('Taco', val('Velocidade máxima', '6,0', 'm/s'), val('Seguida e puxada', '1,2'), val('Efeito lateral', '0,5'))}
${grp('Mesa de pool', val('Comprimento', '2,54', 'm'), val('Largura', '1,27', 'm'), val('Bola', '5,72', 'cm'), val('Caçapa do canto', '12,4', 'cm'), val('Caçapa do meio', '8,4', 'cm'))}
<div class="grp"><p class="cap">Para mudar um número, peça a um agente.</p></div></div>
<div class="status"><span class="mono">src/shared/data/physics.json</span><span class="mono" style="margin-left:auto">60 fps</span></div>
</div></body></html>`);
