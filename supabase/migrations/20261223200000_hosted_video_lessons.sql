begin;
-- Hosted video in lessons: upload states, captions, and watching rules.
-- Access still comes only from media_delivery; the provider never decides it.

-- 1. Captions live with the video, so every lesson that reuses it shares them.
alter table private.hosted_videos
 add column captions_status text not null default 'pending' check (captions_status in ('pending','none','draft','checked')),
 add column captions_vtt text check (octet_length(captions_vtt)<=1000000),
 add column captions_checked_by uuid references auth.users(id) on delete set null,
 add column captions_checked_at timestamptz,
 add constraint hosted_videos_captions_present check ((captions_status in ('draft','checked'))=(captions_vtt is not null));

-- 2. An organisation's default for watching, and each learner's progress.
create table private.organization_video_rules (
 organization_id uuid primary key references public.organizations(id) on delete cascade,
 require_watching boolean not null default false,
 authors_can_change boolean not null default true,
 updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now()
);
create table private.video_watching (
 user_id uuid not null references auth.users(id) on delete cascade,
 lesson_id text not null references public.lessons(id) on delete cascade,
 version_id uuid not null references private.media_versions(id) on delete cascade,
 watched int4multirange not null default '{}',
 position_seconds integer not null default 0 check (position_seconds>=0),
 last_report_at timestamptz not null default now(),
 finished_at timestamptz,
 finished_by text check (finished_by in ('watched','transcript','problem')),
 primary key(user_id,lesson_id,version_id),
 check ((finished_at is null)=(finished_by is null))
);
create index video_watching_lesson_idx on private.video_watching(lesson_id);
create index video_watching_version_idx on private.video_watching(version_id);
alter table private.organization_video_rules enable row level security;
alter table private.video_watching enable row level security;
revoke all on private.organization_video_rules, private.video_watching from public, anon, authenticated, service_role;

-- 3. Helpers.
create function private.video_require_ready(p_version uuid) returns void
language plpgsql stable security definer set search_path=public,private as $$
declare state text;
begin
 select status into state from private.hosted_videos where version_id=p_version;
 if state='waiting' then raise exception 'A video in this lesson is still getting ready. Publish again in a few minutes.' using errcode='23514',detail='video_not_ready'; end if;
 if state='failed' then raise exception 'A video in this lesson could not be used. Replace or remove it, then publish.' using errcode='23514',detail='video_failed'; end if;
end $$;
-- A failed upload may stay in its owner's draft, so other edits still save.
create function private.video_failed_upload(p_version uuid,p_org uuid) returns boolean
language sql stable security definer set search_path=public,private as $$
 select exists(select 1 from private.hosted_videos h join private.media_versions v on v.id=h.version_id
 where h.version_id=p_version and h.status='failed' and v.revoked_at is null and h.organization_id is not distinct from p_org) $$;
-- Playable hosted videos on one published page, with the rule that applies now.
-- A withdrawn, revoked or unready video is absent, so it can never hold a learner up.
create function private.page_videos(p_lesson text,p_page text) returns table(version_id uuid,seconds integer,required boolean,transcript_counts boolean,has_captions boolean)
language sql stable security definer set search_path=public,private as $$
 select h.version_id,h.included_seconds+h.bought_seconds,
 bool_or(case when coalesce(r.authors_can_change,true) then coalesce(b.payload->>'watching',case when r.require_watching then 'required' else 'optional' end)='required' else r.require_watching end),
 h.captions_vtt is not null and bool_and(coalesce(b.payload->'transcriptCounts','true')<>'false'::jsonb),
 h.captions_vtt is not null
 from public.lessons l join public.courses c on c.id=l.course_id
 cross join lateral jsonb_to_recordset(coalesce(l.published_snapshot->'blocks','[]')) b(page_id text,block_type text,payload jsonb)
 join private.hosted_videos h on b.payload->>'src'='/api/media/'||h.version_id
 join private.media_versions v on v.id=h.version_id
 left join private.organization_video_rules r on r.organization_id=c.organization_id
 where l.id=p_lesson and l.status='published' and b.page_id=p_page and b.block_type='video' and h.status='ready' and v.revoked_at is null
 group by h.version_id,h.included_seconds,h.bought_seconds,h.captions_vtt $$;
