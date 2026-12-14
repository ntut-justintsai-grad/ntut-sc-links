-- Upgrade existing member-terms deployment. No personnel data is stored in this file.
begin;
create or replace function public.sc_action(req jsonb, actor text, google_id text)
returns jsonb language plpgsql security invoker set search_path='' as $body$
declare
 a text:=req->>'action';
 target text:=lower(trim(req->>'email'));
 scope text;
 s public.sc_site;
 today date:=(now() at time zone 'Asia/Taipei')::date;
 items jsonb;
 starts date;
 ends date;
 removing_anchor boolean;
 item jsonb;
 added int:=0;
begin
 if a='live' then
   return (select live from public.sc_site where id=1);
 elsif a='click' then
   if exists(select from public.sc_site, jsonb_array_elements(live->'links') as x where x->>'id'=req->>'id') then
     insert into public.sc_counts as c values(today,req->>'id',1)
     on conflict(day,id) do update set clicks=c.clicks+1;
   end if;
   return '{"ok":true}';
 end if;
 if coalesce(google_id,'')='' or coalesce(actor,'')='' then return '{"error":"denied"}'; end if;
 -- Order member writes and publication consistently, including concurrent revocations.
 select * into strict s from public.sc_site where id=1 for update;
 select role into scope from public.sc_members
 where email=actor and (subject is null or subject=google_id)
   and (start_on is null or start_on<=today) and (end_on is null or end_on>=today) for update;
 if scope is null then return '{"error":"denied"}'; end if;
 update public.sc_members set subject=google_id where email=actor and subject is null;
 if a='open' then
   return jsonb_build_object('email',actor,'role',scope,'draft',s.draft,'live',s.live,
      'version',s.version,'published',s.published_at);
 elsif a in ('save','publish') then
   if a='publish' and scope not in ('owner','publisher') then return '{"error":"denied"}'; end if;
   if (req->>'version')::int is distinct from s.version then return '{"error":"conflict"}'; end if;
   if a='save' then
     update public.sc_site set draft=req->'doc',version=version+1 where id=1 returning * into s;
   else
     select coalesce(jsonb_agg(x order by ordinal),'[]'::jsonb) into items
      from jsonb_array_elements(s.draft->'links') with ordinality as el(x,ordinal) where x->'visible'='true'::jsonb;
     update public.sc_site set live=jsonb_set(draft,'{links}',items),version=version+1,published_at=now()
      where id=1 returning * into s;
   end if;
   return jsonb_build_object('version',s.version,'published',s.published_at);
 elsif a='stats' then
   select jsonb_object_agg(id, jsonb_build_array(t,d7,d30,total)) into items from
    (select id,coalesce(sum(clicks) filter(where day=today),0) t,
      coalesce(sum(clicks) filter(where day>=today-6),0) d7,
      coalesce(sum(clicks) filter(where day>=today-29),0) d30,sum(clicks) total
     from public.sc_counts group by id) q;
   return jsonb_build_object('date',today,'counts',coalesce(items,'{}'::jsonb));
 elsif scope='owner' and a in ('team','setRole','remove','bulkAdd') then
   if a='bulkAdd' then
     if jsonb_typeof(req->'members') is distinct from 'array' then return '{"error":"invalid"}'; end if;
     if jsonb_array_length(req->'members') not between 1 and 150 then return '{"error":"invalid"}'; end if;
     for item in select value from jsonb_array_elements(req->'members') loop
       if jsonb_typeof(item) is distinct from 'object'
          or coalesce(item->>'email','') !~ '^[^@[:space:],;<>]+@[^@[:space:],;<>]+[.][^@[:space:],;<>]+$'
          or length(item->>'email')>254
          or coalesce(item->>'role','') not in ('owner','publisher','editor')
          or (item->>'start_on' is not null and item->>'start_on' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
          or (item->>'end_on' is not null and item->>'end_on' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
       then return '{"error":"invalid"}'; end if;
       begin
         starts:=(item->>'start_on')::date; ends:=(item->>'end_on')::date;
       exception when invalid_datetime_format or datetime_field_overflow then return '{"error":"invalid"}';
       end;
       if starts is not null and ends is not null and starts>ends then return '{"error":"invalid"}'; end if;
     end loop;
     if (select count(distinct lower(trim(value->>'email'))) from jsonb_array_elements(req->'members'))<>jsonb_array_length(req->'members') then return '{"error":"invalid"}'; end if;
     insert into public.sc_members(email,role,start_on,end_on)
       select lower(trim(value->>'email')),value->>'role',(value->>'start_on')::date,(value->>'end_on')::date
       from jsonb_array_elements(req->'members')
       on conflict(email) do nothing;
     get diagnostics added=row_count;
   elsif a<>'team' then
     if target is null or target=actor or length(target)>254 or target !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$'
       then return '{"error":"invalid"}'; end if;
     if a='setRole' and req->>'role' in ('owner','publisher','editor') then
       select start_on,end_on into starts,ends from public.sc_members where email=target;
       begin
         if req ? 'start_on' then
           if req->>'start_on' is not null and req->>'start_on' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return '{"error":"invalid"}'; end if;
           starts:=(req->>'start_on')::date;
         end if;
         if req ? 'end_on' then
           if req->>'end_on' is not null and req->>'end_on' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then return '{"error":"invalid"}'; end if;
           ends:=(req->>'end_on')::date;
         end if;
       exception when invalid_datetime_format or datetime_field_overflow then return '{"error":"invalid"}';
       end;
       if starts is not null and ends is not null and starts>ends then return '{"error":"invalid"}'; end if;
     elsif a<>'remove' then return '{"error":"invalid"}';
     end if;
     select exists(select from public.sc_members where email=target and role='owner' and start_on is null and end_on is null) into removing_anchor;
     if removing_anchor and (a='remove' or req->>'role'<>'owner' or starts is not null or ends is not null)
       and not exists(select from public.sc_members where email<>target and role='owner' and start_on is null and end_on is null and subject is not null)
       then return '{"error":"last_owner"}';
     end if;
     if a='remove' then
       delete from public.sc_members where email=target;
     elsif req->>'role' in ('owner','publisher','editor') then
       insert into public.sc_members(email,role,start_on,end_on) values(target,req->>'role',starts,ends)
        on conflict(email) do update set role=excluded.role,start_on=excluded.start_on,end_on=excluded.end_on;
     else return '{"error":"invalid"}'; end if;
   end if;
   select jsonb_agg(jsonb_build_object('email',email,'role',role,'active',subject is not null, 'start_on',start_on, 'end_on',end_on, 'term',case when end_on<today then 'expired' when start_on>today then 'scheduled' else 'active' end)
     order by email) into items from public.sc_members;
   return jsonb_build_object('members',items,'added',added,'skipped',case when a='bulkAdd' then jsonb_array_length(req->'members')-added else 0 end);
 end if;
 return '{"error":"denied"}';
end;
$body$;
revoke all on function public.sc_action(jsonb,text,text) from public,anon,authenticated;
grant execute on function public.sc_action(jsonb,text,text) to service_role;
commit;
