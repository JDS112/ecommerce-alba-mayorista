-- Turnos: arrival time (late / came early) besides leaving time (early / overtime), and optional Sundays.

-- Sundays: closed unless the owner turns them on in Configuración.
alter table settings add column if not exists sundays boolean not null default false;
alter table settings add column if not exists sunday_open time not null default '09:00';
alter table settings add column if not exists sunday_close time not null default '13:00';
alter table settings drop constraint if exists settings_sunday_hours;
alter table settings add constraint settings_sunday_hours check (sunday_open < sunday_close);

-- 6 = domingo.
alter table shift_template drop constraint if exists shift_template_weekday_check;
alter table shift_template add constraint shift_template_weekday_check check (weekday between 0 and 6);

-- arrived_at / left_at: real times that day when they differ from opening hours (null = as the shop).
-- left_at may now be after closing time (overtime) and arrived_at before opening.
alter table shift_changes add column if not exists arrived_at time;
alter table shift_changes drop constraint if exists shift_changes_check;
alter table shift_changes drop constraint if exists shift_changes_times;
alter table shift_changes add constraint shift_changes_times check (
  (works or (arrived_at is null and left_at is null))
  and (arrived_at is null or left_at is null or arrived_at < left_at)
);
