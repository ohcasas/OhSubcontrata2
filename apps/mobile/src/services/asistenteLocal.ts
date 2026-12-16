/**
 * Bibo sin IA: respuestas escritas por nosotros, elegidas por palabras clave o por tema.
 * No llama a ningún servicio externo, no cuesta nada y no envía lo que escribe la persona a ningún sitio.
 * Si cambia la app, se cambia aquí el texto de la respuesta correspondiente.
 * Los textos son borradores: Administración debe revisarlos (y los de contenido legal, un profesional).
 */
import type { ComponentProps } from 'react';
import type { Feather } from '@expo/vector-icons';

type NombreIcono = ComponentProps<typeof Feather>['name'];

export type GrupoBibo = 'particular' | 'tecnico' | 'referidor' | 'subcontrata' | 'tablon' | 'directorio';
export type CategoriaBibo = 'pedidos' | 'precios' | 'obras' | 'ofertas' | 'agenda' | 'documentos' | 'cuenta' | 'seguridad';
export type AccionBibo = { texto: string; destino: string };
export type RespuestaBibo = { texto: string; sugerencias: string[]; temaId: string | null; accion?: AccionBibo; sinRespuesta?: boolean };

type Tema = {
  id: string;
  categoria: CategoriaBibo;
  grupos: GrupoBibo[] | 'todos';
  pregunta: string;
  claves: string[];
  respuesta: string;
  accion?: AccionBibo;
};

const ADMIN = 'Si necesitas algo más, escribe a Administración desde el icono de Mensajes.';
const PART: GrupoBibo[] = ['particular'];
const EMPRESA: GrupoBibo[] = ['subcontrata', 'tablon', 'directorio'];
const OBRAS: GrupoBibo[] = ['particular', 'subcontrata', 'tablon'];

export const CATEGORIAS: { id: CategoriaBibo; titulo: string; icono: NombreIcono }[] = [
  { id: 'pedidos', titulo: 'Pedidos y catálogo', icono: 'shopping-bag' },
  { id: 'precios', titulo: 'Precios y pagos', icono: 'tag' },
  { id: 'obras', titulo: 'Obras y visitas', icono: 'tool' },
  { id: 'ofertas', titulo: 'Ofertas', icono: 'file-text' },
  { id: 'agenda', titulo: 'Agenda y avisos', icono: 'calendar' },
  { id: 'documentos', titulo: 'Documentos', icono: 'folder' },
  { id: 'cuenta', titulo: 'Mi cuenta', icono: 'user' },
  { id: 'seguridad', titulo: 'Seguridad y privacidad', icono: 'shield' },
];

