-- Turnos: a fixed week that repeats, plus changes for a given day (day off, cover, left early).
-- Owner-only, through server actions with service_role; RLS on with no policies keeps the browser out.

-- Who works each weekday (0 = lunes … 5 = sábado; the shop is closed on Sundays).
create table if not exists shift_template (
  user_id uuid not null references admins (user_id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 5),
  primary key (user_id, weekday)
);

-- Overrides the template for one day. works = false: doesn't come. left_at: came but left early.
create table if not exists shift_changes (
  day date not null,
  user_id uuid not null references admins (user_id) on delete cascade,
  works boolean not null,
  left_at time,
  note text check (char_length(note) <= 200),
  primary key (day, user_id),
  check (works or left_at is null)
);

alter table shift_template enable row level security;
alter table shift_changes enable row level security;
grant all on shift_template, shift_changes to service_role;
