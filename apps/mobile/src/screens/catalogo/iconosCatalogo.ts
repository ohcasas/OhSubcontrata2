/**
 * Iconos planos y "flotantes" del catálogo (imágenes PNG con fondo transparente en assets/catalogo).
 * Son los mismos que se eligen en el panel de administración, así que cada partida se ve igual en las dos partes.
 * Se usan imágenes (no SVG) para no añadir ninguna dependencia nueva a la app.
 */
import type { ImageSourcePropType } from 'react-native';

const ICONOS: Record<string, ImageSourcePropType> = {
  albanileria: require('../../../assets/catalogo/albanileria.png'),
  pintura: require('../../../assets/catalogo/pintura.png'),
  electricidad: require('../../../assets/catalogo/electricidad.png'),
  fontaneria: require('../../../assets/catalogo/fontaneria.png'),
  carpinteria: require('../../../assets/catalogo/carpinteria.png'),
  climatizacion: require('../../../assets/catalogo/climatizacion.png'),
  pladur: require('../../../assets/catalogo/pladur.png'),
  bano: require('../../../assets/catalogo/bano.png'),
  suelos: require('../../../assets/catalogo/suelos.png'),
  ventanas: require('../../../assets/catalogo/ventanas.png'),
  cocina: require('../../../assets/catalogo/cocina.png'),
  casa: require('../../../assets/catalogo/casa.png'),
  fachada: require('../../../assets/catalogo/fachada.png'),
  otro: require('../../../assets/catalogo/otro.png'),
  // Las 52 categorías nuevas (0125): el nombre del archivo es el código de la categoría.
  abogados_conflictos: require('../../../assets/catalogo/abogados_conflictos.png'),
  accesibilidad_movilidad: require('../../../assets/catalogo/accesibilidad_movilidad.png'),
  administracion_fincas: require('../../../assets/catalogo/administracion_fincas.png'),
  aislamientos: require('../../../assets/catalogo/aislamientos.png'),
  carpinterias: require('../../../assets/catalogo/carpinterias.png'),
  cimentaciones: require('../../../assets/catalogo/cimentaciones.png'),
  cocinas: require('../../../assets/catalogo/cocinas.png'),
  control_calidad_ensayos: require('../../../assets/catalogo/control_calidad_ensayos.png'),
  control_plagas: require('../../../assets/catalogo/control_plagas.png'),
  cubiertas: require('../../../assets/catalogo/cubiertas.png'),
  demoliciones: require('../../../assets/catalogo/demoliciones.png'),
  energia_suministros: require('../../../assets/catalogo/energia_suministros.png'),
  estructuras: require('../../../assets/catalogo/estructuras.png'),
  fachadas: require('../../../assets/catalogo/fachadas.png'),
  falsos_techos: require('../../../assets/catalogo/falsos_techos.png'),
  financiacion_hipotecas: require('../../../assets/catalogo/financiacion_hipotecas.png'),
  gestoria_tramites: require('../../../assets/catalogo/gestoria_tramites.png'),
  impermeabilizaciones: require('../../../assets/catalogo/impermeabilizaciones.png'),
  instalaciones: require('../../../assets/catalogo/instalaciones.png'),
  interiorismo_decoracion: require('../../../assets/catalogo/interiorismo_decoracion.png'),
  jardineria_exterior: require('../../../assets/catalogo/jardineria_exterior.png'),
  limpieza_hogar: require('../../../assets/catalogo/limpieza_hogar.png'),
  limpieza_obra: require('../../../assets/catalogo/limpieza_obra.png'),
  manitas_reparaciones: require('../../../assets/catalogo/manitas_reparaciones.png'),
  mantenimiento_instalaciones: require('../../../assets/catalogo/mantenimiento_instalaciones.png'),
  maquinaria_alquiler: require('../../../assets/catalogo/maquinaria_alquiler.png'),
  materiales_construccion: require('../../../assets/catalogo/materiales_construccion.png'),
  mi_inmueble: require('../../../assets/catalogo/mi_inmueble.png'),
  mobiliario_electrodomesticos: require('../../../assets/catalogo/mobiliario_electrodomesticos.png'),
  movimiento_tierras: require('../../../assets/catalogo/movimiento_tierras.png'),
  mudanzas_transportes: require('../../../assets/catalogo/mudanzas_transportes.png'),
  obra_nueva: require('../../../assets/catalogo/obra_nueva.png'),
  oct_oca: require('../../../assets/catalogo/oct_oca.png'),
  peritaciones_tasaciones: require('../../../assets/catalogo/peritaciones_tasaciones.png'),
  piscinas: require('../../../assets/catalogo/piscinas.png'),
  planes_mantenimiento: require('../../../assets/catalogo/planes_mantenimiento.png'),
  proyectos_licencias: require('../../../assets/catalogo/proyectos_licencias.png'),
  reformas_integrales: require('../../../assets/catalogo/reformas_integrales.png'),
  remates_ayudas: require('../../../assets/catalogo/remates_ayudas.png'),
  reparacion_electrodomesticos: require('../../../assets/catalogo/reparacion_electrodomesticos.png'),
  residuos: require('../../../assets/catalogo/residuos.png'),
  revestimientos_acabados: require('../../../assets/catalogo/revestimientos_acabados.png'),
  sanitarios: require('../../../assets/catalogo/sanitarios.png'),
  seguridad_alarmas: require('../../../assets/catalogo/seguridad_alarmas.png'),
  seguridad_prevencion_obra: require('../../../assets/catalogo/seguridad_prevencion_obra.png'),
  seguros_hogar: require('../../../assets/catalogo/seguros_hogar.png'),
  suelos_pavimentos: require('../../../assets/catalogo/suelos_pavimentos.png'),
  tabiques_trasdosados: require('../../../assets/catalogo/tabiques_trasdosados.png'),
  topografia_geotecnia: require('../../../assets/catalogo/topografia_geotecnia.png'),
  urbanizacion: require('../../../assets/catalogo/urbanizacion.png'),
  urgencias_24h: require('../../../assets/catalogo/urgencias_24h.png'),
  venta_alquiler_inmuebles: require('../../../assets/catalogo/venta_alquiler_inmuebles.png'),
};

