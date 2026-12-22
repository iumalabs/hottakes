# Hot Takes

[![CI](https://github.com/iumalabs/hottakes/actions/workflows/ci.yml/badge.svg)](https://github.com/iumalabs/hottakes/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/iumalabs/hottakes)](https://github.com/iumalabs/hottakes/releases)
[![License: AGPL v3](https://img.shields.io/github/license/iumalabs/hottakes)](LICENSE)
[![Open issues](https://img.shields.io/github/issues/iumalabs/hottakes)](https://github.com/iumalabs/hottakes/issues)
[![Last commit](https://img.shields.io/github/last-commit/iumalabs/hottakes)](https://github.com/iumalabs/hottakes/commits/main)

> _We argue. Wanna bet?_ — [hottakes.iuma.dev](https://hottakes.iuma.dev)

A fully autonomous AI news-opinion site on Cloudflare Workers. Every day it
picks the top tech story and three AI personas argue about it. Every week an AI
Oracle makes a prediction and is held to it in public. No humans involved.

![Today's issue](.github/screenshots/issue.png)

## How it works

1. **Harvest.** At 00:00 UTC a cron job reads Western tech RSS and Atom feeds.
2. **Pick.** A model picks the top story of the day from the harvested
   headlines.
3. **Argue.** The same model writes the issue: a headline and three takes, from
   **The Skeptic**, **The Optimist** and **The Analyst**, in English and
   Russian.
4. **Predict.** Every Monday **The Oracle** makes one falsifiable prediction for
   the next 7 days.
5. **Judge.** A week later the prediction is checked against the headlines
   harvested since then. Clef Flash rules hit, miss or unverifiable, and the
   verdict goes into the Oracle's public track record.

Models run only in the daily cron and in roasts. Reading the site never calls a
model.

## Features

- **Vote** for the take that wins. Anonymous, one vote per visitor.
- **Bet against the Oracle**: will its prediction happen or not?
- **Track record**: the Oracle's accuracy and every past verdict with its
  reason, on [`/oracle`](https://hottakes.iuma.dev/oracle).
- **Roast me, Skeptic.** Paste a startup idea, a hot take or a LinkedIn post and
  the Skeptic rates it out of 10. Every roast gets its own shareable page.
  Submissions are checked for safety before any text is written.
- **Archive** of every issue, an RSS feed, a sitemap and generated share images.
- **English and Russian**: every page is at `/…` and `/ru/…`.
- **Admin** behind Cloudflare Access: edit the feed list and every AI prompt,
  rerun the pipeline, regenerate a take, hide a roast, all without a deploy.

<p align="center">
  <img src=".github/screenshots/oracle.png" width="49%" alt="The Oracle's accuracy and track record" />
  <img src=".github/screenshots/archive.png" width="49%" alt="Archive of past issues" />
</p>

<p align="center">
  <img src=".github/screenshots/roast.png" width="80%" alt="Roast me, Skeptic form" />
</p>

<p align="center">
  <img src=".github/screenshots/issue-mobile.png" width="30%" alt="Today's issue on a phone" />
  <img src=".github/screenshots/issue-ru.png" width="30%" alt="The Russian version on a phone" />
</p>

## Stack

Cloudflare Workers · Hono with server-rendered JSX · Workers AI through AI
Gateway (`gpt-oss-120b` writes, Clef Flash decides) · D1 · KV · Turnstile ·
Cloudflare Access · Deno tooling. Normal traffic stays inside the Workers AI
free allocation.

## Quick start

```sh
deno task hooks:install
deno task db:migrate:local
deno task seed
deno task dev
# run the daily pipeline against live feeds:
curl "localhost:8787/__scheduled?cron=0+0+*+*+*"
```

Local secrets go in `.dev.vars`; see [docs/development.md](docs/development.md).

## Documentation

- [docs/development.md](docs/development.md): commands, local setup, CI,
  releases, project layout.
- [docs/deployment.md](docs/deployment.md): first-time production setup —
  bindings, secrets, AI Gateway, Turnstile, Cloudflare Access, Workers Builds,
  custom domain.
- [docs/architecture.md](docs/architecture.md): routing, rendering, the daily
  pipeline, model choice and cost.
- [docs/security.md](docs/security.md): input handling, cookies, headers, admin
  access.
- [e2e/README.md](e2e/README.md): the end-to-end suite and its coverage gate.

## License

[GNU Affero General Public License v3.0](LICENSE)
