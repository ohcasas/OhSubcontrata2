/**
 * Catálogo de precios para particulares (migración 0094).
 *
 * Cada línea del pedido lleva su propio «con / sin materiales» (migración 0103).
 * Todo pasa por funciones de Supabase que comprueban quién llama. El servidor calcula la estimación con los
 * precios publicados por Administración: esta app NUNCA envía precios, solo partidas, acabado y cantidad.
 * Mientras el catálogo esté apagado en Supabase (ajustes_catalogo.activo), no se muestra nada.
 */
import { supabase } from './supabase';
import { subirArchivoPrivado } from './storage';

export type Modalidad = 'mano_obra_materiales' | 'solo_mano_obra';
export type Acabado = 'unico' | 'basico' | 'medio' | 'alto';

export type CategoriaCatalogo = {
  codigo: string;
  nombre: string;
  icono: string;
  es_formulario: boolean;
  orden: number;
};

export type PrecioPartida = {
  acabado: Acabado;
  modalidad: Modalidad;
  bajo: number;
  ref: number;
  alto: number;
};

export type PartidaCatalogo = {
  id: string;
  categoria: string;
  subcategoria: string | null;
  nombre: string;
  descripcion: string;
  incluye: string | null;
  unidad: string;
  cantidad_defecto: number;
  cantidad_min: number;
  cantidad_max: number;
  /** Icono propio de la partida (lo elige Administración); si falta se usa el de la categoría. */
  icono?: string | null;
  precios: PrecioPartida[] | null;
};

/** Lo único que se envía al servidor de cada partida de la cesta. */
export type LineaCesta = {
  partida_id: string;
  nombre: string;
  unidad: string;
  acabado: Acabado;
  /** Con o sin materiales, elegido en CADA línea (migración 0103). */
  modalidad: Modalidad;
  /** Modalidades que tienen precio publicado para este acabado (para poder cambiar en la cesta). */
  modalidades: Modalidad[];
  cantidad: number;
  cantidad_min: number;
  cantidad_max: number;
  icono?: string | null;
  categoria?: string;
};

export type LineaEstimada = {
  partida_id: string;
  nombre: string;
  unidad: string;
  acabado: Acabado;
  modalidad?: Modalidad;
  cantidad: number;
  precio_bajo: number | null;
  precio_alto: number | null;
  subtotal_bajo: number | null;
  subtotal_alto: number | null;
  sin_precio: boolean;
};

export type Estimacion = {
  lineas: LineaEstimada[];
  total_bajo: number;
  total_alto: number;
  parcial: boolean;
};

export type TipoTrabajo = 'reforma' | 'ampliacion' | 'exterior' | 'reparacion' | 'otro';
export type PlazoProyecto = 'urgente' | '1_mes' | '3_meses' | 'sin_prisa';

export const ETIQUETA_ACABADO: Record<Acabado, string> = {
  unico: 'Único',
  basico: 'Básico',
  medio: 'Medio',
  alto: 'Alto',
};

/** ¿Está encendido el catálogo? Si la función no existe todavía o falla, se considera apagado. */
export async function catalogoActivo(): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('catalogo_activo');
    return !error && data === true;
  } catch {
    return false;
  }
}

export async function listarCategorias(): Promise<CategoriaCatalogo[]> {
  const { data, error } = await supabase
    .from('catalogo_categorias')
    .select('codigo, nombre, icono, es_formulario, orden')
    .eq('activa', true)
    .order('orden', { ascending: true });
  if (error) throw error;
  return (data ?? []) as CategoriaCatalogo[];
}

export async function listarPartidas(categoria: string): Promise<PartidaCatalogo[]> {
  const { data, error } = await supabase.rpc('catalogo_listar', { p_categoria: categoria, p_busqueda: null });
  if (error) throw error;
  return (Array.isArray(data) ? data : []) as PartidaCatalogo[];
}

/** Lo único que viaja al servidor de cada línea: partida, acabado, con/sin materiales y cantidad (nunca precios). */
const lineasParaServidor = (lineas: LineaCesta[]) =>
  lineas.map((l) => ({ partida_id: l.partida_id, acabado: l.acabado, modalidad: l.modalidad, cantidad: l.cantidad }));

export async function estimarCesta(lineas: LineaCesta[]): Promise<Estimacion> {
  const { data, error } = await supabase.rpc('catalogo_estimar', {
    p_lineas: lineasParaServidor(lineas),
    p_modalidad: null,
  });
  if (error) throw error;
  return data as Estimacion;
}

