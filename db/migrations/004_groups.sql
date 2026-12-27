grant select,update on group_invites to db_group_owner;
grant insert,update on shared_group_members to db_group_owner;
grant update(version) on shared_groups to db_group_owner;
grant select on v_event_details to db_group_owner;
create policy invites_service on group_invites for all to db_group_owner using(true) with check(true);
create policy members_service on shared_group_members for all to db_group_owner using(true) with check(true);
create policy groups_service on shared_groups for update to db_group_owner using(true) with check(true);

create function sana_accept_invite(digest text) returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare invitation public.group_invites; subject uuid:=public.sana_actor();
begin
 if subject is null then raise exception 'Oturum gerekli' using errcode='42501'; end if;
 select * into invitation from public.group_invites where token_hash=digest for update;
 if not found then raise exception 'Davet bulunamadı' using errcode='P0002'; end if;
 if invitation.used_at is not null or invitation.expires_at<=now() then raise exception 'Davet artık geçerli değil' using errcode='40001'; end if;
 update public.shared_groups set version=version+1 where id=invitation.group_id and active and expires_at>now();
 if not found then raise exception 'Grup kapalı' using errcode='40001'; end if;
 insert into public.shared_group_members(group_id,user_id) values(invitation.group_id,subject)
 on conflict(group_id,user_id) do update set status='active',consent_at=null,joined_at=now()
 where public.shared_group_members.status='left';
 if not found then raise exception 'Zaten grup üyesisiniz' using errcode='40001'; end if;
 update public.group_invites set used_at=now(),used_by=subject where id=invitation.id;
 return invitation.group_id;
end $$;
alter function sana_accept_invite(text) owner to db_group_owner;
grant execute on function sana_accept_invite(text) to db_gateway;

create function sana_group_membership(target uuid, consent boolean, leave_group boolean) returns integer
 language plpgsql security definer set search_path=pg_catalog as $$
declare group_version integer; owner uuid; subject uuid:=public.sana_actor();
begin
 select g.owner_id into owner from public.shared_groups g where id=target and active and expires_at>now() for update;
 if not found or not public.sana_group_access(target,false) then raise exception 'Grup üyeliği gerekli' using errcode='42501'; end if;
 if leave_group and subject=owner then raise exception 'Grup sahibi önce planlarını yönetmeli' using errcode='23514'; end if;
 update public.shared_group_members set consent_at=case when consent and not leave_group then now() end,
 status=case when leave_group then 'left' else 'active' end where group_id=target and user_id=subject and status='active';
 update public.shared_groups set version=version+1 where id=target returning version into group_version;
 return group_version;
end $$;
alter function sana_group_membership(uuid,boolean,boolean) owner to db_group_owner;
grant execute on function sana_group_membership(uuid,boolean,boolean) to db_gateway;

create function sana_group_inputs(target uuid) returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare result jsonb; version_of_group integer;
begin
 if not public.sana_group_access(target,true) then raise exception 'Onaylı grup üyeliği gerekli' using errcode='42501'; end if;
 if exists(select from public.shared_group_members where group_id=target and status='active' and consent_at is null)
  then raise exception 'Tüm aktif katılımcıların onayı gerekli' using errcode='40001'; end if;
 select version into version_of_group from public.shared_groups where id=target;
 select jsonb_agg(to_jsonb(p)||jsonb_build_object(
  'origin_lat',coalesce(d.latitude,c.latitude),'origin_lon',coalesce(d.longitude,c.longitude),
  'categories',(select array_agg(category_id) from public.user_categories where user_id=m.user_id),
  'interests',(select array_agg(interest_id) from public.user_interests where user_id=m.user_id),
  'goals',(select array_agg(gc.category_id) from public.goals g join public.goal_categories gc on gc.goal_id=g.id where g.user_id=m.user_id and g.status='active'),
  'history',(select array_agg(e.category_id) from public.attendance_history h join public.events e on e.id=h.event_id where h.user_id=m.user_id),
  'availability',case when p.availability_declared then coalesce((select jsonb_agg(to_jsonb(a)) from public.user_availability a where user_id=m.user_id),'[]') end
 ) order by m.user_id) into result
 from public.shared_group_members m join public.user_profiles p on p.user_id=m.user_id
 left join public.districts d on d.id=p.district_id left join public.cities c on c.id=p.city_id
 where m.group_id=target and m.status='active' and m.consent_at is not null;
 return jsonb_build_object('version',version_of_group,'members',coalesce(result,'[]'));
end $$;
alter function sana_group_inputs(uuid) owner to db_group_owner;
grant select on cities,districts,categories,venues,institutions to db_group_owner;
grant execute on function sana_group_inputs(uuid) to db_recommendation;
create policy institution_group on institutions for select to db_group_owner using(active);

create function sana_group_event_rules(target uuid, event_ids uuid[]) returns table(event_id uuid, user_id uuid, status text, busy boolean)
 language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 perform public.sana_group_inputs(target);
 return query select e.id,m.user_id,elig.status,(e.starts_at is not null and e.ends_at is not null and exists(
   select from public.fn_calendar_conflicts(m.user_id,e.starts_at,e.ends_at,e.id)))
 from public.shared_group_members m cross join public.events e
 cross join lateral public.fn_event_eligibility(m.user_id,e.id) elig
 where m.group_id=target and m.status='active' and m.consent_at is not null and e.id=any(event_ids);
end $$;
alter function sana_group_event_rules(uuid,uuid[]) owner to db_group_owner;
grant execute on function sana_group_event_rules(uuid,uuid[]) to db_recommendation;
