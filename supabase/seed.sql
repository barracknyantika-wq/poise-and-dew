-- Development seed only (`supabase db reset` locally). Never run against production.
-- Matches the design screens: Amara on the Member plan, her survey, routines, December visits,
-- and three other members talking in Circles. No passwords: sign-in users come in task 1.4.
-- Feature flags stay off; switch them on locally to see Circles and Trivia.

-- ---- Members ---------------------------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('a0000000-0000-4000-8000-000000000001', 'amara@example.test', '{"display_name": "Amara"}'),
  ('a0000000-0000-4000-8000-000000000002', 'njeri@example.test', '{"display_name": "Njeri"}'),
  ('a0000000-0000-4000-8000-000000000003', 'achieng@example.test', '{"display_name": "Achieng"}'),
  ('a0000000-0000-4000-8000-000000000004', 'zawadi@example.test', '{"display_name": "Zawadi"}');
-- Profiles and notification prefs are created by the sign-up triggers.

insert into public.subscriptions (member_id, plan_key, status, channel, current_period_end) values
  ('a0000000-0000-4000-8000-000000000001', 'member', 'active', 'mpesa', '2027-01-22T00:00:00+03:00'),
  ('a0000000-0000-4000-8000-000000000002', 'member', 'active', 'card', '2027-01-15T00:00:00+03:00'),
  ('a0000000-0000-4000-8000-000000000003', 'pro', 'active', 'card', '2027-01-30T00:00:00+03:00');
-- Zawadi stays on Essential.

update public.profiles set survey_completed_at = '2026-12-01T09:00:00+03:00'
where id = 'a0000000-0000-4000-8000-000000000001';

insert into public.survey_answers (member_id, skin_type, hair_type, hair_porosity, scalp_type, nail_type, hair_frequency, nail_frequency, goals) values
  ('a0000000-0000-4000-8000-000000000001', 'combination', '4c', 'high', 'balanced', 'gel', 'weekly', 'biweekly', '{"Glow", "Even tone"}');

-- ---- Amara's routines (the Routines screen) --------------------------------------------------
insert into public.routines (id, member_id, part, name, sort_order) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'morning', 'Morning', 0),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'evening', 'Evening', 1),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'weekly', 'Weekly', 2);

