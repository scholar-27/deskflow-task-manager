create table profiles(id uuid primary key references auth.users on delete cascade, name text,
 role text not null default 'none' check(role in('none','admin','primary','backup')),
 availability text not null default 'Available' check(availability in('Available','On Leave','Unavailable','Working Remotely')));
create table sops(id bigint generated always as identity primary key, title text not null, category text not null,
 steps text, errors text, files text[] not null default '{}');
create table routines(id bigint generated always as identity primary key, title text not null,
 frequency text not null check(frequency in('daily','weekly','monthly')), priority text not null default 'Medium' check(priority in('Critical','High','Medium','Low')),
 instructions text, sop_id bigint references sops on delete set null, created_at timestamptz default now());
create table tasks(id bigint generated always as identity primary key, title text not null, description text, instructions text,
 priority text not null default 'Medium' check(priority in('Critical','High','Medium','Low')), urgent boolean not null default false,
 status text not null default 'pending' check(status in('pending','in progress','done')),
 deadline timestamptz, sop_id bigint references sops on delete set null, routine_id bigint references routines on delete set null,
 period date, created_at timestamptz not null default now(), completed_at timestamptz, completed_by uuid, unique(routine_id,period));

create function my_role() returns text language sql stable security definer set search_path=public as
$$ select coalesce((select role from profiles where id=auth.uid()),'none') $$;
create function new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles(id,name) values(new.id,split_part(new.email,'@',1)); return new; end $$;
create trigger on_new_user after insert on auth.users for each row execute function new_user();

create function set_status(task bigint,new_status text) returns void language plpgsql security definer set search_path=public as
$$ begin if my_role()='none' then raise exception 'Not allowed'; end if;
 update tasks set status=new_status, completed_at=case when new_status='done' then now() end,
 completed_by=case when new_status='done' then auth.uid() end where id=task and status<>'done'; end $$;
create function set_availability(state text) returns void language sql security definer set search_path=public as
$$ update profiles set availability=state where id=auth.uid() and role='primary' $$;
create function generate_routines() returns void language plpgsql security definer set search_path=public as
$$ declare today date := (now() at time zone 'Asia/Kolkata')::date;
begin if my_role()='none' then raise exception 'Not allowed'; end if;
 insert into tasks(title,priority,instructions,sop_id,routine_id,period)
 select title,priority,instructions,sop_id,id, case frequency when 'daily' then today
  when 'weekly' then date_trunc('week',today)::date else date_trunc('month',today)::date end from routines
 on conflict(routine_id,period) do nothing; end $$;

alter table profiles enable row level security;
create policy read on profiles for select to authenticated using(id=auth.uid() or my_role()<>'none');
create policy admin on profiles for all to authenticated using(my_role()='admin') with check(my_role()='admin');
do $$ declare t text; begin foreach t in array array['tasks','sops','routines'] loop
 execute format('alter table %I enable row level security',t);
 execute format('create policy read on %I for select to authenticated using(my_role()<>''none'')',t);
 execute format('create policy manage on %I for all to authenticated using(my_role() in(''admin'',''primary'')) with check(my_role() in(''admin'',''primary''))',t);
end loop; end $$;

insert into storage.buckets(id,name,public) values('sops','sops',false);
create policy sop_read on storage.objects for select to authenticated using(bucket_id='sops' and public.my_role()<>'none');
create policy sop_manage on storage.objects for all to authenticated using(bucket_id='sops' and public.my_role() in('admin','primary'))
 with check(bucket_id='sops' and public.my_role() in('admin','primary'));

insert into routines(title,frequency) values('Check emails','daily'),('SAP requests','daily'),('Pending tickets','daily'),('MIS report','daily'),('Follow-ups','weekly');
