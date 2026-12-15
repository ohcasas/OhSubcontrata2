/**
 * Bibo sin IA: respuestas escritas por nosotros, elegidas por palabras clave.
 * No llama a ningún servicio externo, no cuesta nada y no envía lo que escribe la persona a ningún sitio.
 * Si cambia la app, se cambia aquí el texto de la respuesta correspondiente.
 */

export type RespuestaBibo = { texto: string; sugerencias: string[] };

type Tema = { id: string; pregunta: string; claves: string[]; respuesta: string };

const ADMIN = 'Si necesitas algo más, escribe a Administración desde el icono de Mensajes.';

const TEMAS: Tema[] = [
  {
    id: 'general',
    pregunta: '¿Cómo funciona la app?',
    claves: ['como funciona', 'funciona la app', 'para que sirve la app', 'que puedo hacer', 'empezar', 'primera vez', 'como se usa', 'como uso', 'no entiendo', 'explicame'],
    respuesta:
      'En 3B Conecta eliges las partidas de obra que necesitas (baño, cocina, suelos, pintura…), ves un precio orientativo y envías tu petición a Administración para que la revise.\n\nAbajo tienes cinco pestañas: Inicio, Buscar, Proveedores, Peticiones y Perfil. Arriba, la bolsa abre tu pedido y el icono de Mensajes tus chats.',
  },
  {
    id: 'pedido',
    pregunta: '¿Cómo hago un pedido?',
    claves: ['hacer un pedido', 'hago un pedido', 'como pido', 'pedir', 'crear un pedido', 'nuevo pedido', 'anadir', 'agregar', 'enviar peticion', 'enviar el pedido', 'como envio', 'solicitar'],
    respuesta:
      '1. En Inicio o en Buscar, elige una partida. El botón «+» la añade rápido; si tocas la tarjeta ves el detalle.\n2. En el detalle elige si es con o sin materiales y la cantidad, y pulsa «Añadir».\n3. Abre la bolsa de arriba (o «Ver mi pedido») para revisarlo.\n4. Pulsa «Enviar petición de obra». Administración la revisará.',
  },
  {
    id: 'precio',
    pregunta: '¿El precio es definitivo?',
    claves: ['precio', 'presupuesto', 'definitivo', 'cuanto cuesta', 'cuanto vale', 'coste', 'total', 'iva', 'estimacion', 'orientativo', 'caro', 'barato'],
    respuesta:
      'El total que ves es una estimación orientativa (un rango), no un presupuesto cerrado, y no incluye el IVA, que se confirma después. Cuando Administración revise tu pedido puede escribirte un mensaje y un precio final; lo verás en la tarjeta del pedido, en Peticiones.',
  },
  {
    id: 'materiales',
    pregunta: '¿Qué es «con materiales» y «sin materiales»?',
    claves: ['materiales', 'con materiales', 'sin materiales', 'acabado', 'basico', 'medio', 'alto', 'calidad'],
    respuesta:
      'En el detalle de cada partida eliges si el precio es con materiales o sin materiales. Cada partida tiene un precio único: no hay acabados ni paquetes dentro de la partida. También puedes cambiar lo de con/sin materiales y la cantidad desde tu pedido, partida por partida.',
  },
  {
    id: 'estados',
    pregunta: '¿Qué significa «En revisión»?',
    claves: ['estado', 'estados', 'en revision', 'recibida', 'publicada', 'no publicada', 'que significa', 'como va mi pedido', 'en que estado', 'donde veo mi pedido', 'seguimiento', 'mis pedidos', 'punto rojo', 'respuesta nueva', 'novedad'],
    respuesta:
      'Lo ves en Peticiones → «Mis pedidos». Los estados son:\n• Recibida: la hemos recibido.\n• En revisión: una persona del equipo la está mirando.\n• Publicada.\n• No publicada: con un mensaje que explica el motivo.\n• Cancelada.\n\nLos cambia una persona de Administración, no son automáticos. Un punto rojo avisa de que hay una respuesta nueva.',
  },
  {
    id: 'cancelar',
    pregunta: '¿Puedo cancelar un pedido?',
    claves: ['cancelar', 'anular', 'borrar pedido', 'me he equivocado', 'quitar pedido', 'deshacer'],
    respuesta:
      'Sí, mientras el pedido esté en «Recibida» puedes cancelarlo desde su tarjeta, en Peticiones → «Mis pedidos». Si ya no está en «Recibida», escribe a Administración. ' + ADMIN,
  },
  {
    id: 'guardado',
    pregunta: '¿Se guarda mi pedido si cierro la app?',
    claves: ['se guarda', 'guarda mi pedido', 'cerrar la app', 'pierdo', 'perder', 'recuperar', 'vuelvo', 'borrador', 'autoguardado'],
    respuesta: 'Sí. El pedido se guarda solo: si cierras la app, lo recuperas al volver. Se borra cuando lo envías.',
  },
  {
    id: 'favoritos',
    pregunta: '¿Cómo guardo mis favoritos?',
    claves: ['favorito', 'favoritos', 'corazon', 'guardar partida', 'me gusta'],
    respuesta:
      'En el detalle de una partida, toca el corazón de arriba a la derecha para guardarla. Si lo vuelves a tocar, se quita. Tus favoritos aparecen en Inicio, en «Tus favoritos».',
  },
  {
    id: 'fotos',
    pregunta: '¿Para qué sirven las fotos?',
    claves: ['foto', 'fotos', 'imagen', 'imagenes', 'subir foto', 'adjuntar', 'camara', 'galeria'],
    respuesta:
      'Al enviar tu pedido puedes añadir hasta 6 fotos de la obra, para que el equipo entienda mejor lo que necesitas. Hay que aceptar que el equipo de 3B las vea. Solo las ve el equipo de 3B: no se enseñan a proveedores ni a otros clientes. Procura que no salgan personas ni documentos.',
  },
  {
    id: 'obra',
    pregunta: '¿Qué datos de la obra tengo que poner?',
    claves: ['donde es la obra', 'codigo postal', 'localidad', 'direccion', 'ubicacion', 'datos de la obra', 'nota', 'comentario'],
    respuesta:
      'Es opcional: puedes indicar el código postal y la localidad de la obra, y una nota. No escribas la dirección exacta. Con eso Administración sabe la zona.',
  },
  {
    id: 'otro',
    pregunta: 'Lo que necesito no está en el catálogo',
    claves: ['no esta en el catalogo', 'no encuentro', 'no aparece', 'otro proyecto', 'algo distinto', 'otra cosa', 'no viene', 'falta', 'especial'],
    respuesta:
      'Usa la opción «Otro» para describir tu proyecto con tus palabras. Administración lo revisará y te preparará un presupuesto.',
  },
  {
    id: 'proveedores',
    pregunta: '¿Cómo contacto con un proveedor?',
    claves: ['proveedor', 'proveedores', 'contactar', 'contacto', 'llamar', 'telefono', 'correo', 'email', 'mensaje a un proveedor', 'hablar con', 'escribir a un proveedor', 'oficio', 'fontanero', 'electricista', 'albanil', 'pintor'],
    respuesta:
      'En la pestaña Proveedores puedes filtrar por oficio y contactar de tres formas: Llamar, Correo y Mensaje dentro de la app.\n• Llamar y Correo solo salen si el proveedor ha permitido enseñar sus datos.\n• Mensaje solo sale si el proveedor tiene cuenta en la app. Para escribirle hay que aceptar que vea tu nombre y tu mensaje, y puedes incluir tu pedido sin precios.',
  },
  {
    id: 'sin_boton',
    pregunta: '¿Por qué no veo el botón de llamar?',
    claves: ['no veo el boton', 'no sale el boton', 'no aparece el boton', 'no me sale', 'boton de llamar', 'boton de correo', 'no puedo llamar', 'no puedo escribir', 'sin boton', 'por que no sale'],
    respuesta:
      'Los botones dependen de lo que ha permitido cada proveedor. Llamar y Correo solo aparecen si ha dado permiso para enseñar sus datos de contacto, y Mensaje solo si tiene cuenta en la app. ' + ADMIN,
  },
  {
    id: 'mensajes',
    pregunta: '¿Cómo hablo con Administración?',
    claves: ['administracion', 'mensajes', 'chat', 'hablar con una persona', 'persona real', 'soporte', 'ayuda humana', 'contactar con vosotros', 'queja', 'problema', 'incidencia'],
    respuesta:
      'Con el icono de Mensajes (arriba a la derecha) puedes abrir el chat con Administración o tus chats privados con otras cuentas verificadas. Allí te atenderá una persona.',
  },
  {
    id: 'buscar',
    pregunta: '¿Cómo busco una partida?',
    claves: ['buscar', 'buscador', 'busco', 'encontrar', 'filtrar'],
    respuesta:
      'En Inicio hay un buscador arriba, y la pestaña Buscar sirve para encontrar partidas o proveedores escribiendo un concepto y filtrando por oficio.',
  },
  {
    id: 'pago',
    pregunta: '¿Cómo se paga?',
    claves: ['se paga', 'pagan', 'pagos', 'pagar', 'pago', 'tarjeta', 'cobrar', 'factura', 'bizum', 'transferencia', 'cuanto tengo que pagar'],
    respuesta:
      'Todavía no se puede pagar desde la app. Por eso no necesitas escribir ningún dato de tarjeta ni de cuenta. Administración te contactará por la petición que envíes.',
  },
  {
    id: 'cuenta',
    pregunta: '¿Por qué mi cuenta no está verificada?',
    claves: ['verificada', 'verificar', 'verificacion', 'cuenta', 'no me deja', 'no puedo', 'bloqueada', 'acceso'],
    respuesta:
      'Para usar muchas funciones la cuenta debe estar verificada. Si aún no lo está, hay que esperar a que Administración la verifique, o escribirles desde Mensajes si tarda.',
  },
  {
    id: 'perfil',
    pregunta: '¿Dónde cambio mis datos?',
    claves: ['perfil', 'mis datos', 'cambiar mis datos', 'ajustes', 'contrasena', 'cerrar sesion', 'salir'],
    respuesta: 'En la pestaña Perfil están los datos de tu cuenta y los ajustes.',
  },
  {
    id: 'legal',
    pregunta: '¿Y si tengo un problema con un proveedor?',
    claves: ['problema con un proveedor', 'problema con el proveedor', 'no ha cumplido', 'me ha fallado', 'contrato', 'garantia', 'responsabilidad', 'demanda', 'legal', 'abogado', 'reclamar', 'estafa', 'acuerdo con'],
    respuesta:
      'Sobre acuerdos, garantías, responsabilidades o contratos no puedo opinar: es una cuestión para consultar con un profesional o con Administración. Escríbeles desde Mensajes.',
  },
];

