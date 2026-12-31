create or replace function public.listar_itens_negociaveis(p_character_id text)
returns table (
  item_id text,
  nome text,
  peso numeric,
  preco numeric,
  quantidade numeric,
  categoria text,
  icone_tipo text,
  imagem_url text
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_dono uuid;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  select c.created_by into v_dono from public.characters c where c.id = p_character_id;
  if v_dono is null then
    raise exception 'Personagem não encontrado.';
  end if;
  if v_dono <> auth.uid() and not public.eh_amigo(auth.uid(), v_dono) then
    raise exception 'Você só pode negociar com amigos.';
  end if;

  return query
  select
    coalesce(t.elemento ->> 'id', ''),
    coalesce(nullif(t.elemento ->> 'nome', ''), t.elemento ->> 'item', ''),
    coalesce(public.safe_numeric(t.elemento ->> 'peso'), 0),
    public.valor_de_catalogo(
      coalesce(nullif(t.elemento ->> 'nome', ''), t.elemento ->> 'item', ''),
      public.safe_numeric(t.elemento ->> 'preco')
    ),
    greatest(1, coalesce(public.safe_numeric(t.elemento ->> 'quantidade'), 1)),
    coalesce(t.elemento ->> 'categoria', ''),
    coalesce(t.elemento ->> 'icone_tipo', ''),
    t.elemento ->> 'imagem_url'
  from public.fichas f
  cross join lateral jsonb_array_elements(coalesce(f.dados #> '{suporte,inventario}', '[]'::jsonb)) as t(elemento)
  where f.character_id = p_character_id
  order by 2;
end;
$function$