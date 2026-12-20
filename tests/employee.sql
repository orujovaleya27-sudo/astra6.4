begin;
do $$
declare
  admin_id uuid:=gen_random_uuid(); worker uuid:=gen_random_uuid(); eid text:=gen_random_uuid()::text;
  emp jsonb; cfg jsonb; state jsonb; rev bigint;
begin
  insert into auth.users(id,email,email_confirmed_at) values(admin_id,admin_id||'@example.com',now()),(worker,worker||'@example.com',now());
  update uf.profiles set role='super' where id=admin_id;
  set local role service_role;
  state:=public.uf_read(admin_id);
  rev:=(state->>'revision')::bigint;
  emp:=jsonb_build_object('id',eid,'email',worker||'@example.com','name','Test','department','p1','role','employee','available',true,'categories',jsonb_build_array(1));
  cfg:=jsonb_build_object('staff',jsonb_build_object(eid,emp),'log',jsonb_build_array(jsonb_build_object('page','staff','id',eid)));
  begin
    perform public.uf_commit(worker,rev,jsonb_build_object('operation','staff','config',cfg));
    raise exception 'self-promotion';
  exception when others then if sqlerrm<>'denied' then raise;end if;end;
  perform public.uf_commit(admin_id,rev,jsonb_build_object('operation','staff','config',cfg));
  state:=public.uf_read(worker);
  if state->>'employee' is distinct from eid or state->>'role' is distinct from 'employee' or (state->>'active')::boolean is not true or public.uf_read(admin_id)->'config'->'staff'->eid is distinct from emp then raise exception 'staff linkage failed';end if;
  reset role;
  if not exists(select from uf.memberships where account=worker and department='p1' and role='employee') then raise exception 'missing membership';end if;
  cfg:=jsonb_set(cfg,array['staff',eid,'role'],'"department_manager"');
  perform public.uf_commit(admin_id,rev+1,jsonb_build_object('operation','staff','config',cfg));
  if public.uf_read(worker)->>'role' is distinct from 'department_manager' then raise exception 'role mismatch';end if;
  cfg:=jsonb_set(cfg,array['staff',eid,'available'],'false');
  perform public.uf_commit(admin_id,rev+2,jsonb_build_object('operation','staff','config',cfg));
  if public.uf_read(worker)->>'active' is distinct from 'false' then raise exception 'deactivation failed';end if;
end $$;
rollback;
select 'passed' as result;
