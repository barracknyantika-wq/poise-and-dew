# Prototype analysis

**Evidence labels:** OBSERVED means present in source or assets. INFERRED means a likely intent, with the reason stated. UNKNOWN means the source does not answer it. Paths and line numbers refer to the project files; bundled image files are cited by path because binary files have no source lines.

## Documents

- [01-screens.md](01-screens.md): screens, components, controls and states.
- [02-user-flows.md](02-user-flows.md): journeys and which steps persist or simulate.
- [03-features-matrix.md](03-features-matrix.md): prototype features mapped to the supplied scope.
- [04-data-model.md](04-data-model.md): entity shapes, relationships and sample records.
- [05-content-and-rules.md](05-content-and-rules.md): survey, catalogue, scheduling, reminders and pricing rules.
- [06-ai-and-integrations.md](06-ai-and-integrations.md): AI, auth, storage, payments and notifications.
- [07-design-system.md](07-design-system.md): name, visual system, assets and responsive behavior.
- [08-technical-notes.md](08-technical-notes.md): reuse, rebuild, data and security observations.
- [09-questions-for-client.md](09-questions-for-client.md): prioritized questions and evidence.

## Plain-language summary

OBSERVED: The prototype is a beauty and self-care web app branded Poise and Dew, with an intake questionnaire, beauty calendar, routines, reminders, subscription billing, community and owner revenue pages. It supports Google sign-in and saves user data through Firebase. The calendar contains appointment records and daily routine tracking, while the routine generator uses local rules. The prototype has no service-provider availability search, slot reservation, booking conflict prevention, M-Pesa checkout, Paystack checkout, or server-driven appointment reminders. The target agreed scope is an Android customer booking app plus an admin panel, so much of the prototype is adjacent wellness functionality rather than evidence of the complete booking product. (Evidence: `src/App.tsx:1-19, 40-116, 1576-1805`; `src/data/careCatalog.ts:386-440`; `src/utils/reminders.ts:156-235`; `src/components/MembershipBillingView.tsx:154-208`.)

## Inventory and method

OBSERVED: React 19, TypeScript, Vite, Tailwind CSS 4, Firebase, Lucide icons, Motion and Vite PWA are listed/configured (`package.json:1-35`; `vite.config.ts:1-105`). Entry points are `index.html:1-48`, `src/main.tsx:1-5`, then `src/App.tsx:1-19`. App view selection is local state, not URL routing (`src/App.tsx:166-168, 1547-1549, 1667-1805`). State is React hooks, Firebase Auth/Firestore snapshots, and browser localStorage (`src/App.tsx:166-242, 378-478`; `src/i18n/LanguageContext.tsx:18-75`).

The source inventory is below. It excludes `node_modules`, `.git`, `dist`, `build` and `bun.lock` as requested. `.aistudio` includes 2 text logs and 4 generated image artifacts; the logs are AI Studio artifacts rather than app code.

```text
.
|-- .aistudio/artifacts/brain/{2 UUID directories}/.system_generated/logs/media/*.txt (2)
|-- .aistudio/artifacts/brain/{2 UUID directories}/.tempmediaStorage/*.jpg (4)
|-- .env.example
|-- .gitignore
|-- DRAFT_firestore.rules
|-- eslint.config.js
|-- favicon.ico
|-- firebase-applet-config.json
|-- firebase-blueprint.json
|-- firestore.rules
|-- firestore.rules.test.ts
|-- index.html
|-- metadata.json
|-- package.json
|-- public/{apple-touch-icon.png,favicon.ico,pwa-192x192.png,pwa-512x512.png,pwa-maskable-512x512.png}
|-- README.md
|-- security_spec.md
|-- src/
|   |-- App.tsx
|   |-- assets/images/ (16 JPG files)
|   |-- components/ (14 TSX files)
|   |-- data/ (6 TS files)
|   |-- firebase.ts
|   |-- hooks/usePWAInstall.ts
|   |-- i18n/ (8 TS/TSX files)
|   |-- index.css
|   |-- main.tsx
|   |-- types/beauty.ts
|   `-- utils/reminders.ts
|-- tsconfig.json
`-- vite.config.ts
```

All text source files except the explicitly excluded `bun.lock` were inspected statically. No install, server, build, test, or network request was run. Image assets were inventoried by filename and referenced where linked from components; the visual contents are not inferred from filenames alone.
