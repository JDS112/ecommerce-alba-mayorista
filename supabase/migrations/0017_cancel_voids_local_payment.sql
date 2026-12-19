-- Cancelar una venta del local también anula su cobro.
-- Una venta de mostrador se paga entera en el momento (place_local_sale registra el pago); si al cancelarla
-- el pago quedara, el cliente aparecería con saldo a favor por plata que ya se le devolvió.
-- Los pedidos web no cambian: sus pagos pueden ser señas o pagos parciales que se resuelven a mano.

create or replace function cancel_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_status text;
  v_origin text;
  r record;
begin
  select status, origin into v_status, v_origin from orders where id = p_order_id for update;
  if not found then
    raise exception 'PEDIDO_INEXISTENTE';
  end if;
  if v_status = 'cancelado' then
    raise exception 'PEDIDO_CANCELADO';
  end if;

  for r in select variant_id, quantity, branch_id from order_items where order_id = p_order_id and variant_id is not null loop
    if r.branch_id is not null then
      -- Una sucursal dada de baja igual recibe lo que se le devuelve.
      insert into branch_stock (branch_id, variant_id) values (r.branch_id, r.variant_id) on conflict do nothing;
      update branch_stock set stock = stock + r.quantity where branch_id = r.branch_id and variant_id = r.variant_id;
    end if;
    update variants set stock = stock + r.quantity where id = r.variant_id;
    insert into stock_movements (variant_id, delta, reason, order_id, branch_id)
    values (r.variant_id, r.quantity, 'cancelacion', p_order_id, r.branch_id);
  end loop;

  if v_origin = 'local' then
    delete from payments where order_id = p_order_id;
  end if;

  update orders set status = 'cancelado' where id = p_order_id;
end;
$$;