create function private.video_watching_left(p_user uuid,p_lesson text,p_page text) returns boolean
language sql stable security definer set search_path=public,private as $$
 select exists(select 1 from private.page_videos(p_lesson,p_page) p where p.required and not exists(
 select 1 from private.video_watching w where w.user_id=p_user and w.lesson_id=p_lesson and w.version_id=p.version_id and w.finished_at is not null)) $$;
create function private.watched_seconds(p_watched int4multirange) returns integer
language sql immutable set search_path=public as $$ select coalesce(sum(upper(r)-lower(r)),0)::integer from unnest(p_watched) r $$;

-- 4a. Server-only reads and writes used by the upload, webhook and playback routes.
create function public.service_hosted_video(p_version_id uuid default null,p_provider_asset_id text default null) returns jsonb
language sql stable security definer set search_path=public,private as $$
 select jsonb_build_object('videoId',h.id,'versionId',h.version_id,'status',h.status,'seconds',h.included_seconds+h.bought_seconds,
 'uploadId',h.provider_upload_id,'assetId',h.provider_asset_id,'playbackId',h.provider_playback_id,'captionsStatus',h.captions_status,'readyAt',h.ready_at,'expiresAt',h.expires_at)
 from private.hosted_videos h where (p_version_id is not null and h.version_id=p_version_id) or (p_version_id is null and h.provider_asset_id=p_provider_asset_id) $$;
create function public.service_draft_video_captions(p_video_id uuid,p_vtt text) returns void
language sql security definer set search_path=public,private as $$
 -- Never overwrites captions a person has checked, however often it is repeated.
 update private.hosted_videos set captions_vtt=nullif(p_vtt,''),captions_status=case when nullif(p_vtt,'') is null then 'none' else 'draft' end
 where id=p_video_id and status='ready' and captions_status='pending' $$;

-- 4b. Editors.
create function public.admin_video_statuses(p_version_ids uuid[],p_organization_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path=public,private as $$
begin
 if not private.media_can_edit(p_organization_id) then raise exception 'Media editor access required.' using errcode='42501'; end if;
 if cardinality(p_version_ids)>50 then raise exception 'Too many videos requested.' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('versionId',h.version_id,'status',h.status,'failureReason',h.failure_reason,
 'seconds',h.included_seconds+h.bought_seconds,'captionsStatus',h.captions_status,'owned',h.organization_id is not distinct from p_organization_id))
 from private.hosted_videos h where h.version_id=any(p_version_ids) and (h.organization_id is not distinct from p_organization_id or private.media_permitted(h.version_id,p_organization_id))),'[]');
end $$;
create function public.admin_save_video_captions(p_version_id uuid,p_vtt text,p_organization_id uuid default null) returns void
language plpgsql security definer set search_path=public,private as $$
begin
 if not private.media_can_edit(p_organization_id) then raise exception 'Media editor access required.' using errcode='42501'; end if;
 if p_vtt is null or p_vtt not like 'WEBVTT%' or octet_length(p_vtt)>1000000 then raise exception 'These captions could not be read.' using errcode='22023'; end if;
 update private.hosted_videos set captions_vtt=p_vtt,captions_status='checked',captions_checked_by=auth.uid(),captions_checked_at=now()
 where version_id=p_version_id and organization_id is not distinct from p_organization_id and status='ready';
 if not found then raise exception 'Captions can only be changed by the workspace that owns the video.' using errcode='42501'; end if;
