/**
 * Asistente de ayuda de la app (migración 0110 + función de Supabase «asistente»).
 * Solo explica cómo se usa la app. No guarda conversaciones y no envía ningún dato de la cuenta: solo lo que la persona escribe.
 */
import { supabase } from './supabase';

export type MensajeAsistente = { rol: 'usuario' | 'asistente'; texto: string };

let cache: { t: number; activo: boolean } | null = null;

/** ¿Está encendido el asistente? (se recuerda 5 minutos). Si algo falla, no se enseña el botón. */
export async function asistenteActivo(): Promise<boolean> {
  if (cache !== null && Date.now() - cache.t < 300_000) return cache.activo;
  try {
    const { data, error } = await supabase.rpc('asistente_activo');
    if (error) throw error;
    cache = { t: Date.now(), activo: data === true };
  } catch {
    cache = { t: Date.now(), activo: false };
  }
  return cache.activo;
}

export async function preguntarAsistente(mensajes: MensajeAsistente[]): Promise<string> {
  const { data, error } = await supabase.functions.invoke('asistente', { body: { mensajes } });
  if (error) {
    // Los avisos que escribimos nosotros llegan en el cuerpo de la respuesta
    // deno-lint-ignore no-explicit-any
    const ctx = (error as any).context;
    let aviso = 'El asistente no está disponible ahora mismo. Puedes volver a intentarlo.';
    let codigo = '';
    try {
      const cuerpo = ctx && typeof ctx.json === 'function' ? await ctx.json() : null;
      if (cuerpo && typeof cuerpo.error === 'string') aviso = cuerpo.error;
      if (cuerpo && typeof cuerpo.codigo === 'string') codigo = cuerpo.codigo;
    } catch {
      /* sin cuerpo legible: se queda el aviso general */
    }
    throw new Error(codigo !== '' ? `${aviso} (código: ${codigo})` : aviso);
  }
  if (data && typeof data.respuesta === 'string') return data.respuesta;
  throw new Error('No he podido responder. Prueba a preguntarlo de otra forma.');
}