begin;
create extension if not exists pgtap with schema extensions;
set local search_path=extensions,public,private;
select no_plan();
create function pg_temp.actor(p_n integer) returns void language sql as $$
 select set_config('request.jwt.claim.sub',case when p_n is null then '' else '92500000-0000-4000-8000-'||lpad(p_n::text,12,'0') end,true),
 set_config('request.jwt.claim.role',case when p_n is null then 'service_role' else 'authenticated' end,true); $$;
create function pg_temp.reserve(p_org uuid,p_seconds integer) returns uuid language sql as $$
 select (public.service_reserve_video_upload(p_org,null,'Test video',p_seconds,1000,'Test permission')->>'videoId')::uuid; $$;
-- Short names for the three organisations under test.
create function pg_temp.org(p_name text) returns uuid language sql as $$
 select ('92500000-0000-4000-8000-0000000001'||case p_name when 'starter' then '01' when 'team' then '02' else '03' end)::uuid; $$;

set local session_replication_role=replica;
insert into auth.users(id,aud,role,email,raw_app_meta_data,raw_user_meta_data)
select ('92500000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated','video-'||n||'@example.test','{}','{}' from generate_series(1,4) n;
set local session_replication_role=origin;
set local role service_role;
insert into public.profiles(id,display_name,role) select ('92500000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'Video '||n,case when n=1 then 'admin' else 'learner' end from generate_series(1,4)n;
-- 1 platform admin, 2 Starter owner, 3 Starter learner, 4 unrelated.
insert into public.organizations(id,slug,name,status,created_by) select pg_temp.org(x),'video-'||x,'Video '||x,'published','92500000-0000-4000-8000-000000000001' from unnest(array['starter','team','other']) x;
insert into public.organization_memberships(organization_id,user_id,role,status) values
(pg_temp.org('starter'),'92500000-0000-4000-8000-000000000002','organisation_owner','active'),
(pg_temp.org('starter'),'92500000-0000-4000-8000-000000000003','learner','active');
reset role;
update public.organization_plan_assignments set ended_at=now()+interval '1 second' where organization_id=pg_temp.org('team') and ended_at is null;
insert into public.organization_plan_assignments(organization_id,plan_key) values(pg_temp.org('team'),'team');
insert into public.courses(id,slug,title,description,category,status,catalog_scope,organization_id) values('video-starter','video-starter','Video','Test','Values','draft','organization_private',pg_temp.org('starter'));
insert into public.lessons(id,course_id,slug,title,status) values('video-lesson','video-starter','video-lesson','Video','draft');
insert into public.lesson_pages(id,lesson_id,page_number,title,page_type) values('video-page','video-lesson',1,'Page','concept');

-- Plans
select results_eq($$select key,(entitlements->>'video_included_minutes')::int from public.organization_plans where key in ('starter','team','professional','enterprise') order by 2$$,
 $$select * from (values('starter',0),('team',300),('professional',1500),('enterprise',6000)) x$$,'plans include the agreed video minutes');
select ok(not private.organization_entitlements_are_valid('{"video_included_minutes":-1}',false),'negative minutes are rejected');
select is((private.merge_organization_entitlement_delta('{"video_included_minutes":300}','{"video_included_minutes":60}',true)->>'video_included_minutes')::int,360,'an additive grant adds minutes');

-- Budget: fails closed until set
select throws_ok($$select pg_temp.reserve(pg_temp.org('team'),60)$$,'23514','New videos are paused for now.','included uploads wait for a budget');
select throws_ok($$select pg_temp.reserve(null,60)$$,'23514','New videos are paused for now.','platform uploads wait for a budget');
select pg_temp.actor(2); set local role authenticated;
select throws_ok($$select public.admin_update_video_settings('{"monthly_budget_cents":5000}')$$,'42501','Platform admin access required.','an owner cannot change platform settings');
select throws_ok($$select public.admin_video_settings()$$,'42501','Platform admin access required.','an owner cannot read platform spending');
select throws_ok($$select public.admin_add_video_hours(pg_temp.org('starter'),300,now()+interval '30 days','self')$$,'42501','Platform admin access required.','an owner cannot grant their own hours');
reset role; select pg_temp.actor(1); set local role authenticated;
select throws_ok($$select public.admin_update_video_settings('{"singleton":false}')$$,'22023','Unknown video setting.','unknown settings are rejected');
select is((public.admin_update_video_settings('{"monthly_budget_cents":5000}')->>'monthly_budget_cents')::int,5000,'an admin sets the budget');
select is((public.admin_video_settings()->>'pack_minutes')::int,300,'other settings are unchanged');

-- Starter: nothing included, then bought
reset role;
select throws_ok($$select pg_temp.reserve(pg_temp.org('starter'),60)$$,'23514','There is not enough video space for this video.','Starter includes no video');
select throws_ok($$insert into public.lesson_content_blocks(id,page_id,block_type,sort_order,payload) values('92500000-0000-4000-8000-000000000401','video-page','video',1,'{}')$$,'23514',null,'Starter cannot add a video block before buying hours');
select pg_temp.actor(1); set local role authenticated;
select lives_ok($$select public.admin_add_video_hours(pg_temp.org('starter'),300,now()+interval '30 days','receipt-1')$$,'an admin adds paid hours');
select lives_ok($$select public.admin_add_video_hours(pg_temp.org('starter'),300,now()+interval '30 days','receipt-1')$$,'repeating a submission is safe');
select throws_ok($$select public.admin_add_video_hours(pg_temp.org('starter'),600,now()+interval '30 days','receipt-1')$$,'23505','This reference has already been used.','a reference cannot be reused for different hours');
select throws_ok($$select public.admin_add_video_hours(pg_temp.org('starter'),300,now()-interval '1 day','receipt-2')$$,'22023',null,'hours need a future end date');
reset role;
select is((select count(*)::int from private.video_hour_purchases where organization_id=pg_temp.org('starter')),1,'only one purchase exists');
select lives_ok($$insert into public.lesson_content_blocks(id,page_id,block_type,sort_order,payload) values('92500000-0000-4000-8000-000000000401','video-page','video',1,'{}')$$,'bought hours unlock video blocks on Starter');
select throws_ok($$insert into public.lesson_content_blocks(id,page_id,block_type,sort_order,payload) values('92500000-0000-4000-8000-000000000402','video-page','audio',2,'{}')$$,'23514',null,'audio stays a paid-plan feature');
select throws_ok($$select pg_temp.reserve(pg_temp.org('starter'),3601)$$,'23514','This video is too long or too large.','one video cannot exceed an hour');

select pg_temp.actor(2); set local role authenticated;
select is((public.organization_video_space(pg_temp.org('starter'))->>'leftSeconds')::int,18000,'the owner sees five hours left');
select ok(not public.organization_video_space(pg_temp.org('starter'))::text ~ 'budget|microusd|cost','platform costs are never shown to organisations');
select throws_ok($$select public.organization_video_space(pg_temp.org('team'))$$,'42501','Media editor access required.','another organisation is private');
reset role; select pg_temp.actor(3); set local role authenticated;
select throws_ok($$select public.organization_video_space(pg_temp.org('starter'))$$,'42501','Media editor access required.','a learner cannot read video space');
reset role;

-- Reserve, finish, repeat, delete
create temporary table t(k text primary key,id uuid);
insert into t values('a',pg_temp.reserve(pg_temp.org('starter'),3600));
select is((select total_left from private.video_seconds_left(pg_temp.org('starter'),false)),14400::bigint,'a waiting upload reserves its time');
select is((select byte_size from private.media_versions m join private.hosted_videos h on h.version_id=m.id where h.id=(select id from t where k='a')),0::bigint,'hosted video uses no image storage');
select public.service_attach_video_upload((select id from t where k='a'),'up-a');
select throws_ok($$select public.service_attach_video_upload((select id from t where k='a'),'up-other')$$,'23514','Video upload is unavailable.','an upload reference cannot be swapped');
select is(public.service_finish_video_upload('up-a','asset-a','play-a',600.2)->>'status','ready','a finished video becomes ready');
select is((select total_left from private.video_seconds_left(pg_temp.org('starter'),false)),17399::bigint,'only the real length is charged, rounded up');
select is(public.service_finish_video_upload('up-a','asset-a','play-a',600.2)->>'deleteRemote','false','a repeated event keeps the video');
select is(public.service_finish_video_upload('up-a','asset-dup','play-dup',600)->>'deleteRemote','true','a second file for the same upload is removed');
select throws_ok($$select public.service_finish_video_upload('up-unknown','x','x',1)$$,'P0002','Unknown video upload.','unknown uploads are rejected');
-- Understated length: the real one is checked against space
insert into t values('b',pg_temp.reserve(pg_temp.org('starter'),10)); select public.service_attach_video_upload((select id from t where k='b'),'up-b');
select is(public.service_finish_video_upload('up-b','asset-b','play-b',4000)->>'deleteRemote','true','a video longer than allowed is refused after upload');
select is((select total_left from private.video_seconds_left(pg_temp.org('starter'),false)),17399::bigint,'a refused video costs nothing');
select ok((select m.withdrawn from private.media_versions m join private.hosted_videos h on h.version_id=m.id where h.id=(select id from t where k='b')),'a refused video leaves the library');
-- Abandoned upload
insert into t values('c',pg_temp.reserve(pg_temp.org('starter'),3600));
update private.hosted_videos set expires_at=now()-interval '1 second' where id=(select id from t where k='c');
select is((select total_left from private.video_seconds_left(pg_temp.org('starter'),false)),17399::bigint,'an abandoned upload gives its time back');
-- Deleting returns time through the existing library flow
create temporary table deleting as select version_id from private.hosted_videos where id=(select id from t where k='a'); grant select on deleting to authenticated;
select pg_temp.actor(2); set local role authenticated;
select lives_ok($$select public.admin_manage_media((select version_id from deleting),'delete',p_organization_id=>pg_temp.org('starter'))$$,'the owner deletes an unused video');
reset role;
select is((select total_left from private.video_seconds_left(pg_temp.org('starter'),false)),17399::bigint,'time is held until the file is really gone');
select public.service_finish_media_deletion((select version_id from private.hosted_videos where id=(select id from t where k='a')));
select is((select total_left from private.video_seconds_left(pg_temp.org('starter'),false)),18000::bigint,'deleting a video returns its time');

-- Full
insert into t select 'full'||n,pg_temp.reserve(pg_temp.org('starter'),3600) from generate_series(1,5)n;
select throws_ok($$select pg_temp.reserve(pg_temp.org('starter'),1)$$,'23514','There is not enough video space for this video.','a full workspace cannot add video');

-- Lapsed payment: nothing new, but lessons still save and the video remains
update private.video_hour_purchases set starts_at=now()-interval '40 days',paid_through=now()-interval '1 day' where organization_id=pg_temp.org('starter');
select is((select total_left from private.video_seconds_left(pg_temp.org('starter'),false)),0::bigint,'a lapsed payment adds no space and never goes negative');
select lives_ok($$update public.lesson_content_blocks set payload='{"title":"Edited"}' where id='92500000-0000-4000-8000-000000000401'$$,'lessons with video still save after a lapse');
select is((select count(*)::int from private.hosted_videos where organization_id=pg_temp.org('starter') and version_id is not null and status='waiting'),6,'a lapse deletes nothing');

-- Included first, then bought; a reached budget holds back included time only
select pg_temp.actor(1); set local role authenticated;
select public.admin_add_video_hours(pg_temp.org('team'),60,now()+interval '30 days','team-1');
reset role;
insert into t values('t1',pg_temp.reserve(pg_temp.org('team'),3600));
select results_eq($$select included_seconds,bought_seconds from private.hosted_videos where id=(select id from t where k='t1')$$,$$select * from (values(3600,0)) x$$,'included time is used first');
update private.video_settings set monthly_budget_cents=0;
select is((select total_left from private.video_seconds_left(pg_temp.org('team'),true)),3600::bigint,'bought time stays usable when the budget is reached');
insert into t values('t2',pg_temp.reserve(pg_temp.org('team'),3000));
select results_eq($$select included_seconds,bought_seconds from private.hosted_videos where id=(select id from t where k='t2')$$,$$select * from (values(0,3000)) x$$,'a paused upload uses bought time');
select throws_ok($$select pg_temp.reserve(pg_temp.org('team'),3000)$$,'23514','New videos are paused for now.','included time is paused, and says so');
select public.service_attach_video_upload((select id from t where k='t1'),'up-t1');
select is(public.service_finish_video_upload('up-t1','asset-t1','play-t1',3500)->>'status','ready','an upload already under way still finishes');
update private.video_settings set monthly_budget_cents=5000;

-- Cost: storage held, plus viewing past the free amount
select pg_temp.actor(null);
delete from private.hosted_videos;
insert into private.hosted_videos(organization_id,version_id,included_seconds,bought_seconds) select pg_temp.org('team'),m.id,18000,0 from private.media_versions m where bucket='hosted-video' limit 1;
select is(private.video_month_cost_cents(),90::bigint,'five stored hours cost about 90 cents a month');
select public.service_record_video_delivery(date_trunc('month',now())::date,150000);
select is(private.video_month_cost_cents(),5090::bigint,'viewing past the free amount is added');
select ok(private.video_budget_reached(),'the budget is reached');
select public.service_record_video_delivery(date_trunc('month',now())::date,10);
select is(private.video_month_cost_cents(),5090::bigint,'a late, smaller report cannot lower spending');

-- Cancelling
select pg_temp.actor(1); set local role authenticated;
select throws_ok($$select public.admin_cancel_video_hours('92500000-0000-4000-8000-000000000999','x')$$,'23514','These hours are not active.','unknown hours cannot be cancelled');
reset role;
create temporary table purchase as select id from private.video_hour_purchases where organization_id=pg_temp.org('team'); grant select on purchase to authenticated;
set local role authenticated;
select lives_ok($$select public.admin_cancel_video_hours((select id from purchase),'Entered by mistake')$$,'an admin cancels hours');
reset role;
select is((select bought from private.video_allowance(pg_temp.org('team'))),0::bigint,'cancelled hours stop counting');
select ok((select count(*)=4 from public.audit_events where actor_user_id='92500000-0000-4000-8000-000000000001' and event_type like 'video\_%'),'settings, grants and cancellations are audited once each');

-- Boundaries
select ok(not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace,unnest(array['anon','authenticated']) r
 where n.nspname='public' and p.proname in ('service_reserve_video_upload','service_attach_video_upload','service_fail_video_upload','service_finish_video_upload','service_record_video_delivery') and has_function_privilege(r,p.oid,'execute')),'upload functions are server only');
select ok(not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('organization_video_space','admin_add_video_hours','admin_cancel_video_hours','admin_video_settings','admin_update_video_settings') and has_function_privilege('anon',p.oid,'execute')),'visitors cannot call video functions');
select ok(not exists(select 1 from unnest(array['video_settings','video_delivery_months','video_hour_purchases','hosted_videos']) t(n),unnest(array['anon','authenticated','service_role']) r where has_table_privilege(r,'private.'||t.n,'select,insert,update,delete')),'video tables stay private');
select * from finish();
rollback;
