begin;

alter table public.polls add column if not exists published_on date;

-- Data da publicação inicial do portal. Enquetes em rascunho recebem a data ao abrir.
update public.polls
set published_on = date '2026-11-22'
where id in ('prefeito', 'vereador', 'presidencia')
  and status in ('open', 'closed') and published_on is null;

create or replace function public.set_poll_publication_date()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'open' and new.published_on is null then
    new.published_on := (now() at time zone 'America/Sao_Paulo')::date;
  end if;
  return new;
end;
$$;

drop trigger if exists set_poll_publication_date on public.polls;
create trigger set_poll_publication_date
before insert or update of status on public.polls
for each row execute function public.set_poll_publication_date();

-- A leitura pública retorna somente a contagem e as opções líderes.
create or replace function public.poll_public_summary()
returns table (
  poll_id text,
  total_votes bigint,
  leader_votes bigint,
  leaders text[],
  results_on date
)
language sql stable security definer set search_path = ''
as $$
  with option_counts as (
    select v.poll_id, v.option_id, count(*) as votes
    from public.poll_votes v
    join public.polls p on p.id = v.poll_id and p.status in ('open', 'closed')
    group by v.poll_id, v.option_id
  ), totals as (
    select c.poll_id, sum(c.votes)::bigint as total, max(c.votes) as highest
    from option_counts c
    group by c.poll_id
  )
  select p.id, coalesce(t.total, 0), coalesce(t.highest, 0),
         coalesce(l.labels, array[]::text[]),
         (p.published_on + interval '1 month')::date
  from public.polls p
  left join totals t on t.poll_id = p.id
  left join lateral (
    select array_agg(o.label order by o.option_id) as labels
    from option_counts c
    join public.poll_options o on (o.poll_id, o.option_id) = (c.poll_id, c.option_id)
    where c.poll_id = p.id and c.votes = t.highest
  ) l on true
  where p.status in ('open', 'closed');
$$;

revoke all on function public.poll_public_summary() from public, anon, authenticated;
grant execute on function public.poll_public_summary() to anon, authenticated;
revoke all on function public.set_poll_publication_date() from public, anon, authenticated;
notify pgrst, 'reload schema';

commit;

select poll_id, total_votes, leader_votes, leaders, results_on
from public.poll_public_summary()
order by poll_id;
