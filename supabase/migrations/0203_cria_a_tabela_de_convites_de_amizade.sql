create table public.friend_invites (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  criador_user_id uuid not null references public.profiles(id) on delete cascade,
  expira_em timestamptz not null default (now() + interval '7 days'),
  usado_em timestamptz,
  usado_por_user_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
)