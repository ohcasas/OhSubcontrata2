/**
 * Pago del pedido del catálogo (migración 0122).
 *  · El importe lo calcula SIEMPRE el servidor: aquí solo se enseña. La app nunca manda importes.
 *  · El dinero queda retenido en la tarjeta (preautorización del TPV del banco) y solo se cobra cuando Administración lo confirma.
 *  · El pago se hace en la página segura del banco, que se abre en el navegador. La app nunca ve ni guarda datos de tarjeta.
 *  · Lo que se enseña antes de pagar (base + IVA) usa el IVA que Administración fija en el panel.
 * Si algo falla al consultar, el pago simplemente no se ofrece.
 */
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { supabase } from './supabase';

export type PagoPedidoInfo = { disponible: boolean; iva_pct: number | null; plazo_min_dias: number };
export type EstadoPagoPedido = 'iniciado' | 'retenido' | 'cobrado' | 'liberado' | 'fallido';
export type PagoPedido = {
  solicitud_id: string;
  estado: EstadoPagoPedido;
  total_cents: number;
  base_cents: number;
  iva_cents: number;
  iva_pct: number;
  creado: string;
};

const SIN_INFO: PagoPedidoInfo = { disponible: false, iva_pct: null, plazo_min_dias: 7 };
const VIGENCIA_MS = 2 * 60 * 1000;
let cache: { valor: PagoPedidoInfo; hasta: number } | null = null;

export async function pagoPedidoInfo(): Promise<PagoPedidoInfo> {
  if (cache !== null && cache.hasta > Date.now()) return cache.valor;
  try {
    const { data, error } = await supabase.rpc('catalogo_pago_info');
    if (error || data === null || typeof data !== 'object') return SIN_INFO;
    const d = data as Partial<PagoPedidoInfo>;
    const valor: PagoPedidoInfo = {
      disponible: d.disponible === true && typeof d.iva_pct === 'number',
      iva_pct: typeof d.iva_pct === 'number' ? d.iva_pct : null,
      plazo_min_dias: typeof d.plazo_min_dias === 'number' && d.plazo_min_dias >= 1 ? d.plazo_min_dias : 7,
    };
    cache = { valor, hasta: Date.now() + VIGENCIA_MS };
    return valor;
  } catch {
    return SIN_INFO;
  }
}

export function usePagoPedidoInfo(): PagoPedidoInfo {
  const [info, setInfo] = useState<PagoPedidoInfo>(cache !== null && cache.hasta > Date.now() ? cache.valor : SIN_INFO);
  useEffect(() => {
    let vivo = true;
    pagoPedidoInfo().then((i) => vivo && setInfo(i));
    return () => {
      vivo = false;
    };
  }, []);
  return info;
}

export async function misPagosPedido(): Promise<PagoPedido[]> {
  try {
    const { data, error } = await supabase.rpc('catalogo_mis_pagos');
    if (error) return [];
    return (data ?? []) as PagoPedido[];
  } catch {
    return [];
  }
}

/** «una semana» si son 7 días; si no, «como mínimo N días». */
export function textoPlazoMinimo(dias: number): string {
  if (dias === 7) return 'una semana';
  if (dias % 7 === 0 && dias <= 28) return `${dias / 7} semanas`;
  return `${dias} días`;
}

export function avisoPlazoObra(dias: number): string {
  return `La obra se realizaría como mínimo ${textoPlazoMinimo(dias)} después de confirmarla, para organizar al equipo y los materiales.`;
}

/** Lo que verá pagar el cliente: base + IVA (el servidor vuelve a calcularlo). Redondeo igual que el servidor. */
export function importesConIva(totalSinIva: number, ivaPct: number): { base: number; iva: number; total: number } {
  const base = Math.round(totalSinIva * 100);
  const iva = Math.round((base * ivaPct) / 100);
  return { base: base / 100, iva: iva / 100, total: (base + iva) / 100 };
}

/** ¿Se puede pagar este total directamente? Solo con un único importe (nada de rangos ni partidas sin precio). */
export function esPagable(bajo: number | null, alto: number | null, parcial: boolean): boolean {
  return bajo !== null && alto !== null && !parcial && bajo > 0 && Math.abs(alto - bajo) < 0.005;
}

/** Página pública que envía los datos firmados al banco. Solo reenvía a las direcciones oficiales del TPV (ver pagar.html). */
const PAGINA_PAGO = 'https://3bconecta.com/pagar.html';

/**
 * Pide al servidor el pago del pedido y abre la página segura del banco en el navegador.
 * Devuelve cuando se ha abierto: el resultado lo notifica el banco al servidor y se ve en «Peticiones».
 */
export async function iniciarPagoPedido(solicitudId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke('redsys-pagar-pedido', { body: { solicitud_id: solicitudId } });
  if (error) {
    // Los avisos que escribimos nosotros llegan en el cuerpo de la respuesta
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ctx = (error as any).context;
    let aviso = 'No se ha podido preparar el pago. Inténtalo de nuevo.';
    try {
      const cuerpo = ctx && typeof ctx.json === 'function' ? await ctx.json() : null;
      if (cuerpo && typeof cuerpo.error === 'string') aviso = cuerpo.error;
    } catch {
      /* sin cuerpo legible: se queda el aviso general */
    }
    throw new Error(aviso);
  }
  if (
    data === null || typeof data !== 'object' ||
    typeof data.Ds_MerchantParameters !== 'string' || typeof data.Ds_Signature !== 'string' ||
    typeof data.Ds_SignatureVersion !== 'string' || (data.entorno !== 'test' && data.entorno !== 'produccion')
  ) {
    throw new Error('No se ha podido preparar el pago. Inténtalo de nuevo.');
  }
  const trozos = [
    `e=${encodeURIComponent(data.entorno)}`,
    `v=${encodeURIComponent(data.Ds_SignatureVersion)}`,
    `p=${encodeURIComponent(data.Ds_MerchantParameters)}`,
    `s=${encodeURIComponent(data.Ds_Signature)}`,
  ];
  // Los datos van en el fragmento (#): no se envían a ningún servidor al abrir la página
  await Linking.openURL(`${PAGINA_PAGO}#${trozos.join('&')}`);
}