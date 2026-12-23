begin;
-- Hosted video hours. One customer-facing limit: minutes of stored video,
-- included with a plan or bought. Only adding video is limited here; playback
-- and reuse never are. Tables stay private; every write uses an RPC below.

-- 1. Plans carry included minutes, so overrides and grants work as they do for
-- every other limit.
CREATE OR REPLACE FUNCTION private.organization_entitlements_are_valid(p_entitlements jsonb, p_require_all boolean DEFAULT true)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'private'
AS $function$
declare
  v_required_keys text[] := array[
    'max_courses',
    'max_total_lessons',
    'allowed_lesson_block_types',
    'max_storage_bytes',
    'ai_authoring_enabled',
    'max_active_missions',
    'allowed_mission_types',
    'allowed_mission_reward_modes',
    'max_xp_accounts',
    'max_active_rewards',
    'allowed_reward_fulfillment_types',
    'max_open_reward_claims',
    'max_fulfilled_reward_claims_per_month',
    'assessment_capability',
    'reporting_level'
  ];
  v_optional_keys text[] := array[
    'ai_monthly_allocation',
    'ai_temporary_allocation',
    'ai_top_up_allocation',
    'ai_warning_threshold',
    'ai_hard_limit',
    'ai_user_rate_limit_per_day',
    'ai_organization_concurrency_limit',
    'allowed_ai_operation_types',
    'allowed_ai_roles',
    'daily_quiz_xp_limit',
    'admin_manual_grant_daily_limit',
    'video_included_minutes'
  ];
  v_key text;
begin
  if p_entitlements is null or jsonb_typeof(p_entitlements) <> 'object' then
    return false;
  end if;

  if p_require_all then
    foreach v_key in array v_required_keys loop
      if not p_entitlements ? v_key then
        return false;
      end if;
    end loop;
  end if;

  for v_key in select jsonb_object_keys(p_entitlements) loop
    if v_key <> all(v_required_keys) and v_key <> all(v_optional_keys) then
      return false;
    end if;

    if v_key in (
      'max_courses',
      'max_total_lessons',
      'max_storage_bytes',
      'max_active_missions',
      'max_xp_accounts',
      'max_active_rewards',
      'max_open_reward_claims',
      'max_fulfilled_reward_claims_per_month',
      'ai_monthly_allocation',
      'ai_temporary_allocation',
      'ai_top_up_allocation',
      'ai_warning_threshold',
      'ai_hard_limit',
      'ai_user_rate_limit_per_day',
      'ai_organization_concurrency_limit'
    ) then
      if jsonb_typeof(p_entitlements -> v_key) <> 'number'
         or (p_entitlements ->> v_key)::numeric < 0 then
        return false;
      end if;
    elsif v_key in ('daily_quiz_xp_limit', 'admin_manual_grant_daily_limit', 'video_included_minutes') then
      if jsonb_typeof(p_entitlements -> v_key) <> 'number'
         or (p_entitlements ->> v_key)::numeric < 0
         or trunc((p_entitlements ->> v_key)::numeric) <> (p_entitlements ->> v_key)::numeric
         or (p_entitlements ->> v_key)::numeric > 2147483647 then
        return false;
      end if;
    elsif v_key = 'ai_authoring_enabled' then
      if jsonb_typeof(p_entitlements -> v_key) <> 'boolean' then
        return false;
      end if;
    elsif v_key in (
      'allowed_lesson_block_types',
      'allowed_mission_types',
      'allowed_mission_reward_modes',
      'allowed_reward_fulfillment_types',
      'allowed_ai_operation_types',
      'allowed_ai_roles'
    ) then
      if jsonb_typeof(p_entitlements -> v_key) <> 'array' then
        return false;
      end if;
    elsif v_key in ('assessment_capability', 'reporting_level') then
      if jsonb_typeof(p_entitlements -> v_key) <> 'string'
         or length(trim(p_entitlements ->> v_key)) = 0 then
        return false;
      end if;
    end if;
  end loop;

  return true;
exception when others then
  return false;
end;
$function$;

