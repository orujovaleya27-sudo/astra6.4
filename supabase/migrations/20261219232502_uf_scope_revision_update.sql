-- PostgREST loads safeupdate. An unqualified counter update rolls back the entire save.
do $migration$
declare
  definition text := pg_get_functiondef('uf.uf_commit(uuid,bigint,jsonb)'::regprocedure);
  statement text := 'update public.uf_revision set revision=rev+1;';
begin
  if position(statement in definition)=0 then
    raise exception 'Unexpected revision writer definition';
  end if;
  execute replace(definition,statement,'update public.uf_revision set revision=rev+1 where singleton is true;');
end $migration$;
