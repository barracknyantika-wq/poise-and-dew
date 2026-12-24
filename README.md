# Poise and Dew

A personal beauty planner for Android (the member app) and a web dashboard for the owner (the admin app).

Start with [CLAUDE.md](CLAUDE.md), then [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md) and [docs/PROGRESS.md](docs/PROGRESS.md).

| Path              | What it is                                                  |
| ----------------- | ----------------------------------------------------------- |
| `apps/member`     | Capacitor Android app (React, Vite, Tailwind)               |
| `apps/admin`      | Owner dashboard (React, Vite), deployed to Cloudflare Pages |
| `packages/shared` | Types, constants, rules engine, date helpers                |
| `packages/ui`     | Design tokens and shared components                         |
| `supabase`        | Migrations, tests, seed, Edge Functions                     |
| `docs`            | Plan, prompts, progress, design, prototype analysis         |
| `prototype`       | The client's prototype. Read only and not in git            |

Commands are listed in CLAUDE.md under "Commands".
