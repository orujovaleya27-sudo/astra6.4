create table uf.ai_cache (
 account uuid references uf.profiles(id), fingerprint text, started timestamptz default now() not null,
 result jsonb, primary key(account,fingerprint)
);
alter table uf.ai_cache enable row level security;
create index ai_budget on uf.ai_cache(started);
create table uf.ai_topics(request_id text primary key references uf.requests, department text not null, topic text not null check(topic in ('fee','who','start','skip')));
alter table uf.ai_topics enable row level security;
create function public.uf_ai_gate(uid uuid, fingerprint_key text, answer jsonb default null, matches jsonb default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare hit uf.ai_cache; item jsonb; added int:=0;
begin
 perform pg_advisory_xact_lock(51004812);
 if not exists(select from uf.profiles where id=uid and active) then raise exception 'denied';end if;
 if answer is null then
   delete from uf.ai_cache where started < now()-interval '24 hours';
   select * into hit from uf.ai_cache where account=uid and fingerprint=fingerprint_key;
   if found and hit.result is not null then return hit.result;end if;
   if found and hit.started>now()-interval '40 seconds' then return '{"error":"aiBusy"}';end if;
   if (select count(*) from uf.ai_cache where account=uid and started>now()-interval '1 minute')>=6 or
      (select count(*) from uf.ai_cache where account=uid)>=50 or (select count(*) from uf.ai_cache)>=200 then return '{"error":"aiLimit"}';end if;
   insert into uf.ai_cache(account,fingerprint) values(uid,fingerprint_key) on conflict(account,fingerprint) do update set started=now(),result=null;
   return '{}';
 end if;
 if matches is not null then
   for item in select * from jsonb_array_elements(matches) loop
     insert into uf.ai_topics select r.id,r.department,item->>'topic' from uf.requests r join uf.employees e on e.department=r.department
      where e.account=uid and r.id=item->>'id' and r.category='question' and r.status in (0,1,2)
      and (r.assignee is null or r.assignee=e.id or e.info->>'role'='department_manager')
      and not exists(select from uf.messages where request_id=r.id)
      on conflict(request_id) do update set topic=excluded.topic,department=excluded.department;
     if found then added:=added+1;end if;
   end loop;
   if added>0 then update public.uf_revision set revision=revision+1 where singleton is true; end if;
 end if;
 update uf.ai_cache set result=answer where account=uid and fingerprint=fingerprint_key;
 return answer;
end $$;
revoke all on function public.uf_ai_gate(uuid,text,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.uf_ai_gate(uuid,text,jsonb,jsonb) to service_role;
CREATE OR REPLACE FUNCTION uf.items()
 RETURNS SETOF jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select (r.body-'semanticTopic') || jsonb_strip_nulls(jsonb_build_object(
 'semanticTopic',(select topic from uf.ai_topics where request_id=r.id and department=r.department), 'history',(select jsonb_agg(entry order by seq) from uf.history where request_id=r.id),
'messages',(select jsonb_agg(entry order by seq) from uf.messages where request_id=r.id),
'events',(select jsonb_agg(entry order by seq) from uf.events where request_id=r.id),
'scheduled',(select jsonb_agg(entry order by seq) from uf.scheduled where request_id=r.id),
'invitations',(select jsonb_agg(entry order by seq) from uf.invitations where request_id=r.id),
 'feedback',(select jsonb_build_object('rating',rating,'text',comment) from uf.feedback where request_id=r.id))) from uf.requests r order by submitted_at desc $function$
;
