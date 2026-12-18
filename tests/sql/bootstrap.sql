-- Isolated PostgreSQL fixture prerequisites, NOT a replacement for full Supabase validation.
create role anon; create role authenticated; create role service_role;
create schema auth; create schema storage;
create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema public,auth,storage to authenticated,anon,service_role;
create table public.sessions(id uuid primary key,owner_id uuid not null,status text not null,unique(id,owner_id));
create table public.answers(id uuid primary key,owner_id uuid not null,session_id uuid not null,position int not null,unique(id,owner_id));
create table public.audit_events(id uuid default gen_random_uuid(),owner_id uuid,event_type text,entity_type text,entity_id uuid);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text,created_at timestamptz default now(),unique(bucket_id,name));
alter table storage.objects enable row level security;
