import { useEffect, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors } from '../../design-system/tokens';
import type { RootStackParamList } from '../../navigation/types';
import { formatearMoneda } from '../../utils/moneda';
import { mensajeDeError } from '../../services/peticiones';
import { ofertasDeObra, type OfertaComparable } from '../../services/ofertas';

const fecha = (iso: string | null) => (iso === null ? '—' : new Date(iso + 'T00:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }));

/**
 * Compara entre 2 y 3 ofertas de una obra lado a lado. Es solo informativo:
 * se resalta el importe y el plazo más bajos y nada más. No ordena, no puntúa y no adjudica.
 */
export default function CompararOfertas({ obraId, ids, onCerrar }: { obraId: string; ids: string[]; onCerrar: () => void }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [ofertas, setOfertas] = useState<OfertaComparable[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ofertasDeObra(obraId, ids)
      .then(setOfertas)
      .catch((e) => setError(mensajeDeError(e)));
  }, [obraId, ids]);

  const volver = (
    <Pressable onPress={onCerrar} className="flex-row items-center mb-3" style={{ gap: 6 }} accessibilityRole="button" accessibilityLabel="Volver a la lista">
      <Feather name="chevron-left" size={18} color={colors.action} />
      <Text className="text-action text-sm font-sansSemiBold">Volver a la lista</Text>
    </Pressable>
  );

  if (error !== null) {
    return (
      <View className="p-4">
        {volver}
        <Text className="text-error text-sm">{error}</Text>
      </View>
    );
  }
  if (ofertas === null) {
    return (
      <View className="p-8 items-center">
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }

  const minOferta = Math.min(...ofertas.map((o) => Number(o.oferta)));
  const plazos = ofertas.map((o) => o.plazo_dias).filter((x): x is number => x !== null);
  const minPlazo = plazos.length > 1 ? Math.min(...plazos) : null;

  const filas: { titulo: string; valor: (o: OfertaComparable) => string; resalta?: (o: OfertaComparable) => boolean }[] = [
    { titulo: 'Importe (sin IVA)', valor: (o) => formatearMoneda(Number(o.oferta)), resalta: (o) => Number(o.oferta) === minOferta },
    { titulo: 'Plazo', valor: (o) => (o.plazo_dias === null ? '—' : `${o.plazo_dias} días`), resalta: (o) => minPlazo !== null && o.plazo_dias === minPlazo },
    { titulo: 'Inicio', valor: (o) => fecha(o.inicio_previsto) },
    { titulo: 'Incluye', valor: (o) => (o.incluye.length === 0 ? '—' : o.incluye.join(', ')) },
    { titulo: 'No incluye', valor: (o) => o.no_incluye ?? '—' },
    {
      titulo: 'Forma de pago',
      valor: (o) =>
        o.plan_pagos && o.plan_pagos.length > 1
          ? o.plan_pagos.map((t) => `${t.titulo} ${String(t.pct).replace('.', ',')} %`).join(', ')
          : (o.forma_pago ?? '—'),
    },
    { titulo: 'Garantía', valor: (o) => (o.garantia_meses === null ? '—' : o.garantia_meses === 0 ? 'Sin garantía' : `${o.garantia_meses} meses`) },
    {
      titulo: 'Valoración (informativa)',
      valor: (o) => (o.resenas_total === 0 ? 'Sin reseñas aún' : `${String(o.resenas_media).replace('.', ',')} (${o.resenas_total})`),
    },
    { titulo: 'Cuenta', valor: (o) => (o.homologada ? 'Homologada' : 'Verificada') },
  ];

  return (
    <ScrollView className="flex-1" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {volver}
      <LinearGradient
        colors={['#8fd0ff', '#3781fc', '#1951fc', '#0b2cb1']}
        locations={[0, 0.34, 0.68, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 28, padding: 16 }}
      >
        <View className="flex-row" style={{ gap: 8 }}>
          {ofertas.map((o) => (
            <Pressable
              key={o.id}
              onPress={() => navigation.navigate('PerfilPublico', { empresaId: o.empresa_id })}
              className="flex-1 items-center"
              accessibilityRole="button"
              accessibilityLabel={`Ver el perfil de ${o.empresa}`}
            >
              <Text className="text-white font-sansBold text-center" style={{ fontSize: 14 }} numberOfLines={2}>
                {o.empresa}
              </Text>
              <Text style={{ color: '#E1F1FF', fontSize: 11.5, marginTop: 2 }}>Ver perfil</Text>
            </Pressable>
          ))}
        </View>
      </LinearGradient>

      <View className="bg-white/90 rounded-3xl border border-white p-3 mt-3">
        {filas.map((f, i) => (
          <View key={f.titulo} className={i === 0 ? '' : 'border-t border-border'} style={{ paddingVertical: 8 }}>
            <Text className="text-inkMuted text-[11.5px] font-sansBold mb-1">{f.titulo}</Text>
            <View className="flex-row" style={{ gap: 8 }}>
              {ofertas.map((o) => {
                const destaca = f.resalta?.(o) === true;
                return (
                  <View key={o.id} className="flex-1 rounded-xl px-2 py-1.5" style={destaca ? { backgroundColor: colors.action } : undefined}>
                    <Text className={`text-[13px] text-center ${destaca ? 'text-white font-sansBold' : 'text-ink'}`}>{f.valor(o)}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        ))}
      </View>

      <View className="rounded-2xl mt-3.5 p-3.5" style={{ backgroundColor: '#EAF2FF', borderWidth: 1, borderColor: '#CFE0FF' }}>
        <Text className="text-[12.5px] leading-5" style={{ color: '#0B2CB1' }}>
          Resaltamos solo el importe y el plazo más bajos. La app no recomienda ni adjudica: vuelve a la lista para adjudicar o rechazar, con confirmación. Las ofertas son informativas; el precio final queda en el contrato.
        </Text>
      </View>
    </ScrollView>
  );
}