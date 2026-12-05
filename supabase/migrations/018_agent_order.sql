-- Paste this into the Supabase SQL editor once.
-- Lets the admin drag the sales team into a new order.

alter table public.sales_agents add column if not exists sort_order integer;

with ranked as (
  select id, row_number() over (order by lower(full_name), created_at) as position
  from public.sales_agents
  where sort_order is null
)
update public.sales_agents as agents
set sort_order = ranked.position
from ranked
where agents.id = ranked.id;

update public.sales_agents
set sort_order = 0
where sort_order is null;

alter table public.sales_agents alter column sort_order set default 0;
alter table public.sales_agents alter column sort_order set not null;

create or replace function public.assign_agent_order()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.sort_order is null or new.sort_order = 0 then
    select coalesce(max(sort_order), 0) + 1 into new.sort_order from public.sales_agents;
  end if;
  return new;
end;
$$;

drop trigger if exists sales_agents_order on public.sales_agents;
create trigger sales_agents_order
before insert on public.sales_agents
for each row execute function public.assign_agent_order();

create or replace function public.list_sales_agents()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_administrator() then
    raise exception 'not authorized';
  end if;
  return coalesce(
    (
      select jsonb_agg(to_jsonb(agents) order by agents.sort_order, agents.full_name)
      from public.sales_agents as agents
    ),
    '[]'::jsonb
  );
end;
$$;

create or replace function public.list_public_agents()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (
      select jsonb_agg(
        jsonb_build_object(
          'full_name', full_name,
          'photo_path', photo_path,
          'page_identifier', page_identifier
        )
        order by sort_order, lower(full_name)
      )
      from public.sales_agents
      where is_hidden = false
    ),
    '[]'::jsonb
  );
$$;

create or replace function public.reorder_sales_agents(page_keys text[])
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  item text;
  position integer := 0;
begin
  if not public.is_administrator() then
    raise exception 'not authorized';
  end if;
  if page_keys is null or cardinality(page_keys) = 0 then
    raise exception 'invalid order';
  end if;
  if (select count(*) from public.sales_agents) <> cardinality(page_keys) then
    raise exception 'invalid order';
  end if;
  if (select count(distinct key) from unnest(page_keys) as key) <> cardinality(page_keys) then
    raise exception 'invalid order';
  end if;
  foreach item in array page_keys loop
    position := position + 1;
    update public.sales_agents
    set sort_order = position
    where page_identifier = item;
    if not found then
      raise exception 'unknown agent';
    end if;
  end loop;
end;
$$;

revoke all on function public.reorder_sales_agents(text[]) from public;
grant execute on function public.reorder_sales_agents(text[]) to authenticated;
