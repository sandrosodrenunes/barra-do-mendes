begin;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (length(btrim(full_name)) > 0),
  phone text,
  cpf text
);

create table public.polls (
  id text primary key,
  title text not null,
  status text not null default 'draft' check (status in ('draft', 'open', 'closed'))
);

create table public.poll_options (
  poll_id text not null references public.polls (id),
  option_id integer not null check (option_id > 0),
  label text not null,
  primary key (poll_id, option_id)
);

create table public.poll_votes (
  poll_id text not null,
  option_id integer not null,
  voter_id uuid not null default auth.uid() references auth.users (id),
  created_at timestamptz not null default now(),
  primary key (poll_id, voter_id),
  foreign key (poll_id, option_id) references public.poll_options (poll_id, option_id)
);

alter table public.profiles enable row level security;
alter table public.polls enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;

revoke all on public.profiles, public.polls, public.poll_options, public.poll_votes
  from public, anon, authenticated;
grant select, insert on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;
grant select on public.polls, public.poll_options to anon, authenticated;
grant select on public.poll_votes to authenticated;
grant insert (poll_id, option_id) on public.poll_votes to authenticated;

create policy profile_read_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profile_insert_own on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and cpf is null);
create policy profile_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy polls_read_published on public.polls for select to anon, authenticated
  using (status in ('open', 'closed'));
create policy options_read_published on public.poll_options for select to anon, authenticated
  using (exists (select 1 from public.polls where id = poll_options.poll_id));

create policy votes_read_own on public.poll_votes for select to authenticated
  using (voter_id = (select auth.uid()));
create policy votes_insert_own on public.poll_votes for insert to authenticated
  with check (
    voter_id = (select auth.uid())
    and exists (select 1 from public.polls where id = poll_votes.poll_id and status = 'open')
  );

insert into public.polls (id, title) values
  ('prefeito', 'Como você avalia a gestão do prefeito Dr. Néu?'),
  ('vereador', 'Como você avalia o mandato do vereador Matheus Fideles?'),
  ('presidencia', 'Quem você gostaria de ver na presidência da Câmara?');

insert into public.poll_options (poll_id, option_id, label)
select seed.poll_id, option.position::integer, option.label
from (values
  ('prefeito', array['Boa', 'Regular', 'Ruim', 'Prefiro não opinar']),
  ('vereador', array['Bom', 'Regular', 'Ruim', 'Prefiro não opinar']),
  ('presidencia', array[
    'Adriana', 'Bastos', 'Beto da Queimada', 'Eliene', 'Matheus Fideles',
    'Medrado', 'Plinio', 'Suely', 'Vitor Alcântara', 'Prefiro não opinar'
  ])
) as seed (poll_id, labels)
cross join lateral unnest(seed.labels) with ordinality as option (label, position);

commit;