end $$;
create function public.organization_video_rules(p_organization_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public,private as $$
declare r private.organization_video_rules;
begin
 if not private.media_can_edit(p_organization_id) then raise exception 'Media editor access required.' using errcode='42501'; end if;
 select * into r from private.organization_video_rules where organization_id=p_organization_id;
 return jsonb_build_object('requireWatching',coalesce(r.require_watching,false),'authorsCanChange',coalesce(r.authors_can_change,true));
end $$;
create function public.admin_update_organization_video_rules(p_organization_id uuid,p_require_watching boolean,p_authors_can_change boolean) returns jsonb
language plpgsql security definer set search_path=public,private as $$
begin
 if p_organization_id is null or not private.media_can_manage(p_organization_id) then raise exception 'Organisation admin access required.' using errcode='42501'; end if;
 insert into private.organization_video_rules(organization_id,require_watching,authors_can_change,updated_by) values(p_organization_id,p_require_watching,p_authors_can_change,auth.uid())
 on conflict(organization_id) do update set require_watching=excluded.require_watching,authors_can_change=excluded.authors_can_change,updated_by=excluded.updated_by,updated_at=now();
 insert into public.audit_events(actor_user_id,event_type,entity_type,entity_id,metadata) values(auth.uid(),'organization_video_rules_updated','organization',p_organization_id::text,
 jsonb_build_object('requireWatching',p_require_watching,'authorsCanChange',p_authors_can_change));
 return public.organization_video_rules(p_organization_id);
end $$;

-- 4c. Learners. Captions follow exactly the access rules of the video itself.
create function public.media_video_captions(p_version_id uuid,p_organization_id uuid default null) returns text
language sql stable security definer set search_path=public,private as $$
 select h.captions_vtt from private.hosted_videos h where h.version_id=p_version_id and h.status='ready' and public.media_delivery(p_version_id,p_organization_id) is not null $$;
create function public.lesson_page_videos(p_lesson_id text,p_page_id text) returns jsonb
language plpgsql stable security definer set search_path=public,private as $$
begin
 if not public.current_user_can_read_published_lesson(p_lesson_id) then return '[]'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('versionId',p.version_id,'seconds',p.seconds,'required',p.required and auth.uid() is not null,'transcriptCounts',p.transcript_counts,'hasCaptions',p.has_captions,
 'watchedSeconds',coalesce(private.watched_seconds(w.watched),0),'resumeAt',coalesce(w.position_seconds,0),
 'finished',w.finished_at is not null or exists(select 1 from public.lesson_page_completions c where c.user_id=auth.uid() and c.lesson_id=p_lesson_id and c.page_id=p_page_id)))
 from private.page_videos(p_lesson_id,p_page_id) p left join private.video_watching w on w.user_id=auth.uid() and w.lesson_id=p_lesson_id and w.version_id=p.version_id),'[]');
end $$;
-- Watching is added up on the server. A report can add no more than could have
-- been played since the last one (up to double speed, plus a small allowance).
create function public.record_video_watching(p_lesson_id text,p_page_id text,p_version_id uuid,p_from integer,p_to integer) returns jsonb
language plpgsql security definer set search_path=public,private as $$
declare v record; w private.video_watching; until_second integer; total integer;
begin
 if auth.uid() is null then raise exception 'Authentication required.' using errcode='42501'; end if;
 if not public.current_user_can_read_published_lesson(p_lesson_id) then raise exception 'Video not found.' using errcode='P0002'; end if;
 select * into v from private.page_videos(p_lesson_id,p_page_id) where version_id=p_version_id;
 if not found then raise exception 'Video not found.' using errcode='P0002'; end if;
 if p_from is null or p_to is null or p_from<0 or p_to<=p_from then raise exception 'Invalid watching report.' using errcode='22023'; end if;
 insert into private.video_watching(user_id,lesson_id,version_id) values(auth.uid(),p_lesson_id,p_version_id) on conflict do nothing;
 select * into w from private.video_watching where user_id=auth.uid() and lesson_id=p_lesson_id and version_id=p_version_id for update;
 until_second:=least(p_to,v.seconds,p_from+10+ceil(extract(epoch from clock_timestamp()-w.last_report_at)*2)::integer);
 if until_second>p_from then w.watched:=w.watched+int4multirange(int4range(p_from,until_second)); end if;
 total:=private.watched_seconds(w.watched);
 update private.video_watching set watched=w.watched,position_seconds=least(p_to,v.seconds),last_report_at=clock_timestamp(),
 finished_at=case when finished_at is null and total>=0.9*v.seconds then now() else finished_at end,
 finished_by=case when finished_at is null and total>=0.9*v.seconds then 'watched' else finished_by end
 where user_id=auth.uid() and lesson_id=p_lesson_id and version_id=p_version_id returning * into w;
 return jsonb_build_object('watchedSeconds',total,'finished',w.finished_at is not null);
