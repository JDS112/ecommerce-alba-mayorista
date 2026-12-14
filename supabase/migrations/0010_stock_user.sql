-- Who made each manual stock adjustment. Sales already record it in orders.seller_id.
alter table stock_movements add column if not exists user_id uuid references admins (user_id) on delete set null;

drop function if exists adjust_stock(uuid, int, text);

create or replace function adjust_stock(p_variant_id uuid, p_delta int, p_note text, p_user_id uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_stock int;
begin
  if p_user_id is null or not exists (select 1 from admins where user_id = p_user_id and active) then
    raise exception 'USUARIO_INVALIDO';
  end if;

  update variants set stock = stock + p_delta
  where id = p_variant_id and stock + p_delta >= 0
  returning stock into v_stock;

  if not found then
    if exists (select 1 from variants where id = p_variant_id) then
      raise exception 'STOCK_NEGATIVO';
    end if;
    raise exception 'VARIANTE_INEXISTENTE';
  end if;

  insert into stock_movements (variant_id, delta, reason, note, user_id)
  values (p_variant_id, p_delta, 'ajuste', p_note, p_user_id);

  return v_stock;
end;
$$;

revoke execute on function adjust_stock(uuid, int, text, uuid) from public, anon, authenticated;
grant execute on function adjust_stock(uuid, int, text, uuid) to service_role;
