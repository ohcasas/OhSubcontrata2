/**
 * Interruptores de funciones que se publican por separado del resto de la app.
 *
 * PAGOS_ACTIVOS: pagos de obras con retención y reparto por tramos (plan de pagos, contratos y confirmaciones).
 * Está en false y debe seguir así: ese sistema se apoyaba en Stripe Connect (transferencias a los oficios), que se ha
 * retirado, y el TPV del banco solo cobra, no reparte dinero. Los pagos de obras se registran a mano desde el panel.
 * El pago de pedidos del catálogo es otra cosa y no depende de este interruptor.
 */
export const PAGOS_ACTIVOS = false;