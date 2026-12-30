begin;
create extension if not exists pgtap with schema extensions;
set local search_path=extensions,public,private;
select no_plan();
create function pg_temp.id(p_n integer) returns uuid language sql immutable as $$ select ('92600000-0000-4000-8000-'||lpad(p_n::text,12,'0'))::uuid $$;
create function pg_temp.actor(p_n integer) returns void language sql as $$
 select set_config('request.jwt.claim.sub',case when p_n is null then '' else pg_temp.id(p_n)::text end,true),
 set_config('request.jwt.claim.role',case when p_n is null then 'anon' else 'authenticated' end,true); $$;

-- 1 platform admin, 2 owner, 3 learner, 4 owner of another organisation, 5 second learner.
set local session_replication_role=replica;
insert into auth.users(id,aud,role,email,raw_app_meta_data,raw_user_meta_data)
select pg_temp.id(n),'authenticated','authenticated','video-lesson-'||n||'@example.test','{}','{}' from generate_series(1,5) n;
set local session_replication_role=origin;
set local role service_role;
insert into public.profiles(id,display_name,role) select pg_temp.id(n),'Video '||n,case when n=1 then 'admin' else 'learner' end from generate_series(1,5)n;
insert into public.organizations(id,slug,name,status,created_by) values(pg_temp.id(101),'video-lessons','Video lessons','published',pg_temp.id(1)),(pg_temp.id(102),'video-lessons-other','Other','published',pg_temp.id(1));
insert into public.organization_memberships(organization_id,user_id,role,status) values
(pg_temp.id(101),pg_temp.id(2),'organisation_owner','active'),(pg_temp.id(101),pg_temp.id(3),'learner','active'),(pg_temp.id(101),pg_temp.id(5),'learner','active'),(pg_temp.id(102),pg_temp.id(4),'organisation_owner','active');
reset role;
select pg_temp.actor(1); set local role authenticated;
select public.admin_add_video_hours(pg_temp.id(101),300,now()+interval '30 days','lesson-hours');
reset role;
insert into public.courses(id,slug,title,description,category,status,catalog_scope,organization_id) values('vl-course','vl-course','Video','Test','Values','published','organization_private',pg_temp.id(101));
insert into public.lessons(id,course_id,slug,title,status) values('vl','vl-course','vl','Video','draft');
insert into public.lesson_pages(id,lesson_id,page_number,title,page_type) values('vl-1','vl',1,'One','concept'),('vl-2','vl',2,'Two','concept');
create temporary table v as select * from jsonb_to_record(public.service_reserve_video_upload(pg_temp.id(101),pg_temp.id(2),'Listening circle',100,1000,'Permission')) x("videoId" uuid,"versionId" uuid,url text);
grant select on v to authenticated,anon;
select public.service_attach_video_upload((select "videoId" from v),'vl-up');

-- Editing while a video is being prepared
insert into public.lesson_content_blocks(id,page_id,block_type,sort_order,payload) values(pg_temp.id(201),'vl-1','text',1,'{"body":"Before"}');
select lives_ok($$insert into public.lesson_content_blocks(id,page_id,block_type,sort_order,payload) select pg_temp.id(202),'vl-1','video',2,jsonb_build_object('src',url) from v$$,'a draft saves while its video is processing');
select pg_temp.actor(2); set local role authenticated;
select throws_ok($$select public.admin_publish_lesson('vl')$$,'23514','A video in this lesson is still getting ready. Publish again in a few minutes.','publishing waits for the video');
select is(jsonb_array_length(public.admin_media_library(pg_temp.id(101),p_type=>'video')->'assets'),0,'an unready video is not offered for reuse');
select is(public.admin_video_statuses(array[(select "versionId" from v)],pg_temp.id(101))->0->>'status','waiting','the editor can follow progress');
select is((public.admin_video_statuses(array[(select "versionId" from v)],pg_temp.id(101))->0->>'owned')::boolean,true,'the editor owns the video');
select throws_ok($$select public.admin_video_statuses(array[(select "versionId" from v)],pg_temp.id(102))$$,'42501','Media editor access required.','another workspace cannot be read');
reset role; select pg_temp.actor(4); set local role authenticated;
select is(public.admin_video_statuses(array[(select "versionId" from v)],pg_temp.id(102)),'[]'::jsonb,'another organisation sees nothing about the video');
select throws_ok($$select public.service_hosted_video((select "versionId" from v))$$,'42501',null,'provider details are server-only');
reset role;

