-- Trivia: flag, tiers by plan (Essential 3, Member 30, Pro all), hidden answers, progress.
begin;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000e0', 'essential@example.test'),
  ('00000000-0000-0000-0000-0000000000e4', 'member@example.test'),
  ('00000000-0000-0000-0000-0000000000e5', 'pro@example.test');
insert into public.subscriptions (member_id, plan_key, status, current_period_end) values
  ('00000000-0000-0000-0000-0000000000e4', 'member', 'active', now() + interval '30 days'),
  ('00000000-0000-0000-0000-0000000000e5', 'pro', 'active', now() + interval '30 days');

-- 60 questions: 3 free, 27 member (30 with free), 30 pro.
insert into public.trivia_questions (id, sort_order, prompt, options, answer_index, explanation, tier)
select
  ('60000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid,
  g,
  'Question ' || g,
  '["Yes", "No"]'::jsonb,
  0,
  'Because ' || g,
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
select throws_ok($$select answer_index from public.trivia_questions$$, '42501', null, 'answers cannot be selected');
select throws_ok($$select explanation from public.trivia_questions$$, '42501', null, 'explanations cannot be selected');
select is((select correct from public.answer_trivia('60000000-0000-0000-0000-000000000001', 0)), true, 'answering a free question returns the result');
select is((select count(*)::int from public.trivia_unlocks), 1, 'her progress is saved');
select is((select correct from public.answer_trivia('60000000-0000-0000-0000-000000000001', 1)), false, 'answering again shows the result');
select is((select answered_index from public.trivia_unlocks), 0::smallint, 'the first answer is the one recorded');
select throws_ok($$select * from public.answer_trivia('60000000-0000-0000-0000-000000000010', 0)$$, '42501', null, 'Essential cannot answer a member question');
select throws_ok($$insert into public.trivia_unlocks (member_id, question_id, answered_index, correct) values (auth.uid(), '60000000-0000-0000-0000-000000000010', 0, true)$$, '42501', null, 'progress cannot be written directly');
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
