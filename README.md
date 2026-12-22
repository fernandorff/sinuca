# Sinuquinha do Pix

🌐 **English** · [Português](README.pt-BR.md)

Online 3D pool to play with friends in the browser, no account needed: create a table, send the link and play. Up to 8 people per table, and whoever is not playing watches live. The interface is in Portuguese.

**Play:** https://sinuca.fernandorffdev.com

![Aiming the break shot: the ghost ball and the predicted paths of both balls](docs/media/aiming.png)

## Features

- 6 modes: **8-ball**, **Brazilian sinuca** (balls 1 to 7), **Snooker** (15 reds), **Snooker with powers**, **Mata-mata** (Brazilian bar pool: 4 reds and 4 yellows, 1v1 or 2v2) and **Free table**
- Custom deterministic physics: spin on the cue ball (top, back, side), ball-to-ball friction ("throw"), cushions and pockets with WPA measurements
- Aiming with a ghost ball and a path line that already includes the spin; spectators see the aim, power and spin of the current player live
- Up to 8 players taking turns; teams in 8-ball and Mata-mata; solo play in every mode
- Tables with a lobby and a `/#ABCD` link, rematch without leaving the table, shot log, votes to kick and to let people in, and a shot clock that plays for you when time runs out
- A shared YouTube video per table, with music and sound effects generated in the browser

## Stack

- **Client:** TypeScript, Vite, Three.js (WebGL), plain HTML/CSS interface, Web Audio
- **Server:** Cloudflare Workers + Durable Objects (one object per table, with SQLite and hibernating WebSockets; one object for the table list)
- **Live for everyone:** the browser of the player who shoots simulates the shot; the server checks it, stores it and sends the result to everyone over WebSocket. The physics only uses `+ - * /` and square roots, so every browser reaches the same ball positions
- **Tests:** Vitest (physics, rules, protocol, table) and a quick check against a real table (`scripts/smoke.mjs`)

## Run

```bash
npm ci
npx vite build && npx wrangler dev   # server + client at http://localhost:8787
npx vitest run                       # tests
```

To test with several people in one browser: `http://localhost:8787/?as=ana`, `?as=bia`…

## Contributing

- Code rules: [CLAUDE.md](CLAUDE.md), also read through [AGENTS.md](AGENTS.md) (in Portuguese)
- Git flow, issues and PRs: [CONTRIBUTING.md](CONTRIBUTING.md) (in Portuguese)
- Original game design: [docs/superpowers/specs/2026-10-16-sinuca-design.md](docs/superpowers/specs/2026-10-16-sinuca-design.md) (in Portuguese)

## Credits

No third-party assets: the table, balls and cue are Three.js geometry, and the music and sounds are composed on the fly with Web Audio.
