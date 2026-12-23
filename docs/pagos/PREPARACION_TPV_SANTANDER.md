# Preparación del TPV virtual del Banco Santander (Redsys)

Estado a 23 dic 2026: Stripe retirado de la app, el panel y el servidor. El código del TPV está escrito pero **no se ha probado contra el banco** (no hay todavía contrato ni claves). Hasta entonces el pago de pedidos queda apagado: `ajustes_pagos.proveedor_pedidos = 'ninguno'`.

## Qué hace el pago de pedidos (no ha cambiado de fondo)

1. El cliente envía su pedido del catálogo. El servidor calcula el importe (base + IVA) y la app nunca manda importes.
2. La app abre la página segura del banco en el navegador. 3B no ve ni guarda datos de tarjeta.
3. El banco hace una **preautorización**: el dinero queda retenido en la tarjeta, sin cobrar.
4. El banco avisa al servidor (`redsys-notificacion`) y el pago pasa a «retenido».
5. Una persona de Administración, desde el panel, pulsa **Cobrar** (confirma la preautorización) o **Liberar** (la anula). Nada se decide por un cálculo.

Piezas: migración `0124`, funciones `redsys-pagar-pedido`, `redsys-notificacion` y `redsys-decidir-pedido`, módulo `_shared/redsys.ts`, páginas web `pagar.html`, `pago-ok.html` y `pago-ko.html`, y el ajuste «TPV del banco» en Catálogo → Solicitudes del panel.

## Lo que hay que pedir al banco (no se puede inventar)

- Contrato de **TPV virtual (comercio electrónico) con Redsys** y sus condiciones y comisiones reales (hay que cargarlas luego en el panel, Reglas → Tarifas de la pasarela).
- **Código de comercio (FUC)** y **número de terminal**.
- **Clave secreta de firma SHA-256**, de pruebas y de producción (son distintas).
- Que el terminal admita **preautorización y confirmación** (operaciones tipo 1, 2 y 9). Algunos contratos la traen apagada.
- Que esté activada la **notificación online (HTTP POST)** y el **servicio REST** (`trataPeticionREST`) para confirmar y anular desde el servidor.
- **Cuánto dura la retención de una preautorización** en vuestro contrato. En Stripe era de unos 7 días; aquí depende del banco y no está confirmado. El panel avisa de «7 días» como cifra orientativa: ajustar el texto cuando se sepa.
- Cómo se hacen las **devoluciones** (portal del banco). La app no las hace: hoy, tras cobrar, se devuelve desde el portal del TPV.
- Entorno de **pruebas** y sus tarjetas de prueba (las da el banco / la documentación de Redsys).

## Puesta en marcha, en este orden

1. **Ejecutar `0124`** en el SQL Editor de Supabase (se puede repetir; no borra nada y no activa nada).
2. **Secretos en Supabase** (Edge Functions → Secrets). Nunca en el chat ni en el repo:
   - `REDSYS_MERCHANT_CODE`: código de comercio
   - `REDSYS_TERMINAL`: terminal (normalmente `1`)
   - `REDSYS_SECRET_KEY`: clave secreta SHA-256 en base64, tal como la da el banco
   - `REDSYS_ENTORNO`: `test` (por defecto) o `produccion`
3. **Desplegar** las funciones (la de notificación SIN verificación de sesión, porque el banco no lleva sesión):
   ```powershell
   supabase functions deploy redsys-pagar-pedido
   supabase functions deploy redsys-decidir-pedido
   supabase functions deploy redsys-notificacion --no-verify-jwt
   ```
4. **Subir la web** (`pagar.html`, `pago-ok.html`, `pago-ko.html` en `docs/`) a `main` y comprobar que abren en `https://3bconecta.com/pagar.html`.
5. **Probar en entorno de pruebas** (`REDSYS_ENTORNO=test`): en el panel, Catálogo → Solicitudes, elegir «TPV Banco Santander» y fijar el IVA. Un administrador ve el botón de pago aunque el interruptor esté apagado. Comprobar, con una tarjeta de prueba: pago → «Retenido» → Cobrar; otro pago → Liberar; un pago rechazado; cerrar la página del banco sin pagar.
6. **Producción**: cambiar `REDSYS_SECRET_KEY` y `REDSYS_ENTORNO=produccion`, repetir una prueba real pequeña y solo entonces activar el pago para los clientes.

## Pendiente de validar por tu asesor / el banco

- Textos legales: `terminos.html` (apartado 8) sigue diciendo que «los pagos y las transferencias a las empresas los procesa Stripe» y describe un pago de obras con reparto por tramos que ya no existe. **No lo he tocado** porque es texto legal: hay que reescribirlo y validarlo antes de publicar la nueva versión. Hay que revisar también la política de privacidad si cita a Stripe como encargado del tratamiento.
- IVA, condiciones de venta, cancelación y devoluciones de los pedidos.
- Cuánto tiempo puede retenerse el dinero y cómo se informa al cliente.

## Cerrar Stripe sin dejar cabos sueltos

- Borrar del servidor las funciones antiguas (quitarlas del repositorio **no** las borra de Supabase):
  ```powershell
  supabase functions delete stripe-webhook
  supabase functions delete stripe-pagar-pedido
  supabase functions delete stripe-decidir-pedido
  supabase functions delete stripe-crear-pago
  supabase functions delete stripe-cancelar-pago
  supabase functions delete stripe-liberar-pago
  supabase functions delete stripe-liberar-tramo
  supabase functions delete stripe-onboarding
  ```
- Borrar en Supabase los secretos `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET`.
- En el panel de Stripe: comprobar que **no hay retenciones pendientes** (un pago retenido caduca solo, pero conviene que no haya ninguno vivo), que el saldo se ha pagado a tu cuenta, **eliminar el endpoint de webhook** y **revocar la clave restringida**.
- Guardar las facturas y los informes de Stripe antes de cerrar la cuenta (los necesita la contabilidad).
- Las tablas y columnas de Stripe en la base de datos se **conservan** como historial (`stripe_cuentas`, `stripe_eventos`, `catalogo_pagos.stripe_payment_intent_id`, etc.). Si algún día se quieren borrar, será una migración aparte y después de guardar una copia.

## No soportado por el TPV

Los pagos de obras antiguos (retención hasta la conformidad, tramos y transferencias a los oficios) necesitaban Stripe Connect. El TPV del banco solo cobra: **no reparte dinero entre empresas**. Por eso `PAGOS_ACTIVOS` sigue en `false` y el panel ya no deja activarlo. Los pagos de obras se registran a mano (pagos manuales). Si en el futuro se quiere automatizar el reparto, habrá que estudiar otra solución (cuenta de custodia, entidad de pago con marketplace) con asesoría legal.