CREATE OR REPLACE FUNCTION private.merge_organization_entitlement_delta(p_current jsonb, p_delta jsonb, p_additive boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
declare
  v_result jsonb := coalesce(p_current, '{}'::jsonb);
  v_delta jsonb := coalesce(p_delta, '{}'::jsonb);
  v_numeric_additive_keys text[] := array[
    'max_courses',
    'max_total_lessons',
    'max_storage_bytes',
    'max_active_missions',
    'max_xp_accounts',
    'max_active_rewards',
    'max_open_reward_claims',
    'max_fulfilled_reward_claims_per_month',
    'ai_monthly_allocation',
    'ai_temporary_allocation',
    'ai_top_up_allocation',
    'video_included_minutes'
  ];
  v_key text;
  v_value jsonb;
  v_sum numeric;
begin
  if jsonb_typeof(v_result) <> 'object' or jsonb_typeof(v_delta) <> 'object' then
    return v_result;
  end if;

  for v_key, v_value in select key, value from jsonb_each(v_delta) loop
    if p_additive
       and v_key = any(v_numeric_additive_keys)
       and jsonb_typeof(v_value) = 'number' then
      v_sum := private.organization_entitlement_number(v_result, v_key) + (v_value #>> '{}')::numeric;
      v_result := jsonb_set(v_result, array[v_key], to_jsonb(v_sum), true);
    else
      v_result := jsonb_set(v_result, array[v_key], v_value, true);
    end if;
  end loop;

  return v_result;
end;
$function$;

update public.organization_plans set entitlements=entitlements||jsonb_build_object('video_included_minutes',
 case key when 'team' then 300 when 'professional' then 1500 when 'enterprise' then 6000 else 0 end)
where key in ('starter','team','professional','enterprise');

-- 2. Storage.
create table private.video_settings (
 singleton boolean primary key default true check(singleton),
 pack_minutes integer not null default 300 check(pack_minutes between 1 and 60000),
 pack_price_ngn_kobo bigint not null default 700000 check(pack_price_ngn_kobo >= 0),
 pack_price_usd_cents bigint not null default 500 check(pack_price_usd_cents >= 0),
 yearly_enabled boolean not null default true,
 max_video_seconds integer not null default 3600 check(max_video_seconds between 1 and 43200),
 max_video_bytes bigint not null default 4294967296 check(max_video_bytes > 0),
 -- Unset means no spending has been approved, so included uploads stay paused.
 monthly_budget_cents bigint check(monthly_budget_cents >= 0),
 storage_microusd_per_minute integer not null default 3000 check(storage_microusd_per_minute >= 0),
 delivery_microusd_per_minute integer not null default 1000 check(delivery_microusd_per_minute >= 0),
 free_delivery_minutes bigint not null default 100000 check(free_delivery_minutes >= 0),
 updated_at timestamptz not null default now()
);
insert into private.video_settings default values;

create table private.video_delivery_months (
 month date primary key check(month=date_trunc('month',month)::date),
 minutes bigint not null check(minutes >= 0),
 updated_at timestamptz not null default now()
);

create table private.video_hour_purchases (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null references public.organizations(id) on delete cascade,
 minutes integer not null check(minutes between 1 and 60000),
 reference text not null check(length(trim(reference)) between 1 and 200),
 starts_at timestamptz not null default now(),
 paid_through timestamptz not null,
 cancelled_at timestamptz,
 created_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 check(paid_through > starts_at),
 unique(organization_id,reference)
);

-- A hosted video is an ordinary library version whose file is at the provider.
create table private.hosted_videos (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid references public.organizations(id) on delete cascade,
 version_id uuid unique references private.media_versions(id) on delete set null,
 status text not null default 'waiting' check(status in ('waiting','ready','failed')),
 -- Which allowance the seconds come from. Reserved length until ready.
 included_seconds integer not null check(included_seconds >= 0),
 bought_seconds integer not null check(bought_seconds >= 0),
 provider_upload_id text unique,
 provider_asset_id text unique,
 provider_playback_id text,
 failure_reason text,
 expires_at timestamptz not null default now()+interval '24 hours',
 created_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 ready_at timestamptz,
 check(status<>'ready' or (provider_asset_id is not null and provider_playback_id is not null and ready_at is not null))
);
create index hosted_videos_organization_idx on private.hosted_videos(organization_id,created_at);
do $$ declare t text; begin
 foreach t in array array['video_settings','video_delivery_months','video_hour_purchases','hosted_videos'] loop
 execute format('alter table private.%I enable row level security',t);
 execute format('revoke all on private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $$;

-- 3. Bought hours unlock video blocks on any plan. This outlives the paid
-- period, so existing lessons can still be saved after a payment stops.
alter function private.resolve_organization_entitlements_unchecked(uuid) rename to resolve_organization_plan_entitlements;
create function private.resolve_organization_entitlements_unchecked(p_organization_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,private as $$
declare result jsonb:=private.resolve_organization_plan_entitlements(p_organization_id); types jsonb;
begin
 types:=coalesce(result->'allowed_lesson_block_types','[]');
 if not types ? 'video' and exists(select 1 from private.video_hour_purchases where organization_id=p_organization_id and cancelled_at is null) then
 result:=jsonb_set(result,'{allowed_lesson_block_types}',types||'["video"]');
 end if;
 return result;
end $$;
revoke all on function private.resolve_organization_entitlements_unchecked(uuid) from public,anon,authenticated,service_role;

-- 4. Accounting. Deleted videos lose their version, which returns their time.
-- Abandoned uploads stop counting when their reservation expires.
create function private.video_counts(p_video private.hosted_videos) returns boolean
language sql stable set search_path=public,private as $$
 select p_video.version_id is not null and (p_video.status='ready' or (p_video.status='waiting' and p_video.expires_at>now()));
$$;

create function private.video_allowance(p_organization_id uuid,p_except uuid default null)
returns table(included bigint,bought bigint,used_included bigint,used_bought bigint)
language sql stable security definer set search_path=public,private as $$
 select private.organization_entitlement_integer_unchecked(p_organization_id,'video_included_minutes')*60,
 (select coalesce(sum(minutes),0)::bigint*60 from private.video_hour_purchases where organization_id=p_organization_id and cancelled_at is null and starts_at<=now() and paid_through>now()),
 coalesce(sum(v.included_seconds),0)::bigint, coalesce(sum(v.bought_seconds),0)::bigint
 from private.hosted_videos v where v.organization_id=p_organization_id and v.id is distinct from p_except and private.video_counts(v);
$$;

-- A full month of storage for everything held now, plus reported viewing.
create function private.video_month_cost_cents() returns bigint
language sql stable security definer set search_path=public,private as $$
 select ceil((
 (select coalesce(sum(v.included_seconds+v.bought_seconds),0) from private.hosted_videos v where private.video_counts(v))/60.0*s.storage_microusd_per_minute
 + greatest(0,coalesce((select minutes from private.video_delivery_months where month=date_trunc('month',now())::date),0)-s.free_delivery_minutes)*s.delivery_microusd_per_minute
 )/10000.0)::bigint from private.video_settings s;
$$;
create function private.video_budget_reached() returns boolean
language sql stable security definer set search_path=public,private as $$
 select monthly_budget_cents is null or private.video_month_cost_cents()>=monthly_budget_cents from private.video_settings;
$$;

-- Seconds a workspace can add now. Included time is used first; a reached
-- budget withholds included time only. Null for the platform's own workspace.
create function private.video_seconds_left(p_organization_id uuid,p_budget_reached boolean,p_except uuid default null)
returns table(included_left bigint,total_left bigint)
language sql stable security definer set search_path=public,private as $$
 select i, least(i+greatest(0,a.bought-a.used_bought),greatest(0,a.included+a.bought-a.used_included-a.used_bought))
 from private.video_allowance(p_organization_id,p_except) a,
 lateral (select case when p_budget_reached then 0 else greatest(0,a.included-a.used_included) end i) x;
$$;

create function private.video_lock_workspace(p_organization_id uuid) returns void
language plpgsql security definer set search_path=public,private as $$
begin
 if p_organization_id is null then perform pg_advisory_xact_lock(hashtextextended('hosted_video_platform',0)); return; end if;
 perform 1 from public.organizations where id=p_organization_id for update;
 if not found then raise exception 'Organisation not found.' using errcode='23503'; end if;
end $$;

-- 5. Upload lifecycle. Service-only: the server authorises the caller first,
-- as service_register_media callers do.
create function public.service_reserve_video_upload(p_organization_id uuid,p_actor_id uuid,p_title text,p_seconds integer,p_bytes bigint,p_rights_evidence text,p_alt_text text default '')
returns jsonb language plpgsql security definer set search_path=public,private as $$
declare s private.video_settings; space record; reached boolean; asset uuid; version uuid; video uuid:=gen_random_uuid(); from_included integer;
begin
 select * into s from private.video_settings;
 if p_seconds is null or p_seconds<=0 or p_bytes is null or p_bytes<=0 or nullif(trim(p_title),'') is null or nullif(trim(p_rights_evidence),'') is null then raise exception 'Invalid video upload.' using errcode='22023'; end if;
 if p_seconds>s.max_video_seconds or p_bytes>s.max_video_bytes then raise exception 'This video is too long or too large.' using errcode='23514',detail='video_too_large'; end if;
 perform private.video_lock_workspace(p_organization_id);
 if (select count(*) from private.hosted_videos v where v.organization_id is not distinct from p_organization_id and v.status='waiting' and private.video_counts(v))>=20 then
 raise exception 'Too many videos are still uploading. Wait for some to finish.' using errcode='23514',detail='too_many_uploads'; end if;
 reached:=private.video_budget_reached();
 if p_organization_id is null then
 if reached then raise exception 'New videos are paused for now.' using errcode='23514',detail='uploads_paused'; end if;
 from_included:=p_seconds;
 else
 select * into space from private.video_seconds_left(p_organization_id,reached);
 if p_seconds>space.total_left then
 if reached and p_seconds<=(select total_left from private.video_seconds_left(p_organization_id,false)) then raise exception 'New videos are paused for now.' using errcode='23514',detail='uploads_paused'; end if;
 raise exception 'There is not enough video space for this video.' using errcode='23514',detail='no_video_space'; end if;
 from_included:=least(p_seconds,space.included_left);
 end if;
 insert into private.media_assets(organization_id,title,media_type) values(p_organization_id,left(trim(p_title),180),'video') returning id into asset;
 -- Zero bytes: hosted video uses hours, never the image storage allowance.
 insert into private.media_versions(asset_id,bucket,storage_path,byte_size,mime_type,alt_text,rights_profile,rights_evidence)
 values(asset,'hosted-video',video::text,0,'video/mp4',left(coalesce(p_alt_text,''),240),'project_reuse',left(p_rights_evidence,2000)) returning id into version;
 insert into private.hosted_videos(id,organization_id,version_id,included_seconds,bought_seconds,created_by) values(video,p_organization_id,version,from_included,p_seconds-from_included,p_actor_id);
 return jsonb_build_object('videoId',video,'versionId',version,'url','/api/media/'||version);
end $$;

create function public.service_attach_video_upload(p_video_id uuid,p_provider_upload_id text)
returns void language plpgsql security definer set search_path=public,private as $$
begin
 if nullif(trim(p_provider_upload_id),'') is null then raise exception 'Upload reference required.' using errcode='22023'; end if;
 update private.hosted_videos set provider_upload_id=p_provider_upload_id where id=p_video_id and status='waiting' and (provider_upload_id is null or provider_upload_id=p_provider_upload_id);
 if not found then raise exception 'Video upload is unavailable.' using errcode='23514'; end if;
end $$;

create function public.service_fail_video_upload(p_video_id uuid,p_reason text)
returns void language plpgsql security definer set search_path=public,private as $$
declare version uuid;
begin
 update private.hosted_videos set status='failed',failure_reason=left(p_reason,300) where id=p_video_id and status='waiting' returning version_id into version;
 update private.media_versions set withdrawn=true where id=version;
end $$;

-- Checks the real length. "deleteRemote" tells the server to remove a file the
-- workspace may not keep. Safe to repeat for the same provider asset.
create function public.service_finish_video_upload(p_provider_upload_id text,p_provider_asset_id text,p_provider_playback_id text,p_duration_seconds numeric)
returns jsonb language plpgsql security definer set search_path=public,private as $$
declare v private.hosted_videos; s private.video_settings; secs integer; space record; fits boolean; from_included integer;
begin
 if nullif(p_provider_asset_id,'') is null or nullif(p_provider_playback_id,'') is null or p_duration_seconds is null or p_duration_seconds<=0 or p_duration_seconds>1000000 then raise exception 'Invalid finished video.' using errcode='22023'; end if;
 select * into v from private.hosted_videos where provider_upload_id=p_provider_upload_id;
 if not found then raise exception 'Unknown video upload.' using errcode='P0002'; end if;
 perform private.video_lock_workspace(v.organization_id);
 select * into v from private.hosted_videos where id=v.id for update;
 if v.status='ready' then return jsonb_build_object('videoId',v.id,'status','ready','deleteRemote',v.version_id is null or v.provider_asset_id<>p_provider_asset_id); end if;
 if v.status='failed' then return jsonb_build_object('videoId',v.id,'status','failed','deleteRemote',true); end if;
 select * into s from private.video_settings;
 secs:=ceil(p_duration_seconds)::integer;
 if v.version_id is null then fits:=false;
 -- Encoders can report a length slightly over what the browser measured.
 elsif secs>s.max_video_seconds+5 then fits:=false;
 elsif v.organization_id is null then fits:=true; from_included:=secs;
 elsif private.video_counts(v) and secs<=v.included_seconds+v.bought_seconds then fits:=true; from_included:=least(secs,v.included_seconds);
 else
 -- The upload was accepted before any budget pause, so only space applies.
 select * into space from private.video_seconds_left(v.organization_id,false,v.id);
 fits:=secs<=space.total_left or (private.video_counts(v) and secs<=v.included_seconds+v.bought_seconds+5);
 from_included:=case when secs<=space.total_left then least(secs,space.included_left) else least(secs,v.included_seconds) end;
 end if;
 if not fits then
 perform public.service_fail_video_upload(v.id,case when v.version_id is null then 'deleted' else 'over_limit' end);
 return jsonb_build_object('videoId',v.id,'status','failed','deleteRemote',true);
 end if;
 update private.hosted_videos set status='ready',provider_asset_id=p_provider_asset_id,provider_playback_id=p_provider_playback_id,
 included_seconds=from_included,bought_seconds=secs-from_included,ready_at=now() where id=v.id;
 return jsonb_build_object('videoId',v.id,'status','ready','deleteRemote',false);
end $$;

create function public.service_record_video_delivery(p_month date,p_minutes bigint)
returns void language sql security definer set search_path=public,private as $$
 insert into private.video_delivery_months(month,minutes) values(p_month,p_minutes)
 on conflict(month) do update set minutes=greatest(video_delivery_months.minutes,excluded.minutes),updated_at=now();
$$;

-- 6. What authors and organisation admins see.
create function public.organization_video_space(p_organization_id uuid)
returns jsonb language plpgsql stable security definer set search_path=public,private as $$
declare a record; space record; s private.video_settings; reached boolean;
begin
 if p_organization_id is null or not private.media_can_edit(p_organization_id) then raise exception 'Media editor access required.' using errcode='42501'; end if;
 select * into s from private.video_settings;
 reached:=private.video_budget_reached();
 select * into a from private.video_allowance(p_organization_id);
 select * into space from private.video_seconds_left(p_organization_id,reached);
 return jsonb_build_object('totalSeconds',a.included+a.bought,'usedSeconds',a.used_included+a.used_bought,'leftSeconds',space.total_left,
 'includedSeconds',a.included,'boughtSeconds',a.bought,'uploadsPaused',reached and space.total_left=0 and (select total_left from private.video_seconds_left(p_organization_id,false))>0,
 'maxVideoSeconds',s.max_video_seconds,'maxVideoBytes',s.max_video_bytes,
 'pack',jsonb_build_object('minutes',s.pack_minutes,'priceNgnKobo',s.pack_price_ngn_kobo,'priceUsdCents',s.pack_price_usd_cents,'yearly',s.yearly_enabled));
end $$;

-- 7. Platform administration.
create function public.admin_add_video_hours(p_organization_id uuid,p_minutes integer,p_paid_through timestamptz,p_reference text)
returns uuid language plpgsql security definer set search_path=public,private as $$
declare p private.video_hour_purchases;
begin
 if auth.uid() is null or not public.current_user_is_admin() then raise exception 'Platform admin access required.' using errcode='42501'; end if;
 if p_organization_id is null or p_minutes is null or p_minutes not between 1 and 60000 or nullif(trim(p_reference),'') is null or length(p_reference)>200
 or p_paid_through is null or p_paid_through<=now() or p_paid_through>now()+interval '400 days' then raise exception 'Enter the hours, a reference and an end date within 400 days.' using errcode='22023'; end if;
 -- The reference makes a repeated submission safe.
 insert into private.video_hour_purchases(organization_id,minutes,reference,paid_through,created_by) values(p_organization_id,p_minutes,trim(p_reference),p_paid_through,auth.uid())
 on conflict(organization_id,reference) do nothing returning * into p;
 if p.id is null then
 select * into p from private.video_hour_purchases where organization_id=p_organization_id and reference=trim(p_reference);
 if p.minutes<>p_minutes or p.paid_through<>p_paid_through or p.cancelled_at is not null then raise exception 'This reference has already been used.' using errcode='23505'; end if;
 return p.id;
 end if;
 insert into public.audit_events(actor_user_id,event_type,entity_type,entity_id,metadata) values(auth.uid(),'video_hours_added','organization',p_organization_id::text,jsonb_build_object('purchaseId',p.id,'minutes',p.minutes,'paidThrough',p.paid_through,'reference',p.reference));
 return p.id;
end $$;

create function public.admin_cancel_video_hours(p_purchase_id uuid,p_reason text)
returns void language plpgsql security definer set search_path=public,private as $$
declare org uuid;
begin
 if auth.uid() is null or not public.current_user_is_admin() then raise exception 'Platform admin access required.' using errcode='42501'; end if;
 if nullif(trim(p_reason),'') is null then raise exception 'A reason is required.' using errcode='22023'; end if;
 update private.video_hour_purchases set cancelled_at=now() where id=p_purchase_id and cancelled_at is null returning organization_id into org;
 if org is null then raise exception 'These hours are not active.' using errcode='23514'; end if;
 insert into public.audit_events(actor_user_id,event_type,entity_type,entity_id,metadata) values(auth.uid(),'video_hours_cancelled','organization',org::text,jsonb_build_object('purchaseId',p_purchase_id,'reason',left(trim(p_reason),500)));
end $$;

create function public.admin_video_settings() returns jsonb
language plpgsql stable security definer set search_path=public,private as $$
begin
 if auth.uid() is null or not public.current_user_is_admin() then raise exception 'Platform admin access required.' using errcode='42501'; end if;
 return (select to_jsonb(s)-'singleton'||jsonb_build_object('month_cost_cents',private.video_month_cost_cents(),'budget_reached',private.video_budget_reached(),
 'delivery_updated_at',(select updated_at from private.video_delivery_months where month=date_trunc('month',now())::date)) from private.video_settings s);
end $$;

-- Only the keys sent are changed; anything unknown is rejected.
create function public.admin_update_video_settings(p_settings jsonb) returns jsonb
language plpgsql security definer set search_path=public,private as $$
declare before jsonb; s private.video_settings;
begin
 if auth.uid() is null or not public.current_user_is_admin() then raise exception 'Platform admin access required.' using errcode='42501'; end if;
 if p_settings is null or jsonb_typeof(p_settings)<>'object' or p_settings='{}' or exists(select 1 from jsonb_object_keys(p_settings) k where k not in
 ('pack_minutes','pack_price_ngn_kobo','pack_price_usd_cents','yearly_enabled','max_video_seconds','max_video_bytes','monthly_budget_cents','storage_microusd_per_minute','delivery_microusd_per_minute','free_delivery_minutes')) then
 raise exception 'Unknown video setting.' using errcode='22023'; end if;
 select * into s from private.video_settings for update;
 before:=to_jsonb(s);
 s:=jsonb_populate_record(s,p_settings);
 update private.video_settings set pack_minutes=s.pack_minutes,pack_price_ngn_kobo=s.pack_price_ngn_kobo,pack_price_usd_cents=s.pack_price_usd_cents,yearly_enabled=s.yearly_enabled,
 max_video_seconds=s.max_video_seconds,max_video_bytes=s.max_video_bytes,monthly_budget_cents=s.monthly_budget_cents,storage_microusd_per_minute=s.storage_microusd_per_minute,
 delivery_microusd_per_minute=s.delivery_microusd_per_minute,free_delivery_minutes=s.free_delivery_minutes,updated_at=now() where singleton;
 insert into public.audit_events(actor_user_id,event_type,entity_type,entity_id,metadata) values(auth.uid(),'video_settings_updated','platform','video',jsonb_build_object('before',before,'changes',p_settings));
 return public.admin_video_settings();
end $$;

-- 8. Grants. Helpers stay closed.
do $$ declare f regprocedure; begin
 for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname,p.proname) in (
 ('private','video_counts'),('private','video_allowance'),('private','video_month_cost_cents'),('private','video_budget_reached'),('private','video_seconds_left'),('private','video_lock_workspace'),
 ('public','service_reserve_video_upload'),('public','service_attach_video_upload'),('public','service_fail_video_upload'),('public','service_finish_video_upload'),('public','service_record_video_delivery'),
 ('public','organization_video_space'),('public','admin_add_video_hours'),('public','admin_cancel_video_hours'),('public','admin_video_settings'),('public','admin_update_video_settings')) loop
 execute format('revoke all on function %s from public,anon,authenticated,service_role',f);
 if f::text like 'service\_%' or f::text like 'public.service\_%' then execute format('grant execute on function %s to service_role',f);
 elsif f::text not like 'private.%' then execute format('grant execute on function %s to authenticated',f); end if;
 end loop;
end $$;

insert into private.rpc_security_classifications(function_schema,function_name,identity_arguments,classification,intended_callers,authorization_rule,execute_roles)
select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),c.class,c.callers,c.rule,c.roles
from (values
 ('service_reserve_video_upload','SERVICE_ROLE_ONLY','Video upload server route','Server authorises the editor first; workspace lock, length, size, space and budget checks.',array['service_role']),
 ('service_attach_video_upload','SERVICE_ROLE_ONLY','Video upload server route','Waiting uploads only; the provider reference cannot be replaced.',array['service_role']),
 ('service_fail_video_upload','SERVICE_ROLE_ONLY','Video webhook and upload route','Waiting uploads only; returns reserved time.',array['service_role']),
 ('service_finish_video_upload','SERVICE_ROLE_ONLY','Video webhook','Rechecks real length against space under the workspace lock; repeat-safe.',array['service_role']),
 ('service_record_video_delivery','SERVICE_ROLE_ONLY','Video usage job','Monthly platform viewing total; never decreases.',array['service_role']),
 ('organization_video_space','ADMIN_AUTHENTICATED','Content editors and organisation managers','Requires edit access to the organisation; no platform cost or budget figures.',array['authenticated']),
 ('admin_add_video_hours','ADMIN_AUTHENTICATED','Platform admins','Requires current_user_is_admin(); unique reference; audited.',array['authenticated']),
 ('admin_cancel_video_hours','ADMIN_AUTHENTICATED','Platform admins','Requires current_user_is_admin() and a reason; audited.',array['authenticated']),
 ('admin_video_settings','ADMIN_AUTHENTICATED','Platform admins','Requires current_user_is_admin().',array['authenticated']),
 ('admin_update_video_settings','ADMIN_AUTHENTICATED','Platform admins','Requires current_user_is_admin(); known keys only; audited.',array['authenticated'])
) c(name,class,callers,rule,roles) join pg_proc p on p.proname=c.name join pg_namespace n on n.oid=p.pronamespace and n.nspname='public';
notify pgrst,'reload schema';
commit;
