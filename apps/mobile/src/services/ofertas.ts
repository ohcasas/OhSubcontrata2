/**
 * Detalles de una oferta y comparativa (migración 0117). Todo es informativo:
 * la app no ordena, puntúa ni recomienda, y adjudicar sigue siendo una acción manual.
 */
import { supabase } from './supabase';

export type OfertaComparable = {
  id: string;
  empresa_id: string;
  empresa: string;
  oficio: string | null;
  estado: string;
  oferta: number;
  plazo_dias: number | null;
  inicio_previsto: string | null;
  incluye: string[];
  no_incluye: string | null;
  forma_pago: string | null;
  garantia_meses: number | null;
  plan_pagos: { titulo: string; pct: number }[] | null;
  homologada: boolean;
  obras_en_3b: number | null;
  resenas_total: number;
  resenas_media: number | null;
};

export const CONCEPTOS_INCLUIDOS = ['Mano de obra', 'Material básico', 'Retirada de escombros', 'Transporte', 'Limpieza final'] as const;

export async function ofertasDeObra(obraId: string, ids?: string[]): Promise<OfertaComparable[]> {
  const { data, error } = await supabase.rpc('ofertas_comparar', { p_obra: obraId, p_ids: ids ?? null });
  if (error) throw error;
  return (data ?? []) as OfertaComparable[];
}

export async function guardarDetallesOferta(d: {
  postulacionId: string;
  plazoDias: number | null;
  inicio: string | null;
  incluye: string[];
  noIncluye: string;
  formaPago: string;
  garantiaMeses: number | null;
}): Promise<void> {
  const { error } = await supabase.rpc('oferta_detalles_guardar', {
    p_postulacion: d.postulacionId,
    p_plazo_dias: d.plazoDias,
    p_inicio: d.inicio,
    p_incluye: d.incluye,
    p_no_incluye: d.noIncluye,
    p_forma_pago: d.formaPago,
    p_garantia_meses: d.garantiaMeses,
  });
  if (error) throw error;
}