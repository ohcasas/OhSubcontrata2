// El cliente paga un pedido del catálogo con el TPV del banco (Redsys). Es una PREAUTORIZACIÓN: el importe queda retenido en
// la tarjeta y no se cobra hasta que Administración lo confirma. El importe lo calcula el servidor (catalogo_pago_iniciar);
// la app no manda importes. Devuelve los tres campos firmados que la página de pago envía al banco.
import { clienteServicio, clienteUsuario, cors, json, mensajeError } from "../_shared/comun.ts";
import { codificarParametros, configuracion, entorno, firmar, nuevaReferencia, OP_PREAUTORIZACION, VERSION_FIRMA } from "../_shared/redsys.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const WEB = "https://3bconecta.com";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { solicitud_id } = await req.json();
    if (typeof solicitud_id !== "string" || !UUID.test(solicitud_id)) return json({ error: "Falta el pedido." }, 400);

    const usuario = clienteUsuario(req);
    const { data: u } = await usuario.auth.getUser();
    if (!u?.user) return json({ error: "No autenticado" }, 401);

    const c = configuracion();

    // Todas las comprobaciones (dueño, estado, precio único, interruptor, proveedor, IVA) están en la función SQL
    const { data: pago, error } = await usuario.rpc("catalogo_pago_iniciar", { p_solicitud_id: solicitud_id });
    if (error) return json({ error: error.message }, 400);

    // Un número de pedido nuevo en cada intento (Redsys no admite repetir el de un intento anterior)
    const admin = clienteServicio();
    let referencia = "";
    for (let i = 0; i < 5; i++) {
      referencia = nuevaReferencia();
      const { error: e } = await admin.rpc("catalogo_pago_poner_referencia", { p_pago_id: pago.pago_id, p_referencia: referencia });
      if (!e) break;
      if (!/duplicate|unique|23505/i.test(e.message) || i === 4) throw e;
    }

    const parametros = codificarParametros({
      DS_MERCHANT_AMOUNT: String(pago.total_cents),
      DS_MERCHANT_ORDER: referencia,
      DS_MERCHANT_MERCHANTCODE: c.comercio,
      DS_MERCHANT_CURRENCY: "978", // euro
      DS_MERCHANT_TRANSACTIONTYPE: OP_PREAUTORIZACION,
      DS_MERCHANT_TERMINAL: c.terminal,
      DS_MERCHANT_MERCHANTURL: `${Deno.env.get("SUPABASE_URL")}/functions/v1/redsys-notificacion`,
      DS_MERCHANT_URLOK: `${WEB}/pago-ok.html`,
      DS_MERCHANT_URLKO: `${WEB}/pago-ko.html`,
      DS_MERCHANT_PRODUCTDESCRIPTION: "Pedido 3B Conecta",
      DS_MERCHANT_CONSUMERLANGUAGE: "001", // español
    });
    return json({
      pago_id: pago.pago_id,
      total_cents: pago.total_cents,
      entorno: entorno(),
      Ds_SignatureVersion: VERSION_FIRMA,
      Ds_MerchantParameters: parametros,
      Ds_Signature: firmar(c.clave, referencia, parametros),
    });
  } catch (e) {
    return json({ error: mensajeError(e) }, 400);
  }
});