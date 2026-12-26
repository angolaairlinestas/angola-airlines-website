-- Run after 001-004. Additive; updates the seat map templates loaded by 004.
begin;
create table extras(code text primary key,name text not null,price_gbp numeric not null default 0 check(price_gbp>=0),active boolean default true);
create table seasons(id int generated always as identity primary key,from_date date not null,to_date date not null,multiplier numeric not null check(multiplier>0),route_id text);
create table stats(id int generated always as identity primary key,title text not null,source text default 'manual' check(source in('manual','destinations','countries','routes','fleet','types','domestic','international')),value numeric default 0,description text default '',icon text default '',sort int default 0,visible boolean default true);
create table members(number text primary key,name text not null,email text not null unique,created_at timestamptz default now());
create table admin_log(id bigint generated always as identity primary key,at timestamptz default now(),user_id uuid,action text,tbl text,row_key text);
alter table bookings add column if not exists extras jsonb not null default '[]',add column if not exists requests text default '';
do $$ declare t text; begin
 foreach t in array array['extras','seasons','stats','members'] loop
  execute format('alter table %I enable row level security',t);
  execute format('create policy manage on %I for all using(is_admin()) with check(is_admin())',t);
 end loop; end $$;
create policy read on extras for select using(true);
create policy read on seasons for select using(true);
create policy read on stats for select using(true);
alter table admin_log enable row level security;
create policy read on admin_log for select using(is_admin());

create function season(p_date date,p_from text,p_to text) returns numeric language sql stable security definer set search_path=public as $$
 select coalesce((select multiplier from seasons where p_date between from_date and to_date and (route_id is null or route_id in(p_from||'-'||p_to,p_to||'-'||p_from)) order by route_id nulls last,id limit 1),1)$$;

do $$ declare o text; n text; begin
 o:=pg_get_functiondef('create_booking(jsonb,jsonb,text,text,text)'::regprocedure);
 n:=replace(replace(o,'between 1 and 2 or p_email','between 1 and 4 or p_email'),'fr.base_gbp+fr.per_km_gbp*km','(fr.base_gbp+fr.per_km_gbp*km)*season(d,f.origin,f.destination)');
 if n=o then raise exception 'create_booking did not match 002'; end if;
 execute n;
 execute replace(pg_get_functiondef('get_booking(text,text,text)'::regprocedure),$q$'segments',b.segments,$q$,$q$'segments',b.segments,'extras',b.extras,$q$);
end $$;

create function cabin_check() returns trigger language plpgsql security definer set search_path=public as $$
begin
 if exists(select 1 from jsonb_array_elements(new.segments) s join flights f on f.number=s->>'number' left join seat_layouts l on l.type=f.aircraft where not coalesce(l.cabins @> jsonb_build_array(jsonb_build_object('cabin',new.cabin)),false)) then raise exception 'That cabin is not on this aircraft'; end if;
 return new;
end$$;
create trigger bookings_cabin before insert on bookings for each row execute function cabin_check();

create function add_extras(p_ref text,p_last text,p_email text,p_codes text[],p_note text) returns numeric language plpgsql security definer set search_path=public as $$
declare b bookings; n int; picked jsonb; cost numeric;
begin
 if get_booking(p_ref,p_last,p_email) is null then raise exception 'Booking not found'; end if;
 select * into b from bookings where ref=upper(trim(p_ref)) for update;
 if b.status<>'Confirmed' or b.extras<>'[]' or b.requests<>'' then raise exception 'Extras already recorded'; end if;
 select count(*) into n from booking_passengers where booking_ref=b.ref;
 select coalesce(jsonb_agg(jsonb_build_object('name',name,'price',price_gbp*n)),'[]'),coalesce(sum(price_gbp*n),0) into picked,cost from extras where active and code=any(p_codes);
 update bookings set extras=picked,requests=left(p_note,250),total_gbp=total_gbp+cost where ref=b.ref;
 return b.total_gbp+cost;
end$$;