end $$;
create function public.finish_video_without_watching(p_lesson_id text,p_page_id text,p_version_id uuid,p_method text) returns jsonb
language plpgsql security definer set search_path=public,private as $$
declare v record;
begin
 if auth.uid() is null then raise exception 'Authentication required.' using errcode='42501'; end if;
 if not public.current_user_can_read_published_lesson(p_lesson_id) then raise exception 'Video not found.' using errcode='P0002'; end if;
 select * into v from private.page_videos(p_lesson_id,p_page_id) where version_id=p_version_id;
 if not found then raise exception 'Video not found.' using errcode='P0002'; end if;
 if p_method not in ('transcript','problem') or (p_method='transcript' and not v.transcript_counts) then raise exception 'This video needs to be watched.' using errcode='23514'; end if;
 insert into private.video_watching(user_id,lesson_id,version_id,finished_at,finished_by) values(auth.uid(),p_lesson_id,p_version_id,now(),p_method)
 on conflict(user_id,lesson_id,version_id) do update set finished_at=coalesce(video_watching.finished_at,excluded.finished_at),finished_by=coalesce(video_watching.finished_by,excluded.finished_by);
 return jsonb_build_object('finished',true);
end $$;

-- 5. Existing boundaries learn about hosted video. Only the marked rules are new.
CREATE OR REPLACE FUNCTION private.media_sync(p_container text, p_course text, p_lesson text, p_value jsonb, p_publication boolean DEFAULT false, p_backfill boolean DEFAULT false)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare r record; org uuid; owner_org uuid; revoked timestamptz; permitted boolean; retained boolean; restoring boolean;
begin
 select organization_id into org from public.courses where id=p_course;
 restoring:=exists(select 1 from private.media_restore_context where transaction_id=txid_current() and lesson_id=p_lesson);
 -- Serialize grants/withdrawal and saved uses with the same version-row locks.
 perform 1 from private.media_versions v where id in (select version_id from private.media_references(p_value)) order by id for update;
 for r in select * from private.media_references(p_value) loop
 select a.organization_id,v.revoked_at into owner_org,revoked from private.media_versions v join private.media_assets a on a.id=v.asset_id where v.id=r.version_id;
 if not found then raise exception 'Media version does not exist.' using errcode='23514'; end if;
 if owner_org is not null and owner_org is distinct from org then raise exception 'Organisation media cannot be used outside its owner.' using errcode='42501'; end if;
 if p_publication then
 retained:=exists(select 1 from private.media_placements where container_key=p_container and slot=r.slot and version_id=r.version_id and course_id=p_course and lesson_id is not distinct from p_lesson and in_draft);
 if not p_backfill and (not retained or revoked is not null) then raise exception 'Publication requires saved, non-revoked media placements.' using errcode='23514'; end if;
 if not p_backfill then perform private.video_require_ready(r.version_id); end if;
 else
 retained:=exists(select 1 from private.media_placements where container_key=p_container and slot=r.slot and version_id=r.version_id and course_id=p_course and lesson_id is not distinct from p_lesson and organization_id is not distinct from org and (in_draft or (restoring and in_publication)));
 permitted:=private.media_permitted(r.version_id,org) or private.video_failed_upload(r.version_id,org);
 if not p_backfill and not retained and not permitted then raise exception 'Media permission has changed. Choose a permitted replacement.' using errcode='42501'; end if;
 end if;
 insert into private.media_placements(container_key,slot,version_id,course_id,lesson_id,organization_id,in_draft,in_publication)
 values(p_container,r.slot,r.version_id,p_course,p_lesson,org,not p_publication,p_publication)
 on conflict(container_key,slot,version_id) do update set
 in_draft=case when p_publication then media_placements.in_draft else true end,
 in_publication=case when p_publication then true else media_placements.in_publication end;
 end loop;
 if not p_publication then
 update private.media_placements p set in_draft=false where container_key=p_container and not exists(select 1 from private.media_references(p_value) ref where ref.slot=p.slot and ref.version_id=p.version_id);
 delete from private.media_placements where container_key=p_container and not in_draft and not in_publication;
 end if;
