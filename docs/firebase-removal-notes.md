# Firebase removal notes (Phase 0)

The prototype (`prototype/src/App.tsx`, `prototype/src/firebase.ts`) used Firebase Auth and Firestore.
In `apps/member` every call below was removed. Each handler now runs the prototype's own local
"guest" branch (in-memory state), so the UI works without a backend. The right column says where
each call's job goes in the new build. No Firebase config value or owner email was copied.

## Auth

| Prototype call | What it did | New home |
| --- | --- | --- |
| `onAuthStateChanged(auth, …)` | Tracked sign-in; on sign-out reset to the guest demo state | Supabase Auth session listener (task 1.4) |
| `signInWithPopup(auth, googleProvider)` | Google sign-in from the header, calendar banner and intro slides | Supabase Auth: Google and email (task 1.4) |
| `signOut(auth)` | Signed out, closed the profile editor, returned to Welcome | Log out on the Me screen (tasks 1.4, 3.6) |
| `user.email === ADMIN_EMAIL && emailVerified` | Showed the owner revenue tab to one hard-coded email | `admin_users` table + `is_admin()` + RLS (done in Phase 0 migration; admin app task 4.4) |

## Firestore reads (live listeners)

| Prototype call | What it did | New home (schema v1, task 1.3) |
| --- | --- | --- |
| `getDoc(users/{uid})` then batch-create | On first sign-in: created the profile from the intake answers and seeded 3 demo appointments | `profiles` row on first sign-in (task 1.4); demo data only in `seed.sql` |
| `onSnapshot(users/{uid})` | Live profile | `profiles` |
| `onSnapshot(users/{uid}/products, orderBy stepOrder, limit 60)` | Live routine products | `routines`, `routine_steps` |
| `onSnapshot(users/{uid}/dailyLogs, limit 62)` | Live daily check-ins and ticked products | `routine_logs` |
| `onSnapshot(users/{uid}/appointments, limit 80)` | Live appointments | `visits` |
| `onSnapshot(subscriptions/{uid})` | Live plan status | `subscriptions` (written only by the Paystack webhook) |
| `onSnapshot(invoices where subscriberId == uid)` | Payment history | `payments` (written only by the Paystack webhook) |
| `onSnapshot(communityMembers/{uid})`, `communityPosts`, `communityReplies`, `communityVotes` | Community feed | Out of scope, dropped |

## Firestore writes

| Prototype handler | Write | New home |
| --- | --- | --- |
| `handleSaveWelcomeIntake` | `updateDoc(users/{uid})`: name, skin, hair, porosity, scalp, conditions (as `medicalHistory`), nail and frequency (packed into `hairConcerns`), goals | `survey_answers`; health answers only with a `consents` row (task 3.1) |
| `handleToggleProduct` | `setDoc`/`updateDoc(users/{uid}/dailyLogs/{dateKey})`: ticked product ids and AM/PM/hair/cosmetics flags | `routine_logs` (task 3.4) |
| `handleUpdateDayCheckIn` | Same doc: skin feeling, scalp feeling, daily note | `routine_logs` (task 3.4) |
| `handleAddAppointment` | `setDoc(users/{uid}/appointments/{id})` | `visits` insert (task 3.3) |
| `handleUpdateAppointmentStatus` | `updateDoc(…appointments/{id})`: completed or cancelled | `visits` update (task 3.3) |
| `handleDeleteAppointment` | `deleteDoc(…appointments/{id})` | `visits` delete; also cancels its reminders (tasks 3.3, 4.1) |
| `handleAddProduct` / `handleUpdateProduct` | `setDoc`/`updateDoc(users/{uid}/products/{id})` | `routine_steps` (task 3.4) |
| `handleToggleProductActive` / `handleToggleProductReminder` | `updateDoc` of `active` / `reminderEnabled` | `routine_steps` (task 3.4) |
| `handleDeleteProduct` | `deleteDoc(…products/{id})` | `routine_steps` delete (task 3.4) |
| `handleSaveReminderPreferences` | `updateDoc(users/{uid})`: `reminderPreferences` | `notification_prefs` (task 4.1) |
| `handleSubscribe` | Batch: wrote `subscriptions/{uid}` as active, an `invoices` row marked paid, the plan on the profile, and a community member. No payment was ever taken | `paystack-init` + `paystack-webhook` Edge Functions; the app never marks a payment paid (task 4.3) |
| `handleCancelSubscription` | Batch: subscription cancelled, profile back to Essential | Paystack subscription cancel via an Edge Function (task 4.3) |
| Community handlers (register, post, delete, helpful vote, reply, seed starter posts) | Community collections | Out of scope, dropped |

## Other prototype pieces not ported in Phase 0

- `OwnerRevenueView.tsx` read `subscriptions` and `invoices` directly from Firestore and could change a subscription's status from the browser. It becomes the read-only admin app (task 4.4).
- `MembershipBillingView.tsx` collected card number, expiry, CVC and mobile number in the page. It is not ported and must never be reused; cards go through Paystack's hosted form (task 4.3).
- `handleFirestoreError` in `firebase.ts` logged the user's email and provider ids. Not ported; new error logging must not include personal data.
- Still client-side for now (kept from the prototype until task 4.1): browser `Notification` reminders and `localStorage` for the intake draft, dismissed reminders and custom tabs.
