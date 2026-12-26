-- Adds new tables and functions only. Nothing existing is altered, dropped or cleared.
begin;
create table fares(id int generated always as identity primary key,cabin text not null,fare_type text not null,base_gbp numeric not null check(base_gbp>=0),per_km_gbp numeric not null check(per_km_gbp>=0),tax_gbp numeric not null check(tax_gbp>=0),bags int not null,refundable boolean not null,unique(cabin,fare_type));
create table currencies(code text primary key,rate numeric not null check(rate>0));
create table bookings(ref text primary key,status text not null default 'Confirmed' check(status in('Pending','Confirmed','Cancelled','Checked in')),email text not null,cabin text not null,fare_type text not null,total_gbp numeric not null,segments jsonb not null,created_at timestamptz default now());
create table booking_passengers(id int generated always as identity primary key,booking_ref text not null references bookings on delete cascade,first_name text not null,last_name text not null);
create index on booking_passengers(booking_ref);
do $$ declare t text; begin
 foreach t in array array['fares','currencies','bookings','booking_passengers'] loop
  execute format('alter table %I enable row level security',t);
  execute format('create policy manage on %I for all using(is_admin()) with check(is_admin())',t);
 end loop; end $$;
create policy read on fares for select using(true);
create policy read on currencies for select using(true);

create function create_booking(p_legs jsonb,p_pax jsonb,p_email text,p_cabin text,p_fare text) returns json language plpgsql security definer set search_path=public as $$
declare fr fares; f flights; j jsonb; s jsonb; p jsonb; segs jsonb:='[]'; d date; arrive timestamp; wait numeric; n int; km int; total numeric:=0; r text;
 cmin int:=coalesce((select value::int from content where key='connect_min'),75); cmax int:=coalesce((select value::int from content where key='connect_max'),480); prev text;
begin
 n:=jsonb_array_length(p_pax);
 if n<1 or n>9 or jsonb_array_length(p_legs) not between 1 and 2 or p_email !~ '^[^@ ]+@[^@ ]+$' then raise exception 'Invalid booking details'; end if;
 select * into fr from fares where cabin=p_cabin and fare_type=p_fare; if not found then raise exception 'Fare not available'; end if;
 for j in select * from jsonb_array_elements(p_legs) loop
  prev:=null;
  if jsonb_array_length(j) not between 1 and 2 then raise exception 'Invalid itinerary'; end if;
  for s in select * from jsonb_array_elements(j) loop
   select * into f from flights where number=s->>'number'; d:=(s->>'date')::date;
   if not found or f.status='Cancelled' or d<current_date or substr(f.days,extract(isodow from d)::int,1)<>'1' then raise exception 'Flight % is not available on %',s->>'number',d; end if;
   select distance_km into km from routes where active and ((origin=f.origin and destination=f.destination) or (origin=f.destination and destination=f.origin)) limit 1;
   if km is null then raise exception 'Route is not available'; end if;
   if prev is not null then
    wait:=extract(epoch from (d+f.dep::time)-arrive)/60;
    if prev<>f.origin or wait<cmin or wait>cmax then raise exception 'Invalid connection'; end if;
   end if;
   prev:=f.destination; arrive:=(d+f.day_offset)+f.arr::time;
   total:=total+(round(fr.base_gbp+fr.per_km_gbp*km,2)+fr.tax_gbp)*n;
   segs:=segs||jsonb_build_object('number',f.number,'origin',f.origin,'destination',f.destination,'date',d,'dep',f.dep,'arr',f.arr);
  end loop;
 end loop;
 r:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 insert into bookings(ref,email,cabin,fare_type,total_gbp,segments) values(r,lower(p_email),p_cabin,p_fare,total,segs);
 for p in select * from jsonb_array_elements(p_pax) loop
  if length(trim(coalesce(p->>'first','')))=0 or length(trim(coalesce(p->>'last','')))=0 then raise exception 'Passenger names are required'; end if;
  insert into booking_passengers(booking_ref,first_name,last_name) values(r,left(trim(p->>'first'),40),left(trim(p->>'last'),40));
 end loop;
 return json_build_object('ref',r,'total_gbp',total);
end$$;

create function get_booking(p_ref text,p_last text,p_email text) returns json language sql stable security definer set search_path=public as $$
 select json_build_object('ref',b.ref,'status',b.status,'cabin',b.cabin,'fare_type',b.fare_type,'total_gbp',b.total_gbp,'segments',b.segments,
  'passengers',(select json_agg(first_name||' '||last_name) from booking_passengers where booking_ref=b.ref),
  'can_cancel',b.status='Confirmed' and (b.segments->0->>'date')::date>current_date and coalesce((select refundable from fares where cabin=b.cabin and fare_type=b.fare_type),false))
 from bookings b where b.ref=upper(trim(p_ref)) and b.email=lower(trim(p_email))
  and exists(select 1 from booking_passengers where booking_ref=b.ref and lower(last_name)=lower(trim(p_last)))$$;

create function cancel_booking(p_ref text,p_last text,p_email text) returns void language plpgsql security definer set search_path=public as $$
begin
 if not coalesce((get_booking(p_ref,p_last,p_email)->>'can_cancel')::boolean,false) then raise exception 'This booking cannot be cancelled'; end if;
 update bookings set status='Cancelled' where ref=upper(trim(p_ref));
end$$;
insert into fares(cabin,fare_type,base_gbp,per_km_gbp,tax_gbp,bags,refundable) values
('Economy','Basic',35,0.06,28,0,false),
('Economy','Standard',42.0,0.072,28,1,false),
('Economy','Flex',52.5,0.09,28,2,true),
('Business','Basic',140,0.19,55,1,false),
('Business','Standard',168.0,0.228,55,2,false),
('Business','Flex',210.0,0.285,55,3,true);
insert into currencies(code,rate) values
('GBP',1),
('USD',1.3),
('EUR',1.18),
('AOA',1150);
insert into content(key,value) values('connect_min','75'),('connect_max','480') on conflict(key) do nothing;
commit;
