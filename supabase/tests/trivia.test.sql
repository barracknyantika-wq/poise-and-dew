-- Trivia: flag, tiers by plan (Essential 3, Member 30, Pro all), hidden feedback, progress.
begin;
create extension if not exists pgtap with schema extensions;

select plan(15);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e0', 'trivia.essential@example.test'),
  ('00000000-0000-0000-0000-0000000000e4', 'trivia.member@example.test'),
  ('00000000-0000-0000-0000-0000000000e5', 'trivia.pro@example.test');
insert into public.subscriptions (member_id, plan_key, status, current_period_end) values
  ('00000000-0000-0000-0000-0000000000e4', 'member', 'active', now() + interval '30 days'),
  ('00000000-0000-0000-0000-0000000000e5', 'pro', 'active', now() + interval '30 days');

-- Replace any content questions with a known set of 60: 3 free, 27 member, 30 pro.
delete from public.trivia_questions;
insert into public.trivia_questions (id, slug, sort_order, prompt, options, feedback, nudge, tier)
select
  ('60000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid,
  'q-' || g,
  g,
  'Question ' || g,
  '["Often", "Sometimes", "Never"]'::jsonb,
  '["Lovely habit.", "A good start.", "Try it this week."]'::jsonb,
  'Insight ' || g,
  case when g <= 3 then 'free' when g <= 30 then 'member' else 'pro' end
from generate_series(1, 60) g;

-- Flag off: nothing.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e5"}', true);
set local role authenticated;
select is((select count(*)::int from public.trivia_questions), 0, 'trivia off: no questions, even for Pro');
select throws_ok($$select * from public.answer_trivia('60000000-0000-0000-0000-000000000001', 0)$$, '42501', null, 'trivia off: cannot answer');
reset role;
select set_config('request.jwt.claims', '', true);
update public.feature_flags set enabled = true where key = 'trivia';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e0"}', true);
set local role authenticated;
select is((select count(*)::int from public.trivia_questions), 3, 'Essential sees 3 questions');
select throws_ok($$select feedback from public.trivia_questions$$, '42501', null, 'feedback cannot be selected before answering');
select throws_ok($$select nudge from public.trivia_questions$$, '42501', null, 'insights cannot be selected before answering');
select is((select feedback from public.answer_trivia('60000000-0000-0000-0000-000000000001', 1)), 'A good start.', 'answering returns the feedback for her option');
select is((select nudge from public.answer_trivia('60000000-0000-0000-0000-000000000001', 1)), 'Insight 1', 'and the insight');
select is((select count(*)::int from public.trivia_unlocks), 1, 'her progress is saved once');
select lives_ok($$select * from public.answer_trivia('60000000-0000-0000-0000-000000000001', 2)$$, 'answering again is allowed');
select is((select answered_index from public.trivia_unlocks), 1::smallint, 'the first answer is the one recorded');
select throws_ok($$select * from public.answer_trivia('60000000-0000-0000-0000-000000000010', 0)$$, '42501', null, 'Essential cannot answer a member question');
select throws_ok($$insert into public.trivia_unlocks (member_id, question_id, answered_index) values (auth.uid(), '60000000-0000-0000-0000-000000000010', 0)$$, '42501', null, 'progress cannot be written directly');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e4"}', true);
set local role authenticated;
select is((select count(*)::int from public.trivia_questions), 30, 'Member sees 30 questions');
select is((select count(*)::int from public.trivia_unlocks), 0, 'she cannot see another member''s progress');
reset role;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000e5"}', true);
set local role authenticated;
select is((select count(*)::int from public.trivia_questions), 60, 'Pro sees all questions');
reset role;

select * from finish();
rollback;
