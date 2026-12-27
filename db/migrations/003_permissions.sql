grant execute on function sana_actor(),sana_is_admin(),sana_can_manage(uuid,boolean)
 to db_gateway,db_institution,db_recommendation,db_worker,db_auth_owner,db_group_owner;
grant execute on function fn_search_text(text) to db_gateway,db_institution,db_recommendation;
grant execute on function fn_mask_email(text) to db_mask_owner,db_report_reader;
grant execute on function fn_distance_km(float8,float8,float8,float8),fn_event_eligibility(uuid,uuid),fn_calendar_conflicts(uuid,timestamptz,timestamptz,uuid)
 to db_gateway,db_recommendation,db_group_owner;

grant select(id,email,password_hash,role,status) on users to db_auth_owner;
grant insert(id,email,password_hash) on users to db_auth_owner;
grant select(id,email,role,status,created_at) on users to db_mask_owner;
grant select(id,role,status,created_at),update(status,role) on users to db_gateway;
grant select on refresh_sessions to db_auth_owner;
grant select,insert,update,delete on refresh_sessions to db_gateway;
grant select(id,active) on institutions to db_auth_owner;
grant select on institution_members to db_auth_owner;
grant select,insert,update on institutions to db_gateway;
grant select on institutions to db_institution,db_recommendation;
grant select,insert,update,delete on institution_members,institution_application_hosts to db_gateway;
grant select on institution_application_hosts to db_institution;
grant select on cities,districts,categories,interests,venues,venue_hours,places to db_gateway,db_institution,db_recommendation;
grant insert,update on categories,venues to db_gateway;
grant select on demo_config to db_gateway;
grant select on events,event_interests,event_requirements,event_documents to db_gateway,db_recommendation,db_worker,db_group_owner;
grant select,insert,update on events to db_institution;
grant select,insert,delete on event_interests,event_requirements,event_documents to db_institution;
grant select on v_active_events,v_event_details to db_gateway,db_recommendation;
grant select on v_event_details to db_institution;
grant select on v_institution_statistics to db_institution;
grant select on v_popular_events,v_category_statistics,v_platform_statistics,v_masked_users to db_report_reader;
grant select(id,event_id,metric_type,occurred_at,exposure_id) on event_metrics to db_institution;
grant select,insert on event_metrics to db_gateway;
grant insert on outbox_events to db_institution;
grant select,update on outbox_events to db_worker;
grant insert,select on notifications to db_worker;
grant select on calendar_entries,institution_follows,plans,plan_items,favorites to db_worker;
grant select,insert,update,delete on user_profiles,user_interests,user_categories,user_availability,goals,goal_categories,
 favorites,institution_follows,calendar_entries,attendance_history,document_checklists,requirement_checklists,
 shared_groups,shared_group_members,group_invites,plans,plan_items,event_reports to db_gateway;
grant select,update on notifications to db_gateway;
grant select on user_profiles,user_interests,user_categories,user_availability,goals,goal_categories,attendance_history,calendar_entries,
 shared_groups,shared_group_members to db_recommendation,db_group_owner;
grant select,insert,update on provider_cache to db_recommendation;
grant execute on procedure sp_create_event(uuid,uuid,jsonb,uuid),sp_update_event(uuid,uuid,integer,jsonb),
 sp_cancel_event(uuid,uuid,integer,text),sp_sync_event_children(uuid,jsonb) to db_institution;

alter table users enable row level security;
create policy accounts_auth on users for all to db_auth_owner using(true) with check(true);
create policy accounts_mask on users for select to db_mask_owner using(true);
create policy accounts_gateway on users for select to db_gateway using(id=sana_actor() or sana_is_admin());
create policy accounts_admin on users for update to db_gateway using(sana_is_admin()) with check(sana_is_admin());

alter table refresh_sessions enable row level security;
create policy refreshments_auth on refresh_sessions for select to db_auth_owner using(true);
create policy refreshments_owned on refresh_sessions for all to db_gateway using(user_id=sana_actor()) with check(user_id=sana_actor());

