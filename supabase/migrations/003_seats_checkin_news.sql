-- Additive only. Run after 001 and 002.
begin;
alter table airports add column if not exists utc_offset numeric not null default 0;
create table seat_layouts(type text primary key,cabins jsonb not null);
create table seat_assignments(id bigint generated always as identity primary key,booking_ref text not null references bookings on delete cascade,passenger_id int not null references booking_passengers on delete cascade,seg int not null,flight text not null,date date not null,seat text not null,charge numeric not null default 0,token uuid,unique(flight,date,seat),unique(passenger_id,seg));
create table flight_ops(id int generated always as identity primary key,number text not null,date date not null,status text,gate text,estimated text,unique(number,date));
create table news(slug text primary key check(slug~'^[a-z0-9-]+$'),title text not null,subtitle text default '',category text default 'Company',author text default '',date date default current_date,body text default '',image_url text default '',image_alt text default '',published boolean default false);
do $$ declare t text; begin
 foreach t in array array['seat_layouts','seat_assignments','flight_ops','news'] loop
  execute format('alter table %I enable row level security',t);
  execute format('create policy manage on %I for all using(is_admin()) with check(is_admin())',t);
 end loop; end $$;
create policy read on seat_layouts for select using(true);
create policy read on flight_ops for select using(true);
create policy read on news for select using(published);

create function seat_map(p_number text,p_date date) returns json language sql stable security definer set search_path=public as $$
 select json_build_object('cabins',l.cabins,
  'taken',coalesce((select json_agg(seat) from seat_assignments where flight=p_number and date=p_date),'[]'),
  'fees',json_build_object('preferred',coalesce((select value::numeric from content where key='seat_preferred_gbp'),12),'front',coalesce((select value::numeric from content where key='seat_front_gbp'),20),'exit',coalesce((select value::numeric from content where key='seat_exit_gbp'),30)))
 from flights f join seat_layouts l on l.type=f.aircraft where f.number=p_number$$;

create function trip_details(p_ref text,p_last text,p_email text) returns json language plpgsql security definer set search_path=public as $$
declare b bookings;
begin
 if get_booking(p_ref,p_last,p_email) is null then return null; end if;
 select * into b from bookings where ref=upper(trim(p_ref));
 return json_build_object('ref',b.ref,'cabin',b.cabin,
  'segments',(select json_agg(s||jsonb_build_object('gate',(select gate from flight_ops where number=s->>'number' and date=(s->>'date')::date)) order by i) from jsonb_array_elements(b.segments) with ordinality x(s,i)),
  'passengers',(select json_agg(json_build_object('id',p.id,'name',p.first_name||' '||p.last_name,'seats',coalesce((select json_agg(a) from seat_assignments a where a.passenger_id=p.id),'[]')) order by p.id) from booking_passengers p where p.booking_ref=b.ref));
end$$;