/** Las categorías de la migración 0094 traen una clave antigua (banera, rodillo...): se traduce a los iconos nuevos. */
const DESDE_CLAVE_CATEGORIA: Record<string, string> = {
  casa: 'casa',
  banera: 'bano',
  cocina: 'cocina',
  capas: 'suelos',
  rodillo: 'pintura',
  rayo: 'electricidad',
  gota: 'fontaneria',
  puerta: 'carpinteria',
  ventana: 'ventanas',
  edificio: 'fachada',
  mas: 'otro',
};

/** Si una partida no tiene icono propio, usa el de su categoría. */
const DESDE_CODIGO_CATEGORIA: Record<string, string> = {
  reforma_integral: 'casa',
  bano: 'bano',
  cocina: 'cocina',
  suelos: 'suelos',
  pintura: 'pintura',
  electricidad: 'electricidad',
  fontaneria: 'fontaneria',
  carpinteria: 'carpinteria',
  ventanas: 'ventanas',
  fachada: 'fachada',
};

export function iconoCatalogo(clave?: string | null, codigoCategoria?: string | null): ImageSourcePropType {
  const k = clave ?? '';
  if (ICONOS[k] !== undefined) return ICONOS[k];
  if (DESDE_CLAVE_CATEGORIA[k] !== undefined) return ICONOS[DESDE_CLAVE_CATEGORIA[k]];
  if (ICONOS[codigoCategoria ?? ''] !== undefined) return ICONOS[codigoCategoria ?? ''];
  const c = DESDE_CODIGO_CATEGORIA[codigoCategoria ?? ''];
  return ICONOS[c ?? 'casa'];
}