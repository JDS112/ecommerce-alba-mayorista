export const STATUS_LABEL = {
  nuevo: "Nuevo",
  confirmado: "Confirmado",
  pagado: "Pagado",
  enviado: "Enviado",
  entregado: "Entregado",
  cancelado: "Cancelado",
} as const;

export type OrderStatus = keyof typeof STATUS_LABEL;
