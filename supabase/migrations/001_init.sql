create table airports(code text primary key check(code~'^[A-Z]{3}$'),city text not null,country text not null,name text default '',image_url text default '',description text default '');
create table routes(id text primary key,origin text not null references airports on update cascade,destination text not null references airports on update cascade,distance_km int not null,active boolean default true);
create table aircraft_types(type text primary key,fleet_count int not null,seats int,range_km int,cabin text,status text default 'Active',image_url text default '');
create table aircraft(registration text primary key,type text not null references aircraft_types on update cascade,status text default 'Active');
create table flights(number text primary key check(number~'^DT[0-9]{1,4}$'),origin text not null references airports on update cascade,destination text not null references airports on update cascade,aircraft text not null references aircraft_types on update cascade,dep text not null,arr text not null,day_offset int default 0,duration_min int not null,days text not null check(days~'^[01]{7}$'),status text default 'Scheduled' check(status in('Scheduled','Delayed','Cancelled','Departed','Arrived')),updated_at timestamptz default now());
create table content(key text primary key,value text default '');
create table messages(id bigint generated always as identity primary key,name text not null check(length(name)<=80),email text not null check(length(email)<=200),message text not null check(length(message) between 10 and 2000));
create table admins(user_id uuid primary key references auth.users on delete cascade);
create function is_admin() returns boolean language sql security definer set search_path=public as $$select exists(select 1 from admins where user_id=auth.uid())$$;
create function touch() returns trigger language plpgsql as $$begin new.updated_at=now();return new;end$$;
create trigger flights_touch before update on flights for each row execute function touch();
alter table admins enable row level security;
do $$ declare t text; begin
 foreach t in array array['airports','routes','aircraft_types','aircraft','flights','content'] loop
  execute format('alter table %I enable row level security',t);
  execute format('create policy read on %I for select using(true)',t);
  execute format('create policy manage on %I for all using(is_admin()) with check(is_admin())',t);
  execute format('alter publication supabase_realtime add table %I',t);
 end loop; end $$;
alter table messages enable row level security;
create policy send on messages for insert with check(true);
create policy manage on messages for all using(is_admin()) with check(is_admin());
insert into storage.buckets(id,name,public) values('photos','photos',true);
create policy photo_admin on storage.objects for all using(bucket_id='photos' and is_admin()) with check(bucket_id='photos' and is_admin());
