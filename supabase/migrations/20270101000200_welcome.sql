-- Task 1.11: the Welcome screen shows once, after her email is verified and before the survey.
-- welcomed_at records that she has seen it. RLS on profiles is unchanged (she reads and updates
-- only her own row); she may now also update welcomed_at.

alter table public.profiles add column welcomed_at timestamptz;

comment on column public.profiles.welcomed_at is 'When she tapped Let''s begin on the Welcome screen. Null: show Welcome.';

-- Members who already finished the survey have been onboarded: they never see Welcome.
update public.profiles
set welcomed_at = coalesce(survey_completed_at, created_at)
where survey_completed_at is not null and welcomed_at is null;

grant update (welcomed_at) on table public.profiles to authenticated;
