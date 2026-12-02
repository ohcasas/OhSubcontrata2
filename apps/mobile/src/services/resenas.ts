/**
 * Reseñas de obras cerradas (migración 0115). Nada se publica hasta que Administración lo aprueba.
 * La valoración es solo informativa: la app no la usa para decidir nada.
 */
import { supabase } from './supabase';

export type EstadoResena = 'pendiente' | 'aprobada' | 'cambios' | 'rechazada';

export const ETIQUETAS_RESENA = [
  { id: 'puntualidad', texto: 'Puntualidad' },
  { id: 'limpieza', texto: 'Limpieza' },
  { id: 'comunicacion', texto: 'Comunicación' },
  { id: 'calidad', texto: 'Calidad del trabajo' },
  { id: 'plazo', texto: 'Cumplió el plazo' },
] as const;

export const TEXTO_ETIQUETA: Record<string, string> = Object.fromEntries(ETIQUETAS_RESENA.map((e) => [e.id, e.texto]));

export type MiResena = {
  id: string;
  estrellas: number;
  etiquetas: string[];
  comentario: string | null;
  estado: EstadoResena;
  motivo: string | null;
};

export type ObraValorable = {
  obra_id: string;
  titulo: string;
  empresa_id: string;
  empresa: string;
  resena: MiResena | null;
};

export type ResenaPublica = { estrellas: number; etiquetas: string[]; comentario: string | null; mes: string };

export type ResumenEmpresa = {
  empresa: string | null;
  total: number;
  media: number | null;
  distribucion: Record<'1' | '2' | '3' | '4' | '5', number>;
  resenas: ResenaPublica[];
};

export const MAX_COMENTARIO = 500;

/** Mis obras cerradas que puedo valorar (con mi reseña, si ya la envié). */
export async function misObrasValorables(): Promise<ObraValorable[]> {
  const { data, error } = await supabase.rpc('resenas_mis_obras');
  if (error) throw error;
  return (data as ObraValorable[] | null) ?? [];
}

/** ¿Hay algo que hacer? (obra sin valorar, o Administración pidió un cambio) */
export function necesitaAccion(o: ObraValorable): boolean {
  return o.resena === null || o.resena.estado === 'cambios';
}

export async function enviarResena(obraId: string, estrellas: number, etiquetas: string[], comentario: string): Promise<void> {
  const { error } = await supabase.rpc('resena_enviar', {
    p_obra: obraId,
    p_estrellas: estrellas,
    p_etiquetas: etiquetas,
    p_comentario: comentario.trim() === '' ? null : comentario.trim(),
  });
  if (error) throw error;
}

export async function resenasDeEmpresa(empresaId: string): Promise<ResumenEmpresa> {
  const { data, error } = await supabase.rpc('resenas_de_empresa', { p_empresa: empresaId });
  if (error) throw error;
  return data as ResumenEmpresa;
}