const GRACIAS = ['gracias', 'perfecto', 'genial', 'vale gracias', 'ok gracias', 'muchas gracias'];
const SALUDOS = ['hola', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches', 'hey', 'que tal'];

const SENSIBLE = [/(?:\d[ -]?){13,19}/, /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}[ ]?[A-Z0-9]{0,3}\b/i, /\b\d{8}[ -]?[A-Za-z]\b/, /\b[XYZ][ -]?\d{7}[ -]?[A-Za-z]\b/i];

function normalizar(t: string): string {
  return ` ${t
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9ñ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()} `;
}

/** Puntúa cada tema: una clave de varias palabras vale más que una suelta, y una raíz coincide con sus variantes. */
function puntuar(texto: string, tema: Tema): number {
  let p = 0;
  for (const c of tema.claves) {
    if (texto.includes(` ${c}`) || (c.length >= 5 && texto.includes(c))) p += c.split(' ').length * 2 + (c.length >= 6 ? 1 : 0);
  }
  return p;
}

export function responderBibo(entrada: string): RespuestaBibo {
  const original = entrada.trim().slice(0, 500);
  if (SENSIBLE.some((r) => r.test(original))) {
    return {
      texto:
        'Parece que has escrito un dato personal (como un DNI, una tarjeta o una cuenta). Por tu seguridad no lo compartas aquí. Vuelve a escribir tu pregunta sin ese dato.',
      sugerencias: [],
    };
  }
  const t = normalizar(original);
  const puntos = TEMAS.map((tema) => ({ tema, p: puntuar(t, tema) })).sort((a, b) => b.p - a.p);
  const mejor = puntos[0];
  if (mejor && mejor.p >= 2) {
    const otras = puntos.slice(1).filter((x) => x.p >= 2).slice(0, 2).map((x) => x.tema.pregunta);
    return { texto: mejor.tema.respuesta, sugerencias: otras };
  }
  const corto = t.trim();
  if (GRACIAS.some((g) => corto === g || corto.startsWith(`${g} `))) {
    return { texto: '¡De nada! Si tienes otra duda, aquí estoy.', sugerencias: [] };
  }
  if (SALUDOS.some((s) => corto === s || corto.startsWith(`${s} `))) {
    return { texto: '¡Hola! Soy Bibo. Pregúntame cómo funciona algo de la app o elige una de estas dudas.', sugerencias: SUGERENCIAS_INICIALES };
  }
  return {
    texto: `Eso no lo sé con seguridad. Prueba con una de estas dudas, o ${ADMIN.charAt(0).toLowerCase()}${ADMIN.slice(1)}`,
    sugerencias: SUGERENCIAS_INICIALES,
  };
}

export const SUGERENCIAS_INICIALES = ['¿Cómo hago un pedido?', '¿Qué significa «En revisión»?', '¿Cómo contacto con un proveedor?', '¿Para qué sirven las fotos?'];