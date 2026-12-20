begin;
do $$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); rev bigint; d jsonb; res jsonb; rid text:='check-'||a; t bigint:=uf.ms();
begin
insert into auth.users(id,email,email_confirmed_at) values(a,a||'@example.com',now()),(b,b||'@example.com',now());
select revision into rev from public.uf_revision;
perform public.uf_commit(a,rev,jsonb_build_object('profile',jsonb_build_object('studentId',a)));
d:=jsonb_build_object('id',rid,'studentId',a,'version',1,'status',0,'queue','p1','cat',1,'submittedAt',t-20000,'deadline',t-10000,'history',jsonb_build_array(jsonb_build_object('status',0,'time',t-20000)));
perform public.uf_commit(a,rev+1,jsonb_build_object('rows',jsonb_build_array(d)));
begin
 perform public.uf_commit(b,rev+1,'{}');
 raise exception 'failed stale protection';
exception when others then if sqlerrm<>'conflict' then raise;end if; end;
perform uf.monitor();perform uf.monitor();
res:=public.uf_read(a);
if (select count(*) from uf.escalations where request_id=rid)<>1 or (select count(*) from uf.events where request_id=rid)<>1 then raise exception 'bad escalation';end if;
if not exists(select from jsonb_array_elements(res->'rows') item where item->>'id'=rid and item?'escalatedAt') then raise exception 'missing snapshot';end if;
-- Exercise the service RPC against different principals inside the uncommitted fixture.
select revision into rev from public.uf_revision;
begin
 perform public.uf_commit(b,rev,jsonb_build_object('rows',jsonb_build_array(d)));
 raise exception 'cross-student write allowed';
exception when others then if sqlerrm<>'denied' then raise;end if;end;
begin
 perform public.uf_commit(a,rev,'{"config":{"staff":{}}}');
 raise exception 'role escalation allowed';
exception when others then if sqlerrm<>'denied' then raise;end if;end;
begin
 perform public.uf_commit(a,rev,'{"notes":[{}]}');
 raise exception 'student note allowed';
exception when others then if sqlerrm<>'denied' then raise;end if;end;
perform uf.bootstrap(b,'lead');
select revision into rev from public.uf_revision;
begin
 perform public.uf_commit(b,rev,'{}');
 raise exception 'leadership write allowed';
exception when others then if sqlerrm<>'denied' then raise;end if;end;
update uf.profiles set role='employee' where id=b;
insert into uf.employees values(b::text,b,b||'@example.com','p6','{"available":true}');
select item||jsonb_build_object('queue','p1','assignedEmployeeId',b) into d from uf.items() item where item->>'id'=rid;
begin
 perform public.uf_commit(b,rev,jsonb_build_object('operation','claim','rows',jsonb_build_array(d)));
 raise exception 'wrong department allowed';
exception when others then if sqlerrm<>'denied' then raise;end if;end;
update uf.employees set department='p1' where account=b;
perform public.uf_commit(b,rev,jsonb_build_object('operation','claim','rows',jsonb_build_array(d)));
if not exists(select from uf.requests where id=rid and assignee=b::text) then raise exception 'claim failed';end if;
begin
 perform public.uf_commit(b,rev,jsonb_build_object('operation','claim','rows',jsonb_build_array(d)));
 raise exception 'stale claim allowed';
exception when others then if sqlerrm<>'conflict' then raise;end if;end;
select revision into rev from public.uf_revision;
rid:='dorm-'||a;
d:=jsonb_build_object('id',rid,'studentId',a,'version',1,'status',10,'queue','housingOffice','cat',2,'submittedAt',t-20000,'history',jsonb_build_array(jsonb_build_object('status',10,'time',t-20000)));
perform public.uf_commit(a,rev,jsonb_build_object('rows',jsonb_build_array(d)));
update uf.employees set department='housingOffice' where account=b;
d:=d||jsonb_build_object('assignedEmployeeId',b,'status',13,'reservation',true,'invitations',jsonb_build_array(jsonb_build_object('state','pendingInvite','until',t-1)),'history',(d->'history')||jsonb_build_object('status',13,'time',t-1000));
update uf.settings set info=info||'{"capacity":"0"}';
begin
 perform public.uf_commit(b,rev+1,jsonb_build_object('rows',jsonb_build_array(d)));
 raise exception 'overbooking allowed';
exception when others then if sqlerrm<>'noCapacity' then raise;end if;end;
update uf.settings set info=info||'{"capacity":"1"}';
perform public.uf_commit(b,rev+1,jsonb_build_object('rows',jsonb_build_array(d)));
perform uf.monitor();perform uf.monitor();
if not exists(select from uf.requests where id=rid and status=12 and deadline is null) or not exists(select from uf.reservations where request_id=rid and released_at is not null) or (select count(*) from uf.events where request_id=rid and entry->>'action'='expiredInvite')<>1 then raise exception 'expiry error';end if;
if has_function_privilege('authenticated','public.uf_read(uuid)','execute') or has_function_privilege('anon','public.uf_commit(uuid,bigint,jsonb)','execute') or has_schema_privilege('authenticated','uf','usage') then raise exception 'permission error';end if;
end $$;
rollback;
select 'rollback checks passed' as result, (select count(*) from uf.requests) as requests;
