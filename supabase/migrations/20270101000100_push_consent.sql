-- Push reminders consent (task 1.10): Account and privacy saves her push choice as a consents row,
-- like every other consent (append-only; a "no" is a new row with granted = false).

alter table public.consents drop constraint consents_kind_check;
alter table public.consents
  add constraint consents_kind_check
  check (kind in ('health_answers', 'analytics', 'community_rules', 'care', 'push_reminders'));