create function club_account(p_number text,p_email text) returns json language sql stable security definer set search_path=public as $$
 with m as(select * from members where number=upper(trim(p_number)) and email=lower(trim(p_email))),
 h as(select b.ref,floor(b.total_gbp*coalesce((select value::numeric from content where key='points_per_gbp'),1))::int points from bookings b,m where b.email=m.email and b.created_at>=m.created_at and b.status='Checked in' and not exists(select 1 from jsonb_array_elements(b.segments) s where (s->>'date')::date>=current_date)),
 t as(select coalesce(sum(points),0)::int p from h)
 select json_build_object('number',m.number,'name',m.name,'points',t.p,'tier',case when t.p>=coalesce((select value::int from content where key='tier_gold'),20000) then 'Gold' when t.p>=coalesce((select value::int from content where key='tier_silver'),5000) then 'Silver' else 'Member' end,'history',coalesce((select json_agg(h) from h),'[]')) from m,t$$;

create function join_club(p_name text,p_email text) returns json language plpgsql security definer set search_path=public as $$
declare num text:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
begin
 if length(trim(p_name))<2 or p_email !~ '^[^@ ]+@[^@ ]+$' then raise exception 'Enter your name and email'; end if;
 begin insert into members(number,name,email) values(num,left(trim(p_name),80),lower(trim(p_email)));
 exception when unique_violation then raise exception 'That email is already a member'; end;
 return club_account(num,p_email);
end$$;

create function log_admin() returns trigger language plpgsql security definer set search_path=public as $$
declare j jsonb;
begin
 if is_admin() then
  if tg_op='DELETE' then j:=to_jsonb(old); else j:=to_jsonb(new); end if;
  insert into admin_log(user_id,action,tbl,row_key) values(auth.uid(),tg_op,tg_table_name,coalesce(j->>'number',j->>'ref',j->>'code',j->>'key',j->>'slug',j->>'registration',j->>'type',j->>'id'));
 end if;
 return null;
end$$;
do $$ declare t text; begin
 foreach t in array array['airports','routes','aircraft_types','aircraft','flights','content','fares','currencies','bookings','news','flight_ops','seat_layouts','extras','seasons','stats','members'] loop
  execute format('create trigger log_changes after insert or update or delete on %I for each row execute function log_admin()',t);
 end loop; end $$;
