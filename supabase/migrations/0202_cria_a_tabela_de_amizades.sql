create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  solicitante_user_id uuid not null references public.profiles(id) on delete cascade,
  destinatario_user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pendente',
  respondido_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_status_check check (status in ('pendente', 'aceita', 'recusada')),
  constraint friendships_distintos_check check (solicitante_user_id <> destinatario_user_id)
)