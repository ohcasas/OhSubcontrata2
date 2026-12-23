// Administración decide un pago retenido de un pedido del catálogo: «cobrar» (la obra es viable: se confirma la preautorización)
// o «liberar» (no se cobra nada: se anula la preautorización). Solo personal de administración
// (lo comprueba panel_cat_pago_para_decidir). Nada se decide automáticamente.
import { clienteServicio, clienteUsuario, cors, json, mensajeError } from "../_shared/comun.ts";
import { campo, OP_ANULACION_PREAUTORIZACION, OP_CONFIRMACION, operacionRest } from "../_shared/redsys.ts";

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
    if (info.proveedor !== "redsys") {
      return json({ error: "Este pago se hizo con otro proveedor (Stripe) y ya no se puede cobrar ni liberar desde aquí." }, 409);
    }
    if (info.estado !== "retenido") return json({ error: `Este pago está «${info.estado}»: solo se decide cuando está retenido.` }, 409);
    if (!info.referencia) return json({ error: "El pago no tiene número de pedido en el TPV." }, 409);

    const tipo = decision === "cobrar" ? OP_CONFIRMACION : OP_ANULACION_PREAUTORIZACION;
    const resp = await operacionRest(info.referencia, Number(info.total_cents), tipo);
    const codigo = campo(resp, "Ds_Response");
    // 0900 = confirmación aceptada, 0400 = anulación aceptada. Cualquier otra cosa: no se cambia nada y se avisa.
    const esperado = decision === "cobrar" ? "0900" : "0400";
    if (codigo !== esperado) {
      return json({ error: `El banco no ha aceptado la operación (respuesta ${codigo ?? "desconocida"}). No se ha cambiado nada.` }, 409);
    }

    const estado = decision === "cobrar" ? "cobrado" : "liberado";
    const { error: e2 } = await clienteServicio().rpc("catalogo_pago_marcar_ref", {
      p_referencia: info.referencia, p_estado: estado, p_importe_cents: Number(info.total_cents),
      p_autorizacion: campo(resp, "Ds_AuthorisationCode") ?? null, p_admin: u.user.id,
    });
    if (e2) throw e2;
    return json({ ok: true, estado });
  } catch (e) {
    return json({ error: mensajeError(e) }, 400);
  }
});