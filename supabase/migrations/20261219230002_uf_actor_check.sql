-- Validate actor, department and ownership before invoking the atomic writer.
alter function public.uf_commit(uuid,bigint,jsonb) set schema uf;
revoke all on function uf.uf_commit(uuid,bigint,jsonb) from public,anon,authenticated,service_role;
create function public.uf_commit(uid uuid,expected bigint,patch jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare actor_role text; e uf.employees; item jsonb; prior uf.requests; op text:=patch->>'operation'; rev bigint;
begin
 select revision into rev from public.uf_revision for update;
 if expected is distinct from rev then raise exception 'conflict';end if;
 select role into strict actor_role from uf.profiles where id=uid and active;
 if actor_role='lead' or (patch?'config' and actor_role<>'super') or (patch?'profile' and actor_role<>'student') then raise exception 'denied';end if;
 if actor_role in ('employee','department_manager') then
  select * into strict e from uf.employees where account=uid and info->>'available'='true';
  if actor_role='employee' and op in ('assign','ack') then raise exception 'denied';end if;
 end if;
 for item in select * from jsonb_array_elements(patch->'rows') loop
  select * into prior from uf.requests where id=item->>'id';
  if prior.id is null then
   if actor_role<>'student' or item->>'assignedEmployeeId' is not null or (item->>'status')::int not in (0,10) then raise exception 'denied';end if;
  elsif actor_role='student' then
   if prior.student<>uid or prior.department is distinct from item->>'queue' or prior.assignee is distinct from item->>'assignedEmployeeId' or
    ((item->>'status')::int<>prior.status and (item->>'status')::int<>21 and prior.status not in (3,20,13)) then raise exception 'denied';end if;
  elsif actor_role<>'super' then
   if e.department<>prior.department or (actor_role='employee' and prior.assignee is not null and prior.assignee<>e.id)
    or (actor_role='employee' and item->>'assignedEmployeeId' is not null and item->>'assignedEmployeeId'<>e.id)
    then raise exception 'denied';end if;
  end if;
  if item->>'assignedEmployeeId' is not null and prior.assignee is distinct from item->>'assignedEmployeeId' and not exists(
    select from uf.employees h join uf.profiles p on h.account=p.id where h.id=item->>'assignedEmployeeId' and h.department=item->>'queue' and p.active
  ) then raise exception 'denied';end if;
 end loop;
 for item in select * from jsonb_array_elements(patch->'notes') loop
  if actor_role not in ('employee','department_manager') or not exists(select from uf.requests where id=item->>'requestId' and department=e.department and (assignee=e.id or actor_role='department_manager')) then raise exception 'denied';end if;
 end loop;
 perform uf.uf_commit(uid,expected,patch);
end $$;
revoke all on function public.uf_commit(uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.uf_commit(uuid,bigint,jsonb) to service_role;
