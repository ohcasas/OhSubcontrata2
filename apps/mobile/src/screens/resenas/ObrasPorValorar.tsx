import { useCallback, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../navigation/types';
import { colors } from '../../design-system/tokens';
import { misObrasValorables, necesitaAccion, type ObraValorable } from '../../services/resenas';

/**
 * Aviso en «Peticiones» con las obras cerradas que todavía se pueden valorar (o en las que Administración pidió un cambio).
 * Si no hay ninguna, no se ve nada. Un fallo de red tampoco molesta: simplemente no aparece.
 */
export default function ObrasPorValorar() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [obras, setObras] = useState<ObraValorable[]>([]);

  useFocusEffect(
    useCallback(() => {
      misObrasValorables()
        .then((l) => setObras(l.filter(necesitaAccion)))
        .catch(() => setObras([]));
    }, []),
  );

  if (obras.length === 0) return null;
  return (
    <View className="mx-4 mt-2" style={{ gap: 8 }}>
      {obras.map((o) => (
        <Pressable
          key={o.obra_id}
          onPress={() => navigation.navigate('ValorarObra', { obraId: o.obra_id })}
          accessibilityRole="button"
          className="flex-row items-center rounded-2xl p-3.5 bg-surface border border-border"
          style={{ gap: 12 }}
        >
          <View className="rounded-full items-center justify-center" style={{ width: 40, height: 40, backgroundColor: '#FFF3D6' }}>
            <Feather name="star" size={18} color="#C98600" />
          </View>
          <View className="flex-1">
            <Text className="text-ink text-sm font-sansBold">{o.resena?.estado === 'cambios' ? 'Tu reseña necesita un cambio' : '¿Qué tal fue tu obra?'}</Text>
            <Text className="text-inkMuted text-[13px] mt-0.5" numberOfLines={1}>
              {o.titulo}
            </Text>
          </View>
          <Feather name="chevron-right" size={18} color={colors.inkSubtle} />
        </Pressable>
      ))}
    </View>
  );
}