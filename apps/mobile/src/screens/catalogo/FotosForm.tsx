import { View, Text, Pressable, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Feather } from '@expo/vector-icons';
import { colors } from '../../design-system/tokens';
import { MAX_FOTOS, type FotosEnvio, type FotoSolicitud } from '../../services/catalogo';

/**
 * Fotos de la obra (opcional). Las fotos de una vivienda pueden enseñar su interior y a personas, así que:
 * van a un almacén privado, solo las ve el equipo de 3B (nunca los proveedores) y hace falta aceptarlo expresamente.
 */
export default function FotosForm({ valor, onCambio }: { valor: FotosEnvio; onCambio: (f: FotosEnvio) => void }) {
  const elegir = async () => {
    const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permiso.granted) {
      Alert.alert('Sin permiso', 'Para añadir fotos, permite el acceso a tus fotos en los ajustes del móvil.');
      return;
    }
    const libres = MAX_FOTOS - valor.archivos.length;
    if (libres <= 0) return;
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: libres,
      quality: 0.7,
      exif: false,
    });
    if (r.canceled) return;
    const nuevas: FotoSolicitud[] = r.assets.slice(0, libres).map((a, i) => ({
      uri: a.uri,
      nombre: a.fileName ?? `foto-${Date.now()}-${i}.jpg`,
      mimeType: a.mimeType ?? 'image/jpeg',
    }));
    onCambio({ ...valor, archivos: [...valor.archivos, ...nuevas] });
  };
  const quitar = (i: number) => onCambio({ ...valor, archivos: valor.archivos.filter((_, k) => k !== i) });

  return (
    <View className="mt-4">
      <Text className="text-ink text-[15px] font-sansBold">Fotos de la obra (opcional)</Text>
      <Text className="text-xs mt-0.5 mb-2" style={{ color: '#2B4260' }}>
        Hasta {MAX_FOTOS} fotos del espacio. Evita que salgan personas, documentos o datos personales.
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {valor.archivos.map((f, i) => (
          <View key={f.uri} style={{ width: 84, height: 84 }}>
            <Image source={{ uri: f.uri }} style={{ width: 84, height: 84, borderRadius: 14 }} accessibilityLabel={`Foto ${i + 1}`} />
            <Pressable
              onPress={() => quitar(i)}
              accessibilityRole="button"
              accessibilityLabel={`Quitar foto ${i + 1}`}
              hitSlop={6}
              style={{ position: 'absolute', right: -6, top: -6, width: 24, height: 24, borderRadius: 12, backgroundColor: '#0B1F35', alignItems: 'center', justifyContent: 'center' }}
            >
              <Feather name="x" size={14} color="#FFFFFF" />
            </Pressable>
          </View>
        ))}
        {valor.archivos.length < MAX_FOTOS && (
          <Pressable
            onPress={elegir}
            accessibilityRole="button"
            accessibilityLabel="Añadir fotos"
            style={{ width: 84, height: 84, borderRadius: 14, borderWidth: 1.5, borderColor: colors.action, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF99' }}
          >
            <Feather name="camera" size={22} color={colors.action} />
            <Text className="text-[11px] mt-1 font-sansSemiBold" style={{ color: colors.action }}>
              Añadir
            </Text>
          </Pressable>
        )}
      </View>
      {valor.archivos.length > 0 && (
        <Pressable
          onPress={() => onCambio({ ...valor, acepta: !valor.acepta })}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: valor.acepta }}
          className="flex-row items-start gap-2 mt-3"
        >
          <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.action, backgroundColor: valor.acepta ? colors.action : '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
            {valor.acepta && <Feather name="check" size={14} color="#FFFFFF" />}
          </View>
          <Text className="flex-1 text-[13px]" style={{ color: '#0B1F35' }}>
            Acepto que el equipo de 3B Conecta vea estas fotos para valorar mi obra. No se enseñan a proveedores ni a otros clientes.
          </Text>
        </Pressable>
      )}
    </View>
  );
}