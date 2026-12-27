-- Beauty Trivia: the prototype's reflective check-ins (no right or wrong answer). Each question
-- has three or so options, a feedback line per option and an insight ("nudge"); some link to an
-- action in the app. Questions carry a tier (free / member / pro): Essential sees the free
-- questions, Member adds the member questions, Pro sees all.
-- Feedback and nudges are revealed only through answer_trivia(), after she answers.

create table public.trivia_questions (
  id uuid primary key default gen_random_uuid(),
  -- The prototype's stable id, e.g. 'toothbrush'.
  slug text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  sort_order integer not null unique,
  category text check (char_length(category) <= 120),
  prompt text not null check (char_length(prompt) between 1 and 500),
  options jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  -- One feedback line per option, same order as options.
  feedback jsonb not null check (jsonb_typeof(feedback) = 'array'),
  nudge text check (char_length(nudge) <= 1500),
  action_kind text not null default 'none' check (action_kind in ('none', 'book-dermatology', 'book-spa', 'open-routines')),
  preset_visit_title text check (char_length(preset_visit_title) <= 120),
  tier text not null check (tier in ('free', 'member', 'pro')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (jsonb_array_length(feedback) = jsonb_array_length(options))
);

create table public.trivia_unlocks (
  member_id uuid not null references public.profiles (id) on delete cascade,
  question_id uuid not null references public.trivia_questions (id) on delete cascade,
  answered_index smallint not null,
  answered_at timestamptz not null default now(),
  primary key (member_id, question_id)
);

-- True when the question's tier is within the current member's plan.
create or replace function public.trivia_tier_allowed(question_tier text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select auth.uid()) is not null
    and (
      case question_tier when 'free' then 0 when 'member' then 1 when 'pro' then 2 end
    ) <= (
      select case p.trivia_tier when 'free' then 0 when 'member' then 1 when 'pro' then 2 end
      from public.plans p
      where p.key = public.active_plan((select auth.uid()))
    );
$$;

revoke all on function public.trivia_tier_allowed(text) from public, anon;
grant execute on function public.trivia_tier_allowed(text) to authenticated;

alter table public.trivia_questions enable row level security;
alter table public.trivia_unlocks enable row level security;

revoke all on table public.trivia_questions, public.trivia_unlocks from anon, authenticated;
-- Feedback and nudge are not selectable; they come back from answer_trivia().
grant select (id, slug, sort_order, category, prompt, options, action_kind, preset_visit_title, tier, is_active)
  on table public.trivia_questions to authenticated;
grant select on table public.trivia_unlocks to authenticated;

create policy "trivia_questions: read within my plan"
  on public.trivia_questions for select to authenticated
  using (
    ((select public.feature_enabled('trivia')) and is_active and public.trivia_tier_allowed(tier))
    or (select public.is_admin())
  );

create policy "trivia_unlocks: read own"
  on public.trivia_unlocks for select to authenticated
  using (member_id = (select auth.uid()));

-- Answer a question: records her choice (the first answer is kept) and returns the feedback
-- for her option and the insight.
create or replace function public.answer_trivia(question uuid, choice integer)
returns table (feedback text, nudge text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := (select auth.uid());
  q public.trivia_questions;
begin
  if me is null or not public.feature_enabled('trivia') then
    raise exception 'Trivia is not available.' using errcode = '42501';
  end if;
  select * into q from public.trivia_questions t where t.id = question and t.is_active;
  if not found or not public.trivia_tier_allowed(q.tier) then
    raise exception 'This question is not part of your plan.' using errcode = '42501';
  end if;
  if choice < 0 or choice >= jsonb_array_length(q.options) then
    raise exception 'Choose one of the options.' using errcode = '22023';
  end if;
  insert into public.trivia_unlocks (member_id, question_id, answered_index)
  values (me, question, choice)
  on conflict (member_id, question_id) do nothing;
  return query select q.feedback ->> choice, q.nudge;
end;
$$;

revoke all on function public.answer_trivia(uuid, integer) from public, anon;
grant execute on function public.answer_trivia(uuid, integer) to authenticated;
