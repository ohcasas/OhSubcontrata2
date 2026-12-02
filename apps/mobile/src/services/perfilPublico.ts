/**
 * Perfil público de profesional y empresa (migración 0116).
 * El teléfono y el correo nunca se muestran. Los textos los revisa Administración antes de que se vean.
 */
import { supabase } from './supabase';

export type EstadoPerfil = 'borrador' | 'pendiente' | 'publicado' | 'cambios' | 'rechazado';

export type MiPerfilPublico = {
  empresa_id: string;
  empresa: string;
  estado: EstadoPerfil;
  nombre: string;
  presentacion: string;
  zona: string;
  mostrar_obras: boolean;
  mostrar_resenas: boolean;
  en_web: boolean;
  motivo: string | null;
  web_activa: boolean;
  verificada: boolean;
};

export type PerfilPublico = {
  empresa_id: string;
  nombre: string;
  oficio: string | null;
  zona: string | null;
  presentacion: string | null;
  verificada: boolean;
  seguro_vigente: boolean;
  obras_realizadas: number | null;
  resenas: {
    total: number;
    media: number | null;
    ultimas: { estrellas: number; etiquetas: string[]; comentario: string | null; mes: string }[];
  } | null;
};

export const MAX_PRESENTACION = 300;

export async function miPerfilPublico(): Promise<MiPerfilPublico> {
  const { data, error } = await supabase.rpc('perfil_publico_mio');
  if (error) throw error;
  return data as MiPerfilPublico;
}

export async function guardarPerfilPublico(p: {
  nombre: string;
  presentacion: string;
  zona: string;
  mostrarObras: boolean;
  mostrarResenas: boolean;
  enWeb: boolean;
}): Promise<EstadoPerfil> {
  const { data, error } = await supabase.rpc('perfil_publico_guardar', {
    p_nombre: p.nombre,
    p_presentacion: p.presentacion,
    p_zona: p.zona,
    p_mostrar_obras: p.mostrarObras,
    p_mostrar_resenas: p.mostrarResenas,
    p_en_web: p.enWeb,
  });
  if (error) throw error;
  return data as EstadoPerfil;
}

export async function verPerfilPublico(empresaId: string): Promise<PerfilPublico> {
  const { data, error } = await supabase.rpc('perfil_publico_ver', { p_empresa: empresaId });
  if (error) throw error;
  return data as PerfilPublico;
}