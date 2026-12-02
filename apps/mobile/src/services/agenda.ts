/**
 * Agenda y recordatorios (migración 0118). Todo lo que sale aquí lo calcula el servidor para la persona que ha entrado:
 * visitas, inicio y fin de obra, cierre de ofertas, documentos que caducan y sus recordatorios propios.
 * Los avisos van como notificaciones; no llevan importes ni datos personales.
 */
import { supabase } from './supabase';

export type TipoEvento = 'mio' | 'visita' | 'obra' | 'plazo' | 'documento';

export type EventoAgenda = {
  id: string;
  tipo: TipoEvento;
  titulo: string;
  detalle: string | null;
  fecha: string; // AAAA-MM-DD
  hora: string | null; // HH:MM
  obra_id: string | null;
};

export type PreferenciasAgenda = {
  visitas: boolean;
  obras: boolean;
  plazos: boolean;
  documentos: boolean;
  mios: boolean;
  hora_avisos: number;
  avisos_activos: boolean;
};

export type FechasObra = {
  obra_id: string;
  titulo: string;
  estado: string;
  visita: string | null;
  cierre_ofertas: string | null;
  inicio: string | null;
  fin: string | null;
  inicio_real: string | null;
  fin_real: string | null;
};

export const ANTELACIONES = [
  { min: 0, texto: 'A la hora' },
  { min: 60, texto: '1 hora antes' },
  { min: 1440, texto: '1 día antes' },
  { min: 4320, texto: '3 días antes' },
] as const;

// ── Fechas (en hora local del móvil) ──
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

export function aIso(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dia}`;
}
export function deIso(iso: string): Date {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(a, m - 1, d);
}
export function sumarDias(iso: string, n: number): string {
  const d = deIso(iso);
  d.setDate(d.getDate() + n);
  return aIso(d);
}
export function hoyIso(): string {
  return aIso(new Date());
}
export function diaCorto(iso: string): string {
  return DIAS_CORTOS[deIso(iso).getDay()];
}
export function numeroDia(iso: string): number {
  return deIso(iso).getDate();
}
export function fechaLarga(iso: string): string {
  const d = deIso(iso);
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}
/** «Hoy · miércoles 2 de diciembre», «Mañana · …» o solo la fecha larga con la primera en mayúscula. */
export function encabezadoDia(iso: string): string {
  const hoy = hoyIso();
  const l = fechaLarga(iso);
  if (iso === hoy) return `Hoy · ${l}`;
  if (iso === sumarDias(hoy, 1)) return `Mañana · ${l}`;
  return l.charAt(0).toUpperCase() + l.slice(1);
}
/** «15/12/2026» → «2026-12-15» (null si no es una fecha real). */
export function textoAIso(t: string): string | null {
  const m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(t.trim());
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (d.getFullYear() !== Number(m[3]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[1])) return null;
  return aIso(d);
}
export function isoATexto(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${a}`;
}
/** «9:30» o «09:30» → «09:30» (null si no es una hora real; cadena vacía → null sin error). */
export function normalizarHora(t: string): string | null | undefined {
  const s = t.trim();
  if (s === '') return null;
  const m = /^(\d{1,2})[:.](\d{2})$/.exec(s);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return undefined;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

// ── Llamadas ──
export async function agendaMia(desde: string, hasta: string): Promise<EventoAgenda[]> {
  const { data, error } = await supabase.rpc('agenda_mia', { p_desde: desde, p_hasta: hasta });
  if (error) throw error;
  return (data ?? []) as EventoAgenda[];
}

export async function agendaDeObra(obraId: string): Promise<FechasObra> {
  const { data, error } = await supabase.rpc('agenda_obra', { p_obra: obraId });
  if (error) throw error;
  return data as FechasObra;
}

export async function crearRecordatorio(r: { titulo: string; fecha: string; hora: string | null; obraId: string | null; antelacionMin: number }): Promise<void> {
  const { error } = await supabase.rpc('agenda_crear', {
    p_titulo: r.titulo,
    p_fecha: r.fecha,
    p_hora: r.hora,
    p_obra: r.obraId,
    p_antelacion_min: r.antelacionMin,
  });
  if (error) throw error;
}

export async function borrarRecordatorio(id: string): Promise<void> {
  const { error } = await supabase.rpc('agenda_borrar', { p_id: id });
  if (error) throw error;
}

export async function misPreferenciasAgenda(): Promise<PreferenciasAgenda> {
  const { data, error } = await supabase.rpc('agenda_mis_preferencias');
  if (error) throw error;
  const f = (Array.isArray(data) ? data[0] : data) as PreferenciasAgenda | undefined;
  return f ?? { visitas: true, obras: true, plazos: true, documentos: false, mios: true, hora_avisos: 9, avisos_activos: false };
}

export async function guardarPreferenciasAgenda(p: Omit<PreferenciasAgenda, 'avisos_activos'>): Promise<void> {
  const { error } = await supabase.rpc('agenda_guardar_preferencias', {
    p_visitas: p.visitas,
    p_obras: p.obras,
    p_plazos: p.plazos,
    p_documentos: p.documentos,
    p_mios: p.mios,
    p_hora: p.hora_avisos,
  });
  if (error) throw error;
}