end $function$;

CREATE OR REPLACE FUNCTION public.admin_media_library(p_organization_id uuid DEFAULT NULL::uuid, p_source text DEFAULT 'organization'::text, p_search text DEFAULT ''::text, p_type text DEFAULT 'image'::text, p_offset integer DEFAULT 0, p_manage boolean DEFAULT false, p_course_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare result jsonb;
begin
 if not private.media_can_edit(p_organization_id) then raise exception 'Media editor access required.' using errcode='42501'; end if;
 if p_source not in ('organization','platform','generated','unused') or p_offset < 0 or p_offset > 100000 then raise exception 'Invalid library request.' using errcode='22023'; end if;
 if p_manage and not private.media_can_manage(p_organization_id) then raise exception 'Media manager access required.' using errcode='42501'; end if;
 if p_course_id is not null and not exists(select 1 from public.courses c where c.id=p_course_id and c.organization_id is not distinct from p_organization_id and public.current_user_can_edit_course(c.id)) then raise exception 'Invalid media course filter.' using errcode='42501'; end if;
 select coalesce(jsonb_agg(row),'[]') into result from (
 select v.id, a.id as asset_id,a.title,a.media_type as asset_type,v.alt_text,
 '/api/media/'||v.id as url, a.organization_id, v.rights_profile,v.rights_evidence,v.audience,v.withdrawn,v.revoked_at,
 (select coalesce(jsonb_agg(g.organization_id),'[]') from private.media_org_permissions g where g.version_id=v.id) as permitted_organizations,
 (select count(*) from private.media_placements p where p.version_id=v.id) as usage_count,
 (select coalesce(jsonb_agg(impact),'[]') from (
 select coalesce(o.name,'Platform Catalog') as organization,count(distinct mp.course_id) as courses,count(*) as placements
 from private.media_placements mp left join public.organizations o on o.id=mp.organization_id
 where mp.version_id=v.id group by o.name) impact) as impact,
 v.created_at, hv.id is not null as hosted, hv.status as video_status, hv.included_seconds+hv.bought_seconds as seconds
 from private.media_versions v join private.media_assets a on a.id=v.asset_id left join private.hosted_videos hv on hv.version_id=v.id
 where (p_source not in ('generated','unused') or v.authoring_result_id is not null)
 and (p_source<>'unused' or not exists(select 1 from private.media_placements mp where mp.version_id=v.id))
 and (p_course_id is null or exists(select 1 from private.media_placements mp where mp.version_id=v.id and mp.course_id=p_course_id))
 and (p_type='' or a.media_type=p_type) and a.title ilike '%'||left(p_search,120)||'%'
 and (case when p_source='platform' then a.organization_id is null else a.organization_id is not distinct from p_organization_id end)
 and (case when p_manage then a.organization_id is not distinct from p_organization_id else private.media_permitted(v.id,p_organization_id) and coalesce(hv.status='ready',true) end)
 order by v.created_at desc,v.id limit 31 offset p_offset
 ) row;
 -- Sharing evidence/audience details are management metadata, never stock consumer metadata.
 if not p_manage then select coalesce(jsonb_agg(e - 'impact' - 'rights_evidence' - 'permitted_organizations' - 'usage_count'),'[]') into result from jsonb_array_elements(result) e; end if;
 return jsonb_build_object('assets',result,'canManage',private.media_can_manage(p_organization_id));
end $function$;

CREATE OR REPLACE FUNCTION public.complete_lesson_page(p_lesson_id text, p_page_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_now timestamptz := now();
  v_page_exists boolean := false;
  v_completed_pages text[] := '{}';
  v_total_pages integer := 0;
  v_completed_count integer := 0;
  v_is_lesson_complete boolean := false;
  v_existing_quiz_score integer;
  v_started_at timestamptz;
  v_completed_at timestamptz;
begin
  if v_user_id is null then
    raise exception 'Authentication required.' using errcode = '42501';
  end if;

  if nullif(trim(coalesce(p_lesson_id, '')), '') is null then
    raise exception 'lessonId is required.' using errcode = '22023';
  end if;

  if nullif(trim(coalesce(p_page_id, '')), '') is null then
    raise exception 'pageId is required.' using errcode = '22023';
  end if;

  select exists (
    select 1
    from private.published_lesson_pages lp
    join public.lessons l
      on l.id = lp.lesson_id
    join public.courses c
      on c.id = l.course_id
    where lp.id = p_page_id
      and lp.lesson_id = p_lesson_id
      and l.status = 'published'
      and c.status = 'published'
      and public.current_user_can_read_published_lesson(l.id)
  )
    into v_page_exists;

  if not v_page_exists then
    raise exception 'Page not found for lesson.' using errcode = 'P0002';
  end if;

  -- Anyone who already finished this page stays finished.
  if not exists (
    select 1 from public.lesson_page_completions c
    where c.user_id = v_user_id and c.lesson_id = p_lesson_id and c.page_id = p_page_id
  ) and private.video_watching_left(v_user_id, p_lesson_id, p_page_id) then
    raise exception 'Watch the video to finish this page.' using errcode = '23514', detail = 'video_not_watched';
  end if;

  insert into public.lesson_page_completions (
    user_id,
    lesson_id,
    page_id,
    completed_at
  )
  values (
    v_user_id,
    p_lesson_id,
    p_page_id,
    v_now
  )
  on conflict (user_id, lesson_id, page_id) do nothing;

  insert into public.lesson_progress (
    user_id,
    lesson_id,
    completed_pages,
    completed_modules,
    quiz_score,
    started_at,
    completed_at,
    updated_at
  )
  values (
    v_user_id,
    p_lesson_id,
    '{}',
    '{}',
    null,
    v_now,
    null,
    v_now
  )
  on conflict (user_id, lesson_id) do nothing;

  select quiz_score, started_at, completed_at
    into v_existing_quiz_score, v_started_at, v_completed_at
  from public.lesson_progress
  where user_id = v_user_id
    and lesson_id = p_lesson_id
  for update;

  select coalesce(array_agg(lp.id order by lp.page_number), '{}')::text[]
    into v_completed_pages
  from private.published_lesson_pages lp
  join public.lesson_page_completions lpc
    on lpc.page_id = lp.id
   and lpc.lesson_id = lp.lesson_id
   and lpc.user_id = v_user_id
  where lp.lesson_id = p_lesson_id;

  select count(*)::integer
    into v_total_pages
  from private.published_lesson_pages
  where lesson_id = p_lesson_id;

  v_completed_count := coalesce(array_length(v_completed_pages, 1), 0);
  v_is_lesson_complete := v_total_pages > 0 and v_completed_count >= v_total_pages;

  update public.lesson_progress
  set completed_pages = v_completed_pages,
      completed_modules = v_completed_pages,
      quiz_score = v_existing_quiz_score,
      started_at = coalesce(v_started_at, v_now),
      completed_at = case
        when v_is_lesson_complete then coalesce(v_completed_at, v_now)
        else null
      end,
      updated_at = v_now
  where user_id = v_user_id
    and lesson_id = p_lesson_id;

  return jsonb_build_object(
    'lessonId', p_lesson_id,
    'pageId', p_page_id,
    'completedPages', v_completed_pages,
    'completedPageCount', v_completed_count,
    'totalPageCount', v_total_pages,
    'lessonCompleted', v_is_lesson_complete
  );
end;
$function$;

-- 6. Grants. Helpers stay closed.
do $$ declare f regprocedure; kind text; begin
 for f,kind in select p.oid::regprocedure,x.kind from (values
 ('private','video_require_ready',''),('private','video_failed_upload',''),('private','page_videos',''),('private','video_watching_left',''),('private','watched_seconds',''),
 ('public','service_hosted_video','service_role'),('public','service_draft_video_captions','service_role'),
 ('public','admin_video_statuses','authenticated'),('public','admin_save_video_captions','authenticated'),('public','organization_video_rules','authenticated'),('public','admin_update_organization_video_rules','authenticated'),
 ('public','record_video_watching','authenticated'),('public','finish_video_without_watching','authenticated'),
 ('public','media_video_captions','anon,authenticated'),('public','lesson_page_videos','anon,authenticated')) x(schema,name,kind)
 join pg_namespace n on n.nspname=x.schema join pg_proc p on p.pronamespace=n.oid and p.proname=x.name loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
 if kind<>'' then execute format('grant execute on function %s to %s',f,kind); end if;
 end loop;
end $$;
insert into private.rpc_security_classifications(function_schema,function_name,identity_arguments,classification,intended_callers,authorization_rule,execute_roles)
select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),c.class,c.callers,c.rule,c.roles
from (values
 ('service_hosted_video','SERVICE_ROLE_ONLY','Video playback, upload and webhook routes','Called only after media_delivery or an editor check has allowed the request.',array['service_role']),
 ('service_draft_video_captions','SERVICE_ROLE_ONLY','Video webhook and status route','Pending captions only; never replaces checked captions.',array['service_role']),
 ('admin_video_statuses','ADMIN_AUTHENTICATED','Content editors','Requires media edit access; own or permitted videos only; at most 50.',array['authenticated']),
 ('admin_save_video_captions','ADMIN_AUTHENTICATED','Content editors','Requires media edit access in the workspace that owns the video.',array['authenticated']),
 ('organization_video_rules','ADMIN_AUTHENTICATED','Content editors','Requires media edit access.',array['authenticated']),
 ('admin_update_organization_video_rules','ADMIN_AUTHENTICATED','Organisation owners and admins','Requires media management access; audited.',array['authenticated']),
 ('record_video_watching','PUBLIC_AUTHENTICATED_SELF','Learners','Own progress only, on a published lesson the caller can read; elapsed time limits each report.',array['authenticated']),
 ('finish_video_without_watching','PUBLIC_AUTHENTICATED_SELF','Learners','Own progress only, on a published lesson the caller can read; transcript only where the author allows it.',array['authenticated']),
 ('media_video_captions','PUBLIC_ANON_READ','Media captions route','Same decision as media_delivery.',array['anon','authenticated']),
 ('lesson_page_videos','PUBLIC_ANON_READ','Lesson page','Published lessons the caller can read; own progress only.',array['anon','authenticated'])
) c(name,class,callers,rule,roles) join pg_proc p on p.proname=c.name join pg_namespace n on n.oid=p.pronamespace and n.nspname='public';
notify pgrst,'reload schema';
commit;