alter table institutions enable row level security;
create policy institution_read on institutions for select to db_gateway,db_recommendation using(active or sana_is_admin());
create policy institution_read_scoped on institutions for select to db_institution using(sana_can_manage(id));
create policy institution_auth on institutions for select to db_auth_owner using(true);
create policy institution_modify on institutions for all to db_gateway using(sana_is_admin()) with check(sana_is_admin());

alter table institution_members enable row level security;
create policy members_auth on institution_members for select to db_auth_owner using(true);
create policy members_read on institution_members for select to db_gateway using(user_id=sana_actor() or sana_is_admin());
create policy members_modify on institution_members for all to db_gateway using(sana_is_admin()) with check(sana_is_admin());

alter table institution_application_hosts enable row level security;
create policy hosts_gateway_read on institution_application_hosts for select to db_gateway using(true);
create policy hosts_institution_read on institution_application_hosts for select to db_institution using(sana_can_manage(institution_id));
create policy hosts_admin on institution_application_hosts for all to db_gateway using(sana_is_admin()) with check(sana_is_admin());

alter table events enable row level security;
create policy events_catalog on events for select to db_gateway,db_recommendation,db_group_owner
 using(published_at is not null or sana_can_manage(institution_id));
create policy events_service on events for select to db_institution using(sana_can_manage(institution_id));
create policy events_insert on events for insert to db_institution with check(sana_can_manage(institution_id,true));
create policy events_update on events for update to db_institution using(sana_can_manage(institution_id,true)) with check(sana_can_manage(institution_id,true));
create policy events_worker on events for select to db_worker using(published_at is not null);

do $$
declare t text;
begin
 foreach t in array array['event_interests','event_requirements','event_documents'] loop
   execute format('alter table %I enable row level security',t);
   execute format('create policy event_child_read on %I for select to db_gateway,db_recommendation,db_worker,db_group_owner,db_institution using(exists(select from events e where e.id=event_id))',t);
   execute format('create policy event_child_write on %I for all to db_institution using(exists(select from events e where e.id=event_id and sana_can_manage(e.institution_id,true))) with check(exists(select from events e where e.id=event_id and sana_can_manage(e.institution_id,true)))',t);
 end loop;
 foreach t in array array['user_profiles','user_interests','user_categories','user_availability','goals','favorites','institution_follows','calendar_entries','attendance_history','document_checklists','requirement_checklists','notifications','event_reports'] loop
   execute format('alter table %I enable row level security',t);
   execute format('create policy owned on %I for all to db_gateway using(user_id=sana_actor()) with check(user_id=sana_actor())',t);
 end loop;
 foreach t in array array['user_profiles','user_interests','user_categories','user_availability','goals','attendance_history','calendar_entries'] loop
   execute format('create policy recommendation_own on %I for select to db_recommendation using(user_id=sana_actor())',t);
   execute format('create policy group_inputs on %I for select to db_group_owner using(true)',t);
 end loop;
end $$;
alter table goal_categories enable row level security;
create policy goal_category_own on goal_categories for all to db_gateway,db_recommendation,db_group_owner
 using(exists(select from goals where id=goal_id)) with check(exists(select from goals where id=goal_id));
create policy reports_admin on event_reports for all to db_gateway using(sana_is_admin()) with check(sana_is_admin());
create policy calendar_worker on calendar_entries for select to db_worker using(true);
create policy follows_worker on institution_follows for select to db_worker using(true);
create policy favorites_worker on favorites for select to db_worker using(true);
create policy notifications_worker on notifications for select to db_worker using(true);
create policy notifications_deliver on notifications for insert to db_worker with check(true);

alter table shared_groups enable row level security;
alter table shared_group_members enable row level security;
alter table group_invites enable row level security;
create policy groups_privileged on shared_groups for select to db_group_owner using(true);
create policy members_privileged on shared_group_members for select to db_group_owner using(true);
create function sana_group_access(target uuid, require_consent boolean default true) returns boolean
 language sql stable security definer set search_path=pg_catalog as $$
  select exists(select from public.shared_group_members m join public.shared_groups g on g.id=m.group_id
    where m.group_id=target and m.user_id=public.sana_actor() and m.status='active'
    and (not require_consent or m.consent_at is not null) and g.active and g.expires_at>now())
 $$;
