create function public.uf_commit(uid uuid, expected bigint, patch jsonb) returns void language plpgsql security definer set search_path='' as $$
declare rev bigint; r jsonb; c jsonb:=patch->'config'; v jsonb; k text; rid text; emp uuid; owner_id uuid; mode text; sid text;
begin
select revision into rev from public.uf_revision for update;
if rev<>expected then raise exception 'conflict'; end if;
select role into strict mode from uf.profiles where id=uid and active;
if patch?'profile' then
 v:=patch->'profile';
 if mode<>'student' then raise exception 'denied';end if;
 insert into uf.students values(uid,v->>'studentId',v) on conflict(id) do update set info=excluded.info where uf.students.number=excluded.number;
 if not found then raise exception 'conflict';end if;
end if;
if c is not null then
 if mode<>'super' then raise exception 'denied';end if;
 update uf.settings set info=c->'settings',states=c->'states';
 for k,v in select * from jsonb_each(c->'departments') loop
 insert into uf.departments values(k,v) on conflict(id) do update set info=v;
 end loop;
 for k,v in select * from jsonb_each(c->'categories') loop update uf.categories set info=v where id=k;end loop;
 for k,v in select * from jsonb_each(c->'deadlines') loop update uf.deadlines set info=v where category=k;end loop;
 for k,v in select * from jsonb_each(c->'routing') loop
 insert into uf.routing_rules values(k,v->>'category',v->>'dept',v) on conflict(id) do update set info=v,category=excluded.category,department=excluded.department;
 end loop;
 for k,v in select * from jsonb_each(c->'students') loop
 update uf.profiles set active=(v='"yes"') where id=(select id from uf.students where number=k) and role='student';
 end loop;
 for k,v in select * from jsonb_each(c->'staff') loop
 if exists(select 1 from uf.employees where id=k and info=v) then continue;end if;
 select id into emp from auth.users where lower(email)=lower(v->>'email') and email_confirmed_at is not null and deleted_at is null;
 if emp is null or exists(select 1 from uf.employees where id=k and account<>emp) or exists(select 1 from uf.students where id=emp) then raise exception 'verified_account_required';end if;
 update uf.profiles set role=v->>'role',active=(v->>'available')::boolean where id=emp and role in ('employee','student','department_manager');
 if not found then raise exception 'denied';end if;
 insert into uf.employees values(k,emp,v->>'email',v->>'department',v) on conflict(id) do update set info=v,department=excluded.department,email=excluded.email;
 end loop;
 insert into uf.audit_log(actor,entry) values(uid,c->'log'->0);
end if;
for r in select * from jsonb_array_elements(patch->'rows') loop
 rid:=r->>'id';
 select id into strict owner_id from uf.students where number=r->>'studentId';
 if mode='student' and owner_id<>uid then raise exception 'denied';end if;
 insert into uf.requests values(rid,owner_id,case when r->>'cat'='2' and r->>'intent'='question' then 'question' else r->>'cat' end,
 r->>'queue',r->>'assignedEmployeeId',(r->'history'->-1->>'status')::int,to_timestamp((r->>'submittedAt')::bigint/1000.0),to_timestamp((r->>'deadline')::bigint/1000.0),
 r-array['history','statusHistory','messages','events','scheduled','invitations','feedback','queue'])
 on conflict(id) do update set body=excluded.body,status=excluded.status,department=excluded.department,assignee=excluded.assignee
 where uf.requests.student=excluded.student and uf.requests.submitted_at=excluded.submitted_at and uf.requests.deadline is not distinct from excluded.deadline;
 if not found then raise exception 'conflict';end if;
 insert into uf.history select rid,ord,val from jsonb_array_elements(r->'history') with ordinality a(val,ord) on conflict(request_id,seq) do nothing;
insert into uf.messages select rid,ord,val from jsonb_array_elements(r->'messages') with ordinality a(val,ord) on conflict(request_id,seq) do nothing;
insert into uf.events select rid,ord,val from jsonb_array_elements(r->'events') with ordinality a(val,ord) on conflict(request_id,seq) do nothing;
insert into uf.scheduled select rid,ord,val from jsonb_array_elements(r->'scheduled') with ordinality a(val,ord) on conflict(request_id,seq) do update set entry=excluded.entry;
insert into uf.invitations select rid,ord,val from jsonb_array_elements(r->'invitations') with ordinality a(val,ord) on conflict(request_id,seq) do update set entry=excluded.entry;
 insert into uf.grouped_replies select distinct (e->>'batch')::uuid,uid,now() from jsonb_array_elements(r->'events') e where e?'batch' on conflict do nothing;
 if r?'feedback' then insert into uf.feedback values(rid,(r->'feedback'->>'rating')::int,r->'feedback'->>'text') on conflict do nothing;end if;
 if r?'escalatedAt' then update uf.escalations set acknowledged_at=to_timestamp((r->>'acknowledgedAt')::bigint/1000.0) where request_id=rid;end if;
 if r->>'status'='19' then insert into uf.placements values(rid) on conflict do nothing;end if;
 if r->>'reservation'='true' and r->>'status' not in ('19','21','22') then
 insert into uf.reservations values(rid) on conflict(request_id) do update set released_at=null;
 else update uf.reservations set released_at=now() where request_id=rid and released_at is null;end if;
end loop;
if (select count(*) from uf.reservations where released_at is null)+(select count(*) from uf.placements) > (select (info->>'capacity')::int from uf.settings) then raise exception 'noCapacity';end if;
insert into uf.receipts select uid,jsonb_array_elements_text(patch->'seen') on conflict do nothing;
insert into uf.internal_notes select (x->>'id')::uuid,x->>'requestId',uid,x from jsonb_array_elements(patch->'notes') x on conflict do nothing;
insert into uf.attachments(path,request_id,kind,actor) select x->>'path',x->>'id',x->>'kind',uid from jsonb_array_elements(patch->'files') x;
update public.uf_revision set revision=rev+1;
end $$;
revoke execute on function public.uf_commit(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.uf_commit(uuid,bigint,jsonb) to service_role;
create function uf.bootstrap(account uuid,requested text) returns void language plpgsql set search_path='' as $$
begin
perform 1 from public.uf_revision for update;
if requested not in ('super','lead') or (requested='super' and exists(select from uf.profiles where role='super')) then raise exception 'denied';end if;
update uf.profiles set role=requested where id=account and role='student' and active and exists(select from auth.users where id=account and email_confirmed_at is not null and deleted_at is null) and not exists(select from uf.students where id=account);
if not found then raise exception 'verified_unused_account_required';end if;
insert into uf.audit_log(entry) values(jsonb_build_object('page','bootstrap','id',account,'actor',current_user,'time',uf.ms(),'before','student','after',requested,'reason','Explicit operator approval'));
update public.uf_revision set revision=revision+1;
end $$;
revoke all on function uf.bootstrap(uuid,text) from public,anon,authenticated;