-- Failure never blocks other edits, only publishing
savepoint failed;
select public.service_fail_video_upload((select "videoId" from v),'unreadable');
select lives_ok($$insert into public.lesson_content_blocks(id,page_id,block_type,sort_order,payload) select pg_temp.id(203),'vl-2','video',1,jsonb_build_object('src',url) from v$$,'a draft still saves after its upload fails');
select pg_temp.actor(2); set local role authenticated;
select throws_ok($$select public.admin_publish_lesson('vl')$$,'23514','A video in this lesson could not be used. Replace or remove it, then publish.','a failed video says what to do');
reset role; rollback to failed;
-- An empty suggested spot never blocks
savepoint empty_spot;
update public.lesson_content_blocks set payload='{"src":"","mediaIntent":{"version":1,"kind":"video","purpose":"Show it","aspectRatio":"16:9","required":false,"style":"inherit"}}' where id=pg_temp.id(202);
select pg_temp.actor(2); set local role authenticated;
select lives_ok($$select public.admin_publish_lesson('vl')$$,'an empty suggested video spot publishes');
reset role; rollback to empty_spot;

-- Ready, with captions
select public.service_draft_video_captions((select "videoId" from v),E'WEBVTT\n\nEarly');
select is(public.service_hosted_video((select "versionId" from v))->>'captionsStatus','pending','captions wait for the video');
select public.service_finish_video_upload('vl-up','vl-asset','vl-play',100);
select is(public.service_hosted_video(p_provider_asset_id=>'vl-asset')->>'playbackId','vl-play','the server can find a video by provider file');
select public.service_draft_video_captions((select "videoId" from v),E'WEBVTT\n\nDraft');
select is(public.service_hosted_video((select "versionId" from v))->>'captionsStatus','draft','automatic captions arrive as a draft');
select pg_temp.actor(4); set local role authenticated;
select throws_ok($$select public.admin_save_video_captions((select "versionId" from v),E'WEBVTT\n\nHijack',pg_temp.id(102))$$,'42501',null,'another organisation cannot change captions');
reset role; select pg_temp.actor(2); set local role authenticated;
select throws_ok($$select public.admin_save_video_captions((select "versionId" from v),'nonsense',pg_temp.id(101))$$,'22023',null,'unreadable captions are refused');
select lives_ok($$select public.admin_save_video_captions((select "versionId" from v),E'WEBVTT\n\nChecked',pg_temp.id(101))$$,'an editor checks the captions');
reset role;
select public.service_draft_video_captions((select "videoId" from v),E'WEBVTT\n\nRepeat');
select is((select captions_vtt from private.hosted_videos where id=(select "videoId" from v)),E'WEBVTT\n\nChecked','a repeated event never replaces checked captions');
select pg_temp.actor(2); set local role authenticated;
select is(public.admin_media_library(pg_temp.id(101),p_type=>'video')->'assets'->0->>'seconds','100','the ready video can be reused, with its length');
select is((public.admin_media_library(pg_temp.id(101),p_type=>'video')->'assets'->0->>'hosted')::boolean,true,'the library marks hosted videos');
select lives_ok($$select public.admin_publish_lesson('vl')$$,'a ready video publishes');
reset role;

-- Learner access follows the course
select pg_temp.actor(3); set local role authenticated;
select is(public.lesson_page_videos('vl','vl-1')->0->>'required','false','watching is optional by default');
select is(public.media_video_captions((select "versionId" from v)),E'WEBVTT\n\nChecked','a learner can read captions');
select throws_ok($$select public.admin_update_organization_video_rules(pg_temp.id(101),true,true)$$,'42501',null,'a learner cannot change the rules');
reset role; select pg_temp.actor(null); set local role anon;
select is(public.lesson_page_videos('vl','vl-1'),'[]'::jsonb,'signed-out visitors get nothing from a private course');
select is(public.media_video_captions((select "versionId" from v)),null,'private captions stay private');
reset role; select pg_temp.actor(4); set local role authenticated;
select is(public.lesson_page_videos('vl','vl-1'),'[]'::jsonb,'other organisations get nothing');
select throws_ok($$select public.record_video_watching('vl','vl-1',(select "versionId" from v),0,10)$$,'P0002',null,'other organisations cannot report watching');
reset role;

-- Watching rules: organisation default, then the author's choice
select pg_temp.actor(2); set local role authenticated;
select is(public.admin_update_organization_video_rules(pg_temp.id(101),true,true)->>'requireWatching','true','an owner sets the default');
reset role; select pg_temp.actor(3); set local role authenticated;
select is(public.lesson_page_videos('vl','vl-1')->0->>'required','true','the organisation default applies');
reset role;
savepoint author_choice;
update public.lesson_content_blocks set payload=payload||'{"watching":"optional"}' where id=pg_temp.id(202);
select pg_temp.actor(2); set local role authenticated; select public.admin_publish_lesson('vl'); reset role;
select pg_temp.actor(3); set local role authenticated;
select is(public.lesson_page_videos('vl','vl-1')->0->>'required','false','an author can choose for one video');
reset role; select pg_temp.actor(2); set local role authenticated;
select public.admin_update_organization_video_rules(pg_temp.id(101),true,false);
reset role; select pg_temp.actor(3); set local role authenticated;
select is(public.lesson_page_videos('vl','vl-1')->0->>'required','true','the organisation can take that choice back');
reset role; rollback to author_choice;

