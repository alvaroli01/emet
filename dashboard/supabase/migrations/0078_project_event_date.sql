-- Optional event date for projects that are events (e.g. Wine & Painting on 17 Dec 2026)
alter table public.projects add column if not exists event_on date;
update public.projects set event_on = '2026-12-17' where id = 'c796db41-c17a-4d83-9ad2-7f618046b08f' and event_on is null;
