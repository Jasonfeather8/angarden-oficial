create or replace function public.normalizar_estoque_do_item()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if new.is_unico then
    -- Peça única: existe uma só no cliente e nunca é reposta automaticamente.
    new.estoque_inicial := 1;
  elsif new.estoque_inicial is null or new.estoque_inicial < 0 then
    new.estoque_inicial := 50;
  end if;

  if new.reposicao_dias is null or new.reposicao_dias < 1 then
    new.reposicao_dias := 3;
  end if;

  return new;
end;
$$