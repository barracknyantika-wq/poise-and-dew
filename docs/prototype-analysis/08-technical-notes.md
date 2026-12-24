# Technical notes for Capacitor and Supabase build

## Reusable

- OBSERVED: Existing React/TypeScript visual components and business content can guide a Capacitor shell: calendar, intake, profile, service category labels, routine cards and reminders. Entry and view composition are in `src/App.tsx:1576-1924`.
- OBSERVED: Typed profile and reminder preferences provide useful draft data shapes (`src/types/beauty.ts:74-160`). Appointment record is too thin for slot booking but can inform history representation (`src/types/beauty.ts:196-212`).
- OBSERVED: Rule-based `generatePersonalizedRoutine` demonstrates the prototype's personalization direction (`src/data/careCatalog.ts:467-841`).
- OBSERVED: Translations, visual palette, image assets and brand language can be retained after product scope is agreed (`src/i18n`, `src/index.css:1-20`, `src/assets/images`).

## Rebuild or substantial change

- INFERRED: Replace web tab state with native-friendly navigation and route/deep-link structure. Current page selection uses local React state and no URL router (`src/App.tsx:166-168, 1547-1549`).
- INFERRED: Replace Firebase client persistence with Supabase Auth/Postgres/RLS if Supabase is the chosen target. Current listeners/write handlers use Firebase directly (`src/firebase.ts:1-60`; `src/App.tsx:278-1490`).
- INFERRED: Build provider, service, working hours, availability, slot holds, booking transactions and unique conflict protection. Current appointments only hold free text provider/location and time; no duration or slot model exists (`src/types/beauty.ts:196-212`; `src/components/AppointmentModal.tsx:24-90`).
- INFERRED: Implement M-Pesa and Paystack through trusted server-side payment intents/webhooks. Current browser checkout writes billing records directly and should not be treated as a real charge (`src/App.tsx:991-1080`).
- INFERRED: Implement scheduled reminders with a durable backend/Android notification strategy, since browser timers and permission-based web notifications do not guarantee delivery (`src/App.tsx:1490-1544`; `src/utils/reminders.ts:156-235`).
- OBSERVED: Current admin area is revenue-oriented and does not implement requested service, slot, customer answer or booking management (`src/components/OwnerRevenueView.tsx:63-170`).

## Security and quality observations

- OBSERVED: Checkout accepts card number and CVC into React state, although the shown handler does not send those fields to a processor (`src/components/MembershipBillingView.tsx:100-110, 154-208`). Production card capture needs provider-hosted/tokenized components, not this pattern.
- OBSERVED: Subscription creation trusts client code to write subscription/invoice values (`src/App.tsx:991-1080`). Firestore rules are intended to validate access, but client-authoritative payment status is not evidence of a verified charge (`firestore.rules`; `security_spec.md:1-24`).
- OBSERVED: The config contains a Firebase API key and project identifiers (`firebase-applet-config.json:1-12`). These are client identifiers; review Firebase rules and provider restrictions before deployment.
- OBSERVED: Admin UI checks one hard-coded email (`src/types/beauty.ts:367`; `src/App.tsx:272-274`), while rules also support an admin document (`firestore.rules:18-23`). This can diverge if admin policy changes.
- OBSERVED: `src/firebase.ts` logs auth metadata, including email/provider IDs, in serialized Firestore error details (`src/firebase.ts:20-60`). Consider minimizing personal data in logs.
- OBSERVED: `handleAddAppointment` has no availability lookup or uniqueness transaction (`src/App.tsx:733-781`). Concurrent clients may create duplicate appointment times.
- UNKNOWN: The supplied `firestore.rules.test.ts` is present but was not executed, per the read-only/no-test instruction (`firestore.rules.test.ts:1-`); this analysis does not claim rule test pass.

## Hard-coded data to database/configure

OBSERVED: Services/categories, sample providers, locations and sample prices are in client source (`src/data/careCatalog.ts:272-318, 425-470`). Recommendation catalogue and plan prices are also hard-coded (`src/data/careCatalog.ts:386-680`; `src/types/beauty.ts:315-365`). Admin email and reminder defaults are constants (`src/types/beauty.ts:85-94, 367`).

INFERRED: Admin-managed provider availability, service duration, price, cancellation policy, holiday rules, slot capacity, payment methods and notification schedule should become database/config records because they are explicitly within the agreed scope and need to change without app releases.
