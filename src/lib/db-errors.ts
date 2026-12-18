/** Turns place_order exception codes (supabase/migrations/0002_functions.sql) into buyer-facing text. */
export function orderErrorMessage(err: { message: string }, names: Record<string, string>) {
  const [code, id] = err.message.split(":");
  const name = (id && names[id.trim()]) || "una de las prendas";
  switch (code.trim()) {
    case "SIN_STOCK":
      return `Sin stock suficiente: ${name}`;
    case "PRODUCTO_INACTIVO":
      return `Ya no está disponible: ${name}`;
    case "CANTIDAD_INVALIDA":
    case "CARRITO_VACIO":
      return "Revisá las cantidades del carrito";
    case "VENDEDOR_INVALIDO":
      return "Tu usuario no está habilitado para vender. Pedile acceso a la dueña.";
    case "DESCUENTO_INVALIDO":
      return "El descuento no puede superar el total del ticket";
    case "SUCURSAL_INVALIDA":
      return "La sucursal de este mostrador está cerrada. Elegí otra arriba.";
    case "MEDIO_INVALIDO":
      return "El medio de pago tiene que ser efectivo o transferencia";
    case "CLIENTE_REQUERIDO":
      return "Completá tu nombre y un teléfono válido";
    default:
      return "No pudimos registrar el pedido. Probá de nuevo.";
  }
}
