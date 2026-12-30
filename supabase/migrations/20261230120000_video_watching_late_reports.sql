-- A learner's watching is limited by the time since they pressed play, not the time
-- since the last report. Reports held up by a slow connection, and several sent
-- together afterwards, now count in full. Skipping still earns nothing.
alter table private.video_watching add column started_at timestamptz;
update private.video_watching set started_at=last_report_at where started_at is null;
alter table private.video_watching alter column started_at set default now(), alter column started_at set not null;

-- p_from=p_to marks the moment of pressing play and adds no watching.
create or replace function public.record_video_watching(p_lesson_id text,p_page_id text,p_version_id uuid,p_from integer,p_to integer) returns jsonb
language plpgsql security definer set search_path=public,private as $$
declare v record; w private.video_watching; until_second integer; total integer;
begin
 if auth.uid() is null then raise exception 'Authentication required.' using errcode='42501'; end if;
 if not public.current_user_can_read_published_lesson(p_lesson_id) then raise exception 'Video not found.' using errcode='P0002'; end if;
 select * into v from private.page_videos(p_lesson_id,p_page_id) where version_id=p_version_id;
 if not found then raise exception 'Video not found.' using errcode='P0002'; end if;
 if p_from is null or p_to is null or p_from<0 or p_to<p_from then raise exception 'Invalid watching report.' using errcode='22023'; end if;
 insert into private.video_watching(user_id,lesson_id,version_id) values(auth.uid(),p_lesson_id,p_version_id) on conflict do nothing;
 select * into w from private.video_watching where user_id=auth.uid() and lesson_id=p_lesson_id and version_id=p_version_id for update;
 -- Playing at up to double speed, with ten seconds' grace, less what already counted.
 until_second:=least(p_to::bigint,v.seconds,p_from+greatest(0,10+ceil(extract(epoch from clock_timestamp()-w.started_at)*2)::bigint-private.watched_seconds(w.watched)))::integer;
 if until_second>p_from then w.watched:=w.watched+int4multirange(int4range(p_from,until_second)); end if;
 total:=private.watched_seconds(w.watched);
 update private.video_watching set watched=w.watched,position_seconds=least(p_to,v.seconds),last_report_at=clock_timestamp(),
 finished_at=case when finished_at is null and total>=0.9*v.seconds then now() else finished_at end,
 finished_by=case when finished_at is null and total>=0.9*v.seconds then 'watched' else finished_by end
 where user_id=auth.uid() and lesson_id=p_lesson_id and version_id=p_version_id returning * into w;
 return jsonb_build_object('watchedSeconds',total,'finished',w.finished_at is not null);
end $$;
