# Feature matrix and scope gaps

Status terms reflect implementation evidence: **working** means a code path exists; it does not mean production readiness. **mocked with fake data** means demo/local values stand in for an external service. **placeholder** means visible controls or data structures exist without the promised operation. **implied by the UI only** means expressed as copy or a visual affordance only.

Scope categories use the client's exact list: **IN AGREED SCOPE**, **NEXT PHASE**, **NEW**. Evidence is path and line number.

| Feature | Evidence | Status | Scope |
|---|---|---|---|
| Android customer application | `vite.config.ts:1-105`; `index.html:1-48` | placeholder (web/PWA only) | IN AGREED SCOPE |
| Google sign-in | `src/App.tsx:495-504`; `src/firebase.ts:1-9` | working, Google OAuth | IN AGREED SCOPE |
| Email/password sign-up/login | `src/App.tsx:495-510` | placeholder, absent | IN AGREED SCOPE |
| Welcome profile intake (8 progress steps) | `src/components/SubscriberWelcomeIntake.tsx:199-357, 380-1205` | working | IN AGREED SCOPE |
| Booking preference survey (5 to 8 questions) | intake shown above; no provider/service availability fields | implied by general intake only | IN AGREED SCOPE |
| Personal care profile and routine rules | `src/data/careCatalog.ts:467-841`; `src/types/beauty.ts:136-160` | working local rules | IN AGREED SCOPE |
| Personalized booking recommendations on home | `src/App.tsx:1667-1805`; `src/data/careCatalog.ts:467-841` | placeholder for booking; care routine logic exists | IN AGREED SCOPE |
| Service browse and details | `src/data/careCatalog.ts:272-318`; `src/components/AppointmentModal.tsx:185-220` | placeholder, category options only | IN AGREED SCOPE |
| Book available service slot | `src/components/AppointmentModal.tsx:24-90, 224-256` | placeholder, arbitrary date/time entry | IN AGREED SCOPE |
| Free time-slot display | same as above | absent | IN AGREED SCOPE |
| No double booking | `src/App.tsx:733-781`; `firestore.rules:1-120` | absent; appointment writes do not check conflicts | IN AGREED SCOPE |
| M-Pesa payment | `src/components/MembershipBillingView.tsx:103-110`; `src/App.tsx:991-1080` | mocked with fake records | IN AGREED SCOPE |
| Card payment through Paystack | same | mocked with fake records; no Paystack API | IN AGREED SCOPE |
| Monthly appointment calendar | `src/components/CalendarWorkspace.tsx:99-180, 295-480` | working calendar, not provider inventory | IN AGREED SCOPE |
| Reminder one day/hour before booking | `src/utils/reminders.ts:156-235`; `src/data/careCatalog.ts:320-327` | client-side/browser only, configurable lead | IN AGREED SCOPE |
| Cancel booking within rules | `src/App.tsx:782-803` | working status toggle, no rules defined | IN AGREED SCOPE |
| Reschedule booking within rules | `src/components/CalendarWorkspace.tsx:900-976` | absent | IN AGREED SCOPE |
| Customer profile | `src/types/beauty.ts:136-160`; `src/App.tsx:1874-1924` | working Firebase profile/editor | IN AGREED SCOPE |
| Admin bookings | `src/components/OwnerRevenueView.tsx:63-170` | absent | IN AGREED SCOPE |
| Admin customers and survey answers | same; `src/types/beauty.ts:214-234` | placeholder/incomplete | IN AGREED SCOPE |
| Admin payments | `src/components/OwnerRevenueView.tsx:63-170` | mocked billing records/revenue view | IN AGREED SCOPE |
| Admin services, prices, slots | `src/data/careCatalog.ts:272-318`; `src/components/OwnerRevenueView.tsx:63-170` | hard-coded categories; admin CRUD absent | IN AGREED SCOPE |
| Automatic month planning | no automatic calendar planning operation found; `src/components/CalendarWorkspace.tsx:99-180` | absent | NEXT PHASE |
| Daily self-care/habit checklist | `src/components/CalendarWorkspace.tsx:600-800`; `src/types/beauty.ts:182-194` | partial routine checklist exists | NEXT PHASE |
| Beauty team booking with friends | no matching workflow in `src/App.tsx:1-1938` | absent | NEXT PHASE |
| Shareable picture of the month | no export/share-month UI in `src/App.tsx:1-1938` | absent | NEXT PHASE |
| AI Insights | no Gemini call in `src/App.tsx:1-1938` or source search | absent | NEXT PHASE |
| PayPal | no PayPal SDK or call found; membership copy mentions future merchant setup `src/i18n/en.ts:187` | absent | NEXT PHASE |
| iPhone version | PWA config `vite.config.ts:1-105`, no iOS native project | absent | NEXT PHASE |
| Beauty routines/products management | `src/components/RoutinesVanityView.tsx:144-448` | working | NEW |
| Product recommendation catalogue | `src/data/careCatalog.ts:386-680` | working local presets/rules | NEW |
| Community posts, likes and replies | `src/components/CommunityExchange.tsx:68-230`; `src/App.tsx:1262-1418` | working Firestore if configured | NEW |
| Beauty Trivia quiz | `src/data/wellnessPrompts.ts:2283-`; `src/components/BeautyTriviaView.tsx:36-418` | working locally; answers in localStorage | NEW |
| Paid membership tiers and unlocks | `src/types/beauty.ts:304-365`; `src/App.tsx:991-1200` | simulated checkout | NEW |
| Owner revenue/social campaign tools | `src/components/OwnerRevenueView.tsx:17-170` | Firestore view plus hard-coded campaign copy | NEW |
| Multilingual UI (13 languages) | `src/i18n/types.ts:1-34`; `src/i18n/LanguageContext.tsx:13-75` | working translation dictionaries; completeness unknown | NEW |
| PWA installation/offline indicator | `vite.config.ts:1-94`; `src/hooks/usePWAInstall.ts:8-79` | working browser capability dependent | NEW |
| Care profile/editor | `src/components/SubscriberWelcomeIntake.tsx:1260-1331` | working | NEW |

## Agreed scope not shown at all or only partly

OBSERVED gap: there is no native Android project; no email/password account flow; no actual booking-oriented survey; no service detail/browse pages; no live availability, slot locking or collision rule; no Paystack/M-Pesa integration; no backend reminders scheduled one day/hour ahead; no reschedule flow/rules; no admin bookings or service/slot CRUD. These are absent from the visible routes and handlers (`src/App.tsx:1667-1805`, `src/components/AppointmentModal.tsx:24-90`, `src/components/OwnerRevenueView.tsx:63-170`).

INFERRED gap: the routines calendar and checkbox checklist may partially serve a daily habit checklist, but the requested month planning workflow is not implemented; the UI tracks product completion and day notes (`src/types/beauty.ts:182-194`; `src/components/CalendarWorkspace.tsx:600-800`).
