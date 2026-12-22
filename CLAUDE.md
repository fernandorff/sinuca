# Sinuquinha do Pix — instruções para agentes de IA

Guia para quem trabalha neste repositório com Claude Code, Codex, Cursor ou outro agente. Também vale para humanos. `AGENTS.md` aponta para este arquivo.

Jogo no ar: https://sinuca.fernandorffdev.com · sinuca 3D online para jogar com os amigos, sem conta. Interface só em português.

## Mapa do código

```
src/shared/   lógica do jogo, roda igual no servidor e no navegador
  physics.ts    física 2D determinística (passo 1/240 s): bolas, tabelas, caçapas, efeito, throw, poderes
  aim.ts        previsão da mira (bola fantasma e caminho com efeito); só desenho, não entra na física
  data/         os números que se ajustam: physics.json, tables.json e modes.json (o código só lê; mude aqui).
                history.json guarda cada mudança (data, arquivo, campo, antes, depois, pedido, motivo; a mais nova primeiro); o jogo não lê
  table.ts      as mesas (pool e snooker), caçapas e arrumação das bolas de cada modo
  rules/        regras puras por modo: eightball, sinuca, snooker (e com poderes), matamata, free; index.ts registra os modos
  room.ts       máquina de estados da mesa (assentos, vez, votos, tempo, log); pura, sem Cloudflare
  protocol.ts   mensagens cliente↔servidor e a validação delas (fronteira de confiança)
  log.ts        uma linha de texto por jogada, montada no servidor
src/worker/   Cloudflare Worker + Durable Objects: room-do.ts (uma mesa por objeto), lobby.ts (lista de mesas)
src/client/   navegador: main.ts (laço e rede), scene.ts (Three.js), controls.ts (mira, força, efeito), ui.ts (telas e HUD),
              ui3d/ (o corpo 3D de cada elemento com data-ui; como funciona em docs/ide/interface.md),
              look.ts (cor das bolas), music.ts e sound.ts (Web Audio), youtube.ts, rules-text.ts (menu Regras)
scripts/      smoke.mjs (teste rápido contra uma mesa de verdade), scenarios.mjs (cenários de várias pessoas)
tools/        IDE do jogo, só no computador de quem desenvolve: lab/ (na mesa do jogo, as 19 tacadas de teste e "Eu jogo", em que o dono mira e taca com os controles do jogo), ide/ (a tela em React), pieces/ (as telas e peças da interface, soltas, com jogadores de exemplo)
              e agents/ (as ferramentas dos agentes: server.ts é o servidor MCP do .mcp.json, lab.ts faz o trabalho).
              Fora do jogo publicado: nada em src/ importa daqui (tests/lab.test.ts)
tests/        Vitest (física, regras, mesa, protocolo, log, laboratório)
docs/         decisoes.md (decisões de produto), desenho e plano originais (docs/superpowers) e da IDE (docs/ide)
```

## Comandos

```bash
npm ci
npx vite build && npx wrangler dev   # servidor + cliente em http://localhost:8787
npx tsc --noEmit -p .                # tipos do cliente e do compartilhado
npx tsc --noEmit -p src/worker       # tipos do servidor
npx tsc --noEmit -p tools            # tipos da IDE
npm run ide                          # IDE em http://127.0.0.1:5192/tools/ide/ (?shot=one-rail abre numa tacada; ?show=my-turn abre numa tela ou peça da interface; &mode=play abre em "Eu jogo")
                                     # mudou um número no arquivo, a tela mostra sozinha ao lado do publicado (origin/main)
npx vitest run                       # testes
npx vite build                       # build do cliente (dist/)
node scripts/smoke.mjs <url>         # teste rápido (padrão http://localhost:8787)
```

**Gates antes de qualquer commit:** os três `tsc`, `vitest run` e `vite build`, todos limpos.

## Regras do código

- **Comentários curtos em português, explicando o porquê:** número escolhido, ordem que importa, contorno de bug do navegador ou da Cloudflare, decisão do dono. Não comente o óbvio. Mudou a decisão, mude o comentário junto. Imports sempre no topo do arquivo.
- **Menos código vence:** reaproveite o que existe (`el()` em ui.ts, `foulScores` em rules/shot.ts, `isTeamGame`, `tableFor`), sem abstração para um uso só. Mudança cirúrgica: não reformate código vizinho e preserve o fim de linha de cada arquivo (há arquivos em CRLF e em LF).
- **Física determinística:** em `physics.ts` só `+ - * /` e `Math.sqrt`, passo fixo. Seno, cosseno, `atan2` e `hypot` não arredondam igual em todo navegador e quebram a jogada para quem assiste. Mudou a física, rode `tests/physics.test.ts` e `tests/same-shots.test.ts` (compara as tacadas bit a bit; se a mudança foi de propósito, atualize a fixture dele) e confira a mira (`aim.ts` usa a mesma simulação).
- **Regras e mesa são funções puras:** `room.ts` e `rules/*` não falam com a Cloudflare; o Durable Object só entrega mensagens, grava o estado e agenda o alarme (`nextAlarm`). Teste novo vai direto na função pura.
- **Protocolo é fronteira de confiança:** toda mensagem nova é validada em `parseClientMessage` (tipos, limites, chaves conhecidas). O servidor confere o que o cliente manda (vez, poder em estoque, assento).
- **Mesa gravada sobrevive à versão nova:** campo novo do `RoomState` é opcional e lido com padrão (`s.log ?? []`), porque mesas abertas antes do deploy continuam no Durable Object. O cliente recarrega sozinho quando o `index-*.js` do ar muda (nunca no meio de uma tacada).
- **Interface em 3D:** elemento novo leva `data-ui` com uma peça de `ui3d/pieces.ts`, sem fundo, borda ou sombra no CSS; peça ou tela nova entra em `tools/pieces/catalog.ts`. Confira na IDE (ferramenta Interface) no computador e nos dois jeitos do celular.
- **Texto que o jogador vê** em português simples; regra nova de modo também vai para `rules-text.ts` (menu Regras).

