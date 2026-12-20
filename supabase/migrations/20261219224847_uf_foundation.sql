create schema uf;
revoke all on schema uf from public,anon,authenticated;
create table uf.faculties(id text primary key, title text unique not null);
insert into uf.faculties values ('applied-math','Tətbiqi riyaziyyat və kibernetika'),('physics','Fizika'),('history','Tarix'),('law','Hüquq');
create table uf.departments(id text primary key, info jsonb not null default '{}');
insert into uf.departments select 'dean:'||id,'{}' from uf.faculties;
insert into uf.departments(id) values ('p0'),('p1'),('housingOffice'),('p3'),('p4'),('p5'),('p6');
create table uf.categories(id text primary key, destination text references uf.departments, info jsonb not null default '{}');
insert into uf.categories(id,destination) values ('0',null),('1','p1'),('2','housingOffice'),('question','housingOffice'),('3','p3'),('4','p4'),('5','p5'),('6','p6');
create table uf.routing_rules(id text primary key,category text references uf.categories, department text references uf.departments, info jsonb not null);
create table uf.deadlines(category text primary key references uf.categories, info jsonb not null);
insert into uf.deadlines select id,jsonb_build_object('hours','48','warning','12','active',case when id in ('question','2') then 'no' else 'yes' end) from uf.categories;
create table uf.settings(id boolean primary key default true check(id), info jsonb not null,states jsonb not null default '{}');
insert into uf.settings(info) values ('{"capacity":"8","validity":"48","limit":"8","language":"az","escalate":"yes","notify":"yes"}');
create table uf.profiles(id uuid primary key references auth.users, role text not null default 'student' check(role in ('student','super','lead','employee','department_manager')), active boolean not null default true,created_at timestamptz default now());
create table uf.students(id uuid primary key references uf.profiles, number text unique not null,info jsonb not null);
create table uf.employees(id text primary key, account uuid unique references uf.profiles, email text unique not null,department text not null references uf.departments, info jsonb not null);
create table uf.requests(id text primary key,student uuid not null references uf.students,category text not null references uf.categories,department text not null references uf.departments,assignee text references uf.employees,status int not null,submitted_at timestamptz not null,deadline timestamptz,body jsonb not null,check(category<>'2' or deadline is null));
create index uf_queue on uf.requests(department,status);
create index uf_student on uf.requests(student);
create index uf_due on uf.requests(deadline) where status not in (5,19,21,22);
create index uf_owner on uf.requests(assignee);
create table uf.audit_log(id bigint generated always as identity primary key,actor uuid references auth.users, occurred_at timestamptz default clock_timestamp(),entry jsonb not null);
create table uf.internal_notes(id uuid primary key,request_id text references uf.requests,actor uuid not null references uf.profiles,entry jsonb not null);
create table uf.feedback(request_id text primary key references uf.requests, rating int check(rating between 1 and 5),comment text,created_at timestamptz default now());
create table uf.escalations(request_id text primary key references uf.requests,raised_at timestamptz not null,acknowledged_at timestamptz);
create table uf.grouped_replies(id uuid primary key,actor uuid references uf.profiles,created_at timestamptz default now());
create table uf.attachments(path text primary key,request_id text references uf.requests,kind text not null,actor uuid references uf.profiles,created_at timestamptz default now());
create table uf.receipts(account uuid references uf.profiles,notice text,primary key(account,notice));
create table uf.reservations(request_id text primary key references uf.requests,created_at timestamptz default now(),released_at timestamptz);
create table uf.placements(request_id text primary key references uf.requests,created_at timestamptz default now());
create table uf.capacity_releases(id uuid primary key,entry jsonb not null);
create table uf.history(request_id text references uf.requests,seq int,entry jsonb not null,primary key(request_id,seq));
create table uf.messages(request_id text references uf.requests,seq int,entry jsonb not null,primary key(request_id,seq));
create table uf.events(request_id text references uf.requests,seq int,entry jsonb not null,primary key(request_id,seq));
create table uf.scheduled(request_id text references uf.requests,seq int,entry jsonb not null,primary key(request_id,seq));
create table uf.invitations(request_id text references uf.requests,seq int,entry jsonb not null,primary key(request_id,seq));
create view uf.assignments as select * from uf.events where entry->>'action' in ('assign','claim');
create view uf.transfers as select * from uf.events where entry->>'action'='forward';
create view uf.notifications as select * from uf.events where entry ? 'visible' or entry->>'action'='escalated';
create view uf.dormitory_applications as select * from uf.requests where category='2';
create view uf.waiting_list as select * from uf.dormitory_applications where status=12;
create view uf.interviews as select * from uf.scheduled where entry->>'kind'='interview';
create view uf.documents as select * from uf.attachments where kind='generated';
create view uf.memberships as select account,department,info->>'role' as role from uf.employees;
create table public.uf_revision(singleton boolean primary key default true check(singleton),revision bigint not null default 0);
insert into public.uf_revision default values;
alter table public.uf_revision enable row level security;
revoke all on public.uf_revision from public,anon,authenticated;
grant select on public.uf_revision to authenticated;
create policy pulse on public.uf_revision for select to authenticated using (true);
alter publication supabase_realtime add table public.uf_revision;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('uf-private','uf-private',false,6291456,array['application/pdf','image/jpeg','image/png']);
create policy uf_no_direct_access on storage.objects as restrictive for all to anon, authenticated using(bucket_id <> 'uf-private') with check(bucket_id <> 'uf-private');
create function uf.register() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into uf.profiles(id) values(new.id); return new; end $$;
create trigger uf_register after insert on auth.users for each row execute function uf.register();
insert into uf.profiles(id) select id from auth.users on conflict do nothing;
create function uf.ms() returns bigint language sql volatile set search_path='' as $$select floor(extract(epoch from clock_timestamp())*1000)::bigint$$;
create function uf.items() returns setof jsonb language sql stable set search_path='' as $$
 select r.body || jsonb_strip_nulls(jsonb_build_object(
 'history',(select jsonb_agg(entry order by seq) from uf.history where request_id=r.id),
'messages',(select jsonb_agg(entry order by seq) from uf.messages where request_id=r.id),
'events',(select jsonb_agg(entry order by seq) from uf.events where request_id=r.id),
'scheduled',(select jsonb_agg(entry order by seq) from uf.scheduled where request_id=r.id),
'invitations',(select jsonb_agg(entry order by seq) from uf.invitations where request_id=r.id),
 'feedback',(select jsonb_build_object('rating',rating,'text',comment) from uf.feedback where request_id=r.id))) from uf.requests r order by submitted_at desc $$;