create policy groups_owned on shared_groups for all to db_gateway using(owner_id=sana_actor()) with check(owner_id=sana_actor());
create policy groups_read on shared_groups for select to db_gateway,db_recommendation using(sana_group_access(id,false));
create policy members_owned on shared_group_members for all to db_gateway using(user_id=sana_actor()) with check(user_id=sana_actor());
create policy members_read on shared_group_members for select to db_gateway using(sana_group_access(group_id,false));
create policy invites_owned on group_invites for all to db_gateway
 using(exists(select from shared_groups g where g.id=group_id and g.owner_id=sana_actor()))
 with check(exists(select from shared_groups g where g.id=group_id and g.owner_id=sana_actor()));

alter table plans enable row level security;
create policy plans_owned on plans for all to db_gateway
 using(owner_id=sana_actor() and (group_id is null or sana_group_access(group_id,true)))
 with check(owner_id=sana_actor() and (group_id is null or sana_group_access(group_id,true)));
create policy plans_shared on plans for select to db_gateway using(group_id is not null and sana_group_access(group_id,true));
create policy plans_worker on plans for select to db_worker using(true);
alter table plan_items enable row level security;
create policy items_read on plan_items for select to db_gateway using(exists(select from plans p where p.id=plan_id));
create policy items_owned on plan_items for all to db_gateway
 using(exists(select from plans p where p.id=plan_id and p.owner_id=sana_actor()))
 with check(exists(select from plans p where p.id=plan_id and p.owner_id=sana_actor()));
create policy items_worker on plan_items for select to db_worker using(true);

alter table event_metrics enable row level security;
create policy metrics_scoped on event_metrics for select to db_institution
 using(exists(select from events e where e.id=event_id and sana_can_manage(e.institution_id)));
create policy metrics_gateway_read on event_metrics for select to db_gateway using(true);
create policy metrics_gateway_add on event_metrics for insert to db_gateway
 with check(exists(select from events e where e.id=event_id and e.status='published'));
alter table outbox_events enable row level security;
create policy outbox_insert on outbox_events for insert to db_institution
 with check(exists(select from events e where e.id=event_id and sana_can_manage(e.institution_id,true)));
create policy outbox_worker on outbox_events for all to db_worker using(true) with check(true);

create function sana_login(normalized_email text) returns table(id uuid,password_hash text,role text,status text)
 language sql stable security definer set search_path=pg_catalog as $$
 select u.id,u.password_hash,u.role,u.status from public.users u where u.email=normalized_email
$$;
create function sana_register(normalized_email text,encoded_password text) returns uuid
 language sql security definer set search_path=pg_catalog as $$
 insert into public.users(id,email,password_hash) values(gen_random_uuid(),normalized_email,encoded_password) returning id
$$;
create function sana_refresh_owner(digest text) returns uuid
 language sql stable security definer set search_path=pg_catalog as $$
 select user_id from public.refresh_sessions where token_hash=digest
$$;
grant execute on function sana_login(text),sana_register(text,text),sana_refresh_owner(text) to db_gateway;
grant execute on function sana_group_access(uuid,boolean) to db_gateway,db_recommendation;
grant execute on function sana_actor() to db_group_owner;

alter function sana_is_admin() owner to db_auth_owner;
alter function sana_can_manage(uuid,boolean) owner to db_auth_owner;
alter function sana_login(text) owner to db_auth_owner;
alter function sana_register(text,text) owner to db_auth_owner;
alter function sana_refresh_owner(text) owner to db_auth_owner;
alter function sana_group_access(uuid,boolean) owner to db_group_owner;
alter view v_masked_users owner to db_mask_owner;
revoke execute on function sana_is_admin(),sana_can_manage(uuid,boolean),sana_login(text),sana_register(text,text),sana_refresh_owner(text),sana_group_access(uuid,boolean) from public;
