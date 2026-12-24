# AI and integrations

## AI

OBSERVED: `@google/genai` is a dependency (`package.json:10-35`), `.env.example` documents `GEMINI_API_KEY`, and `metadata.json` declares `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` (`.env.example:1-7`; `metadata.json:1-6`).

OBSERVED: No Gemini import, client initialization, prompt, model call, or server endpoint appears in app source. Static source search found no `GoogleGenAI`, `generateContent`, or Gemini call in `src`. Therefore there is no prompt to quote, no generated result, and no AI output handling to document. `generatePersonalizedRoutine` is local deterministic TypeScript (`src/data/careCatalog.ts:467-841`).

UNKNOWN: Whether AI Studio has a server-side capability not represented in this checked-in source cannot be determined. The declared metadata and unused dependency are not proof of a working AI feature.

## Firebase

OBSERVED: Firebase app, Auth, Google provider and Firestore are initialized from `firebase-applet-config.json` (`src/firebase.ts:1-9`). Auth state is observed; Google popup sign-in and sign-out are implemented (`src/App.tsx:278-294, 495-510`). Firestore writes and live snapshots cover profiles, appointments, routines, daily logs, subscriptions, invoices, community members/posts/replies/votes (`src/App.tsx:278-478, 601-1490`).

OBSERVED: `firebase-applet-config.json` contains a project ID, API key, OAuth client ID and database ID (`firebase-applet-config.json:1-12`). These are client configuration values; server secrets are not visible in this file. `.env.example` has placeholder strings, not usable credentials (`.env.example:1-7`).

## Payments

OBSERVED: Membership checkout captures card number, expiry, CVC or mobile number (`src/components/MembershipBillingView.tsx:100-110, 154-208`). App handler creates subscription/invoice-like Firestore records (`src/App.tsx:991-1080`). It does not call Paystack, M-Pesa, Google Play Billing, Stripe, PayPal or any payment API; payment fields are local form state and are not sent to a provider.

OBSERVED: UI copy advises connecting a “live Stripe, Paystack, or Google Play Billing merchant key” (`src/i18n/en.ts:187`). This is an explicit setup note, not an integration. No actual payment tokenization is visible.

## Notifications

OBSERVED: Browser Notification API permission and notifications are used client-side; reminders can be tested and generated in an open browser context (`src/components/RemindersView.tsx:486-507`; `src/App.tsx:1490-1544`). No FCM, push server, scheduled job or native Android notification plugin appears in source.

## Other services

- OBSERVED: Google Fonts loaded from `fonts.googleapis.com`/`fonts.gstatic.com` in `index.html:25-29` (network at runtime, not called during this analysis).
- OBSERVED: PWA service worker/install behavior configured through `vite-plugin-pwa` (`vite.config.ts:1-95`; `src/hooks/usePWAInstall.ts:8-79`).
- UNKNOWN: Maps/location lookup is not implemented; appointment location is a free text field (`src/components/AppointmentModal.tsx:273-300`).
- UNKNOWN: SMS/email reminders and calendar-provider sync are not implemented; no matching SDK/API call found in source.