const TEMAS: Tema[] = [
  // ───────── Pedidos y catálogo (particulares)
  {
    id: 'general', categoria: 'pedidos', grupos: 'todos', pregunta: '¿Cómo funciona la app?',
    claves: ['como funciona', 'funciona la app', 'para que sirve la app', 'que puedo hacer', 'empezar', 'primera vez', 'como se usa', 'como uso', 'no entiendo', 'explicame'],
    respuesta: 'En 3B Conecta puedes hacer reformas y obras con ayuda de Administración y de profesionales. Abajo tienes las pestañas principales de tu tipo de cuenta, y arriba el icono de Mensajes para hablar con Administración. Pregúntame por un tema concreto y te lo explico.',
  },
  {
    id: 'pedido', categoria: 'pedidos', grupos: PART, pregunta: '¿Cómo hago un pedido?',
    claves: ['hacer un pedido', 'hago un pedido', 'como pido', 'pedir', 'crear un pedido', 'nuevo pedido', 'anadir', 'agregar', 'enviar peticion', 'enviar el pedido', 'como envio', 'solicitar'],
    respuesta: '1. En Inicio o en Buscar, elige una partida. El botón «+» la añade rápido; si tocas la tarjeta ves el detalle.\n2. En el detalle elige si es con o sin materiales y la cantidad, y pulsa «Añadir».\n3. Abre la bolsa de arriba (o «Ver mi pedido») para revisarlo.\n4. Pulsa «Enviar petición de obra». Administración la revisará.',
  },
  {
    id: 'materiales', categoria: 'pedidos', grupos: PART, pregunta: '¿Qué es «con materiales» y «sin materiales»?',
    claves: ['materiales', 'con materiales', 'sin materiales', 'acabado', 'acabados', 'paquete', 'paquetes', 'basico', 'medio', 'alto', 'calidad'],
    respuesta: 'En el detalle de cada partida eliges si el precio es con materiales o sin materiales. Cada partida tiene un precio único: no hay acabados ni paquetes dentro de la partida. Puedes cambiar lo de con/sin materiales y la cantidad desde tu pedido, partida por partida.',
  },
  {
    id: 'buscar', categoria: 'pedidos', grupos: PART, pregunta: '¿Cómo busco una partida?',
    claves: ['buscar', 'buscador', 'busco', 'encontrar', 'filtrar', 'categoria', 'categorias'],
    respuesta: 'En Inicio hay un buscador arriba, y la pestaña Buscar sirve para encontrar partidas escribiendo un concepto. También puedes entrar por categorías desde Inicio.',
  },
  {
    id: 'favoritos', categoria: 'pedidos', grupos: PART, pregunta: '¿Cómo guardo mis favoritos?',
    claves: ['favorito', 'favoritos', 'corazon', 'guardar partida', 'me gusta'],
    respuesta: 'En el detalle de una partida, toca el corazón de arriba a la derecha para guardarla. Si lo vuelves a tocar, se quita. Tus favoritos aparecen en Inicio, en «Tus favoritos».',
  },
  {
    id: 'guardado', categoria: 'pedidos', grupos: PART, pregunta: '¿Se guarda mi pedido si cierro la app?',
    claves: ['se guarda', 'guarda mi pedido', 'cerrar la app', 'pierdo', 'perder', 'recuperar', 'vuelvo', 'borrador', 'autoguardado'],
    respuesta: 'Sí. El pedido se guarda solo: si cierras la app, lo recuperas al volver. Se borra cuando lo envías.',
  },
  {
    id: 'estados', categoria: 'pedidos', grupos: PART, pregunta: '¿Qué significa «En revisión»?',
    claves: ['en revision', 'recibida', 'publicada', 'no publicada', 'como va mi pedido', 'en que estado', 'donde veo mi pedido', 'seguimiento', 'mis pedidos', 'punto rojo', 'respuesta nueva'],
    respuesta: 'Lo ves en Peticiones → «Mis pedidos». Los estados son:\n• Recibida: la hemos recibido.\n• En revisión: una persona del equipo la está mirando.\n• Publicada.\n• No publicada: con un mensaje que explica el motivo.\n• Cancelada.\n\nLos cambia una persona de Administración, no son automáticos. Un punto rojo avisa de que hay una respuesta nueva.',
  },
  {
    id: 'cancelar', categoria: 'pedidos', grupos: PART, pregunta: '¿Puedo cancelar un pedido?',
    claves: ['cancelar', 'anular', 'borrar pedido', 'me he equivocado', 'quitar pedido', 'deshacer'],
    respuesta: `Sí, mientras el pedido esté en «Recibida» puedes cancelarlo desde su tarjeta, en Peticiones → «Mis pedidos». Si ya no está en «Recibida», escribe a Administración. ${ADMIN}`,
  },
  {
    id: 'fotos', categoria: 'pedidos', grupos: PART, pregunta: '¿Para qué sirven las fotos?',
    claves: ['foto', 'fotos', 'imagen', 'imagenes', 'subir foto', 'adjuntar', 'camara', 'galeria'],
    respuesta: 'Al enviar tu pedido puedes añadir hasta 6 fotos de la obra, para que el equipo entienda mejor lo que necesitas. Hay que aceptar que el equipo de 3B las vea. Solo las ve el equipo de 3B: no se enseñan a proveedores ni a otros clientes. Procura que no salgan personas ni documentos.',
  },
  {
    id: 'obra', categoria: 'pedidos', grupos: PART, pregunta: '¿Qué datos de la obra tengo que poner?',
    claves: ['donde es la obra', 'codigo postal', 'localidad', 'direccion', 'ubicacion', 'datos de la obra', 'nota', 'comentario'],
    respuesta: 'Es opcional: puedes indicar el código postal y la localidad de la obra, y una nota. No escribas la dirección exacta. Con eso Administración sabe la zona.',
  },
  {
    id: 'otro', categoria: 'pedidos', grupos: PART, pregunta: 'Lo que necesito no está en el catálogo',
    claves: ['no esta en el catalogo', 'no encuentro', 'no aparece', 'otro proyecto', 'algo distinto', 'otra cosa', 'no viene', 'falta', 'especial'],
    respuesta: 'Usa la opción «Otro» para describir tu proyecto con tus palabras. Administración lo revisará y te preparará un presupuesto.',
  },
  {
    id: 'proveedores', categoria: 'pedidos', grupos: PART, pregunta: '¿Cómo contacto con un proveedor?',
    claves: ['proveedor', 'proveedores', 'contactar', 'contacto', 'llamar', 'telefono', 'correo', 'email', 'mensaje a un proveedor', 'hablar con', 'escribir a un proveedor', 'oficio', 'fontanero', 'electricista', 'albanil', 'pintor'],
    respuesta: 'En la pestaña Proveedores puedes filtrar por oficio y contactar de tres formas: Llamar, Correo y Mensaje dentro de la app.\n• Llamar y Correo solo salen si el proveedor ha permitido enseñar sus datos.\n• Mensaje solo sale si el proveedor tiene cuenta en la app. Para escribirle hay que aceptar que vea tu nombre y tu mensaje, y puedes incluir tu pedido sin precios.',
  },
  {
    id: 'sin_boton', categoria: 'pedidos', grupos: PART, pregunta: '¿Por qué no veo el botón de llamar?',
    claves: ['no veo el boton', 'no sale el boton', 'no aparece el boton', 'no me sale', 'boton de llamar', 'boton de correo', 'no puedo llamar', 'no puedo escribir', 'sin boton', 'por que no sale'],
    respuesta: `Los botones dependen de lo que ha permitido cada proveedor. Llamar y Correo solo aparecen si ha dado permiso para enseñar sus datos de contacto, y Mensaje solo si tiene cuenta en la app. ${ADMIN}`,
  },
  // ───────── Precios y pagos
  {
    id: 'precio', categoria: 'precios', grupos: PART, pregunta: '¿El precio es definitivo?',
    claves: ['precio', 'presupuesto', 'definitivo', 'cuanto cuesta', 'cuanto vale', 'coste', 'total', 'iva', 'estimacion', 'orientativo', 'caro', 'barato'],
    respuesta: 'El total que ves es una estimación orientativa, no un presupuesto cerrado, y no incluye el IVA, que se confirma después. Cuando Administración revise tu pedido puede escribirte un mensaje y un precio final; lo verás en la tarjeta del pedido, en Peticiones.',
  },
  {
    id: 'pago', categoria: 'precios', grupos: 'todos', pregunta: '¿Cómo se paga?',
    claves: ['se paga', 'pagan', 'pagos', 'pagar', 'pago', 'tarjeta', 'cobrar', 'factura', 'bizum', 'transferencia', 'cuanto tengo que pagar', 'retenido', 'retencion'],
    respuesta: 'Si tu pedido se puede pagar desde la app, verás el botón «Pagar». El importe (con IVA) queda retenido en tu tarjeta y solo se cobra cuando Administración confirme que la obra es viable; si no lo es, se libera y no se te cobra nada. Si no ves el botón, envía la petición y Administración te contactará.\n\nLos datos de la tarjeta los gestiona el sistema de pago: nunca los escribas en chats, notas ni aquí. Si te piden un pago fuera de la app, desconfía y avisa a Administración.',
  },
  {
    id: 'plazo_obra', categoria: 'precios', grupos: PART, pregunta: '¿Cuándo se haría mi obra?',
    claves: ['cuando se haria', 'cuando empieza la obra', 'cuando empiezan', 'plazo minimo', 'una semana', 'cuanto tardan en empezar', 'fecha de la obra', 'cuando vienen'],
    respuesta: 'La obra se realizaría como mínimo una semana después de confirmarla, para organizar al equipo y los materiales. El plazo mínimo aparece en tu pedido. La fecha concreta la acuerda Administración contigo y la verás en la Agenda.',
    accion: { texto: 'Abrir la Agenda', destino: 'Agenda' },
  },
  {
    id: 'pr_precio_obra', categoria: 'precios', grupos: OBRAS, pregunta: '¿Quién pone el precio de una obra?',
    claves: ['quien pone el precio', 'precio de una obra', 'precio de la obra', 'quien fija el precio', 'cuanto pago por la obra', 'importe de la obra'],
    respuesta: 'El precio de una obra sale de las ofertas que envían los profesionales y de lo que acuerdes tras revisarlas con Administración. Ni la app ni Bibo fijan precios por su cuenta.',
  },
  // ───────── Obras y visitas
  {
    id: 'ob_visita', categoria: 'obras', grupos: OBRAS, pregunta: '¿Cómo funciona la visita técnica?',
    claves: ['visita tecnica', 'visita', 'visitar la obra', 'tecnico va a la obra', 'cuando viene el tecnico', 'medir', 'mediciones'],
    respuesta: 'Una visita técnica es cuando una persona del equipo va a ver la obra para entender qué hace falta. Administración te propone el día y la hora desde la app; no se realiza ninguna visita sin que la conozcas. Si no puedes en esa fecha, díselo por Mensajes.',
  },
  {
    id: 'ob_visita_tecnico', categoria: 'obras', grupos: ['tecnico'], pregunta: '¿Dónde veo mis visitas?',
    claves: ['mis visitas', 'visitas asignadas', 'donde veo las visitas', 'visita asignada', 'agenda de visitas'],
    respuesta: 'Las visitas que te asignan aparecen en tu pantalla de inicio y en la Agenda. Si alguna no te cuadra, avisa a Administración desde Mensajes.',
    accion: { texto: 'Abrir la Agenda', destino: 'Agenda' },
  },
  {
    id: 'ob_fechas', categoria: 'obras', grupos: OBRAS, pregunta: '¿Dónde veo las fechas de mi obra?',
    claves: ['fechas de mi obra', 'fecha de inicio', 'fecha de fin', 'cuando empieza', 'cuando termina', 'calendario de la obra', 'plazo de la obra'],
    respuesta: 'Las fechas de tu obra aparecen en la Agenda, en «Mi obra». Son las que ha fijado Administración y pueden cambiar si surge algo.',
    accion: { texto: 'Abrir la Agenda', destino: 'Agenda' },
  },
  {
    id: 'ob_cambio_fecha', categoria: 'obras', grupos: OBRAS, pregunta: '¿Quién cambia las fechas de una obra?',
    claves: ['cambiar la fecha', 'cambiar fechas', 'mover la fecha', 'retrasar la obra', 'adelantar', 'quien cambia las fechas', 'cambio de fecha'],
    respuesta: `Las fechas de una obra las cambia Administración. Si necesitas moverlas, díselo por Mensajes y te confirmarán el cambio. ${ADMIN}`,
  },
  {
    id: 'ob_valorar', categoria: 'obras', grupos: PART, pregunta: '¿Cómo valoro una obra?',
    claves: ['valorar', 'valoracion', 'puntuar', 'dejar una resena', 'opinar', 'estrellas', 'calificar'],
    respuesta: 'Cuando una obra termina, puedes valorarla desde «Mi obra» en la Agenda, con estrellas y un comentario. Cuenta lo que ha pasado en la obra; no escribas datos personales de nadie.',
    accion: { texto: 'Abrir la Agenda', destino: 'Agenda' },
  },
  {
    id: 'ob_resenas', categoria: 'obras', grupos: 'todos', pregunta: '¿Las reseñas son de verdad?',
    claves: ['resenas', 'resena', 'son reales', 'son de verdad', 'opiniones', 'reseñas falsas', 'fiables'],
    respuesta: 'Las reseñas las escriben personas que han tenido una obra con ese profesional a través de la app, y Administración las revisa antes de mostrarlas. Ninguna reseña sustituye a que compruebes por tu cuenta lo que necesites.',
  },
  {
    id: 'legal', categoria: 'obras', grupos: 'todos', pregunta: '¿Y si tengo un problema con un proveedor?',
    claves: ['problema con un proveedor', 'problema con el proveedor', 'no ha cumplido', 'me ha fallado', 'contrato', 'garantia', 'responsabilidad', 'demanda', 'legal', 'abogado', 'reclamar', 'estafa', 'acuerdo con'],
    respuesta: 'Sobre acuerdos, garantías, responsabilidades o contratos no puedo opinar: es una cuestión para consultar con un profesional o con Administración. Escríbeles desde Mensajes.',
  },
  // ───────── Ofertas (empresas)
  {
    id: 'of_enviar', categoria: 'ofertas', grupos: ['subcontrata'], pregunta: '¿Cómo envío una oferta a una obra?',
    claves: ['enviar una oferta', 'enviar oferta', 'hacer una oferta', 'postular', 'postulacion', 'presentar oferta', 'como oferto', 'ofertar'],
    respuesta: 'Entra en la obra desde la pestaña Obras, revisa los detalles y pulsa para enviar tu oferta con el importe y, si quieres, los detalles. Puedes seguirla después en Postulaciones.',
  },
  {
    id: 'of_iva', categoria: 'ofertas', grupos: ['subcontrata'], pregunta: '¿El importe de mi oferta lleva IVA?',
    claves: ['iva', 'lleva iva', 'con iva', 'sin iva', 'impuestos', 'importe de la oferta'],
    respuesta: 'Indica el importe tal como lo pide el formulario de la oferta y, si hay un campo para ello, aclara si incluye IVA. Si tienes dudas fiscales, consúltalas con tu asesor.',
  },
  {
    id: 'of_detalles', categoria: 'ofertas', grupos: ['subcontrata'], pregunta: '¿Qué detalles puedo añadir a mi oferta?',
    claves: ['detalles de la oferta', 'anadir detalles', 'plazo de ejecucion', 'condiciones de la oferta', 'notas de la oferta', 'que incluyo'],
    respuesta: 'Puedes añadir lo que ayude a entender tu propuesta: plazo, qué incluye y qué no, y notas. No escribas datos personales ni de pago.',
  },
  {
    id: 'of_editar', categoria: 'ofertas', grupos: ['subcontrata'], pregunta: '¿Puedo cambiar mi oferta después de enviarla?',
    claves: ['editar oferta', 'cambiar mi oferta', 'modificar oferta', 'retirar oferta', 'me he equivocado en la oferta', 'cancelar oferta'],
    respuesta: `Depende del estado de la oferta. Si necesitas corregir algo de una oferta ya enviada, escribe a Administración y te dirán qué se puede hacer. ${ADMIN}`,
  },
  {
    id: 'of_estado', categoria: 'ofertas', grupos: ['subcontrata'], pregunta: '¿Qué significa «Enviada», «En revisión», «Aceptada» y «Rechazada»?',
    claves: ['enviada', 'aceptada', 'rechazada', 'estado de mi oferta', 'que significa aceptada', 'mis postulaciones', 'como va mi oferta'],
    respuesta: 'Lo ves en Postulaciones:\n• Enviada: tu oferta ha llegado.\n• En revisión: Administración la está mirando.\n• Aceptada: se ha elegido tu oferta.\n• Rechazada: no se ha elegido.\n\nLos estados los cambia una persona, no son automáticos.',
  },
  {
    id: 'of_cierre', categoria: 'ofertas', grupos: ['particular', 'subcontrata'], pregunta: '¿Qué pasa cuando se cierra el plazo de una obra?',
    claves: ['plazo', 'cierre del plazo', 'se cierra', 'fecha limite', 'fin del plazo', 'cerrada'],
    respuesta: 'Cuando se cierra el plazo ya no se reciben más ofertas. Después Administración revisa las que han llegado y se avisa a las personas implicadas.',
  },
  {
    id: 'of_comparar', categoria: 'ofertas', grupos: ['particular'], pregunta: '¿Cómo comparo las ofertas de mi obra?',
    claves: ['comparar ofertas', 'comparar', 'ver las ofertas', 'ofertas recibidas', 'que oferta elijo', 'cual elijo'],
    respuesta: 'Las ofertas de tu obra te las enseña Administración en un formato comparable. Fíjate en qué incluye cada una, no solo en el importe. Si tienes dudas, pregúntales por Mensajes.',
  },
  {
    id: 'of_adjudicar', categoria: 'ofertas', grupos: ['particular'], pregunta: '¿Cómo adjudico una obra?',
    claves: ['adjudicar', 'adjudicacion', 'elegir oferta', 'aceptar oferta', 'contratar', 'quiero esta oferta'],
    respuesta: 'La decisión de elegir una oferta es tuya, con el apoyo de Administración. Cuando lo tengas claro, díselo por Mensajes y se encargarán de los siguientes pasos. Ningún paso se da de forma automática.',
  },
  {
    id: 'of_barata', categoria: 'ofertas', grupos: ['particular'], pregunta: '¿Tengo que elegir la oferta más barata?',
    claves: ['mas barata', 'la oferta mas barata', 'obligado a elegir', 'tengo que elegir', 'menor precio'],
    respuesta: 'No. Puedes elegir la que mejor te encaje: el precio es un factor, pero también lo que incluye, el plazo y la confianza en el profesional.',
  },
  // ───────── Agenda y avisos
  {
    id: 'ag_que', categoria: 'agenda', grupos: 'todos', pregunta: '¿Qué es la Agenda?',
    claves: ['agenda', 'que es la agenda', 'calendario', 'recordatorios', 'para que sirve la agenda'],
    respuesta: 'La Agenda reúne tus fechas importantes (visitas, obras, caducidades) y tus recordatorios propios en un solo sitio. La encuentras en Perfil.',
    accion: { texto: 'Abrir la Agenda', destino: 'Agenda' },
  },
  {
    id: 'ag_crear', categoria: 'agenda', grupos: 'todos', pregunta: '¿Cómo creo un recordatorio?',
    claves: ['crear recordatorio', 'nuevo recordatorio', 'anadir recordatorio', 'poner un recordatorio', 'recordarme'],
    respuesta: 'En la Agenda pulsa el botón de nuevo recordatorio, ponle un título y una fecha, y guárdalo. No escribas datos personales en el título.',
    accion: { texto: 'Abrir la Agenda', destino: 'Agenda' },
  },
  {
    id: 'ag_borrar', categoria: 'agenda', grupos: 'todos', pregunta: '¿Cómo borro un recordatorio?',
    claves: ['borrar recordatorio', 'quitar recordatorio', 'eliminar recordatorio'],
    respuesta: 'Abre el recordatorio desde la Agenda y elige borrar. Los avisos que genera la app (visitas, obras) no se borran: dependen de Administración.',
    accion: { texto: 'Abrir la Agenda', destino: 'Agenda' },
  },
  {
    id: 'ag_ajustes', categoria: 'agenda', grupos: 'todos', pregunta: '¿Cómo elijo qué recordatorios recibo?',
    claves: ['ajustes de recordatorios', 'elegir recordatorios', 'quitar avisos de la agenda', 'configurar recordatorios'],
    respuesta: 'En la Agenda, entra en «Ajustes de recordatorios» y activa o desactiva cada tipo.',
    accion: { texto: 'Ajustes de recordatorios', destino: 'AgendaAjustes' },
  },
  {
    id: 'ag_noaviso', categoria: 'agenda', grupos: 'todos', pregunta: '¿Por qué no me llegan los recordatorios?',
    claves: ['no me llegan', 'no llegan avisos', 'no recibo avisos', 'no suena', 'no me avisa', 'notificaciones no llegan'],
    respuesta: 'Revisa que el tipo de aviso esté activado en los ajustes y que el móvil permita las notificaciones de 3B Conecta (ajustes del móvil → aplicaciones → notificaciones). Los avisos pueden tardar un poco. ' + ADMIN,
    accion: { texto: 'Ajustes de avisos', destino: 'AvisosAjustes' },
  },
  {
    id: 'ag_importes', categoria: 'agenda', grupos: 'todos', pregunta: '¿Los avisos enseñan importes o datos personales?',
    claves: ['avisos enseñan importes', 'importes en los avisos', 'datos en las notificaciones', 'se ve en la pantalla bloqueada', 'privacidad de los avisos'],
    respuesta: 'Los avisos están pensados para no enseñar importes ni datos personales en la pantalla del móvil: solo te dicen que hay algo nuevo, y el detalle lo ves dentro de la app.',
  },
  {
    id: 'av_campana', categoria: 'agenda', grupos: 'todos', pregunta: '¿Dónde veo mis avisos?',
    claves: ['mis avisos', 'campana', 'notificaciones', 'donde veo los avisos', 'avisos'],
    respuesta: 'Pulsa la campana de arriba para ver tus avisos. Un punto rojo indica que hay alguno sin leer.',
    accion: { texto: 'Ver mis avisos', destino: 'Notificaciones' },
  },
  {
    id: 'av_ajustes', categoria: 'agenda', grupos: 'todos', pregunta: '¿Cómo elijo qué avisos recibo?',
    claves: ['elegir avisos', 'ajustes de avisos', 'quitar avisos', 'silenciar', 'desactivar notificaciones'],
    respuesta: 'Desde tus avisos, entra en los ajustes y activa o desactiva cada tipo.',
    accion: { texto: 'Ajustes de avisos', destino: 'AvisosAjustes' },
  },
  {
    id: 'av_novedades', categoria: 'agenda', grupos: 'todos', pregunta: '¿Cómo activo las novedades de 3B Conecta?',
    claves: ['novedades', 'noticias', 'activar novedades', 'recibir novedades', 'comunicaciones'],
    respuesta: 'En los ajustes de avisos puedes activar las novedades de 3B Conecta. Vienen desmarcadas y puedes quitarlas cuando quieras.',
    accion: { texto: 'Ajustes de avisos', destino: 'AvisosAjustes' },
  },
  // ───────── Documentos
  {
    id: 'do_donde', categoria: 'documentos', grupos: ['subcontrata', 'tablon', 'directorio', 'tecnico'], pregunta: '¿Dónde subo mis documentos?',
    claves: ['subir documentos', 'subir un documento', 'mis documentos', 'donde subo', 'adjuntar documento', 'seguro', 'alta', 'certificado'],
    respuesta: 'En Perfil → «Mis documentos». Allí subes cada documento que te pidan y ves cómo va la revisión.',
    accion: { texto: 'Mis documentos', destino: 'MisDocumentos' },
  },
  {
    id: 'do_estados', categoria: 'documentos', grupos: ['subcontrata', 'tablon', 'directorio', 'tecnico'], pregunta: '¿Qué significa «pendiente», «aprobado» o «rechazado»?',
    claves: ['pendiente', 'aprobado', 'rechazado', 'estado del documento', 'documento rechazado', 'por que rechazado'],
    respuesta: '• Pendiente: Administración aún lo está revisando.\n• Aprobado: está correcto.\n• Rechazado: hay algo que corregir; verás el motivo y podrás subirlo de nuevo.\n\nLos cambia una persona, no son automáticos.',
  },
  {
    id: 'do_caducidad', categoria: 'documentos', grupos: ['subcontrata', 'tablon', 'directorio', 'tecnico'], pregunta: '¿Cuándo me avisan de que un documento caduca?',
    claves: ['caduca', 'caducidad', 'caducado', 'vence', 'vencimiento', 'aviso de caducidad'],
    respuesta: 'Si has indicado la fecha de caducidad al subir el documento, recibirás un aviso antes de esa fecha. Revisa que las fechas estén bien puestas.',
  },
  {
    id: 'do_renovar', categoria: 'documentos', grupos: ['subcontrata', 'tablon', 'directorio', 'tecnico'], pregunta: '¿Cómo renuevo un documento caducado?',
    claves: ['renovar', 'renovacion', 'actualizar documento', 'documento caducado', 'subir uno nuevo'],
    respuesta: 'Entra en Mis documentos, abre el documento caducado y sube la versión nueva con su fecha. Volverá a quedar pendiente de revisión.',
    accion: { texto: 'Mis documentos', destino: 'MisDocumentos' },
  },
  {
    id: 'do_privados', categoria: 'documentos', grupos: 'todos', pregunta: '¿Quién ve mis documentos?',
    claves: ['quien ve mis documentos', 'quien ve mis fotos', 'son privados', 'privacidad de documentos', 'quien puede ver'],
    respuesta: 'Tus documentos son privados: se guardan en una zona protegida y los ve el equipo de Administración para revisarlos. No se enseñan a otras cuentas.',
  },
  {
    id: 'cu_trabajadores', categoria: 'documentos', grupos: ['subcontrata'], pregunta: '¿Cómo añado a mis trabajadores?',
    claves: ['trabajadores', 'anadir trabajador', 'mis trabajadores', 'empleados', 'operarios', 'equipo'],
    respuesta: 'En Perfil → «Mis trabajadores» puedes añadir a cada persona con sus datos y documentos. Pon solo los datos que te pida la app.',
    accion: { texto: 'Mis trabajadores', destino: 'MisTrabajadores' },
  },
  // ───────── Mi cuenta
  {
    id: 'mensajes', categoria: 'cuenta', grupos: 'todos', pregunta: '¿Cómo hablo con Administración?',
    claves: ['administracion', 'mensajes', 'chat', 'hablar con una persona', 'persona real', 'soporte', 'ayuda humana', 'contactar con vosotros', 'queja', 'problema', 'incidencia'],
    respuesta: 'Con el icono de Mensajes (arriba a la derecha) puedes abrir el chat con Administración o tus chats privados con otras cuentas verificadas. Allí te atenderá una persona.',
    accion: { texto: 'Abrir Mensajes', destino: 'Mensajes' },
  },
  {
    id: 'cuenta', categoria: 'cuenta', grupos: 'todos', pregunta: '¿Por qué mi cuenta no está verificada?',
    claves: ['verificada', 'verificar', 'verificacion', 'cuenta', 'no me deja', 'no puedo', 'bloqueada', 'acceso'],
    respuesta: 'Para usar muchas funciones la cuenta debe estar verificada. Si aún no lo está, hay que esperar a que Administración la verifique, o escribirles desde Mensajes si tarda.',
  },
  {
    id: 'perfil', categoria: 'cuenta', grupos: 'todos', pregunta: '¿Dónde cambio mis datos?',
    claves: ['perfil', 'mis datos', 'cambiar mis datos', 'ajustes', 'contrasena', 'cerrar sesion', 'salir'],
    respuesta: 'En la pestaña Perfil están los datos de tu cuenta y los ajustes.',
  },
  {
    id: 'cu_contacto', categoria: 'cuenta', grupos: 'todos', pregunta: '¿Se ven mi teléfono o mi correo?',
    claves: ['se ve mi telefono', 'se ve mi correo', 'mi telefono', 'mi correo', 'datos de contacto', 'quien ve mi telefono'],
    respuesta: 'No se enseñan a otras cuentas salvo que tú lo permitas expresamente. Lo que decidas enseñar lo puedes cambiar después desde tu perfil.',
  },
  {
    id: 'cu_pp', categoria: 'cuenta', grupos: ['subcontrata', 'directorio', 'tablon'], pregunta: '¿Qué es mi perfil público?',
    claves: ['perfil publico', 'mi perfil publico', 'ficha publica', 'escaparate'],
    respuesta: 'Es la ficha con la que te presentas a otras personas: tu nombre comercial, tu oficio y lo que quieras enseñar. Lo decides tú y pasa por revisión.',
    accion: { texto: 'Editar mi perfil público', destino: 'PerfilPublicoEditar' },
  },
  {
    id: 'cu_pp_rev', categoria: 'cuenta', grupos: ['subcontrata', 'directorio', 'tablon'], pregunta: '¿Por qué mi perfil público está «en revisión»?',
    claves: ['en revision el perfil', 'perfil en revision', 'perfil publico en revision', 'cuando se aprueba mi perfil'],
    respuesta: 'Administración revisa cada perfil público antes de mostrarlo. Cuando lo apruebe, te llegará un aviso. Si tarda, escribe por Mensajes.',
  },
  {
    id: 'cu_pp_web', categoria: 'cuenta', grupos: ['subcontrata', 'directorio', 'tablon'], pregunta: '¿Aparece mi perfil en la web?',
    claves: ['perfil en la web', 'aparece en la web', 'aparezco en google', 'web publica', 'buscadores'],
    respuesta: 'Solo si tú lo permites y Administración lo aprueba. Si no lo has permitido, tu perfil no sale fuera de la app.',
  },
  // ───────── Seguridad y privacidad
  {
    id: 'se_datos', categoria: 'seguridad', grupos: 'todos', pregunta: '¿Qué datos no debo escribir?',
    claves: ['que datos no', 'datos personales', 'dni', 'nie', 'iban', 'numero de tarjeta', 'contrasena', 'que no escribir'],
    respuesta: 'No escribas DNI/NIE, números de tarjeta, cuentas bancarias ni contraseñas, ni aquí ni en pedidos, chats o notas. Si necesitas dar un dato así, Administración te dirá cómo hacerlo de forma segura.',
  },
  {
    id: 'se_bibo', categoria: 'seguridad', grupos: 'todos', pregunta: '¿Bibo guarda lo que escribo?',
    claves: ['bibo guarda', 'guardas lo que escribo', 'privacidad de bibo', 'quien lee lo que escribo', 'guarda mis preguntas'],
    respuesta: 'Lo que escribes no sale de tu móvil. Solo contamos qué temas se consultan y si te han servido, sin saber quién eres. Si una pregunta no la sé responder, puedes elegir compartirla, sin tu nombre ni tu cuenta, pero solo si tú lo activas y la envías.',
  },
  {
    id: 'se_ia', categoria: 'seguridad', grupos: 'todos', pregunta: '¿Bibo usa inteligencia artificial?',
    claves: ['inteligencia artificial', 'eres una ia', 'eres un robot', 'usas ia', 'chatgpt', 'eres una persona', 'bot'],
    respuesta: 'No. Bibo no usa inteligencia artificial: las respuestas están escritas por el equipo y se eligen por palabras clave. Para hablar con una persona, usa Mensajes.',
  },
  {
    id: 'se_pide', categoria: 'seguridad', grupos: 'todos', pregunta: '¿Y si alguien me pide mi contraseña o un pago fuera de la app?',
    claves: ['me piden la contrasena', 'piden un pago', 'pago fuera de la app', 'sospechoso', 'estafa', 'fraude', 'phishing', 'me piden dinero', 'adelanto'],
    respuesta: 'Nadie de 3B Conecta te pedirá nunca tu contraseña. No hagas pagos ni des datos bancarios fuera de la app a quien te lo pida por teléfono, mensaje o correo. Avisa a Administración desde Mensajes para que lo revisen.',
  },
  {
    id: 'se_borrar', categoria: 'seguridad', grupos: 'todos', pregunta: '¿Cómo borro mi cuenta y mis datos?',
    claves: ['borrar mi cuenta', 'eliminar mi cuenta', 'borrar mis datos', 'darme de baja', 'baja', 'derecho al olvido', 'rgpd'],
    respuesta: `Puedes pedir la baja de tu cuenta y el borrado de tus datos escribiendo a Administración desde Mensajes. Ellos te explicarán el proceso y los plazos. ${ADMIN}`,
  },
];

