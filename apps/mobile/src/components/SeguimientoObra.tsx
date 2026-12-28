import { useEffect, useRef } from 'react';
import { Animated, Easing, View, Text } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../design-system/tokens';

/** Los pasos de una petición de particular, de enviarla a terminar la obra. */
export const PASOS_OBRA = [
  { titulo: 'Petición enviada', detalle: 'Recibida por Administración.' },
  { titulo: 'En revisión', detalle: 'Administración la revisa y, si hace falta, agenda una visita técnica.' },
  { titulo: 'Publicada', detalle: 'Los profesionales ya pueden ofertar. Te avisamos con cada oferta.' },
  { titulo: 'Profesional elegido', detalle: 'Has elegido la oferta que más te convence.' },
  { titulo: 'Obra en marcha', detalle: 'Sigues el avance y hablas con el profesional.' },
  { titulo: 'Obra terminada', detalle: 'Confirmas y valoras el trabajo.' },
] as const;

/** Paso actual (0 a 5) según el estado de la petición. null si no sigue el camino normal (cancelada, rechazada). */
export function pasoDeEstado(estado: string): number | null {
  switch (estado) {
    case 'en_revision':
    case 'pendiente_info':
      return 1;
    case 'abierta':
      return 2;
    case 'adjudicada':
      return 3;
    case 'en_curso':
      return 4;
    case 'cerrada':
      return 5;
    default:
      return null;
  }
}

/** Punto que late suavemente en el paso actual (se detiene si el móvil tiene reducido el movimiento: lo gestiona el sistema). */
function PuntoActual({ numero }: { numero: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <View style={{ width: 30, height: 30, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: 30,
          height: 30,
          borderRadius: 15,
          backgroundColor: colors.action,
          opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
        }}
      />
      <View className="bg-action items-center justify-center rounded-full" style={{ width: 30, height: 30 }}>
        <Text className="text-white text-[14px] font-sansBold">{numero}</Text>
      </View>
    </View>
  );
}

/** Línea de tiempo vertical de la obra. `paso` es el paso actual (0 a 5). */
export default function SeguimientoObra({ paso, notaActual }: { paso: number; notaActual?: string | null }) {
  return (
    <View accessibilityRole="list">
      {PASOS_OBRA.map((p, i) => {
        const hecho = i < paso || (i === paso && paso === PASOS_OBRA.length - 1);
        const actual = i === paso && !hecho;
        const ultimo = i === PASOS_OBRA.length - 1;
        return (
          <View key={p.titulo} className="flex-row" style={{ paddingBottom: ultimo ? 0 : 20 }} accessibilityLabel={`${p.titulo}${hecho ? ', hecho' : actual ? ', ahora' : ''}`}>
            {!ultimo && <View style={{ position: 'absolute', left: 13.5, top: 32, bottom: -4, width: 3, borderRadius: 2, backgroundColor: hecho ? colors.success : '#C5D3E8' }} />}
            {hecho ? (
              <View className="bg-success items-center justify-center rounded-full" style={{ width: 30, height: 30 }}>
                <Feather name="check" size={17} color={colors.white} />
              </View>
            ) : actual ? (
              <PuntoActual numero={i + 1} />
            ) : (
              <View className="bg-white items-center justify-center rounded-full" style={{ width: 30, height: 30, borderWidth: 2, borderColor: '#C5D3E8' }}>
                <Text className="text-inkMuted text-[13px] font-sansSemiBold">{i + 1}</Text>
              </View>
            )}
            <View className="flex-1 pl-3.5" style={{ paddingTop: 2 }}>
              <Text className={`text-[16px] ${actual ? 'font-sansBold' : 'font-sansSemiBold'} ${hecho || actual ? 'text-ink' : 'text-inkMuted'}`}>{p.titulo}</Text>
              <Text className="text-inkMuted text-[13.5px] mt-0.5" style={{ lineHeight: 18 }}>
                {actual && notaActual ? notaActual : p.detalle}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Barra de progreso fina (tarjetas de la lista y del inicio). */
export function BarraProgreso({ paso, claro = false }: { paso: number; claro?: boolean }) {
  const ancho = useRef(new Animated.Value(0)).current;
  const destino = (paso + 1) / PASOS_OBRA.length;
  useEffect(() => {
    Animated.timing(ancho, { toValue: destino, duration: 900, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [ancho, destino]);
  return (
    <View style={{ height: 10, borderRadius: 5, overflow: 'hidden', backgroundColor: claro ? 'rgba(255,255,255,0.65)' : '#E4EDFF' }}>
      <Animated.View style={{ height: 10, borderRadius: 5, backgroundColor: colors.action, width: ancho.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}