# Compliance

Store and legal requirements the build must meet. Tick items only when they are built, tested on a phone and reachable in the release build.

## Google Play: user generated content (Circles)

Circles lets members publish text that other members see, so the app falls under Google Play's User Generated Content policy. Check the current policy text before submission (Play Console Help, "User Generated Content"), since Google updates it.

### Required before Circles is switched on in a release
- [ ] **In-app reporting.** Any post, comment or member can be reported from where it appears, in two taps, with a reason. The reporter sees a confirmation, and the content hides for her at once. (reports table, task 4.6)
- [ ] **Blocking.** A member can block another member from a post, comment or profile. Blocked members' content disappears for the blocker, and the blocked member cannot see the block. Blocks can be undone in settings. (blocks table, task 4.6)
- [ ] **Moderation queue.** Admins see open reports in the admin dashboard, can hide or remove content, warn or suspend a member, and every action is logged with who and when (moderation_actions). Moderated by Paula or her appointee; target review within 24 hours. A post hides for everyone after 3 reports from different members and waits for review. (task 4.4b)
- [ ] **Community rules acceptance.** Before her first post a member reads and accepts the community rules. The accepted version and time are stored. A new rules version asks again. (circle_members.rules_accepted_version)
- [ ] **Takedown contact.** A contact email for takedown requests and reports is published on the support page and in the app (Help and support), and someone monitors it. **Pending: email address from Paula.** Circles cannot be switched on without it.
- [ ] **Word filter.** Posts, comments and nicknames are checked on the server against an admin-managed list before they are saved (moderation_terms).
- [ ] **Terms of use** that prohibit objectionable content (harassment, hate, sexual content, health misinformation, spam) and state that content can be removed and accounts suspended. Linked from the rules screen and the support page.
- [ ] **Removal works end to end.** A moderator's removal hides the content for every member, verified by an RLS test and on a phone.

### Store listing and forms
- [ ] Play Data Safety form declares user generated content (posts, comments) and how it is stored and deleted.
- [ ] Content rating questionnaire answered with "users can interact / share content".
- [ ] If Circles ships switched off at launch (feature_flags), the listing and forms are updated to declare it before the flag is switched on.

## Database function exposure
- [x] No function in `public` is executable by signed-out visitors; RLS helpers live in `private`, which the API does not expose. (task 1.4b, `function_exposure` test)
- [x] Every security definer function sets `search_path = ''`. (same test)
- [ ] Supabase Security Advisor shows no "function executable by anon/authenticated" warnings on the linked project after the push.
- Rule for new functions: `private` unless the app calls it; public RPCs check the caller inside (docs/DECISIONS.md, 30 Dec 2026).

## Google Play: account deletion
- [x] In the app: Me > Account > Delete my account. Needs DELETE typed and a fresh sign-in (password or emailed code); clear Cancel. (task 1.5b, `DeleteAccount.test.tsx`)
- [x] Deletes the account and all her data on the server (Edge Function `delete-account`, then `public.delete_account`); the Paystack subscription is cancelled first and a failed cancel stops the deletion. (`delete_account` pgTAP, `handler.test.ts`)
- [x] Public web page for the Play listing: `/delete-account` on the admin site (`apps/admin/public/delete-account/index.html`), no sign-in needed. Explains the in-app path, email requests, what is deleted and what is kept.
- [ ] Paula supplies the support email; replace `[PLACEHOLDER: support email from Paula]` on the page.
- [ ] Play Console > App content > Data deletion: add the page URL (https://<admin domain>/delete-account) once the admin site is live.
- [ ] Data Safety form: "users can request that data is deleted" = yes; deletion is immediate; Paystack keeps payment records.
- [ ] Edge Function deployed and its secrets set on the linked project (Barrack, see SUPABASE_SETUP.md).

## Privacy (Kenya Data Protection Act)
- [ ] Health answers optional, behind explicit consent, never shown in Circles or sent to third parties (docs/DECISIONS.md).
- [ ] Circles show nicknames only; no name, email or photo.
- [x] Account deletion removes the member's posts, comments (and others' replies under her posts), reactions, reports she filed or that target her content, and blocks both ways. Deleted, not anonymised, because she asked for deletion (docs/DECISIONS.md, 30 Dec 2026). Moderation log entries are kept and point to no one.
- [ ] Privacy policy names Supabase, Firebase (push only) and Paystack as processors and describes Circles content (task 5.4).

## Care (health appointments, Pro)

Care stores health information: conditions, doctors, notes and prescription notes. Do not switch the `care` flag on until every box here is ticked.

### Kenya Data Protection Act 2019
- [ ] Health data is sensitive personal data. It is processed only with her explicit, separate Care consent (`consents.kind = 'care'`), recorded with the wording version and time. (database built, task 1.5; consent screen with an unticked box and wording `care-v1` built, task 1.6)
- [ ] Purpose limitation: Care is used only to show her own appointments and send her own reminders. Never analytics, never the Community Lounge, never third parties. Push messages for Care say only "You have an appointment" style text, with no condition on the lock screen.
- [ ] Data minimisation: text only, no images or files, length limits on every field. (database built)
- [ ] She can see, export and delete her Care data; deleting her account removes it and its reminders. (deletion tested, export to build)
- [ ] Withdrawing consent stops new entries; she can still read and delete what she saved. (database built and tested)
- [ ] Access is owner only: no admin or moderator access, verified by RLS tests. (database built and tested)
- [ ] Registration with the Office of the Data Protection Commissioner, if required for this processing, confirmed with Paula's adviser.

### UK and EU members (GDPR)
- [ ] Special category data (Article 9): explicit consent as the lawful basis, recorded and withdrawable.
- [ ] Rights of access, portability and erasure met by the export and account deletion.
- [ ] International transfer: data is stored in Supabase's Cape Town region; the privacy policy states this and the safeguard used.

### Before switching Care on
- [ ] The privacy policy describes Care, its consent and retention, and has had **legal review**.
- [ ] Play Data Safety form declares health information (collected, not shared, deletable).

