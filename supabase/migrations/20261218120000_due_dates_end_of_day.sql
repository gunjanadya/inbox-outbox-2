-- Due dates have no time of day: each is 23:59:59 on its calendar day in the
-- owner's timezone (the app and the process-artifact function now save them
-- that way). This moves existing due dates to the end of the same local day.
-- It never moves a date earlier, so nothing expires sooner than before.
update public.artifacts as a
set deadline = (
  ((a.deadline at time zone p.timezone)::date + time '23:59:59') at time zone p.timezone
)
from public.user_profiles as p
where p.user_id = a.user_id
  and a.deadline is not null
  and p.timezone in (select name from pg_catalog.pg_timezone_names);

-- Owners with an unrecognized timezone fall back to UTC.
update public.artifacts as a
set deadline = (((a.deadline at time zone 'UTC')::date + time '23:59:59') at time zone 'UTC')
from public.user_profiles as p
where p.user_id = a.user_id
  and a.deadline is not null
  and p.timezone not in (select name from pg_catalog.pg_timezone_names);