insert into fares(cabin,fare_type,base_gbp,per_km_gbp,tax_gbp,bags,refundable) values
('Premium economy','Basic',70,0.1,40,1,false),
('Premium economy','Standard',84.0,0.12,40,2,false),
('Premium economy','Flex',105.0,0.15,40,3,true),
('First','Basic',320,0.38,80,1,false),
('First','Standard',384.0,0.456,80,2,false),
('First','Flex',480.0,0.57,80,3,true)
on conflict do nothing;
insert into extras(code,name,price_gbp,active) values
('BAG','Extra checked bag',35,true),
('PRIORITY','Priority boarding',10,true),
('ASSIST','Special assistance',0,true)
on conflict do nothing;
insert into stats(title,source,value,description,icon,sort,visible) values
('Destinations','destinations',0,'','',1,true),
('Countries','countries',0,'','',2,true),
('Routes','routes',0,'','',3,true),
('Aircraft','fleet',0,'','',4,true),
('Aircraft types','types',0,'','',5,true),
('Angolan destinations','domestic',0,'','',6,true),
('International destinations','international',0,'','',7,true)
on conflict do nothing;
insert into seat_layouts(type,cabins) values
('Dash 8 Q300','[{"cabin": "Economy", "rows": 13, "letters": "AC DF", "first": 1, "exit": 6}]'),
('Dash 8 Q400','[{"cabin": "Economy", "rows": 20, "letters": "AC DF", "first": 1, "exit": 10}]'),
('A220-300','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 22, "letters": "ABC DEF", "first": 4, "exit": 14}]'),
('737-900','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 28, "letters": "ABC DEF", "first": 4, "exit": 17}]'),
('737-900ER','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 30, "letters": "ABC DEF", "first": 4, "exit": 18}]'),
('737 MAX 8200','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 31, "letters": "ABC DEF", "first": 4, "exit": 18}]'),
('737 MAX 10','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 32, "letters": "ABC DEF", "first": 4, "exit": 19}]'),
('A320neo','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 26, "letters": "ABC DEF", "first": 4, "exit": 16}]'),
('A321neo','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 32, "letters": "ABC DEF", "first": 4, "exit": 19}]'),
('A321LR','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 29, "letters": "ABC DEF", "first": 4, "exit": 17}]'),
('A321XLR','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 28, "letters": "ABC DEF", "first": 4, "exit": 17}]'),
('757-300','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 38, "letters": "ABC DEF", "first": 4, "exit": 22}]'),
('767-400ER','[{"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 1}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 8}, {"cabin": "Economy", "rows": 21, "letters": "ABC DEFG HJK", "first": 11, "exit": 21}]'),
('787-8','[{"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 1}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 8}, {"cabin": "Economy", "rows": 20, "letters": "ABC DEFG HJK", "first": 11, "exit": 21}]'),
('787-9','[{"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 1}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 8}, {"cabin": "Economy", "rows": 24, "letters": "ABC DEFG HJK", "first": 11, "exit": 23}]'),
('787-10','[{"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 1}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 8}, {"cabin": "Economy", "rows": 28, "letters": "ABC DEFG HJK", "first": 11, "exit": 25}]'),
('A330-900','[{"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 1}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 8}, {"cabin": "Economy", "rows": 24, "letters": "ABC DEFG HJK", "first": 11, "exit": 23}]'),
('A340-600','[{"cabin": "First", "rows": 2, "letters": "A K", "first": 1}, {"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 3}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 10}, {"cabin": "Economy", "rows": 32, "letters": "ABC DEFG HJK", "first": 13, "exit": 29}]'),
('A350-900','[{"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 1}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 8}, {"cabin": "Economy", "rows": 27, "letters": "ABC DEFG HJK", "first": 11, "exit": 24}]'),
('A350-900ULR','[{"cabin": "Business", "rows": 3, "letters": "AC DF", "first": 1}, {"cabin": "Economy", "rows": 27, "letters": "ABC DEF", "first": 4, "exit": 16}]'),
('A350-1000','[{"cabin": "First", "rows": 2, "letters": "A K", "first": 1}, {"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 3}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 10}, {"cabin": "Economy", "rows": 32, "letters": "ABC DEFG HJK", "first": 13, "exit": 29}]'),
('A350-1000ULR','[{"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 1}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 8}, {"cabin": "Economy", "rows": 20, "letters": "ABC DEFG HJK", "first": 11, "exit": 21}]'),
('747-400','[{"cabin": "First", "rows": 2, "letters": "A K", "first": 1}, {"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 3}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 10}, {"cabin": "Economy", "rows": 35, "letters": "ABC DEFG HJK", "first": 13, "exit": 30}]'),
('747-8','[{"cabin": "First", "rows": 2, "letters": "A K", "first": 1}, {"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 3}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 10}, {"cabin": "Economy", "rows": 36, "letters": "ABC DEFG HJK", "first": 13, "exit": 31}]'),
('777-200','[{"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 1}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 8}, {"cabin": "Economy", "rows": 26, "letters": "ABC DEFG HJK", "first": 11, "exit": 24}]'),
('777-200ER','[{"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 1}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 8}, {"cabin": "Economy", "rows": 25, "letters": "ABC DEFG HJK", "first": 11, "exit": 23}]'),
('777-300','[{"cabin": "First", "rows": 2, "letters": "A K", "first": 1}, {"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 3}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 10}, {"cabin": "Economy", "rows": 34, "letters": "ABC DEFG HJK", "first": 13, "exit": 30}]'),
('777-300ER','[{"cabin": "First", "rows": 2, "letters": "A K", "first": 1}, {"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 3}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 10}, {"cabin": "Economy", "rows": 32, "letters": "ABC DEFG HJK", "first": 13, "exit": 29}]'),
('777-9','[{"cabin": "First", "rows": 2, "letters": "A K", "first": 1}, {"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 3}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 10}, {"cabin": "Economy", "rows": 35, "letters": "ABC DEFG HJK", "first": 13, "exit": 30}]'),
('A380-800','[{"cabin": "First", "rows": 2, "letters": "A K", "first": 1}, {"cabin": "Business", "rows": 7, "letters": "A DG K", "first": 3}, {"cabin": "Premium economy", "rows": 3, "letters": "AB CDEF GH", "first": 10}, {"cabin": "Economy", "rows": 45, "letters": "ABC DEFG HJK", "first": 13, "exit": 35}]')
on conflict(type) do update set cabins=excluded.cabins;
insert into content(key,value) values('points_per_gbp','1'),('tier_silver','5000'),('tier_gold','20000') on conflict do nothing;
commit;
