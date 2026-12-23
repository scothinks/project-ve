begin;
-- Media library rows stay editor-only. Learners reach a course cover solely
-- through this projection, and only once review has approved it. Until a
-- replacement is approved, callers fall back to the course thumbnail.
create function private.media_published_course_cover(p_course_id text)
returns setof public.learning_media_assets
language sql stable security definer set search_path=public,private as $$
 select m.* from public.learning_media_assets m join public.courses c on c.id=m.course_id
 where m.course_id=p_course_id and m.lesson_id is null and c.status='published'
 and (m.metadata->>'targetKind'='course_cover' or lower(m.placement)='course_cover')
 and m.review_status='approved' and coalesce(trim(m.url),'')<>''
 order by m.sort_order,m.id limit 1;
$$;
revoke all on function private.media_published_course_cover(text) from public,anon,authenticated,service_role;

create function public.learner_course_covers(p_course_ids text[])
returns table(course_id text,url text,alt_text text,caption text,presentation jsonb)
language sql stable security definer set search_path=public,private as $$
 select cover.course_id,cover.url,cover.alt_text,cover.caption,
 jsonb_strip_nulls(jsonb_build_object('fit',cover.metadata->'fit','positionX',cover.metadata->'positionX','positionY',cover.metadata->'positionY'))
 from (select distinct requested.id from unnest(p_course_ids) requested(id)) ids
 cross join lateral private.media_published_course_cover(ids.id) cover
 where public.current_user_can_read_course(ids.id);
$$;
revoke all on function public.learner_course_covers(text[]) from public,anon,authenticated,service_role;
grant execute on function public.learner_course_covers(text[]) to anon,authenticated,service_role;

-- Same decision as before plus one case: the file behind the cover that the
-- projection above exposes. Sharing the helper keeps the two in agreement.
create or replace function public.media_delivery(p_version_id uuid,p_organization_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path=public,private as $$
declare v private.media_versions; allowed boolean;
begin
 select * into v from private.media_versions where id=p_version_id;
 if v.id is null or v.revoked_at is not null then return null; end if;
 allowed:=private.media_can_edit(p_organization_id) and (private.media_permitted(v.id,p_organization_id) or exists(select 1 from private.media_assets a where a.id=v.asset_id and a.organization_id is not distinct from p_organization_id and private.media_can_manage(p_organization_id)));
 if not allowed and p_organization_id is null and auth.uid() is not null then
 select exists(select 1 from private.media_assets a where a.id=v.asset_id and a.organization_id is not null and private.media_can_edit(a.organization_id))
 or exists(select 1 from public.organization_memberships m where m.user_id=auth.uid() and m.status='active' and private.media_can_edit(m.organization_id) and private.media_permitted(v.id,m.organization_id)) into allowed;
 end if;
 if not allowed then
 select exists(select 1 from private.media_placements p join public.courses c on c.id=p.course_id where p.version_id=v.id and (
 (auth.uid() is not null and public.current_user_can_edit_course(p.course_id)) or
 (p.container_key like 'course:%' and c.status='published' and public.current_user_can_read_course(c.id)) or
 (p.container_key like 'media:%' and p.in_draft and public.current_user_can_read_course(c.id)
 and exists(select 1 from private.media_published_course_cover(c.id) cover where p.container_key='media:'||cover.id)) or
 (p.in_publication and public.current_user_can_read_published_lesson(p.lesson_id)))) into allowed;
 end if;
 if not allowed then return null; end if;
 return jsonb_build_object('bucket',v.bucket,'storagePath',v.storage_path,'mimeType',v.mime_type);
end $$;

insert into private.rpc_security_classifications(function_schema,function_name,identity_arguments,classification,intended_callers,authorization_rule,execute_roles) values
('private','media_published_course_cover','p_course_id text','INTERNAL_HELPER','Learner cover projection and media delivery','Approved cover of a published course only; callers must check course access.','{}'),
('public','learner_course_covers','p_course_ids text[]','PUBLIC_ANON_READ','Learner course pages','Approved covers of published courses the caller can read; no review, source or library metadata.',array['anon','authenticated','service_role']);
notify pgrst,'reload schema';
commit;
