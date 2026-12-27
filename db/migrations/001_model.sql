alter default privileges revoke execute on functions from public;

create table users (
 id uuid primary key default gen_random_uuid(), email text not null constraint uq_users_email unique,
 password_hash text not null, role text not null default 'citizen',
 status text not null default 'active' check (status in ('active','suspended')),
 created_at timestamptz not null default now(),
 constraint ck_user_role check(role in ('citizen','institution','admin')),
 check(email=lower(btrim(email)))
);
create table cities (
 id uuid primary key default gen_random_uuid(), name text not null, code text not null unique,
 latitude float8, longitude float8
);
create table districts (
 id uuid primary key default gen_random_uuid(), city_id uuid not null references cities, name text not null,
 latitude float8, longitude float8, constraint uq_district_city_name unique(city_id,name), unique(id,city_id)
);
create table categories (id uuid primary key default gen_random_uuid(), name text not null unique, active boolean not null default true);
create table interests (id uuid primary key default gen_random_uuid(), name text not null unique);
create table user_profiles (
 user_id uuid primary key references users on delete cascade, display_name text not null,
 age_min smallint, age_max smallint, city_id uuid references cities, district_id uuid, occupation text, education text,
 budget numeric(12,2) check(budget>=0), max_distance_km numeric(8,2) check(max_distance_km>=0),
 accessibility text, onboarding_done boolean not null default false, availability_declared boolean not null default false,
 free_first boolean not null default false,
 foreign key(district_id,city_id) references districts(id,city_id), check(district_id is null or city_id is not null),
 constraint ck_profile_age check(age_min between 0 and 120 and age_max between age_min and 120 or age_min is null and age_max is null)
);
alter table user_profiles add check ((age_min is null) = (age_max is null));
create table refresh_sessions (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users on delete cascade,
 family_id uuid not null, token_hash text not null unique, expires_at timestamptz not null,
 used_at timestamptz, revoked_at timestamptz
);
create index ix_refresh_family on refresh_sessions(family_id);
create table user_interests (user_id uuid references users on delete cascade, interest_id uuid references interests, primary key(user_id,interest_id));
create table user_categories (user_id uuid references users on delete cascade, category_id uuid references categories, primary key(user_id,category_id));
create table user_availability (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users on delete cascade,
 weekday smallint not null, local_start time not null, local_end time not null,
 constraint ck_availability check(weekday between 1 and 7 and local_end>local_start),
 unique(user_id,weekday,local_start,local_end)
);
create table goals (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users on delete cascade,
 title text not null, status text not null default 'active' check(status in ('active','completed'))
);
create table goal_categories (goal_id uuid references goals on delete cascade, category_id uuid references categories, primary key(goal_id,category_id));
create table institutions (
 id uuid primary key default gen_random_uuid(), name text not null, city_id uuid not null references cities,
 official_url text, verification_status text not null default 'pending' check(verification_status in ('pending','verified','rejected')),
 verified_at timestamptz, verified_by uuid references users, demo boolean not null default false, active boolean not null default true
);
create table institution_application_hosts (
 institution_id uuid references institutions on delete cascade, hostname text not null,
 primary key(institution_id,hostname), check(hostname=lower(hostname))
);
create table institution_members (
 institution_id uuid references institutions on delete cascade, user_id uuid references users on delete cascade,
 permission text not null default 'editor' check(permission in ('editor','reader')),
 status text not null default 'active' check(status in ('active','revoked')),
 primary key(institution_id,user_id)
);
create table venues (
 id uuid primary key default gen_random_uuid(), district_id uuid not null references districts,
 name text not null, address text, latitude float8, longitude float8, accessibility_info text,
 constraint ck_venue_coordinates check((latitude is null and longitude is null) or
   (latitude is not null and longitude is not null and latitude between -90 and 90 and longitude between -180 and 180)),
 unique(id,district_id)
);
create table venue_hours (
 id uuid primary key default gen_random_uuid(), venue_id uuid not null references venues on delete cascade,
 weekday smallint not null check(weekday between 1 and 7), opens time not null, closes time not null,
 source text not null, updated_at timestamptz not null default now(), check(closes>opens), unique(venue_id,weekday,opens,closes)
);
create function fn_search_text(input text) returns text language sql immutable strict
 set search_path = pg_catalog as $$
 select lower(translate(input,'IİıÇĞÖŞÜçğöşü','iiiCGOSUcgosu'::text))
 $$;

