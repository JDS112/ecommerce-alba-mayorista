-- Ningún cliente puede deber: si no paga todo completo, no hay venta.
-- * Un pedido se cobra en un solo pago por el total que falta: no hay señas, pagos parciales ni pagos a cuenta.
-- * Un pedido web se puede confirmar sin cobrar, pero Pagado, Enviado y Entregado exigen el total cobrado.
-- * Con el pedido cobrado no se puede cambiar el envío (subiría el total y quedaría una deuda).
-- * Borrar el pago de un pedido Pagado lo vuelve a Confirmado; el de uno Enviado o Entregado no se puede borrar (se cancela el pedido).
-- * Cancelar cualquier pedido anula su cobro (antes, desde 0017, solo en ventas del local).
-- Las ventas del local no cambian: place_local_sale ya cobra todo al registrar la venta.

create or replace function order_paid(p_order_id uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(amount), 0)::int from payments where order_id = p_order_id;
$$;
revoke execute on function order_paid(uuid) from public, anon, authenticated;
grant execute on function order_paid(uuid) to service_role;

create or replace function register_payment(p_order_id uuid, p_customer_id uuid, p_amount int, p_method text, p_note text, p_user_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_order orders%rowtype;
  v_due int;
  v_id uuid;
begin
  if p_user_id is null or not exists (select 1 from admins where user_id = p_user_id and active) then
    raise exception 'USUARIO_INVALIDO';
  end if;
  if p_method is null or p_method not in ('efectivo', 'transferencia') then
    raise exception 'MEDIO_INVALIDO';
  end if;
  -- Sin pagos a cuenta: todo pago es de un pedido.
  if p_order_id is null then
    raise exception 'PEDIDO_REQUERIDO';
  end if;

  select * into v_order from orders where id = p_order_id for update;
  if not found then
    raise exception 'PEDIDO_INEXISTENTE';
  end if;
  if v_order.status = 'cancelado' then
    raise exception 'PEDIDO_CANCELADO';
  end if;

  v_due := v_order.total - order_paid(p_order_id);
  if v_due <= 0 then
    raise exception 'PEDIDO_PAGADO';
  end if;
  if p_amount is null or p_amount <> v_due then
    raise exception 'MONTO_INCOMPLETO';
  end if;

  insert into payments (customer_id, order_id, amount, method, note, user_id)
  values (v_order.customer_id, p_order_id, p_amount, p_method, nullif(btrim(p_note), ''), p_user_id)
  returning id into v_id;

  if v_order.status in ('nuevo', 'confirmado') then
    update orders set status = 'pagado' where id = p_order_id;
  end if;
  return v_id;
end;
$$;

-- Pagado / Enviado / Entregado solo con el total cobrado. Corre al cambiar el estado o el envío;
-- AFTER porque total es una columna generada (en BEFORE todavía no está recalculada).
create or replace function orders_require_payment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status in ('pagado', 'enviado', 'entregado') and order_paid(new.id) < new.total then
    raise exception 'PEDIDO_IMPAGO';
  end if;
  return null;
end;
$$;
drop trigger if exists orders_require_payment on orders;
create trigger orders_require_payment after update of status, shipping_cost on orders
  for each row execute function orders_require_payment();

-- Borrar un pago cargado por error no puede dejar un pedido entregado sin cobrar.
create or replace function payments_keep_orders_paid() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_status text;
begin
  select status into v_status from orders where id = old.order_id;
  if v_status in ('enviado', 'entregado') then
    raise exception 'PAGO_DE_PEDIDO_ENTREGADO';
  end if;
  if v_status = 'pagado' then
    update orders set status = 'confirmado' where id = old.order_id;
  end if;
  return old;
end;
$$;
drop trigger if exists payments_keep_orders_paid on payments;
create trigger payments_keep_orders_paid before delete on payments
  for each row execute function payments_keep_orders_paid();

-- Como 0017, pero para todo pedido (ya no hay señas que conservar) y marcando el pedido cancelado
-- antes de anular el cobro, así el borrado del pago no choca con el trigger de arriba.
create or replace function cancel_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_status text;
  r record;
begin
  select status into v_status from orders where id = p_order_id for update;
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

  update orders set status = 'cancelado' where id = p_order_id;
  -- Sin ventas a medias, un pedido cancelado no deja cobros: lo pagado se devuelve.
  delete from payments where order_id = p_order_id;
end;
$$;
