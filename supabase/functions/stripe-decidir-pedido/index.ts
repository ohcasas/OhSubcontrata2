// Administración decide un pago retenido de un pedido del catálogo: «cobrar» (la obra es viable) o «liberar» (no se cobra nada).
// Solo personal de administración (lo comprueba panel_cat_pago_para_decidir). Nada se decide automáticamente.
import { clienteServicio, clienteUsuario, cors, json, mensajeError, stripe } from "../_shared/comun.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { pago_id, decision } = await req.json();
    if (typeof pago_id !== "string" || !UUID.test(pago_id)) return json({ error: "Falta el pago." }, 400);
    if (decision !== "cobrar" && decision !== "liberar") return json({ error: "Decisión no válida." }, 400);

    const usuario = clienteUsuario(req);
    const { data: u } = await usuario.auth.getUser();
    if (!u?.user) return json({ error: "No autenticado" }, 401);

    const { data: info, error } = await usuario.rpc("panel_cat_pago_para_decidir", { p_pago_id: pago_id });
    if (error) return json({ error: error.message }, 403);
    if (info.estado !== "retenido") return json({ error: `Este pago está «${info.estado}»: solo se decide cuando está retenido.` }, 409);
    if (!info.payment_intent) return json({ error: "El pago no tiene operación en Stripe." }, 409);

    if (decision === "cobrar") {
      await stripe.paymentIntents.capture(info.payment_intent, {}, { idempotencyKey: `cap_${pago_id}` });
    } else {
      await stripe.paymentIntents.cancel(info.payment_intent, { cancellation_reason: "requested_by_customer" }, { idempotencyKey: `lib_${pago_id}` });
    }

    const estado = decision === "cobrar" ? "cobrado" : "liberado";
    const { error: e2 } = await clienteServicio().rpc("catalogo_pago_marcar", {
      p_payment_intent: info.payment_intent, p_estado: estado, p_admin: u.user.id,
    });
    if (e2) throw e2;
    return json({ ok: true, estado });
  } catch (e) {
    return json({ error: mensajeError(e) }, 400);
  }
});
