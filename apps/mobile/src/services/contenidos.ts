/** Novedades e inspiración de 3B Conecta (migración 0112): obras realizadas, consejos y novedades que publica el equipo desde el panel. */
import { Share } from 'react-native';
import { supabase } from './supabase';

export type TipoContenido = 'obra' | 'consejo' | 'novedad';

export type Contenido = {
  id: string;
  tipo: TipoContenido;
  titulo: string;
  texto: string | null;
  categoria: string | null;
  imagenes: string[];
  fecha: string; // AAAA-MM-DD
};

export const ETIQUETA_TIPO: Record<TipoContenido, string> = { obra: 'Obra realizada', consejo: 'Consejo', novedad: 'Novedad' };

/** Colores de la portada cuando el contenido no tiene imagen. */
export const PORTADA_TIPO: Record<TipoContenido, readonly [string, string, string]> = {
  obra: ['#2A6BFF', '#1951FC', '#0B2CB1'],
  consejo: ['#B6A6FF', '#7A63F0', '#4B34C9'],
  novedad: ['#FFC98A', '#FF9A5B', '#E0662B'],
};

export async function cargarContenidos(tipo: TipoContenido | null = null, limite = 30): Promise<Contenido[]> {
  const { data, error } = await supabase.rpc('contenidos_3b_listar', { p_tipo: tipo, p_limite: limite });
  if (error) throw error;
  return (data as Contenido[] | null) ?? [];
}

export function urlImagen(ruta: string): string {
  return supabase.storage.from('contenidos-3b').getPublicUrl(ruta).data.publicUrl;
}

function aFecha(f: string): Date {
  const [a, m, d] = f.split('-').map(Number);
  return new Date(a ?? 1970, (m ?? 1) - 1, d ?? 1);
}

export function fechaLarga(f: string): string {
  const d = aFecha(f);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
}

/** «Nueva» durante una semana. */
export function esReciente(f: string): boolean {
  const d = aFecha(f);
  return !Number.isNaN(d.getTime()) && Date.now() - d.getTime() < 7 * 24 * 3600 * 1000;
}

/** Enlace público de un contenido (página estática de 3bconecta.com). No lleva nombre, cuenta ni teléfono: solo el identificador del contenido. */
export function urlCompartir(id: string): string {
  return `https://3bconecta.com/novedad.html?id=${encodeURIComponent(id)}`;
}

/** ¿Se puede enseñar el botón «Compartir»? (migración 0120). Ante cualquier fallo, no se enseña. */
export async function esCompartible(id: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('contenido_es_compartible', { p_id: id });
    return !error && data === true;
  } catch {
    return false;
  }
}

/** Abre la hoja de compartir del móvil. Solo cuenta «compartida» si la persona llegó a enviarla. */
export async function compartirContenido(c: Pick<Contenido, 'id' | 'titulo'>): Promise<void> {
  const url = urlCompartir(c.id);
  const res = await Share.share({ message: `He visto esto en 3B Conecta: ${c.titulo}\n${url}` });
  if (res.action === Share.sharedAction) {
    try {
      await supabase.rpc('contenido_compartido_registrar', { p_id: c.id, p_evento: 'compartir' });
    } catch {
      /* el recuento no debe estropear el compartir */
    }
  }
}