## IDE para agentes: mudar um número do jogo

O dono diz o que sente ("a tabela está morta"); o agente acha o número, testa, muda e mostra. Pelo servidor MCP `shot-lab` ou, sem MCP, `node tools/agents/lab.ts <ferramenta> '<json>'` (com `-` no lugar do JSON, ele vem da entrada padrão).

1. `numbers`: todos os números, com nome, limite, publicado e a `version` que a mudança pede.
2. `play` com `changes`: joga as 19 tacadas com números de teste, **sem gravar**, e compara com o jogo publicado.
3. `change`: grava o escolhido, com o pedido nas palavras dele e o motivo. O histórico é público: nada de nomes.
4. Imagem: `play` com `shot` dá o endereço (`picture`); abra no navegador que você já usa, com `npm run ide` no ar, e espere "Pausado". Nunca suba outro navegador para isso.
5. `bring_back` volta um número ao de antes ou ao publicado.

**Antes de ir para o ar:** alguns testes falham de propósito, porque guardam o jogo de hoje. Confira que só falhou o que você quis mudar e atualize o valor esperado. Depois, gates e publicação como qualquer mudança do jogo (seção Publicar).

| Mudou | O que falha | Também |
|---|---|---|
| física | `same-shots` (copie para `tests/fixtures/same-shots.json` os valores novos da mensagem de erro) | |
| medida de mesa | `same-shots` e `tableFrom` | bolas de partidas abertas podem ficar fora da mesa nova |
| poder | `same-shots` e, às vezes, o teste do poder | o texto em `rules-text.ts`, se citar o número |
| pontos de falta | os testes da regra do modo | o texto em `rules-text.ts`, que traz o número escrito |

## Decisões de produto (não desfazer sem combinar)

- **Antes de mudar o que o jogador vê ou como o jogo se comporta, leia [docs/decisoes.md](docs/decisoes.md):** todas as decisões do dono, com data e motivo. Decisão nova entra lá.
- **Mudança testada vai direto para o ar, sem perguntar** (17/10, confirmado em 22/12).

## Testar no navegador

- `npx vite build && npx wrangler dev` e abra `http://localhost:8787`. Depois de cada `vite build`, reinicie o `wrangler dev`.
- Várias pessoas num navegador só: `?as=<nome>` na URL (cada nome é um jogador).
- Recarregar com o mesmo endereço e hash: use recarregar de verdade (F5), não navegar para a mesma URL, e confira se o `index-*.js` carregado é o do `dist`.
- Print preto = tirado antes do quadro ser desenhado: traga a aba para frente e espere ~2 s.
- `node scripts/smoke.mjs <url>` abre uma mesa de verdade com duas pessoas e confere a jogada.

## Git

Fluxo em [CONTRIBUTING.md](CONTRIBUTING.md): branch por tarefa a partir do `main` (`feat/`, `fix/`, `style/`, `docs/`, `refactor/`), commits em português com o tipo na frente (`feat: …`), PR com o modelo de `.github/`, CI verde e *squash and merge*. O dono pode enviar direto para o `main`.

## Pipelines

| Pipeline | Arquivo | Quando roda | O que faz | Se der errado |
|---|---|---|---|---|
| CI | `ci.yml` | todo PR e todo push no `main` | os três `tsc`, `vitest run`, `vite build` | o PR não entra; abra o log em Actions e corrija na mesma branch |
| Título do PR | `pr-title.yml` | ao abrir ou editar o PR | confere o formato `tipo: o que muda` | edite o título; roda de novo sozinho |
| Produção | `deploy.yml` | push no `main` | gates, publica o jogo, confere se o site serve o build novo e roda o teste rápido | falhou antes do deploy: nada muda no ar; falhou depois: o jogo no ar já está com a versão nova, veja o log |

Logs: https://github.com/fernandorff/sinuca/actions. A Produção usa os segredos `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` do repositório.

## Publicar

À mão, por quem tem a conta Cloudflare, com o `main` limpo e já enviado: `npx vite build && npx wrangler deploy` (o deploy leva o que está na pasta, não o commit). A pipeline **Produção** publicaria sozinha no push, mas falha no deploy porque o segredo `CLOUDFLARE_API_TOKEN` nunca foi criado (decisão do dono em 22/12: publicar à mão). Depois, confira o `index-*.js` servido e rode `node scripts/smoke.mjs https://sinuca.fernandorffdev.com`.
