import { useCallback, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { colors } from '../../design-system/tokens';
import type { RootStackParamList } from '../../navigation/types';
import { mensajeDeError } from '../../services/peticiones';
import { verPerfilPublico, type PerfilPublico } from '../../services/perfilPublico';
import { TEXTO_ETIQUETA } from '../../services/resenas';
import Estrellas from '../resenas/Estrellas';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mes = (ym: string) => {
  const [a, m] = ym.split('-');
  return `${MESES[Number(m) - 1] ?? ''} ${a}`;
};

/**
 * Ficha pública de una empresa o profesional. No muestra teléfono ni correo.
 * La valoración es solo informativa: no ordena ni filtra a nadie.
 */
export default function PerfilPublicoScreen() {
  const { params } = useRoute<RouteProp<RootStackParamList, 'PerfilPublico'>>();
  const [p, setP] = useState<PerfilPublico | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      verPerfilPublico(params.empresaId)
        .then((d) => {
          setP(d);
          setError(null);
        })
        .catch((e) => setError(mensajeDeError(e)));
    }, [params.empresaId]),
  );

  if (error !== null) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        <Text className="text-ink text-sm text-center">{error}</Text>
      </View>
    );
  }
  if (p === null) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas">
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <LinearGradient
        colors={['#8fd0ff', '#3781fc', '#1951fc', '#0b2cb1']}
        locations={[0, 0.34, 0.68, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 28, padding: 18 }}
      >
        <View className="flex-row items-center" style={{ gap: 14 }}>
          <View className="items-center justify-center bg-white" style={{ width: 64, height: 64, borderRadius: 32, borderWidth: 3, borderColor: '#FFD66B' }}>
            <Text className="font-sansBold" style={{ fontSize: 25, color: '#1951FC' }}>
              {p.nombre.trim().charAt(0).toUpperCase()}
            </Text>
          </View>
          <View className="flex-1">
            <Text className="text-white font-sansBold" style={{ fontSize: 19 }}>
              {p.nombre}
            </Text>
            {p.oficio !== null && <Text style={{ color: '#E1F1FF', fontSize: 13, marginTop: 2 }}>{p.oficio}</Text>}
            {p.zona !== null && (
              <View className="flex-row items-center mt-1" style={{ gap: 4 }}>
                <Feather name="map-pin" size={13} color="#E1F1FF" />
                <Text style={{ color: '#E1F1FF', fontSize: 12.5 }}>{p.zona}</Text>
              </View>
            )}
          </View>
        </View>

        <View className="flex-row flex-wrap mt-3.5" style={{ gap: 7 }}>
          <View className="flex-row items-center rounded-xl px-2.5 py-1.5" style={{ gap: 5, backgroundColor: '#E6F7EE' }}>
            <Feather name="shield" size={13} color="#0E7A45" />
            <Text className="font-sansBold" style={{ fontSize: 11.5, color: '#0E7A45' }}>
              Cuenta verificada por 3B
            </Text>
          </View>
          {p.seguro_vigente && (
            <View className="flex-row items-center rounded-xl px-2.5 py-1.5 bg-white" style={{ gap: 5 }}>
              <Feather name="shield" size={13} color="#0B2CB1" />
              <Text className="font-sansBold" style={{ fontSize: 11.5, color: '#0B2CB1' }}>
                Seguro de responsabilidad civil
              </Text>
            </View>
          )}
        </View>

        {(p.resenas !== null || p.obras_realizadas !== null) && (
          <View className="flex-row items-center mt-3.5 pt-3.5" style={{ gap: 18, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,.3)' }}>
            {p.resenas !== null && p.resenas.total > 0 && (
              <View className="items-center">
                <Text className="text-white font-sansBold" style={{ fontSize: 30, lineHeight: 34 }}>
                  {String(p.resenas.media).replace('.', ',')}
                </Text>
                <Estrellas valor={p.resenas.media ?? 0} tamano={12} />
              </View>
            )}
            <Text className="flex-1" style={{ color: '#E1F1FF', fontSize: 12.5, lineHeight: 18 }}>
              {[
                p.resenas !== null ? `${p.resenas.total} ${p.resenas.total === 1 ? 'reseña' : 'reseñas'} de obras cerradas en 3B Conecta` : null,
                p.obras_realizadas !== null ? `${p.obras_realizadas} ${p.obras_realizadas === 1 ? 'obra realizada' : 'obras realizadas'}` : null,
              ]
                .filter((x) => x !== null)
                .join(' · ')}
            </Text>
          </View>
        )}
      </LinearGradient>

      {p.presentacion !== null && p.presentacion !== '' && (
        <View className="bg-white/90 rounded-3xl border border-white p-4 mt-3.5">
          <Text className="text-ink text-[15px] font-sansBold">Quiénes somos</Text>
          <Text className="text-ink text-[13.5px] leading-5 mt-1.5">{p.presentacion}</Text>
        </View>
      )}

      {p.resenas !== null && p.resenas.ultimas.length > 0 && (
        <View className="bg-white/90 rounded-3xl border border-white p-4 mt-3.5">
          <Text className="text-ink text-[15px] font-sansBold">Reseñas verificadas</Text>
          {p.resenas.ultimas.map((r, i) => (
            <View key={i} className="mt-3">
              <Estrellas valor={r.estrellas} tamano={15} />
              {r.comentario !== null && <Text className="text-ink text-[13.5px] leading-5 mt-1.5">«{r.comentario}»</Text>}
              <Text className="text-inkMuted text-[11.5px] font-sansSemiBold mt-1">
                {[...r.etiquetas.map((e) => TEXTO_ETIQUETA[e] ?? e), mes(r.mes)].join(' · ')}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View className="flex-row items-center mt-3.5 px-1" style={{ gap: 8 }}>
        <Feather name="lock" size={15} color={colors.inkSubtle} />
        <Text className="flex-1 text-[12px] leading-4" style={{ color: colors.inkSubtle }}>
          El teléfono y el correo no se muestran. El contacto es por el chat de la app.
        </Text>
      </View>

      <View className="rounded-2xl mt-3.5 p-3.5" style={{ backgroundColor: '#FFF8E6', borderWidth: 1, borderColor: '#F2DDA6' }}>
        <Text className="text-[12.5px] leading-5" style={{ color: '#6B4E00' }}>
          La ficha es informativa: no decide quién recibe obras ni ordena a nadie por su puntuación.
        </Text>
      </View>
    </ScrollView>
  );
}