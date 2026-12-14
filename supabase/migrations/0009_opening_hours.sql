-- Opening hours, editable in Configuración (used by Turnos). Sundays stay closed.
alter table settings add column if not exists weekday_open time not null default '08:00';
alter table settings add column if not exists weekday_close time not null default '17:00';
alter table settings add column if not exists saturday_open time not null default '08:00';
alter table settings add column if not exists saturday_close time not null default '15:00';
alter table settings drop constraint if exists settings_opening_hours;
alter table settings add constraint settings_opening_hours check (weekday_open < weekday_close and saturday_open < saturday_close);