create function choose_seat(p_ref text,p_last text,p_email text,p_seg int,p_passenger int,p_seat text) returns void language plpgsql security definer set search_path=public as $$
declare b bookings; s jsonb; m json; c json; r int; l text; first int:=1; fee numeric:=0; old numeric; ok boolean:=false;
begin
 if get_booking(p_ref,p_last,p_email) is null then raise exception 'Booking not found'; end if;
 select * into b from bookings where ref=upper(trim(p_ref)) for update;
 s:=b.segments->p_seg;
 if b.status='Cancelled' or s is null or not exists(select 1 from booking_passengers where id=p_passenger and booking_ref=b.ref) or p_seat !~ '^[0-9]{1,2}[A-K]$' then raise exception 'Seat cannot be changed'; end if;
 if (s->>'date')::date<current_date or exists(select 1 from seat_assignments where passenger_id=p_passenger and seg=p_seg and token is not null) then raise exception 'Seat cannot be changed after check-in or departure'; end if;
 r:=substring(p_seat from '^[0-9]+'); l:=right(p_seat,1); m:=seat_map(s->>'number',(s->>'date')::date);
 for c in select * from json_array_elements(m->'cabins') loop
  if r>=first and r<first+(c->>'rows')::int then
   ok:=c->>'cabin'=b.cabin and position(l in c->>'letters')>0;
   if c->>'cabin'='Economy' then
    fee:=case when r=(c->>'exit')::int then (m->'fees'->>'exit')::numeric when r=first then (m->'fees'->>'front')::numeric when r<first+4 then (m->'fees'->>'preferred')::numeric else 0 end;
   end if;
  end if;
  first:=first+(c->>'rows')::int;
 end loop;
 if not ok then raise exception 'That seat is not available in your cabin'; end if;
 select charge into old from seat_assignments where passenger_id=p_passenger and seg=p_seg;
 begin
  insert into seat_assignments(booking_ref,passenger_id,seg,flight,date,seat,charge) values(b.ref,p_passenger,p_seg,s->>'number',(s->>'date')::date,p_seat,fee)
  on conflict(passenger_id,seg) do update set seat=excluded.seat,charge=excluded.charge;
 exception when unique_violation then raise exception 'That seat has just been taken'; end;
 update bookings set total_gbp=total_gbp-coalesce(old,0)+fee where ref=b.ref;
end$$;

create function check_in(p_ref text,p_last text,p_email text,p_seg int) returns void language plpgsql security definer set search_path=public as $$
declare b bookings; s jsonb; p record; m json; c json; r int; l text; first int; dep timestamp; hrs numeric;
begin
 if get_booking(p_ref,p_last,p_email) is null then raise exception 'Booking not found'; end if;
 select * into b from bookings where ref=upper(trim(p_ref)) for update;
 s:=b.segments->p_seg;
 if s is null or b.status not in('Confirmed','Checked in') then raise exception 'This booking cannot check in'; end if;
 select ((s->>'date')::date+(s->>'dep')::time)-make_interval(mins=>(a.utc_offset*60)::int) into dep from airports a where a.code=s->>'origin';
 hrs:=extract(epoch from dep-(now() at time zone 'utc'))/3600;
 if hrs>coalesce((select value::numeric from content where key='checkin_open_hours'),48) or hrs<coalesce((select value::numeric from content where key='checkin_close_hours'),1) then raise exception 'Check-in is not open for this flight'; end if;
 for p in select id from booking_passengers where booking_ref=b.ref order by id loop
  if not exists(select 1 from seat_assignments where passenger_id=p.id and seg=p_seg) then
   m:=seat_map(s->>'number',(s->>'date')::date); first:=1;
   for c in select * from json_array_elements(m->'cabins') loop
    if c->>'cabin'=b.cabin then
     <<pick>> for r in reverse first+(c->>'rows')::int-1..first loop
      foreach l in array regexp_split_to_array(replace(c->>'letters',' ',''),'') loop
       if r is distinct from (c->>'exit')::int then
        insert into seat_assignments(booking_ref,passenger_id,seg,flight,date,seat) values(b.ref,p.id,p_seg,s->>'number',(s->>'date')::date,r||l) on conflict do nothing;
        exit pick when found;
       end if;
      end loop;
     end loop;
    end if;
    first:=first+(c->>'rows')::int;
   end loop;
  end if;
  update seat_assignments set token=coalesce(token,gen_random_uuid()) where passenger_id=p.id and seg=p_seg;
  if not found then raise exception 'No seats left to assign'; end if;
 end loop;
 if (select count(*) from seat_assignments where booking_ref=b.ref and token is not null)=(select count(*) from booking_passengers where booking_ref=b.ref)*jsonb_array_length(b.segments) then update bookings set status='Checked in' where ref=b.ref; end if;
end$$;

create function free_seats() returns trigger language plpgsql security definer set search_path=public as $$begin if new.status='Cancelled' then delete from seat_assignments where booking_ref=new.ref; end if; return new; end$$;
create trigger bookings_free_seats after update of status on bookings for each row execute function free_seats();
commit;
