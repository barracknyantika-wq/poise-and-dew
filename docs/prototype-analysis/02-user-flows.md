# User flows

Labels: OBSERVED is coded behavior. INFERRED states likely intent and reason. UNKNOWN marks missing behavior. Source references identify implementation.

## 1. First visit and onboarding

1. OBSERVED: App starts on `welcome`, seeds guest preview profile and demo appointments (`src/App.tsx:41-116, 166-168`).
2. OBSERVED: User completes name, skin, hair type/porosity/scalp, nail type/frequency, conditions and goals in the eight-step intake (`src/components/SubscriberWelcomeIntake.tsx:199-357, 380-1205`). Intake is saved to localStorage, then copied to profile upon auth or saved if signed in (`src/App.tsx:512-599`).
3. OBSERVED: User can browse intro slides, open Beauty Trivia, enter calendar or sign in (`src/App.tsx:1667-1704`).
4. UNKNOWN: There is no explicit email/password sign-up or login. Google popup is the only implemented auth entry (`src/App.tsx:495-504`; `src/firebase.ts:1-9`).

## 2. Google sign-in and data initialization

1. OBSERVED: Click Google sign-in calls Firebase `signInWithPopup` (`src/App.tsx:495-504`).
2. OBSERVED: On auth, app reads `/users/{uid}`. If absent, writes profile and three demo appointments in a Firestore batch, then listens to user profile/products/dailyLogs/appointments and subscription/invoices/community member (`src/App.tsx:278-478`).
3. OBSERVED: Sign out resets guest profile, demo appointment data and tab to welcome (`src/App.tsx:483-510`).
4. UNKNOWN: Failed auth presents the Firebase error message; there is no custom recovery, password reset or account deletion path (`src/App.tsx:495-504`).

## 3. Calendar and routine tracking

1. OBSERVED: Open Calendar via navigation or welcome call-to-action. Guest sees seeded appointments; signed-in view uses live Firestore appointments (`src/App.tsx:1706-1733`).
2. OBSERVED: Browse months, select day, filter appointment categories, toggle scheduled product completions and edit day feelings/notes (`src/components/CalendarWorkspace.tsx:295-350, 450-480, 600-800`; App handlers `src/App.tsx:601-732`).
3. OBSERVED: Add appointment opens a modal; submission creates a Firestore appointment when signed in, or a guest preview item in local state (`src/App.tsx:733-781`).
4. OBSERVED: Appointment cards offer mark completed, cancel, and delete (`src/components/CalendarWorkspace.tsx:900-950`; `src/App.tsx:782-817`).
5. UNKNOWN: Rescheduling an appointment is not implemented. Cancellation has no stated time window or refund policy; it changes status only (`src/App.tsx:782-803`).
6. UNKNOWN: Free provider slots, availability, conflict checks, booking holds and double-book prevention are absent. The form accepts any date/time (`src/components/AppointmentModal.tsx:24-90, 224-256`).

## 4. Care profile and routine recommendation

1. OBSERVED: User opens profile editor from calendar; intake updates user profile (`src/components/CalendarWorkspace.tsx:245-260`; `src/App.tsx:1874-1924, 512-599`).
2. OBSERVED: `generatePersonalizedRoutine` builds product drafts from skin, hair, porosity, scalp, concerns, age, history, budget and organic preference (`src/data/careCatalog.ts:467-841` approximate end of function; exact function start line 440). App uses the generated outputs in relevant actions only where wired; see recommendation logic in `05-content-and-rules.md`.
3. INFERRED: It is intended to make care plans personalized because the function name, summary and profile-dependent branches indicate that; no external AI is required.

## 5. Routine management

1. OBSERVED: Navigate to routines or click a routine link from calendar/reminders.
2. OBSERVED: Add/edit routine product, choose cadence and timing, save to Firestore when signed in; toggle active/reminder or delete (`src/components/RoutinesVanityView.tsx:257-448, 1040-1110`; `src/App.tsx:818-990`).
3. OBSERVED: Custom grouping tabs persist in localStorage (`src/components/RoutinesVanityView.tsx:110-143, 203-209`).
4. UNKNOWN: No product catalog or inventory integration exists; presets are hard-coded and product entries are user-entered.

## 6. Reminder setup and delivery

1. OBSERVED: User chooses reminder preferences, schedule and custom routine reminders (`src/components/RemindersView.tsx:185-242, 419-509`).
2. OBSERVED: Browser permission can be requested; app can send a local test notification. Due reminders are computed from current browser time and shown in the page banner; when permission is already granted, app constructs browser notifications (`src/App.tsx:1490-1544`; `src/utils/reminders.ts:156-235`).
3. UNKNOWN: No server scheduler, push service or guaranteed background delivery is present. App reminders are browser-session/client-side.
4. UNKNOWN: Prototype supports 15 min, 30 min, 1 hour, 2 hours or 1 day lead values; target explicitly requires one day and one hour before (`src/data/careCatalog.ts:320-327`).

## 7. Trivia and wellness actions

1. OBSERVED: Open via footer, welcome, intro or reminders. Choose answer; answers persist in localStorage; reset clears them (`src/App.tsx:250-269, 1551-1558`; `src/components/BeautyTriviaView.tsx:108-215, 258-311`).
2. OBSERVED: Trivia prompt action can open a prefilled appointment modal or navigate to routines (`src/App.tsx:1560-1576`).
3. OBSERVED: Subscriber unlock count is derived from subscription/invoice records and questions unlock in order (`src/App.tsx:1121-1200`; `src/components/BeautyTriviaView.tsx:50-55`).

## 8. Subscription checkout

1. OBSERVED: Membership page offers plan/month selection and checkout fields for card or mobile number (`src/components/MembershipBillingView.tsx:100-110, 154-208`).
2. OBSERVED: App handler writes subscription and invoice records to Firestore and updates profile; no payment provider request is made (`src/App.tsx:991-1080`).
3. INFERRED: This is simulated checkout because the handler persists payment-like records without a provider charge or verification.
4. OBSERVED: Cancellation changes subscription state; no external billing cancellation is invoked (`src/App.tsx:1081-1120`).

## 9. Community and admin

OBSERVED: Paid subscription/member registration gates community participation. User registers care context, posts, searches/filters, marks helpful, replies, and may seed starter posts. Writes go to Firestore (`src/components/CommunityExchange.tsx:68-230`; App `src/App.tsx:1200-1490`). Admin revenue view can change subscription status and inspect invoices, not manage bookings/services/customer answers (`src/components/OwnerRevenueView.tsx:63-170`; `src/App.tsx:1768-1805`).

## Agreed-scope journeys not demonstrated

UNKNOWN: No 5-to-8-question booking preference survey distinct from the broad care intake; no rule-based booking recommendations on a booking home; no browsable service details linked to providers; no real available slots or collision prevention; no M-Pesa/Paystack checkout; no monthly booking calendar specifically tied to salon bookings is present beyond general calendar; no native Android sign-up/login; no day/hour-before reliable notification scheduling; no reschedule rules; no admin workflows for bookings, customers/survey answers, service/prices/slots. Evidence: app route list `src/App.tsx:1667-1805`; appointment form `src/components/AppointmentModal.tsx:24-90`; scope contrast from user-provided brief.
