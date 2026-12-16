// El cliente paga un pedido del catálogo. El dinero queda RETENIDO en su tarjeta (capture_method manual): no se cobra
// hasta que Administración lo confirma. El importe lo calcula el servidor (catalogo_pago_iniciar); la app no manda importes.
import { clienteServicio, clienteUsuario, cors, json, mensajeError, stripe } from "../_shared/comun.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { solicitud_id } = await req.json();
    if (typeof solicitud_id !== "string" || !UUID.test(solicitud_id)) return json({ error: "Falta el pedido." }, 400);

    const usuario = clienteUsuario(req);
    const { data: u } = await usuario.auth.getUser();
    if (!u?.user) return json({ error: "No autenticado" }, 401);

    // Todas las comprobaciones (dueño, estado, precio único, interruptor, IVA) están en la función SQL
    const { data: pago, error } = await usuario.rpc("catalogo_pago_iniciar", { p_solicitud_id: solicitud_id });
    if (error) return json({ error: error.message }, 400);

    const admin = clienteServicio();
    const { data: fila } = await admin.from("catalogo_pagos").select("stripe_payment_intent_id").eq("id", pago.pago_id).single();

    const metadata = { tipo: "catalogo", catalogo_pago_id: pago.pago_id, solicitud_id };
    const crear = (clave: string) =>
      stripe.paymentIntents.create({
        amount: pago.total_cents,
        currency: pago.moneda,
        capture_method: "manual", // solo retiene; cobrar o liberar lo decide una persona de Administración
        automatic_payment_methods: { enabled: true },
        description: "Pedido 3B Conecta",
        metadata,
      }, { idempotencyKey: clave });

    let intent;
    if (fila?.stripe_payment_intent_id) {
      intent = await stripe.paymentIntents.retrieve(fila.stripe_payment_intent_id);
      if (intent.status === "requires_capture" || intent.status === "succeeded") {
        return json({ error: "Este pedido ya tiene un pago en curso. Mira «Peticiones» en unos segundos." }, 409);
      }
      if (intent.status === "canceled") {
        intent = await crear(`cpi_${pago.pago_id}_tras_${fila.stripe_payment_intent_id}`);
      } else if (intent.amount !== pago.total_cents) {
        intent = await stripe.paymentIntents.update(intent.id, { amount: pago.total_cents });
      }
    } else {
      intent = await crear(`cpi_${pago.pago_id}`);
    }
    if (intent.id !== fila?.stripe_payment_intent_id) {
      const { error: e2 } = await admin.from("catalogo_pagos").update({ stripe_payment_intent_id: intent.id }).eq("id", pago.pago_id);
      if (e2) throw e2;
    }
    return json({ pago_id: pago.pago_id, client_secret: intent.client_secret, total_cents: pago.total_cents });
  } catch (e) {
    return json({ error: mensajeError(e) }, 400);
  }
});
