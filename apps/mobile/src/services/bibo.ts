/**
 * Lo que Bibo cuenta (migración 0119). Nada de lo que escribe la persona sale del móvil salvo que ella misma
 * active «Ayudar a mejorar Bibo» y pulse compartir.
 *  · registrarConsultaBibo / registrarValoracionBibo: solo el nombre del tema y si ayudó. Sin texto, sin cuenta.
 *  · compartirPreguntaBibo: el texto de UNA pregunta, sin nombre ni cuenta. El servidor vuelve a comprobar que no
 *    lleva teléfonos, correos, DNI, tarjetas, cuentas ni enlaces.
 * Los fallos al contar se ignoran: nunca deben molestar a quien pregunta.
 */
import { supabase } from './supabase';

export async function registrarConsultaBibo(temaId: string | null): Promise<void> {
  if (temaId === null) return;
  try {
    await supabase.rpc('bibo_registrar', { p_tema: temaId, p_ayudo: null });
  } catch {
    /* contar es opcional */
  }
}

export async function registrarValoracionBibo(temaId: string | null, ayudo: boolean): Promise<void> {
  if (temaId === null) return;
  try {
    await supabase.rpc('bibo_registrar', { p_tema: temaId, p_ayudo: ayudo });
  } catch {
    /* contar es opcional */
  }
}

/** Devuelve true si se ha guardado; lanza el aviso del servidor si la pregunta lleva un dato personal. */
export async function compartirPreguntaBibo(texto: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('bibo_compartir_pregunta', { p_texto: texto });
  if (error) throw error;
  return data === true;
}