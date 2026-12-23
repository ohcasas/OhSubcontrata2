import { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, RefreshControl, Alert, AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '../../design-system/tokens';
import { mensajeDeError } from '../../services/peticiones';
import { cancelarSolicitud, marcarSolicitudVista, misSolicitudes, type EstadoSolicitud, type SolicitudCatalogo } from '../../services/catalogo';
import { formatearMoneda } from '../../utils/moneda';
import { esPagable, importesConIva, iniciarPagoPedido, misPagosPedido, usePagoPedidoInfo, type PagoPedido } from '../../services/pagoPedido';
import { AZUL_TEXTO, Vidrio } from './cristal';

const ESTADO: Record<EstadoSolicitud, { texto: string; ayuda: string; fondo: string; color: string }> = {
  enviada: { texto: 'Recibida', ayuda: 'Hemos recibido tu solicitud. La revisaremos pronto.', fondo: '#FFFFFFB3', color: '#2B4260' },
  en_revision: { texto: 'En revisión', ayuda: 'Una persona de nuestro equipo la está revisando.', fondo: '#FFF1C2', color: '#7A5600' },
  publicada_como_obra: { texto: 'Publicada', ayuda: 'Tu petición ya está publicada.', fondo: '#CFF3DD', color: '#14683A' },
  descartada: { texto: 'No publicada', ayuda: 'No hemos podido publicarla.', fondo: '#FFD9D9', color: '#9B1C1C' },
  cancelada: { texto: 'Cancelada', ayuda: 'La cancelaste tú.', fondo: '#E6EAF0', color: '#4A5A70' },
};

const euros = (n: number) => formatearMoneda(n).replace(',00 €', ' €');
const fecha = (iso: string) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' });

/** ¿Hay alguna respuesta de Administración sin leer? (para el punto de aviso de la pestaña) */
export async function hayRespuestasNuevas(): Promise<boolean> {
  try {
    return (await misSolicitudes()).some((s) => s.nueva_respuesta);
  } catch {
    return false;
  }
}

export default function SolicitudesCatalogo({ onCambio }: { onCambio?: () => void }) {
  const [items, setItems] = useState<SolicitudCatalogo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [refrescando, setRefrescando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [pagos, setPagos] = useState<PagoPedido[]>([]);
  const [pagando, setPagando] = useState<string | null>(null);
  const [errorPago, setErrorPago] = useState<string | null>(null);
  const info = usePagoPedidoInfo();

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const [lista, mis] = await Promise.all([misSolicitudes(), misPagosPedido()]);
      setItems(lista);
      setPagos(mis);
    } catch (e) {
      setError(mensajeDeError(e));
    }
    setCargando(false);
    setRefrescando(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      cargar();
    }, [cargar]),
  );

  // Al volver de la página del banco (la app estaba en segundo plano) se recarga el estado de los pagos
  useEffect(() => {
    const sub = AppState.addEventListener('change', (estado) => {
      if (estado === 'active') cargar();
    });
    return () => sub.remove();
  }, [cargar]);

  const abrir = (s: SolicitudCatalogo) => {
    setAbierta(abierta === s.id ? null : s.id);
    if (s.nueva_respuesta) {
      marcarSolicitudVista(s.id)
        .then(() => {
          setItems((l) => l.map((x) => (x.id === s.id ? { ...x, nueva_respuesta: false } : x)));
          onCambio?.();
        })
        .catch(() => undefined);
    }
  };

  /** El pago más reciente de cada pedido (el servidor solo deja uno vivo; los liberados o fallidos quedan detrás). */
  const pagoDe = (id: string): PagoPedido | undefined => pagos.find((p) => p.solicitud_id === id);

  const completarPago = async (s: SolicitudCatalogo) => {
    setPagando(s.id);
    setErrorPago(null);
    try {
      await iniciarPagoPedido(s.id);
      // El pago se completa en la página del banco. Al volver a esta pantalla se recarga el estado.
      await cargar();
    } catch (e) {
      setErrorPago(mensajeDeError(e));
    }
    setPagando(null);
  };

  const cancelar = (s: SolicitudCatalogo) => {
    Alert.alert('Cancelar solicitud', '¿Quieres cancelar esta solicitud? No se puede deshacer.', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Sí, cancelar',
        style: 'destructive',
        onPress: async () => {
          try {
            await cancelarSolicitud(s.id);
            await cargar();
          } catch (e) {
            Alert.alert('No se ha podido cancelar', mensajeDeError(e));
          }
        },
      },
    ]);
  };

  if (cargando) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 32, gap: 12 }}
      refreshControl={<RefreshControl refreshing={refrescando} onRefresh={() => { setRefrescando(true); cargar(); }} tintColor={colors.action} />}
    >
      {error !== null && (
        <Text accessibilityRole="alert" className="text-sm font-sansSemiBold" style={{ color: '#9B1C1C' }}>
          {error}
        </Text>
      )}
      {errorPago !== null && (
        <Text accessibilityRole="alert" className="text-sm font-sansSemiBold" style={{ color: '#9B1C1C' }}>
          {errorPago}
        </Text>
      )}
      {error === null && items.length === 0 && (
        <View className="items-center py-10 px-6">
          <Text className="text-ink text-base font-sansBold text-center">Todavía no has enviado ningún pedido</Text>
          <Text className="text-sm text-center mt-1" style={{ color: '#2B4260' }}>
            Cuando envíes tu pedido desde el catálogo, aquí verás cómo avanza.
          </Text>
        </View>
      )}
      {items.map((s) => {
        const e = ESTADO[s.estado];
        const desplegada = abierta === s.id;
        return (
          <Vidrio key={s.id} onPress={() => abrir(s)} className="p-4">
            <View className="flex-row items-center justify-between gap-2">
              <View className="flex-1">
                <Text className="text-base font-sansBold" style={{ color: '#0B1F35' }} numberOfLines={1}>
                  {s.tipo === 'catalogo' ? `Pedido del catálogo (${s.lineas.length} ${s.lineas.length === 1 ? 'partida' : 'partidas'})` : 'Proyecto personalizado'}
                </Text>
                <Text className="text-xs mt-0.5" style={{ color: '#2B4260' }}>
                  Enviada el {fecha(s.creada)}
                </Text>
              </View>
              <View className="flex-row items-center gap-1.5">
                {s.nueva_respuesta && <View accessibilityLabel="Respuesta nueva" style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#E5322D' }} />}
                <View style={{ backgroundColor: e.fondo, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
                  <Text className="text-[11px] font-sansBold" style={{ color: e.color }}>
                    {e.texto}
                  </Text>
                </View>
              </View>
            </View>

            {s.precio_final !== null && (
              <Text className="text-lg font-sansBold mt-2" style={{ color: AZUL_TEXTO }}>
                Precio final: {euros(s.precio_final)}
              </Text>
            )}
            {s.mensaje !== null && (
              <View className="mt-2 rounded-xl p-3" style={{ backgroundColor: '#FFFFFFB3' }}>
                <Text className="text-xs font-sansBold mb-0.5" style={{ color: '#2B4260' }}>
                  Mensaje de Administración
                </Text>
                <Text className="text-sm" style={{ color: '#0B1F35' }}>
                  {s.mensaje}
                </Text>
              </View>
            )}

            {(() => {
              const pg = pagoDe(s.id);
              if (pg !== undefined && pg.estado === 'retenido') {
                return (
                  <View className="mt-2 rounded-xl p-3" style={{ backgroundColor: '#E4EEFF' }}>
                    <Text className="text-xs font-sansBold mb-0.5" style={{ color: '#2B4260' }}>
                      Pago retenido · {euros(pg.total_cents / 100)}
                    </Text>
                    <Text className="text-sm" style={{ color: '#0B1F35' }}>
                      Todavía no se ha cobrado. Solo se cobrará cuando Administración confirme que la obra es viable; si no lo es, se libera y no se te cobra nada.
                    </Text>
                  </View>
                );
              }
              if (pg !== undefined && pg.estado === 'cobrado') {
                return (
                  <Text className="text-sm font-sansBold mt-2" style={{ color: '#14683A' }}>
                    Pagado · {euros(pg.total_cents / 100)}
                  </Text>
                );
              }
              if (pg !== undefined && pg.estado === 'liberado') {
                return (
                  <Text className="text-sm mt-2" style={{ color: '#2B4260' }}>
                    Pago liberado: no se te ha cobrado nada.
                  </Text>
                );
              }
              if (s.tipo === 'catalogo' && s.estado === 'enviada' && info.disponible && info.iva_pct !== null && esPagable(s.total_bajo, s.total_alto, s.parcial) && s.total_bajo !== null) {
                const im = importesConIva(s.total_bajo, info.iva_pct);
                return (
                  <View className="mt-3">
                    <Pressable
                      onPress={() => completarPago(s)}
                      disabled={pagando !== null}
                      accessibilityRole="button"
                      className="rounded-full py-3 items-center"
                      style={{ backgroundColor: pagando !== null ? '#C9D3E0' : '#1951FC' }}
                    >
                      {pagando === s.id ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <Text className="text-white text-sm font-sansBold">Pagar {euros(im.total)} (IVA incluido)</Text>
                      )}
                    </Pressable>
                    <Text className="text-[11.5px] mt-1.5" style={{ color: '#2B4260' }}>
                      El importe queda retenido en tu tarjeta y solo se cobra cuando Administración confirme que la obra es viable.
                    </Text>
                  </View>
                );
              }
              return null;
            })()}
            {desplegada && (
              <View className="mt-3">
                <Text className="text-xs mb-2" style={{ color: '#2B4260' }}>
                  {e.ayuda}
                </Text>
                {(s.cp !== null || s.localidad !== null) && (
                  <Text className="text-sm mb-1" style={{ color: '#0B1F35' }}>
                    Obra en: {[s.cp, s.localidad].filter(Boolean).join(' ')}
                  </Text>
                )}
                {s.fotos > 0 && (
                  <Text className="text-sm mb-1" style={{ color: '#0B1F35' }}>
                    {s.fotos} {s.fotos === 1 ? 'foto enviada' : 'fotos enviadas'} (solo las ve el equipo de 3B)
                  </Text>
                )}
                {s.nota_obra !== null && (
                  <Text className="text-sm mb-2" style={{ color: '#0B1F35' }}>
                    Nota: {s.nota_obra}
                  </Text>
                )}
                {s.tipo === 'catalogo' ? (
                  <>
                    {s.lineas.map((l, i) => (
                      <Text key={i} className="text-sm" style={{ color: '#0B1F35' }}>
                        • {l.nombre}: {String(Math.round(l.cantidad * 100) / 100).replace('.', ',')} {l.unidad}
                      </Text>
                    ))}
                    {s.total_bajo !== null && s.total_alto !== null && (
                      <Text className="text-xs mt-2" style={{ color: '#2B4260' }}>
                        Estimación orientativa al enviarla: {euros(s.total_bajo)} a {euros(s.total_alto)}
                        {s.parcial ? ' (parcial: alguna partida no tiene precio)' : ''}. No es un presupuesto cerrado.
                      </Text>
                    )}
                  </>
                ) : (
                  <Text className="text-sm" style={{ color: '#0B1F35' }}>
                    {s.descripcion}
                  </Text>
                )}
                {s.estado === 'enviada' && !['retenido', 'cobrado'].includes(pagoDe(s.id)?.estado ?? '') && (
                  <Pressable onPress={() => cancelar(s)} accessibilityRole="button" className="mt-3 self-start">
                    <Text className="text-sm font-sansSemiBold" style={{ color: '#9B1C1C' }}>
                      Cancelar solicitud
                    </Text>
                  </Pressable>
                )}
              </View>
            )}
          </Vidrio>
        );
      })}
    </ScrollView>
  );
}