create function public.uf_read(uid uuid) returns jsonb language sql stable security definer set search_path='' as $$
select jsonb_build_object('revision',(select revision from public.uf_revision),'role',p.role,'active',p.active,'email',u.email,'profile',s.info,
'employee',(select id from uf.employees where account=uid),
'rows',coalesce((select jsonb_agg(x) from uf.items() x),'[]'),
'notes',(select jsonb_agg(entry) from uf.internal_notes),
'seen',(select jsonb_agg(notice) from uf.receipts where account=uid),
'places',(select jsonb_agg(entry) from uf.capacity_releases),
'config',jsonb_build_object(
'staff',(select jsonb_object_agg(id,info) from uf.employees),
'students',(select jsonb_object_agg(number,case when a.active then 'yes' else 'no' end) from uf.students b join uf.profiles a using(id)),
'departments',(select jsonb_object_agg(id,info) from uf.departments),
'categories',(select jsonb_object_agg(id,info) from uf.categories where info<>'{}'),
'deadlines',(select jsonb_object_agg(category,info) from uf.deadlines),
'routing',(select jsonb_object_agg(id,info) from uf.routing_rules),
'settings',t.info,'states',t.states,'log',(select jsonb_agg(entry order by id desc) from uf.audit_log)))
from uf.profiles p join auth.users u on p.id=u.id left join uf.students s on s.id=p.id cross join uf.settings t
where p.id=uid and u.email_confirmed_at is not null and u.deleted_at is null $$;
revoke execute on function public.uf_read(uuid) from public,anon,authenticated;
grant execute on function public.uf_read(uuid) to service_role;
revoke all on all functions in schema uf from public,anon,authenticated;
