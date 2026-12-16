import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const ORO = '#F5A623';
const GRIS = '#C9D5E8';

/** Estrellas de 1 a 5. Con onChange se pueden pulsar; sin él, solo se muestran. */
export default function Estrellas({ valor, onChange, tamano = 22 }: { valor: number; onChange?: (n: number) => void; tamano?: number }) {
  return (
    <View className="flex-row" style={{ gap: tamano > 28 ? 8 : 3 }} accessibilityLabel={`${valor} de 5 estrellas`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const icono = (
          <Ionicons name={n <= Math.round(valor) ? 'star' : 'star-outline'} size={tamano} color={n <= Math.round(valor) ? ORO : GRIS} />
        );
        return onChange ? (
          <Pressable key={n} onPress={() => onChange(n)} accessibilityRole="button" accessibilityLabel={`${n} estrellas`} hitSlop={6}>
            {icono}
          </Pressable>
        ) : (
          <View key={n}>{icono}</View>
        );
      })}
    </View>
  );
}