/** Datos de la obra (opcionales). Solo código postal y localidad: nunca la dirección exacta. */
export type DatosObra = { cp: string; localidad: string; nota: string };
export const DATOS_OBRA_VACIOS: DatosObra = { cp: '', localidad: '', nota: '' };

/** Devuelve el texto de error si algo no es válido, o null si todo está bien (todo es opcional). */
export function validarDatosObra(d: DatosObra): string | null {
  if (d.cp.trim() !== '' && !/^\d{5}$/.test(d.cp.trim())) return 'El código postal debe tener 5 números.';
  if (d.localidad.trim() !== '' && (d.localidad.trim().length < 2 || d.localidad.trim().length > 80)) return 'Escribe la localidad (entre 2 y 80 letras).';
  if (d.nota.length > 300) return 'La nota admite hasta 300 caracteres.';
  if (/\d{9,}/.test(d.nota.replace(/[\s.-]/g, ''))) return 'No pongas teléfonos ni números largos en la nota.';
  return null;
}
/** Fotos de la obra (opcionales, hasta 6). Van a un almacén privado: solo las ven la persona y el equipo de 3B. */
export type FotoSolicitud = { uri: string; nombre: string; mimeType: string };
export type FotosEnvio = { archivos: FotoSolicitud[]; acepta: boolean };
export const MAX_FOTOS = 6;
const BUCKET_FOTOS = 'catalogo-fotos';

/** Sube las fotos, ejecuta el envío y, si el envío falla, borra las fotos subidas para no dejar nada suelto. */
async function conFotos<T>(fotos: FotosEnvio | undefined, enviar: (rutas: string[], acepta: boolean) => Promise<T>): Promise<T> {
  if (!fotos || fotos.archivos.length === 0) return enviar([], false);
  if (!fotos.acepta) throw new Error('Para enviar fotos tienes que aceptar que el equipo de 3B las vea.');
  const { data: sesion } = await supabase.auth.getUser();
  const uid = sesion.user?.id;
  if (!uid) throw new Error('No autenticado');
  const subidas: string[] = [];
  try {
    for (const f of fotos.archivos.slice(0, MAX_FOTOS)) {
      subidas.push(await subirArchivoPrivado(BUCKET_FOTOS, uid, f.uri, f.mimeType, f.nombre));
    }
    return await enviar(subidas, true);
  } catch (e) {
    if (subidas.length > 0) await supabase.storage.from(BUCKET_FOTOS).remove(subidas).catch(() => undefined);
    throw e;
  }
}

const paramsObra = (d?: DatosObra) => ({
  p_cp: d && d.cp.trim() !== '' ? d.cp.trim() : null,
  p_localidad: d && d.localidad.trim() !== '' ? d.localidad.trim() : null,
  p_nota_obra: d && d.nota.trim() !== '' ? d.nota.trim() : null,
});

export async function enviarSolicitudCatalogo(lineas: LineaCesta[], obra?: DatosObra, fotos?: FotosEnvio): Promise<string> {
  return conFotos(fotos, async (rutas, acepta) => {
    const { data, error } = await supabase.rpc('catalogo_enviar_solicitud', {
      p_tipo: 'catalogo',
      p_modalidad: null,
      p_lineas: lineasParaServidor(lineas),
      p_fotos: rutas,
      p_acepta_fotos: acepta,
      ...paramsObra(obra),
    });
    if (error) throw error;
    return data as string;
  });
}

export async function enviarSolicitudPersonalizada(datos: {
  descripcion: string;
  tipoTrabajo: TipoTrabajo | null;
  superficie: number | null;
  plazo: PlazoProyecto | null;
  obra?: DatosObra;
  fotos?: FotosEnvio;
}): Promise<string> {
  return conFotos(datos.fotos, async (rutas, acepta) => {
    const { data, error } = await supabase.rpc('catalogo_enviar_solicitud', {
      p_tipo: 'personalizado',
      p_descripcion: datos.descripcion,
      p_tipo_trabajo: datos.tipoTrabajo,
      p_superficie: datos.superficie,
      p_plazo: datos.plazo,
      p_fotos: rutas,
      p_acepta_fotos: acepta,
      ...paramsObra(datos.obra),
    });
    if (error) throw error;
    return data as string;
  });
}
/** Un proveedor escribe a 3B Conecta sobre una partida (o en general). No se envía ningún correo: lo ve Administración en el panel. */
export async function contactarCatalogo(partidaId: string | null, mensaje: string): Promise<string> {
  const { data, error } = await supabase.rpc('catalogo_contactar', { p_partida: partidaId, p_mensaje: mensaje });
  if (error) throw error;
  return data as string;
}