-- Finishing the page
select pg_temp.actor(3); set local role authenticated;
select throws_ok($$select public.complete_lesson_page('vl','vl-1')$$,'23514','Watch the video to finish this page.','a required video must be watched');
select lives_ok($$select public.complete_lesson_page('vl','vl-2')$$,'pages without a required video finish as before');
select is((public.record_video_watching('vl','vl-1',(select "versionId" from v),0,100)->>'finished')::boolean,false,'one report cannot claim the whole video');
select cmp_ok((public.lesson_page_videos('vl','vl-1')->0->>'watchedSeconds')::int,'<=',12,'only time that could have passed is counted');
select is((public.record_video_watching('vl','vl-1',(select "versionId" from v),0,8)->>'watchedSeconds')::int,(public.lesson_page_videos('vl','vl-1')->0->>'watchedSeconds')::int,'watching a part again adds nothing');
select throws_ok($$select public.record_video_watching('vl','vl-2',(select "versionId" from v),0,10)$$,'P0002',null,'reports must match the page');
reset role;
update private.video_watching set watched='{}',started_at=now()-interval '1 minute',last_report_at=now();
select pg_temp.actor(3); set local role authenticated;
select is((public.record_video_watching('vl','vl-1',(select "versionId" from v),0,40)->>'watchedSeconds')::int,40,'watching held up by a slow connection counts in full');
select is((public.record_video_watching('vl','vl-1',(select "versionId" from v),40,60)->>'watchedSeconds')::int,60,'and so does the next report, sent straight after');
select is((public.record_video_watching('vl','vl-1',(select "versionId" from v),95,100)->>'finished')::boolean,false,'skipping to the end does not finish the video');
select is((public.record_video_watching('vl','vl-1',(select "versionId" from v),60,60)->>'watchedSeconds')::int,65,'pressing play adds nothing by itself');
select is((public.record_video_watching('vl','vl-1',(select "versionId" from v),60,84)->>'finished')::boolean,false,'89 percent is not enough');
select is((public.record_video_watching('vl','vl-1',(select "versionId" from v),84,85)->>'finished')::boolean,true,'90 percent is');
reset role;
update private.video_watching set watched='{[0,9)}',finished_at=null,finished_by=null;
update private.video_watching set started_at=now()-interval '2 minutes';
select pg_temp.actor(3); set local role authenticated;
select is((public.record_video_watching('vl','vl-1',(select "versionId" from v),9,95)->>'finished')::boolean,true,'watching 90 percent finishes the video');
select is(public.complete_lesson_page('vl','vl-1')->>'lessonCompleted','true','the page and lesson then finish');
reset role;

-- Other ways through
select pg_temp.actor(5); set local role authenticated;
savepoint s1;
select lives_ok($$select public.finish_video_without_watching('vl','vl-1',(select "versionId" from v),'transcript')$$,'reading the transcript counts');
select lives_ok($$select public.complete_lesson_page('vl','vl-1')$$,'and finishes the page');
rollback to s1;
select throws_ok($$select public.finish_video_without_watching('vl','vl-1',(select "versionId" from v),'skip')$$,'23514',null,'there is no plain skip');
reset role;
savepoint s2;
update public.lesson_content_blocks set payload=payload||'{"transcriptCounts":false}' where id=pg_temp.id(202);
select pg_temp.actor(2); set local role authenticated; select public.admin_publish_lesson('vl'); reset role;
select pg_temp.actor(5); set local role authenticated;
select throws_ok($$select public.finish_video_without_watching('vl','vl-1',(select "versionId" from v),'transcript')$$,'23514',null,'the author can require watching itself');
select lives_ok($$select public.finish_video_without_watching('vl','vl-1',(select "versionId" from v),'problem')$$,'a video that will not play never holds a learner up');
reset role;
select is((select finished_by from private.video_watching where user_id=pg_temp.id(5)),'problem','and the record says why');
rollback to s2;
update private.media_versions set revoked_at=now(),withdrawn=true where id=(select "versionId" from v);
select pg_temp.actor(5); set local role authenticated;
select is(public.lesson_page_videos('vl','vl-1'),'[]'::jsonb,'a revoked video is gone');
select lives_ok($$select public.complete_lesson_page('vl','vl-1')$$,'and no longer holds anyone up');
reset role;

select ok(not has_table_privilege('authenticated','private.video_watching','select') and not has_table_privilege('service_role','private.video_watching','select'),'watching records are only reached through the functions');
select ok(not has_function_privilege('authenticated','private.page_videos(text,text)','execute'),'helpers stay closed');
select * from finish();
rollback;
