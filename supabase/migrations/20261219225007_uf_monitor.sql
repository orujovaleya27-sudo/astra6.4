create extension if not exists pg_cron;
create function uf.monitor() returns void language plpgsql set search_path='' as $$
declare r uf.requests; stamp bigint; expire boolean; op text; touched boolean:=false; event jsonb;
begin
if not exists(select from uf.requests where status not in(5,19,21,22) and (deadline<=now() or status=13)) then return;end if;
perform 1 from public.uf_revision for update;
stamp:=uf.ms();
for r in select * from uf.requests where status not in(5,19,21,22) and ((deadline<=now() and not(body?'escalatedAt') and (select info->>'escalate' from uf.settings)<>'no') or status=13) loop
 expire:=r.status=13;
 if expire then
 update uf.invitations set entry=entry||jsonb_build_object('state','expiredInvite','changed',stamp) where request_id=r.id and entry->>'state'='pendingInvite' and (entry->>'until')::bigint<=stamp and seq=(select max(seq) from uf.invitations where request_id=r.id);
 if not found then continue;end if;
 update uf.reservations set released_at=now() where request_id=r.id and released_at is null;
 update uf.scheduled set entry=entry||'{"cancelled":true,"phase":"cancelled"}' where request_id=r.id and entry->>'kind'='initialMeeting' and entry->>'phase' not in ('held','cancelled','postponed');
 insert into uf.history select r.id,max(seq)+1,jsonb_build_object('status',12,'time',stamp,'department',r.department) from uf.history where request_id=r.id;
 r.body:=(r.body-'appointment')||'{"status":12,"reservation":false,"notice":"expiredInvite","read":false}';
 op:='expiredInvite';
 else
 insert into uf.escalations values(r.id,now(),null) on conflict do nothing;
 if not found then continue;end if;
 r.body:=r.body||jsonb_build_object('escalatedAt',stamp);
 op:='escalated';
 end if;
 event:=jsonb_strip_nulls(jsonb_build_object('id',gen_random_uuid(),'requestId',r.id,'actorId','system','role','system','time',stamp,'department',r.department,'action',op,'previous',r.status,'next',case when expire then 12 else r.status end,'visible',case when expire then op end,'target',r.assignee));
 insert into uf.events select r.id,coalesce(max(seq),0)+1,event from uf.events where request_id=r.id;
 update uf.requests set status=case when expire then 12 else r.status end,body=r.body||jsonb_build_object('version',coalesce((r.body->>'version')::int,0)+1,'updatedAt',stamp) where id=r.id;
 touched:=true;
end loop;
if touched then update public.uf_revision set revision=revision+1;end if;
end $$;
revoke all on function uf.monitor() from public,anon,authenticated;
select cron.schedule('uf-monitor','* * * * *','select uf.monitor()');