// ───────── utilidades
const GRACIAS = ['gracias', 'perfecto', 'genial', 'vale gracias', 'ok gracias', 'muchas gracias'];
const SALUDOS = ['hola', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches', 'hey', 'que tal'];

const SENSIBLE = [
  /(?:\d[ -]?){13,19}/,
  /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}[ ]?[A-Z0-9]{0,3}\b/i,
  /\b\d{8}[ -]?[A-Za-z]\b/,
  /\b[XYZ][ -]?\d{7}[ -]?[A-Za-z]\b/i,
  /[\w.+-]+@[\w-]+\.[\w.-]+/,
  /(?:\+?34[ -]?)?\b[6-9](?:[ -]?\d){8}\b/,
  /https?:\/\/|www\./i,
];

/** True si el texto parece llevar un dato personal (DNI, tarjeta, cuenta, correo, teléfono o enlace). */
export function llevaDatoPersonal(texto: string): boolean {
  return SENSIBLE.some((r) => r.test(texto));
}

function normalizar(t: string): string {
  return ` ${t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

export function grupoDeRol(rol?: string | null): GrupoBibo {
  if (rol === 'particular') return 'particular';
  if (rol === 'tecnico') return 'tecnico';
  if (rol === 'referidor') return 'referidor';
  if (rol === 'subcontratista') return 'subcontrata';
  if (rol === 'constructora' || rol === 'promotor' || rol === 'administrador') return 'tablon';
  return 'directorio';
}

function visible(t: Tema, grupo: GrupoBibo): boolean {
  return t.grupos === 'todos' || t.grupos.includes(grupo);
}

export function categoriasDe(grupo: GrupoBibo): { id: CategoriaBibo; titulo: string; icono: NombreIcono; n: number }[] {
  return CATEGORIAS.map((c) => ({ ...c, n: TEMAS.filter((t) => t.categoria === c.id && visible(t, grupo)).length })).filter((c) => c.n > 0);
}

export function temasDeCategoria(categoria: CategoriaBibo, grupo: GrupoBibo): { id: string; pregunta: string }[] {
  return TEMAS.filter((t) => t.categoria === categoria && visible(t, grupo)).map((t) => ({ id: t.id, pregunta: t.pregunta }));
}

export function sugerenciasIniciales(grupo: GrupoBibo): string[] {
  const ids: Record<GrupoBibo, string[]> = {
    particular: ['pedido', 'estados', 'proveedores', 'fotos'],
    tecnico: ['ob_visita_tecnico', 'ag_que', 'mensajes', 'se_datos'],
    referidor: ['general', 'mensajes', 'se_datos', 'se_pide'],
    subcontrata: ['of_enviar', 'of_estado', 'do_donde', 'do_caducidad'],
    tablon: ['general', 'ob_visita', 'of_cierre', 'mensajes'],
    directorio: ['general', 'cu_pp', 'do_donde', 'mensajes'],
  };
  return ids[grupo].map((id) => TEMAS.find((t) => t.id === id)).filter((t): t is Tema => t !== undefined && visible(t, grupo)).map((t) => t.pregunta);
}

export const SUGERENCIAS_INICIALES = sugerenciasIniciales('particular');

function paraRespuesta(t: Tema, grupo: GrupoBibo, otras: string[]): RespuestaBibo {
  return { texto: t.respuesta, sugerencias: otras, temaId: t.id, accion: t.accion };
}

export function respuestaDeTema(id: string, grupo: GrupoBibo): RespuestaBibo | null {
  const t = TEMAS.find((x) => x.id === id);
  if (!t) return null;
  const otras = TEMAS.filter((x) => x.categoria === t.categoria && x.id !== t.id && visible(x, grupo)).slice(0, 2).map((x) => x.pregunta);
  return paraRespuesta(t, grupo, otras);
}

/** Puntúa cada tema: una clave de varias palabras vale más que una suelta, y una raíz coincide con sus variantes. */
function puntuar(texto: string, tema: Tema): number {
  let p = 0;
  // La propia pregunta del tema cuenta como clave: si la persona la escribe tal cual, siempre se reconoce.
  if (texto.trim() === normalizar(tema.pregunta).trim()) return 100;
  for (const c of tema.claves) {
    const cn = normalizar(c).trim();
    if (texto.includes(` ${cn}`) || (cn.length >= 5 && texto.includes(cn))) p += cn.split(' ').length * 2 + (cn.length >= 6 ? 1 : 0);
  }
  return p;
}

export function responderBibo(entrada: string, grupo: GrupoBibo = 'particular'): RespuestaBibo {
  const original = entrada.trim().slice(0, 500);
  if (llevaDatoPersonal(original)) {
    return {
      texto:
        'Parece que has escrito un dato personal (como un DNI, una tarjeta, una cuenta, un teléfono o un correo). Por tu seguridad no lo compartas aquí. Vuelve a escribir tu pregunta sin ese dato.',
      sugerencias: [],
      temaId: null,
    };
  }
  const t = normalizar(original);
  const puntos = TEMAS.filter((x) => visible(x, grupo))
    .map((tema) => ({ tema, p: puntuar(t, tema) }))
    .sort((a, b) => b.p - a.p);
  const mejor = puntos[0];
  if (mejor && mejor.p >= 2) {
    const otras = puntos.slice(1).filter((x) => x.p >= 2).slice(0, 2).map((x) => x.tema.pregunta);
    return paraRespuesta(mejor.tema, grupo, otras);
  }
  const corto = t.trim();
  if (GRACIAS.some((g) => corto === g || corto.startsWith(`${g} `))) {
    return { texto: '¡De nada! Si tienes otra duda, aquí estoy.', sugerencias: [], temaId: null };
  }
  if (SALUDOS.some((s) => corto === s || corto.startsWith(`${s} `))) {
    return { texto: '¡Hola! Soy Bibo. Pregúntame cómo funciona algo de la app o elige una de estas dudas.', sugerencias: sugerenciasIniciales(grupo), temaId: null };
  }
  return {
    texto: `Eso no lo sé con seguridad. Prueba con una de estas dudas, o ${ADMIN.charAt(0).toLowerCase()}${ADMIN.slice(1)}`,
    sugerencias: sugerenciasIniciales(grupo),
    temaId: null,
    sinRespuesta: true,
  };
}
