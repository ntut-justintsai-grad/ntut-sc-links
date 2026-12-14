-- Run once on an empty Supabase database. Insert the first owner privately.
begin;
create table public.sc_members (
 email text primary key check (email=lower(trim(email))),
 subject text unique,
 start_on date,
 end_on date,
 role text not null check(role in ('owner','publisher','editor'))
);
create table public.sc_site (
 id int primary key check(id=1), draft jsonb not null, live jsonb not null,
 version int not null default 1, published_at timestamptz not null default now()
);
create table public.sc_counts (
 day date not null, id text not null, clicks bigint not null, primary key(day,id)
);
alter table public.sc_members enable row level security;
alter table public.sc_site enable row level security;
alter table public.sc_counts enable row level security;
revoke all on public.sc_members, public.sc_site, public.sc_counts from public, anon, authenticated;
grant select,insert,update,delete on public.sc_members, public.sc_site, public.sc_counts to service_role;

with seed(doc) as (values ($data${
 "name": "北科學生議會",
 "english": "Taipei Tech Student Congress",
 "byline": "學以致用，權力以赴",
 "instagram": "ntut_sc",
 "tone": "sky",
 "logo": "",
 "links": [
  {
   "id": "voice",
   "category": "學生權益",
   "title": "學權意見反映",
   "desc": "向學生會提出校園建議與申訴",
   "url": "https://forms.gle/RM8C9xQe72mbMBGM7",
   "icon": "chat",
   "visible": true
  },
  {
   "id": "check",
   "category": "學生權益",
   "title": "學權案件進度查詢",
   "desc": "追蹤學生會受理案件的處理進度",
   "url": "https://script.google.com/macros/s/AKfycbwL5b39wN7lR4jLmvOH4I1YdXx6pjyv5IQIOBngpCKZoQziWMTYYcBgDtjnNhFRQfEBdw/exec",
   "icon": "search",
   "visible": true
  },
  {
   "id": "law",
   "category": "資訊公開",
   "title": "學生自治會法規彙編",
   "desc": "查閱組織章程及各項自治法規",
   "url": "https://drive.google.com/drive/folders/1N9qJJI4orXrwpxxvE6PsF7K_POTqqq_O",
   "icon": "law",
   "visible": true
  },
  {
   "id": "money",
   "category": "資訊公開",
   "title": "學生會費月報表",
   "desc": "查看每月會費收支明細",
   "url": "https://drive.google.com/drive/folders/1JtXX7ZlCQICV0UzN5uSd-SJ2dU3JKa5Z?usp=sharing",
   "icon": "report",
   "visible": true
  },
  {
   "id": "ig",
   "category": "議會專題",
   "title": "學生議會 Instagram",
   "desc": "追蹤 @ntut_sc 的最新消息",
   "url": "https://www.instagram.com/ntut_sc/",
   "icon": "instagram",
   "visible": true
  },
  {
   "id": "election",
   "category": "議會專題",
   "title": "地方選舉投票指南",
   "desc": "時事前線 ｜ 投票前要注意哪些事？",
   "url": "https://www.instagram.com/ntut_sc/p/DgOxar1GG1x/",
   "icon": "vote",
   "visible": true
  },
  {
   "id": "women",
   "category": "議會專題",
   "title": "女性參政與性別平權",
   "desc": "時事前線 ｜ 從選舉看女性的政治參與",
   "url": "https://www.instagram.com/ntut_sc/p/DftXIh9GKjz/",
   "icon": "people",
   "visible": true
  },
  {
   "id": "rights",
   "category": "議會專題",
   "title": "認識多元性別與平權",
   "desc": "時事前線 ｜ 從日常生活看見多元",
   "url": "https://www.instagram.com/ntut_sc/p/DfGrf4FGHpD/",
   "icon": "heart",
   "visible": true
  },
  {
   "id": "train",
   "category": "議會專題",
   "title": "大學生的台鐵優惠",
   "desc": "時事前線 ｜ 大學生搭車有哪些選擇？",
   "url": "https://www.instagram.com/ntut_sc/p/Dev2ThKmHKJ/",
   "icon": "train",
   "visible": true
  },
  {
   "id": "equity",
   "category": "議會專題",
   "title": "校園裡的月經平權",
   "desc": "北科時事 ｜ 認識校園生理用品的提供情形",
   "url": "https://www.instagram.com/ntut_sc/p/Dei1u8MGKar/",
   "icon": "school",
   "visible": true
  }
 ]
}$data$::jsonb))
 insert into public.sc_site(id,draft,live) select 1,doc,doc from seed;

-- actor and subject are supplied ONLY by the server after verifying Google's ID token.
create function public.sc_action(req jsonb, actor text, google_id text)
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
