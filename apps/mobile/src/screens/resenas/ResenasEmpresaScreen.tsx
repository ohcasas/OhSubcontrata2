import { useCallback, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { colors } from '../../design-system/tokens';
import type { RootStackParamList } from '../../navigation/types';
import { mensajeDeError } from '../../services/peticiones';
import { resenasDeEmpresa, TEXTO_ETIQUETA, type ResumenEmpresa } from '../../services/resenas';
import Estrellas from './Estrellas';

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const mes = (ym: string) => {
  const [a, m] = ym.split('-');
  return `${MESES[Number(m) - 1] ?? ''} ${a}`;
};

/** Reseñas aprobadas de una empresa. No se ve quién las escribió. Es solo informativo: no decide quién recibe obras. */
export default function ResenasEmpresaScreen() {
  const { params } = useRoute<RouteProp<RootStackParamList, 'ResenasEmpresa'>>();
  const [datos, setDatos] = useState<ResumenEmpresa | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      resenasDeEmpresa(params.empresaId)
        .then((d) => {
          setDatos(d);
          setError(null);
        })
        .catch((e) => setError(mensajeDeError(e)));
    }, [params.empresaId]),
  );

  if (error !== null) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        <Text className="text-error text-sm text-center">{error}</Text>
      </View>
    );
  }
  if (datos === null) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas">
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }

  const max = Math.max(1, ...Object.values(datos.distribucion));
  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View className="bg-surface rounded-3xl p-4 border border-border">
        <Text className="text-ink text-[18px] font-sansBold">{datos.empresa ?? 'Profesional'}</Text>
        {datos.total === 0 ? (
          <Text className="text-inkMuted text-sm mt-2">Todavía no tiene reseñas publicadas.</Text>
        ) : (
          <View className="flex-row items-center mt-3" style={{ gap: 18 }}>
            <View className="items-center">
              <Text className="text-ink font-sansBold" style={{ fontSize: 34, lineHeight: 38 }}>
                {String(datos.media).replace('.', ',')}
              </Text>
              <Estrellas valor={datos.media ?? 0} tamano={14} />
              <Text className="text-inkMuted text-[12px] mt-1">
                {datos.total} {datos.total === 1 ? 'reseña' : 'reseñas'}
              </Text>
            </View>
            <View className="flex-1">
              {(['5', '4', '3', '2', '1'] as const).map((n) => (
                <View key={n} className="flex-row items-center mt-1" style={{ gap: 8 }}>
                  <Text className="text-inkMuted text-[12px]" style={{ width: 10 }}>
                    {n}
                  </Text>
                  <View className="flex-1 rounded-full" style={{ height: 8, backgroundColor: '#E1E8F2' }}>
                    <View className="rounded-full" style={{ height: 8, width: `${(datos.distribucion[n] / max) * 100}%`, backgroundColor: '#F5A623' }} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
        <View className="rounded-xl mt-3 px-3 py-2.5" style={{ backgroundColor: '#E6F7EE' }}>
          <Text className="text-[12px] leading-4" style={{ color: '#0E7A45' }}>
            Solo reseñas de obras cerradas en 3B Conecta y revisadas por Administración.
          </Text>
        </View>
      </View>

      {datos.resenas.map((r, i) => (
        <View key={i} className="bg-surface rounded-2xl p-4 border border-border mt-3">
          <View className="flex-row items-center justify-between">
            <Estrellas valor={r.estrellas} tamano={16} />
            <Text className="text-[11.5px] font-sansBold rounded-lg px-2 py-0.5" style={{ color: '#0E7A45', backgroundColor: '#E6F7EE' }}>
              ✓ Verificada
            </Text>
          </View>
          {r.comentario !== null && <Text className="text-ink text-[13.5px] leading-5 mt-2">{r.comentario}</Text>}
          <Text className="text-inkMuted text-[11.5px] font-sansSemiBold mt-2">
            {[...r.etiquetas.map((e) => TEXTO_ETIQUETA[e] ?? e), mes(r.mes)].join(' · ')}
          </Text>
        </View>
      ))}

      <View className="rounded-2xl mt-4 p-3.5" style={{ backgroundColor: '#FFF8E6', borderWidth: 1, borderColor: '#F2DDA6' }}>
        <Text className="text-[12.5px] leading-5" style={{ color: '#6B4E00' }}>
          La valoración es solo informativa: no decide quién recibe obras ni filtra a nadie de forma automática.
        </Text>
      </View>
    </ScrollView>
  );
}