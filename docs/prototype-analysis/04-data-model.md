# Data model

Fields below are from TypeScript interfaces/state, not a claim that every field has persisted production data. `Timestamp` fields are Firestore timestamps. Primary definitions: `src/types/beauty.ts:1-367`; intake type `src/components/SubscriberWelcomeIntake.tsx:21-59`; App demo state `src/App.tsx:41-116`.

## Entities

| Entity | Fields and types | Relationship / evidence |
|---|---|---|
| UserProfile | `uid:string`, `displayName:string`, `email:string`, `skinType:SkinType`, `hairType:HairType`, `hairPorosity:HairPorosity`, `scalpType:ScalpType`, `skinConcerns:string[]`, `hairConcerns:string[]`, `goals:string[]`, `routineBudget:RoutineBudget`, optional `ageGroup:AgeGroup`, `medicalHistory:string[]`, `reminderPreferences:ReminderPreferences`, `preferOrganic:boolean`, `preferredCreams/Treatments/Oils/EssentialOils:string[]`, `questionnaireCompleted:boolean`, `planTier:PlanTier`, `billingCycle:BillingCycle`, optional timestamps | Firestore `/users/{uid}`; user profile is parent for child records. `src/types/beauty.ts:136-160`; listeners `src/App.tsx:400-408`. |
| RoutineProduct | `id`, `ownerId`, `name`, `brand`, `category:ProductCategory`, optional `timeOfDay`, `cadence:CadenceType`, `daysOfWeek:number[]`, `stepOrder:number`, `notes:string`, `active:boolean`, optional `isOrganic`, `reminderEnabled`, `reminderTime`, timestamps | `/users/{uid}/products/{id}`; owner id links to profile. `src/types/beauty.ts:163-180`; `src/App.tsx:410-421`. |
| DailyLog | `ownerId`, `dateKey`, `completedProductIds:string[]`, `amCompleted`, `pmCompleted`, `hairCompleted`, `cosmeticsCompleted:boolean`, `skinFeeling:SkinFeeling`, `scalpFeeling:ScalpFeeling`, `dailyNote:string`, optional updatedAt | `/users/{uid}/dailyLogs/{dateKey}`; references products by id. `src/types/beauty.ts:182-194`; `src/App.tsx:423-433`. |
| BeautyAppointment | `id`, `ownerId`, `title`, `category:AppointmentCategory`, `dateKey`, `time`, `provider`, `location`, `price:number`, `status:scheduled/completed/cancelled`, `notes`, optional `reminderEnabled`, `reminderMinutesBefore`, timestamps | `/users/{uid}/appointments/{id}`; owner relation only. No provider/service/slot table. `src/types/beauty.ts:196-212`; `src/App.tsx:435-445`. |
| QuestionnaireResult | `id`, `ownerId`, skin/hair/porosity/scalp strings, `skinConcerns[]`, `hairConcerns[]`, `expectations[]`, `routineBudget`, optional age/history/organic/preferences, `recommendedRoutineSummary`, timestamp | Type exists but App uses `UserProfile` and does not write a questionnaire result collection. `src/types/beauty.ts:214-234`; `src/App.tsx:278-478`. |
| SubscriptionRecord | `subscriberId`, email/name, `planTier`, `billingCycle`, `priceUsd`, status, `cardLast4`, `nextBillingDate`, timestamps | `/subscriptions/{uid}`. `src/types/beauty.ts:236-248`; simulated write `src/App.tsx:991-1080`. |
| InvoiceRecord | `id`, subscriber id/email, tier/cycle, `amountUsd`, literal status `paid`, `issuedDate`, timestamp | `/invoices/{id}`; simulated by subscription handler. `src/types/beauty.ts:250-260`; `src/App.tsx:991-1080`. |
| CommunityMemberRecord | `uid`, `displayName`, `careContext`, `agreedGuidelines`, timestamps | `/communityMembers/{uid}`. `src/types/beauty.ts:295-302`; writes `src/App.tsx:1262-1284`. |
| CommunityPost | id, author id/name/care context, topic, title, tested product, body, do/don't tips, helpful/reply counts, visibility, date/timestamps | `/communityPosts/{id}`. `src/types/beauty.ts:264-281`; handlers `src/App.tsx:1285-1370`. |
| CommunityReply | id/post id, author id/name/context, body, visibility, date/time | `/communityPosts/{postId}/replies/{id}` by App listener/write (`src/types/beauty.ts:283-293`; `src/App.tsx:1371-1418`). |
| PlanDefinition | tier, name, audience, monthly/annual price, product/month appointment limits, highlights | Hard-coded `SUBSCRIPTION_PLANS`; `src/types/beauty.ts:304-365`. |
| WelcomeIntakeData | name; skin/hair/porosity/scalp/nail; hair/nail frequencies; conditions array/note; goals; completed flag | localStorage key `poise_dew_welcome_intake`, then profile mapping; `src/components/SubscriberWelcomeIntake.tsx:31-59`; `src/App.tsx:191-218, 512-599`. |

## Enum/value families

OBSERVED: Skin types `dry, oily, combination, sensitive, normal, acne-prone, mature`; hair pattern 1a-4c plus grouped legacy values; porosity low/medium/high; scalp balanced/oily/dry/flaky/sensitive; budgets express/balanced/ritual; age groups under-18, 18-29, 30-44, 45-59, 60-plus (`src/types/beauty.ts:3-35`). Product and appointment categories and cadence/status values are in `src/types/beauty.ts:37-72, 96-105`.

## Sample records

OBSERVED sample guest profile (`src/App.tsx:78-105`): `{ uid: 'demo', displayName: 'Guest Preview', email: '', ageGroup: '30-44', skinType: 'combination', hairType: '3b', hairPorosity: 'medium', scalpType: 'balanced', skinConcerns: ['Dehydration & Dullness'], hairConcerns: ['Curl / Coil Definition & Hold'], goals: ['Consistent morning & night skincare habit'], routineBudget: 'balanced', questionnaireCompleted: false, planTier: 'essential', billingCycle: 'monthly' }`.

OBSERVED sample appointment records (`src/data/careCatalog.ts:425-470`):

- `{ title:'Barrier Restore Facial & LED', category:'skincare', time:'11:00', provider:'Elena Vance, LE', location:'Serein Skin Studio', price:135, status:'scheduled', notes:'Pause retinal 48 hours prior to appointment.' }`
- `{ title:'Deep Moisture Steam, Scalp Detox & Trim', category:'haircare', time:'15:30', provider:'Amara Cole', location:'Maison Texture Atelier', price:120, status:'scheduled', notes:'Bring current leave-in cream and sealant for porosity check.' }`
- `{ title:'Aromatherapy Spa Massage & Nail Cuticle Treatment', category:'massage-spa', time:'14:00', provider:'Nadia Patel, LMT', location:'Cedar Steam & Spa House', price:145, status:'completed', notes:'Hydrate well after cedar sauna and warm stone massage.' }`

OBSERVED sample routine product preset (`src/data/careCatalog.ts:386-412`): name `Organic Cold-Pressed Rosehip & Sea Buckthorn Elixir`, brand `Poise & Dew Organic`, category `skincare-pm`, cadence `daily`, `isOrganic:true`, reminder enabled.

UNKNOWN: No separate service/provider/availability/time-slot, payment transaction, reminder delivery, or admin catalog entity is modeled in app types. There are Firestore rule branches for a few proposed collections (`firestore.rules`); this does not create corresponding UI workflows.