insert into public.routine_steps (id, member_id, routine_id, name, detail, reminder_time, cadence, weekdays, start_date, sort_order) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Gentle cleanser', 'Fragrance free', '07:00', 'daily', '{}', '2026-12-01', 0),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Hydrating serum', 'Hyaluronic acid', '07:05', 'daily', '{}', '2026-12-01', 1),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Moisturiser', 'Light gel cream', '07:10', 'daily', '{}', '2026-12-01', 2),
  ('c0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'SPF 30+', 'Mineral, no white cast', '07:15', 'daily', '{}', '2026-12-01', 3),
  ('c0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 'Cleansing balm', 'Melts off the day', '21:00', 'daily', '{}', '2026-12-01', 0),
  ('c0000000-0000-4000-8000-000000000006', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 'Night serum', 'Niacinamide', '21:05', 'daily', '{}', '2026-12-01', 1),
  ('c0000000-0000-4000-8000-000000000007', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000002', 'Moisturiser', 'Rich night cream', '21:10', 'daily', '{}', '2026-12-01', 2),
  ('c0000000-0000-4000-8000-000000000008', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000003', 'Deep moisture mask', 'Sundays', '18:00', 'weekdays', '{0}', '2026-12-01', 0),
  ('c0000000-0000-4000-8000-000000000009', 'a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000003', 'Gentle exfoliation', 'Wednesdays', '20:30', 'weekdays', '{3}', '2026-12-01', 1);

-- Monday 21 Dec: the whole morning; Tuesday 22 Dec: three of four (as on Today).
insert into public.routine_logs (member_id, step_id, log_date, done_at)
select 'a0000000-0000-4000-8000-000000000001', s.id, '2026-12-21', '2026-12-21T07:20:00+03:00'
from public.routine_steps s where s.routine_id = 'b0000000-0000-4000-8000-000000000001';
insert into public.routine_logs (member_id, step_id, log_date, done_at) values
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', '2026-12-22', '2026-12-22T07:02:00+03:00'),
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000002', '2026-12-22', '2026-12-22T07:06:00+03:00'),
  ('a0000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003', '2026-12-22', '2026-12-22T07:11:00+03:00');

-- ---- Amara's visits (Today and Calendar) -----------------------------------------------------
insert into public.visits (member_id, service, venue_name, venue_area, starts_at, notes, status) values
  ('a0000000-0000-4000-8000-000000000001', 'Brow shaping', 'Serein Skin Studio', 'Westlands', '2026-11-24T11:00:00+03:00', null, 'completed'),
  ('a0000000-0000-4000-8000-000000000001', 'Silk press and trim', 'Maison Texture Atelier', 'Kilimani', '2026-12-07T10:00:00+03:00', 'Wash, deep condition, silk press', 'completed'),
  ('a0000000-0000-4000-8000-000000000001', 'Silk press and trim', 'Maison Texture Atelier', 'Kilimani', '2026-12-15T10:00:00+03:00', 'Wash, deep condition, silk press', 'completed'),
  ('a0000000-0000-4000-8000-000000000001', 'Hydrafacial', 'Serein Skin Studio', 'Westlands', '2026-12-22T14:30:00+03:00', 'Deep cleanse, hydration and LED', 'scheduled'),
  ('a0000000-0000-4000-8000-000000000001', 'Hair appointment', 'Maison Texture Atelier', 'Kilimani', '2026-12-28T10:00:00+03:00', null, 'scheduled');

-- ---- Circles ---------------------------------------------------------------------------------
insert into public.nicknames (member_id, nickname) values
  ('a0000000-0000-4000-8000-000000000001', 'GlowGirl'),
  ('a0000000-0000-4000-8000-000000000002', 'CurlyCrown'),
  ('a0000000-0000-4000-8000-000000000003', 'NailedIt');

insert into public.consents (member_id, kind, granted, wording_version)
select member_id, 'community_rules', true, 'v1' from public.nicknames;

insert into public.circle_members (circle_id, member_id)
select c.id, m.member_id
from public.circles c
join (values
  ('everyone', 'a0000000-0000-4000-8000-000000000001'::uuid),
  ('hair', 'a0000000-0000-4000-8000-000000000001'::uuid),
  ('everyone', 'a0000000-0000-4000-8000-000000000002'::uuid),
  ('hair', 'a0000000-0000-4000-8000-000000000002'::uuid),
  ('everyone', 'a0000000-0000-4000-8000-000000000003'::uuid),
  ('nails', 'a0000000-0000-4000-8000-000000000003'::uuid)
) as m (slug, member_id) on m.slug = c.slug;

insert into public.posts (id, circle_id, author_id, body, created_at) values
  ('d0000000-0000-4000-8000-000000000001', (select id from public.circles where slug = 'hair'), 'a0000000-0000-4000-8000-000000000002', 'LOC or LCO for high porosity 4C? I keep going back and forth.', '2026-12-20T18:40:00+03:00'),
  ('d0000000-0000-4000-8000-000000000002', (select id from public.circles where slug = 'everyone'), 'a0000000-0000-4000-8000-000000000001', 'Twelve days in a row of my morning routine. The dewdrop filling up every day really helps.', '2026-12-21T08:05:00+03:00'),
  ('d0000000-0000-4000-8000-000000000003', (select id from public.circles where slug = 'nails'), 'a0000000-0000-4000-8000-000000000003', 'How long do your gel nails last before lifting?', '2026-12-19T12:15:00+03:00');

insert into public.comments (post_id, author_id, body, created_at) values
  ('d0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'LCO works better for me, with a heavier cream on wash day.', '2026-12-20T19:02:00+03:00'),
  ('d0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', 'Love this. Keep going!', '2026-12-21T08:30:00+03:00');

insert into public.reactions (member_id, target_type, target_id, kind) values
  ('a0000000-0000-4000-8000-000000000002', 'post', 'd0000000-0000-4000-8000-000000000002', 'heart'),
  ('a0000000-0000-4000-8000-000000000003', 'post', 'd0000000-0000-4000-8000-000000000002', 'sparkle'),
  ('a0000000-0000-4000-8000-000000000001', 'post', 'd0000000-0000-4000-8000-000000000001', 'helpful');
