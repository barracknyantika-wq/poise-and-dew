# Screens and components

OBSERVED: The app is a single-page React application selected by `activeTab`. No URL router is present (`src/App.tsx:166-168, 1547-1549, 1667-1805`). The displayed navigation label text is translated from `src/i18n/en.ts`; exact English labels below are quoted where source literals are used. Other translated UI strings are supplied as keys, so text may vary with the selected language (`src/i18n/LanguageContext.tsx:13-16, 61-66`). Each item lists primary evidence, not every decorative element.

OBSERVED English onboarding labels are “Welcome”, “Name”, “Skin”, “Hair & Nails”, “Frequency”, “Conditions”, “Goals”, “Ready”; progress copy is “Question {step} of 6” despite eight visible step labels (`src/i18n/en.ts:593-601`). Primary buttons include “Back”, “Next: Skin Type”, “Next: Hair & Nails”, “Next: Treatment Frequency”, “Next: Health & Conditions”, “Next: Your Goals”, “View Plans ($4/mo · $39/yr)” (`src/i18n/en.ts:614-626, 690-692`). Question headings/fields are “Hair Pattern (Type 1A–4C)”, “Hair Porosity”, “Scalp Type”, “Nail Type”, “Hair Treatment & Wash-Day Frequency”, “Nail Care & Cuticle Treatment Frequency” (`src/i18n/en.ts:653-674`).

## Shared shell

- **Top navigation and footer.** OBSERVED: Brand button “Poise and Dew” returns to welcome; navigation tabs welcome, calendar, routines, reminders, membership, plus revenue for admin. Header includes language selector, PWA install control and either Google sign-in, new appointment, or membership unlock button. Mobile navigation is horizontal scroll. See `src/components/TopNav.tsx:7-18, 29-39, 46-177`; footer actions `src/App.tsx:1810-1865`.
- **Reminder banner.** OBSERVED: Shows a due reminder or preview text, mark-done action for routine reminders, “Reminders” navigation and dismiss. `src/App.tsx:1591-1663`.
- **Offline indicator.** OBSERVED: `OfflineIndicator` appears in global shell. `src/App.tsx:1867`; implementation `src/components/PWAInstallButton.tsx:1-114`.
- **Error boundary.** OBSERVED: wraps app and renders fallback on a React render error. `src/components/ErrorBoundary.tsx:1-68`; `src/App.tsx:1891-1898`.

## Welcome and intake

OBSERVED: `welcome` shows `SubscriberWelcomeIntake` followed by `SubscriptionIntroSlides`; “Explore”/entry actions reach the calendar, trivia or Google sign-in. Intake has eight progress steps, including name, skin, hair, nail, conditions, goals and a completion view. Exact question text is held in translation dictionaries and UI key references, with English dictionary in `src/i18n/en.ts:1-600`; step rendering and actions are `src/components/SubscriberWelcomeIntake.tsx:199-357, 380-1205`. Defaults and exact canonical option strings are `src/components/SubscriberWelcomeIntake.tsx:46-186`; see also `05-content-and-rules.md`.

OBSERVED: editor mode reuses intake inside a modal launched from calendar profile action. Close via “X”/dismiss; save writes profile. `src/App.tsx:1580-1588, 1874-1924`; `src/components/SubscriberWelcomeIntake.tsx:1260-1331`. Validation: name submit trims text; condition notes are capped at 80 chars and saved fields have configured limits. Empty/error/success details are in `src/components/SubscriberWelcomeIntake.tsx:286-353` and `src/App.tsx:512-599`.

OBSERVED: intro slideshow has six-second auto-advance, pause, previous/next and dot selection; buttons lead to app, trivia or sign-in. `src/components/SubscriptionIntroSlides.tsx:23-36, 38-128, 140-338`. Slides are marketing/information content, not onboarding-gated screens.

## Calendar workspace

OBSERVED: monthly calendar with previous/today/next controls, category filter, selected day panel, product completion toggles, day check-in, notes, appointment cards and add appointment. Demo mode presents sign-in prompt; profile, reminders and routines are linked. `src/components/CalendarWorkspace.tsx:35-78, 99-202, 203-287, 295-350, 450-480, 600-680, 735-800, 836-990`.

OBSERVED: demo seed has two scheduled future appointments and one completed past appointment, all seeded into new users on first profile creation (`src/data/careCatalog.ts:425-470`; `src/App.tsx:314-371`). Empty calendar/day state is rendered when lists are empty; loading state is not modeled in this workspace. Error outcomes from Firestore are logged and thrown by `src/firebase.ts:37-60`.

## Appointment modal

OBSERVED: modal fields: service/title, category, price, date, time, provider, location, notes, reminder toggle and lead time. Submit validates title, price 0 to 10,000, date-key shape and time shape; error strings include “Please enter an appointment title.”, “Price must be between $0 and $10,000.”, “Please select a valid date.” and “Please select a valid time.” `src/components/AppointmentModal.tsx:23-90, 92-338`. New appointment opens from nav or calendar; wellness actions may prefill title/category (`src/App.tsx:1560-1576, 1580-1590, 1706-1732`). It has an at-plan-limit branch, but App always passes `atPlanLimit={false}` (`src/App.tsx:1880-1886`).

## Routines

OBSERVED: `RoutinesVanityView` lets users create, edit, activate/deactivate, delete and group products in customizable tabs, filter by morning/evening/anytime, choose category/cadence/days, add notes and reminder time. Inputs and handlers are at `src/components/RoutinesVanityView.tsx:144-194, 257-448`; view controls and cards `488-1110`. Tabs are localStorage-backed, products go through App persistence. Empty-tab state exists (`994-1005`). Status messages appear after actions (`src/components/RoutinesVanityView.tsx:448-462, 637-645`).

## Reminders and Beauty Trivia

OBSERVED: `RemindersView` has preference controls, browser-notification permission/test, editable custom tabs and reminder products, upcoming reminders and category filters. `src/components/RemindersView.tsx:46-165, 185-242, 242-509, 520-1276`. It embeds `BeautyTriviaView` (`src/components/RemindersView.tsx` near the trivia section, id `reminders-beauty-trivia-game`). Trivia has deck/all views, answer choice, next/back, reset answers, locked questions and action buttons. `src/components/BeautyTriviaView.tsx:36-76, 108-215, 216-422`; questions in `src/data/wellnessPrompts*.ts`.

## Membership and community

OBSERVED: `MembershipBillingView` shows plans, billing period, checkout form with card/mobile choices, subscription status and invoices. Form states and handler are `src/components/MembershipBillingView.tsx:72-210`; plans `src/types/beauty.ts:304-365`. Community exchange is included within membership and provides registration/guidelines, topic filter, search, post composer, helpful voting and replies, with starter seeded content. `src/components/CommunityExchange.tsx:27-68, 68-230, 300-460`; mount via `MembershipBillingView` props around `src/components/MembershipBillingView.tsx:220-430`.

## Owner revenue

OBSERVED: admin-only screen for subscription/invoice listing, status change, estimated revenue and social campaign copy. Visibility is gated by verified matching email in App. `src/App.tsx:1768-1805`; implementation `src/components/OwnerRevenueView.tsx:17-63, 63-170, 170-430`. This is not the requested bookings/customers/services administration panel.

## Other components

OBSERVED: `EditorialShowcase` is imported only if referenced by source; no current App route mounts it (component at `src/components/EditorialShowcase.tsx:1-183`). PWA install UI is shared (`src/components/PWAInstallButton.tsx:1-114`). Loading/error/success states are per-feature; no global loading screen beyond auth-ready state is rendered (`src/App.tsx:1576-1805`).
