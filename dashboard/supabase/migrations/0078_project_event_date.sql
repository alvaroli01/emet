-- Optional event date for projects that are events (e.g. Wine & Painting on 17 Dec 2026)
alter table public.projects add column if not exists event_on date;
update public.projects set event_on = '2026-12-17' where id = 'c796db41-c17a-4d83-9ad2-7f618046b08f' and event_on is null;

-- New project status: postponed (Football, COVR, Sunset Sessions — 3 Dec 2026)
alter table public.projects drop constraint if exists projects_status_check;
alter table public.projects add constraint projects_status_check check (status in ('planning', 'live', 'postponed', 'closed'));
update public.projects set status = 'postponed'
  where id in ('7d05739a-578a-4a51-909e-f133ff77e862', '30ff00d3-fd00-4c4a-a0ff-01319b12cab0', 'a65d17d3-e48c-4e74-b3af-e1b28f0a1826');
update public.projects set description = 'Community event, parties without alcohol.' where id = 'a65d17d3-e48c-4e74-b3af-e1b28f0a1826';
