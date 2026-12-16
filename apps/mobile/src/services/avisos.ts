/**
 * Avisos: qué avisos quiere recibir cada persona (migración 0114) y el permiso de notificaciones del móvil.
 * Los avisos en sí viven en la tabla «notificaciones» (la campana de siempre).
 */
import * as Notifications from 'expo-notifications';
import { supabase } from './supabase';
import { registrarPush } from './pushNotifications';

export type PreferenciasAvisos = {
  peticiones: boolean;
  mensajes: boolean;
  novedades: boolean;
  silencio: boolean;
};

export const PREFERENCIAS_POR_DEFECTO: PreferenciasAvisos = { peticiones: true, mensajes: true, novedades: false, silencio: true };

export async function misPreferenciasAvisos(): Promise<PreferenciasAvisos> {
  const { data, error } = await supabase.rpc('avisos_mis_preferencias');
  if (error) throw error;
  const fila = (data as PreferenciasAvisos[] | null)?.[0];
  return fila ?? PREFERENCIAS_POR_DEFECTO;
}

export async function guardarPreferenciasAvisos(p: PreferenciasAvisos): Promise<void> {
  const { error } = await supabase.rpc('avisos_guardar_preferencias', {
    p_peticiones: p.peticiones,
    p_mensajes: p.mensajes,
    p_novedades: p.novedades,
    p_silencio: p.silencio,
  });
  if (error) throw error;
}

export type PermisoAvisos = 'concedido' | 'denegado' | 'sin_preguntar';

export async function permisoAvisos(): Promise<PermisoAvisos> {
  try {
    const r = await Notifications.getPermissionsAsync();
    if (r.status === 'granted') return 'concedido';
    return r.canAskAgain ? 'sin_preguntar' : 'denegado';
  } catch {
    return 'sin_preguntar';
  }
}

/** Pide el permiso y guarda el token del móvil. Devuelve true si ya se pueden recibir avisos con la app cerrada. */
export async function pedirPermisoAvisos(): Promise<boolean> {
  const { data } = await supabase.auth.getUser();
  if (!data.user) return false;
  await registrarPush(data.user.id);
  return (await permisoAvisos()) === 'concedido';
}