// ---------------------------------------------------------------------------
// Directorio de proveedores (migración 0104). Administración decide quién aparece y qué datos se enseñan.
export type ProveedorCatalogo = {
  id: string;
  nombre: string;
  categoria: string | null;
  categoria_nombre: string | null;
  zona: string | null;
  descripcion: string | null;
  /** Solo vienen informados si Administración marcó los datos de contacto como visibles. */
  telefono: string | null;
  email: string | null;
  web: string | null;
  /** true si el proveedor tiene cuenta en la app y se le puede escribir por el chat (lo vincula Administración). */
  chat: boolean;
};

export async function listarProveedores(categoria: string | null): Promise<ProveedorCatalogo[]> {
  const { data, error } = await supabase.rpc('catalogo_proveedores_listar', { p_categoria: categoria });
  if (error) throw error;
  return (Array.isArray(data) ? data : []) as ProveedorCatalogo[];
}

/** El mensaje llega a Administración, que lo hace llegar al proveedor. No se envía ningún correo automático. */
export async function escribirAProveedor(proveedorId: string, mensaje: string, aceptaCompartir: boolean): Promise<string> {
  const { data, error } = await supabase.rpc('catalogo_proveedor_escribir', {
    p_proveedor: proveedorId,
    p_mensaje: mensaje,
    p_acepta: aceptaCompartir,
  });
  if (error) throw error;
  return data as string;
}

/** Cuenta del proveedor para abrir el chat de la app (solo si está publicado, con consentimiento y con cuenta vinculada). */
export async function proveedorCuentaChat(proveedorId: string): Promise<string> {
  const { data, error } = await supabase.rpc('catalogo_proveedor_chat', { p_proveedor: proveedorId });
  if (error) throw error;
  return data as string;
}

// ───────────────────────── Mis solicitudes (migración 0106) ─────────────────────────
export type EstadoSolicitud = 'enviada' | 'en_revision' | 'publicada_como_obra' | 'descartada' | 'cancelada';

export type SolicitudCatalogo = {
  id: string;
  tipo: 'catalogo' | 'personalizado';
  estado: EstadoSolicitud;
  modalidad: Modalidad | null;
  total_bajo: number | null;
  total_alto: number | null;
  parcial: boolean;
  descripcion: string | null;
  cp: string | null;
  localidad: string | null;
  nota_obra: string | null;
  fotos: number;
  creada: string;
  /** Precio final que Administración ha escrito a mano (nunca se calcula). */
  precio_final: number | null;
  mensaje: string | null;
  respondida: string | null;
  nueva_respuesta: boolean;
  lineas: { nombre: string; cantidad: number; unidad: string }[];
};

export async function misSolicitudes(): Promise<SolicitudCatalogo[]> {
  const { data, error } = await supabase.rpc('catalogo_mis_solicitudes');
  if (error) throw error;
  return (data ?? []) as SolicitudCatalogo[];
}

export async function marcarSolicitudVista(id: string): Promise<void> {
  const { error } = await supabase.rpc('catalogo_solicitud_vista', { p_id: id });
  if (error) throw error;
}

export async function cancelarSolicitud(id: string): Promise<void> {
  const { error } = await supabase.rpc('catalogo_cancelar_solicitud', { p_id: id });
  if (error) throw error;
}

// ───────────────────── Favoritos y pedido guardado (migración 0108) ─────────────────────
export async function favoritosListar(): Promise<string[]> {
  const { data, error } = await supabase.rpc('catalogo_favoritos_listar');
  if (error) throw error;
  return (data ?? []) as string[];
}

export async function favoritoPoner(partidaId: string, si: boolean): Promise<void> {
  const { error } = await supabase.rpc('catalogo_favorito_poner', { p_partida: partidaId, p_si: si });
  if (error) throw error;
}

export type LineaGuardada = { partida_id: string; acabado: Acabado; modalidad: Modalidad; cantidad: number };

/** Solo viajan partida, acabado, modalidad y cantidad: nunca precios. Una lista vacía borra el pedido guardado. */
export async function pedidoGuardar(lineas: LineaGuardada[]): Promise<void> {
  const { error } = await supabase.rpc('catalogo_pedido_guardar', { p_lineas: lineas });
  if (error) throw error;
}

export async function pedidoLeer(): Promise<LineaGuardada[]> {
  const { data, error } = await supabase.rpc('catalogo_pedido_leer');
  if (error) throw error;
  return (data ?? []) as LineaGuardada[];
}