# Content and business rules

## Intake questions and options

OBSERVED: The intake object has `displayName`, skin type, hair type, hair porosity, scalp type, nail type, hair frequency, nail frequency, conditions and a free-text condition note, goals and completion flag (`src/components/SubscriberWelcomeIntake.tsx:31-59`). The UI progress meter divides the onboarding into eight steps (`src/components/SubscriberWelcomeIntake.tsx:272-284, 355-357`). Exact translated prompts are in `src/i18n/en.ts` and localized dictionaries; question key use is in `src/components/SubscriberWelcomeIntake.tsx:380-1205`.

OBSERVED options: skin normal/dry/oily/combination/sensitive/acne-prone/mature; hair pattern Type 1A through 4C; porosity low/medium/high; scalp balanced/oily/dry/flaky/sensitive; nail “Natural & Strong Nails”, “Thin, Soft or Peeling Nails”, “Dry, Brittle or Splitting Nails”, “Ridged or Slow-Growing Nails”, “Gel, Acrylic or Dip-Treated Nails”; frequency “Every day”, “Every other day”, “Twice a week”, “Once a week”, “Every 2 weeks”, “Once a month” (`src/components/SubscriberWelcomeIntake.tsx:103-186`).

OBSERVED underlying conditions include skin: “Eczema / Atopic Dermatitis”, “Psoriasis or Seborrheic Dermatitis”, “Rosacea or Chronic Facial Redness”, “Cystic or Hormonal Acne History”, “Melasma or Post-Inflammatory Marks”, “Contact Allergies / Fragrance Sensitivity”, “Prior Prescription Retinoids or Isotretinoin”; hair and nail options follow in source (`src/components/SubscriberWelcomeIntake.tsx:164-186`). Goals exact strings are `src/components/SubscriberWelcomeIntake.tsx:61-101`; skin, hair, concern and expectation catalog strings are `src/data/careCatalog.ts:220-270`.

## Recommendation logic

OBSERVED: `generatePersonalizedRoutine` is a deterministic local function. It branches on sensitive skin, age under 18, condition keywords, hair family, protective style, chemical/heat damage, LOC/LCO preferences, organic choice, budget, porosity and scalp state (`src/data/careCatalog.ts:467-841`). It emits starter routine product drafts, a summary, and appointment cadence suggestions. `express` omits serum/active steps; dry/mature/sensitive/older age changes cleanser; oily/acne-prone changes SPF and PM active; hair family/porosity determines mask and wash cadence. Appointment suggestions include checkups/facials and hair service cadence. This is not AI.

OBSERVED product scheduling (`src/data/careCatalog.ts:340-361`): inactive products never schedule; daily/as-needed always schedule; alternate uses odd day of month; other cadence uses `daysOfWeek` if nonempty, otherwise Sunday. This differs from a literal every-other-day interval and should be confirmed.

## Categories and examples

OBSERVED product categories: morning/evening skincare, SPF, waxing/shaving, hair treatments, hair moisturizing, nails, lymphatic drainage, massage/spa, detox and daily cosmetics (`src/data/careCatalog.ts:272-284`). Appointment categories: facial treatment, skincare, waxing/hair removal, haircare, nails/brows, massage/spa, detox, dermatology/trichology and cosmetics/makeup (`src/data/careCatalog.ts:308-318`). Demo appointment prices are $135, $120 and $145, sourced from sample numbers (no currency is attached in the type); appointment modal default is 95 (`src/data/careCatalog.ts:425-470`; `src/components/AppointmentModal.tsx:30-39`).

## Booking and cancellation

OBSERVED: appointment modal accepts any date/time and price from 0 to 10,000; title is required, date and time are validated only against string patterns. Empty title error is “Please enter an appointment title.”; price error “Price must be between $0 and $10,000.”; date/time errors “Please select a valid date.” and “Please select a valid time.” (`src/components/AppointmentModal.tsx:49-90`).

UNKNOWN: There is no duration, slot inventory, provider working hours, booking conflict test, cancellation window, fee/refund, reschedule deadline or service-specific rule. Cancel action changes appointment status (`src/App.tsx:782-803`).

## Reminder rules

OBSERVED: Defaults enabled, browser push disabled, skincare 08:30, hair 10:00, nails 19:00, spa 18:00, detox 19:30 and appointment lead 60 minutes (`src/types/beauty.ts:74-94`). Appointment choices are at start, 15/30/60/120 minutes and 1 day (`src/data/careCatalog.ts:320-327`). Reminder computation covers upcoming routine entries and appointment triggers over 14 days (`src/utils/reminders.ts:156-235`). Browser notification is attempted only after permission is granted (`src/App.tsx:1490-1512`).

## Subscription prices and limits

OBSERVED: Essential $0, six active products and four appointments/month; Poise & Dew Member $4 monthly/$39 annually; Atelier Pro $10 monthly/$96 annually (`src/types/beauty.ts:315-365`). Subscription handler creates Firestore invoice and subscription records, no payment receipt is checked (`src/App.tsx:991-1080`).

## Limits and validation

OBSERVED: Shared max lengths and array bounds are `src/types/beauty.ts:107-134`; examples include profile name 100, email 160, product name 120, product notes 300, appointment title 120, provider 100, location 140, appointment notes 400, medical history 12, concerns 10, completed item ids 60. Client intake trims and caps profile fields before persistence (`src/App.tsx:512-599`). Firestore rules further constrain records (`firestore.rules:1-120` and entity-specific matches thereafter). No server validation for free time slots is present.