create table events (
 id uuid primary key default gen_random_uuid(), institution_id uuid not null references institutions,
 category_id uuid not null references categories, city_id uuid not null references cities,
 district_id uuid, venue_id uuid, title text not null, description text not null,
 starts_at timestamptz, ends_at timestamptz, fee numeric(12,2), capacity integer, min_age smallint, max_age smallint,
 application_required text not null default 'unknown' check(application_required in ('yes','no','unknown')),
 application_deadline timestamptz, application_url text,
 requirements_status text not null default 'unknown' check(requirements_status in ('complete','unknown')),
 environment text not null default 'unknown' check(environment in ('indoor','outdoor','unknown')),
 accessibility_info text, status text not null default 'draft', version integer not null default 1 check(version>0),
 published_at timestamptz, updated_at timestamptz not null default now(),
 source text not null default 'institution', demo boolean not null default false, cancellation_reason text,
 search_title text generated always as (fn_search_text(title)) stored,
 foreign key(district_id,city_id) references districts(id,city_id),
 foreign key(venue_id,district_id) references venues(id,district_id), check(venue_id is null or district_id is not null),
 constraint ck_event_dates check(ends_at>starts_at), constraint ck_event_deadline check(application_deadline<=starts_at),
 constraint ck_event_fee check(fee>=0), constraint ck_capacity check(capacity>0),
 constraint ck_event_age check((min_age is null or min_age between 0 and 120) and (max_age is null or max_age between 0 and 120) and (min_age is null or max_age is null or min_age<=max_age)),
 constraint ck_event_status check(status in ('draft','published','cancelled','archived')),
 check(length(btrim(title)) between 1 and 180), check(application_url is null or application_url ~ '^https://')
);
create table event_interests (event_id uuid references events on delete cascade, interest_id uuid references interests, primary key(event_id,interest_id));
create table event_requirements (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references events on delete cascade,
 kind text not null check(kind in ('occupation','education','manual')), value text, description text not null,
 operator text not null default 'eq' check(operator in ('eq','neq','manual')),
 required boolean not null default true,
 check(kind='manual' and operator='manual' or kind<>'manual' and operator in ('eq','neq') and value is not null),
 unique nulls not distinct(event_id,kind,value,description,operator,required)
);
create table event_documents (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references events on delete cascade,
 name text not null, required boolean not null default true, unique(event_id,name,required)
);
create table favorites (user_id uuid references users on delete cascade, event_id uuid references events, created_at timestamptz not null default now(), primary key(user_id,event_id));
create table institution_follows (user_id uuid references users on delete cascade, institution_id uuid references institutions, created_at timestamptz not null default now(), primary key(user_id,institution_id));
create table calendar_entries (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users on delete cascade,
 event_id uuid not null references events, created_at timestamptz not null default now(), unique(user_id,event_id)
);
create table attendance_history (
 user_id uuid references users on delete cascade, event_id uuid references events,
 attended_at timestamptz not null, self_reported boolean not null default true check(self_reported), primary key(user_id,event_id)
);
create table document_checklists (
 user_id uuid references users on delete cascade, document_id uuid references event_documents on delete cascade,
 checked_at timestamptz not null default now(), primary key(user_id,document_id)
);
create table requirement_checklists (
 user_id uuid references users on delete cascade, requirement_id uuid references event_requirements on delete cascade,
 checked_at timestamptz not null default now(), primary key(user_id,requirement_id)
);
create table shared_groups (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references users, title text not null,
 expires_at timestamptz not null, active boolean not null default true, version integer not null default 1
);
create table shared_group_members (
 group_id uuid references shared_groups on delete cascade, user_id uuid references users,
 consent_at timestamptz, status text not null default 'active' check(status in ('active','left')),
 joined_at timestamptz not null default now(), primary key(group_id,user_id)
);
create table group_invites (
 id uuid primary key default gen_random_uuid(), group_id uuid not null references shared_groups on delete cascade,
 token_hash text not null unique, expires_at timestamptz not null, used_at timestamptz, used_by uuid references users
);
create table places (
 id uuid primary key default gen_random_uuid(), venue_id uuid not null references venues, category_id uuid not null references categories,
 name text not null, description text not null, estimated_fee numeric(12,2) check(estimated_fee>=0),
 duration_minutes integer check(duration_minutes>0), environment text not null default 'unknown' check(environment in ('indoor','outdoor','unknown')),
 source text not null, demo boolean not null default false, updated_at timestamptz not null default now()
);
create table plans (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references users,
 group_id uuid references shared_groups, city_id uuid not null references cities,
 kind text not null check(kind in ('activity','travel')), start_date date not null, end_date date not null,
 local_start time not null, local_end time not null, budget numeric(12,2) not null,
 budget_scope text not null check(budget_scope in ('daily','period')),
 transport_mode text not null check(transport_mode in ('foot','driving')),
 version integer not null default 1, known_total numeric(12,2) not null, transport_unknown boolean not null,
 options jsonb not null default '{}', created_at timestamptz not null default now(),
 constraint ck_plan_budget check(budget>=0),
 check(end_date-start_date in (0,6)), check(local_end>local_start)
);
create table plan_items (
 id uuid primary key default gen_random_uuid(), plan_id uuid not null references plans on delete cascade,
 event_id uuid references events, place_id uuid references places, sequence integer not null check(sequence>=0),
 starts_at timestamptz not null, ends_at timestamptz not null, created_at timestamptz not null default now(),
 event_version integer, fee numeric(12,2) not null check(fee>=0),
 travel_seconds integer check(travel_seconds>=0), travel_cost numeric(12,2) check(travel_cost>=0),
 constraint ck_plan_item_target check((event_id is null) <> (place_id is null)),
 constraint uq_plan_sequence unique(plan_id,sequence), check(ends_at>starts_at)
);
create table notifications (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references users on delete cascade,
 event_id uuid references events, institution_id uuid references institutions, type text not null, message text not null,
 created_at timestamptz not null default now(), read_at timestamptz, dedupe_key text not null unique
);
create table outbox_events (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references events, type text not null,
 event_version integer not null, payload jsonb not null default '{}',
 status text not null default 'pending' check(status in ('pending','done','failed')),
 attempts integer not null default 0, available_at timestamptz not null default now(),
 created_at timestamptz not null default now(), dedupe_key text not null unique
);
create table event_reports (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references events, user_id uuid not null references users,
 reason text not null, description text, status text not null default 'open',
 reviewed_by uuid references users, reviewed_at timestamptz, created_at timestamptz not null default now(),
 constraint ck_report_status check(status in ('open','in_review','resolved','rejected'))
);
create table event_metrics (
 id uuid primary key default gen_random_uuid(), event_id uuid not null references events,
 metric_type text not null, occurred_at timestamptz not null default now(), session_key text not null,
 exposure_id uuid references event_metrics, dedupe_key text not null unique,
 constraint ck_metrics_type check(metric_type in ('impression','view','apply_click'))
);
create table provider_cache (
 provider text not null, cache_key text not null, response jsonb not null,
 fetched_at timestamptz not null default now(), expires_at timestamptz not null, primary key(provider,cache_key)
);
create table demo_config (name text primary key, value text not null);
create index ix_event_institution on events(institution_id,status);
create index ix_event_category_start on events(category_id,starts_at);
create index ix_event_active on events(city_id,starts_at,id) where status='published';
create index ix_event_search on events using gin(search_title gin_trgm_ops);
create index ix_venue_district on venues(district_id);
create index ix_notifications_user on notifications(user_id,read_at,created_at desc);
create index ix_metrics_event on event_metrics(event_id,metric_type,occurred_at);
create index ix_outbox_ready on outbox_events(status,available_at);
create index ix_favorite_event on favorites(event_id);
create index ix_calendar_event on calendar_entries(event_id);
create index ix_plans_group on plans(group_id);
create index ix_plan_event on plan_items(event_id);
create index ix_follows_institution on institution_follows(institution_id);
create index ix_event_documents on event_documents(event_id);
create index ix_event_requirements on event_requirements(event_id);
create index ix_member_user on institution_members(user_id);
