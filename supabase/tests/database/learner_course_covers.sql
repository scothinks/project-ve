begin;
create extension if not exists pgtap with schema extensions;
set local search_path=extensions,public,private;
select plan(23);
set local session_replication_role=replica;
insert into auth.users(id,aud,role,email,raw_app_meta_data,raw_user_meta_data)
select ('91500000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'authenticated','authenticated','cover-'||n||'@example.test','{}','{}' from generate_series(1,3) n;
set local session_replication_role=origin;
set local role service_role;
insert into public.profiles(id,display_name,role) select ('91500000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,'Cover '||n,'learner' from generate_series(1,3)n;
insert into public.organizations(id,slug,name,status,created_by) values
('91500000-0000-4000-8000-000000000101','cover-org','Cover org','published','91500000-0000-4000-8000-000000000001');
-- 1 owns the organisation, 2 is its learner, 3 is an unrelated learner.
insert into public.organization_memberships(organization_id,user_id,role,status) values
('91500000-0000-4000-8000-000000000101','91500000-0000-4000-8000-000000000001','organisation_owner','active'),
('91500000-0000-4000-8000-000000000101','91500000-0000-4000-8000-000000000002','learner','active');
insert into public.courses(id,slug,title,description,category,status,catalog_scope,organization_id) values
('cover-public','cover-public','Public','Test','Values','published','platform',null),
('cover-draft','cover-draft','Draft','Test','Values','draft','platform',null),
('cover-private','cover-private','Private','Test','Values','published','organization_private','91500000-0000-4000-8000-000000000101');
reset role;
insert into private.media_assets(id,organization_id,title,media_type) values
('91500000-0000-4000-8000-000000000201',null,'Platform image','image'),
('91500000-0000-4000-8000-000000000202','91500000-0000-4000-8000-000000000101','Org image','image');
insert into private.media_versions(id,asset_id,bucket,storage_path,byte_size,mime_type,rights_profile,rights_evidence)
select ('91500000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid,
 case when n=304 then '91500000-0000-4000-8000-000000000202'::uuid else '91500000-0000-4000-8000-000000000201'::uuid end,
 'learning-media-private','registry/cover-'||n||'.png',100,'image/png','project_reuse','Test permission' from generate_series(301,305) n;
create temporary table cover_rows(key text primary key,id uuid default gen_random_uuid());
insert into cover_rows(key) values('public'),('extra'),('draft'),('private');
-- Registry triggers place the files, as they do for the supported save paths.
select set_config('request.jwt.claim.role','service_role',true);
insert into public.learning_media_assets(id,course_id,placement,asset_type,url,alt_text,caption,metadata,review_status,sort_order)
select r.id,v.course,v.placement,'image','/api/media/91500000-0000-4000-8000-000000000'||v.version,v.alt,'Caption',v.meta::jsonb,v.review,v.sort
from (values
 ('public','cover-public','course_cover','301','First cover','{"targetKind":"course_cover","positionX":25,"sourcePrompt":"private brief"}','draft',1),
 ('extra','cover-public','supporting','302','Not a cover','{}','approved',0),
 ('draft','cover-draft','course_cover','303','Draft course','{"targetKind":"course_cover"}','approved',1),
 ('private','cover-private','course_cover','304','Private cover','{"targetKind":"course_cover"}','approved',1)
) v(key,course,placement,version,alt,meta,review,sort) join cover_rows r on r.key=v.key;
grant select on cover_rows to anon,authenticated;

select set_config('request.jwt.claim.role','anon',true); select set_config('request.jwt.claim.sub','',true); set local role anon;
select is((select count(*)::int from public.learner_course_covers(array['cover-public'])),0,'unapproved cover is not listed');
select ok(public.media_delivery('91500000-0000-4000-8000-000000000301') is null,'unapproved cover file is not delivered');
reset role; update public.learning_media_assets set review_status='approved' where id=(select id from cover_rows where key='public');
set local role anon;
select is((select url from public.learner_course_covers(array['cover-public'])),'/api/media/91500000-0000-4000-8000-000000000301','approved cover is listed for a signed-out visitor');
select is((select presentation from public.learner_course_covers(array['cover-public'])),'{"positionX":25}'::jsonb,'only image position leaves the media library');
select ok(public.media_delivery('91500000-0000-4000-8000-000000000301') is not null,'approved cover file is delivered');
select ok(public.media_delivery('91500000-0000-4000-8000-000000000302') is null,'approved media that is not the cover stays private');
select is((select count(*)::int from public.learner_course_covers(array['cover-public','cover-public'])),1,'repeated ids return one cover');
select is((select count(*)::int from public.learner_course_covers(array['cover-draft','cover-private','missing'])),0,'draft, private and unknown courses are not listed');
select ok(public.media_delivery('91500000-0000-4000-8000-000000000303') is null,'draft course cover file is not delivered');
select ok(public.media_delivery('91500000-0000-4000-8000-000000000304') is null,'private course cover file is not delivered to a visitor');
select is((select count(*)::int from public.learner_course_covers(null)),0,'missing ids return nothing');

reset role; select set_config('request.jwt.claim.role','authenticated',true); select set_config('request.jwt.claim.sub','91500000-0000-4000-8000-000000000002',true); set local role authenticated;
select is((select count(*)::int from public.learner_course_covers(array['cover-public','cover-private'])),2,'organisation learner sees both covers in one call');
select ok(public.media_delivery('91500000-0000-4000-8000-000000000304') is not null,'organisation learner receives the private course cover');
select is((select count(*)::int from public.learning_media_assets where course_id in ('cover-public','cover-private')),0,'learners still cannot read media library rows');
reset role; select set_config('request.jwt.claim.sub','91500000-0000-4000-8000-000000000003',true); set local role authenticated;
select is((select count(*)::int from public.learner_course_covers(array['cover-private'])),0,'unrelated learner cannot list a private cover');
select ok(public.media_delivery('91500000-0000-4000-8000-000000000304') is null,'unrelated learner cannot receive a private cover');

-- A replacement waits for its own approval; the old file stops being a cover.
reset role; update public.learning_media_assets set url='/api/media/91500000-0000-4000-8000-000000000305',review_status='draft' where id=(select id from cover_rows where key='public');
select set_config('request.jwt.claim.role','anon',true); select set_config('request.jwt.claim.sub','',true); set local role anon;
select is((select count(*)::int from public.learner_course_covers(array['cover-public'])),0,'replacement is hidden until approved');
select ok(public.media_delivery('91500000-0000-4000-8000-000000000305') is null,'replacement file is not delivered until approved');
select ok(public.media_delivery('91500000-0000-4000-8000-000000000301') is null,'replaced file is no longer delivered');
reset role; update public.learning_media_assets set review_status='approved' where id=(select id from cover_rows where key='public');
set local role anon;
select ok(public.media_delivery('91500000-0000-4000-8000-000000000305') is not null,'approved replacement is delivered');
reset role; update private.media_versions set revoked_at=now() where id='91500000-0000-4000-8000-000000000305';
set local role anon;
select ok(public.media_delivery('91500000-0000-4000-8000-000000000305') is null,'revoking the file stops delivery');
reset role;
select ok(not has_function_privilege('anon','private.media_published_course_cover(text)','execute') and not has_function_privilege('authenticated','private.media_published_course_cover(text)','execute'),'cover helper stays private');
select ok(not has_table_privilege('anon','private.media_placements','select'),'placements stay private');
select * from finish();
rollback;
