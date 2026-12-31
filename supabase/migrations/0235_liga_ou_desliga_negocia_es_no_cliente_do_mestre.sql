create or replace function public.definir_trocas_do_cliente(p_habilitado boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_tenant uuid := public.current_tenant_id();
begin
  if not (public.is_mestre() or public.is_privileged()) then
    raise exception 'Somente o Mestre da mesa pode alterar esta permissão.';
  end if;
  if v_tenant is null then
    raise exception 'Cliente não identificado.';
  end if;

  update public.tenants
     set permite_trocas = coalesce(p_habilitado, true)
   where id = v_tenant;
end;
$function$