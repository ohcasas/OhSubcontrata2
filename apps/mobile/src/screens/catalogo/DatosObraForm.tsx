import { View, Text, TextInput } from 'react-native';
import { colors } from '../../design-system/tokens';
import type { DatosObra } from '../../services/catalogo';

/**
 * Datos de la obra (opcionales): código postal, localidad y una nota. NO se pide la dirección exacta:
 * con esto Administración sabe la zona; la dirección se acuerda más adelante, por el chat.
 */
export default function DatosObraForm({ valor, onCambio }: { valor: DatosObra; onCambio: (d: DatosObra) => void }) {
  const campo = {
    backgroundColor: '#FFFFFFCC',
    borderWidth: 1,
    borderColor: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#0B1F35',
  } as const;
  return (
    <View className="mt-4">
      <Text className="text-ink text-[15px] font-sansBold">¿Dónde es la obra? (opcional)</Text>
      <Text className="text-xs mt-0.5 mb-2" style={{ color: '#2B4260' }}>
        Solo código postal y localidad, para saber la zona. No pongas tu dirección exacta ni teléfonos.
      </Text>
      <View className="flex-row gap-2">
        <TextInput
          value={valor.cp}
          onChangeText={(t) => onCambio({ ...valor, cp: t.replace(/\D/g, '').slice(0, 5) })}
          placeholder="C. postal"
          placeholderTextColor={colors.inkMuted}
          keyboardType="number-pad"
          maxLength={5}
          accessibilityLabel="Código postal"
          style={[campo, { width: 110 }]}
        />
        <TextInput
          value={valor.localidad}
          onChangeText={(t) => onCambio({ ...valor, localidad: t.slice(0, 80) })}
          placeholder="Localidad"
          placeholderTextColor={colors.inkMuted}
          autoCapitalize="words"
          accessibilityLabel="Localidad"
          style={[campo, { flex: 1 }]}
        />
      </View>
      <TextInput
        value={valor.nota}
        onChangeText={(t) => onCambio({ ...valor, nota: t.slice(0, 300) })}
        placeholder="Nota (por ejemplo: planta baja, sin ascensor, vivienda deshabitada)"
        placeholderTextColor={colors.inkMuted}
        multiline
        maxLength={300}
        accessibilityLabel="Nota sobre la obra"
        style={[campo, { marginTop: 8, minHeight: 72, textAlignVertical: 'top' }]}
      />
      <Text className="text-[11px] mt-1 text-right" style={{ color: '#2B4260' }}>
        {valor.nota.length}/300
      </Text>
    </View>
  );
}