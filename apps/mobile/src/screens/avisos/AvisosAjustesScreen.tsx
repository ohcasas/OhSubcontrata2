import { useCallback, useState } from 'react';
import { View, Text, ScrollView, Switch, Pressable, ActivityIndicator, Linking, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '../../design-system/tokens';
import { mensajeDeError } from '../../services/peticiones';
import {
  guardarPreferenciasAvisos,
  misPreferenciasAvisos,
  pedirPermisoAvisos,
  permisoAvisos,
  PREFERENCIAS_POR_DEFECTO,
  type PermisoAvisos,
  type PreferenciasAvisos,
} from '../../services/avisos';

type Clave = keyof PreferenciasAvisos;

const OPCIONES: { clave: Clave; titulo: string; ayuda: string }[] = [
  { clave: 'peticiones', titulo: 'Estado de mis peticiones', ayuda: 'Cuando pase a revisión, se publique o necesite algo.' },
  { clave: 'mensajes', titulo: 'Respuestas de Administración', ayuda: 'Cuando te respondan o revisen una reseña tuya.' },
  { clave: 'novedades', titulo: 'Novedades de 3B Conecta', ayuda: 'Obras, consejos y novedades. Está desactivado hasta que lo elijas.' },
];

/**
 * Qué avisos quiere recibir la persona y si quiere silencio por la noche (22:00 a 08:00, hora de España).
 * Los avisos siempre aparecen dentro de la app; «No molestar» solo evita el aviso en la pantalla del móvil.
 */
export default function AvisosAjustesScreen() {
  const [prefs, setPrefs] = useState<PreferenciasAvisos>(PREFERENCIAS_POR_DEFECTO);
  const [permiso, setPermiso] = useState<PermisoAvisos>('sin_preguntar');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          setPrefs(await misPreferenciasAvisos());
          setError(null);
        } catch (e) {
          setError(mensajeDeError(e));
        }
        setPermiso(await permisoAvisos());
        setCargando(false);
      })();
    }, []),
  );

  const cambiar = async (clave: Clave, valor: boolean) => {
    const anterior = prefs;
    const nuevo = { ...prefs, [clave]: valor };
    setPrefs(nuevo);
    try {
      await guardarPreferenciasAvisos(nuevo);
    } catch (e) {
      setPrefs(anterior);
      Alert.alert('No se ha podido guardar', mensajeDeError(e));
    }
  };

  const permitir = async () => {
    const ok = await pedirPermisoAvisos();
    setPermiso(await permisoAvisos());
    if (!ok) Alert.alert('Avisos desactivados', 'No hemos recibido el permiso. Puedes activarlo en los ajustes de tu móvil.');
  };

  if (cargando) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas">
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }

  const fila = (clave: Clave, titulo: string, ayuda: string, ultima: boolean) => (
    <View
      key={clave}
      className="flex-row items-center py-4"
      style={{ gap: 12, borderBottomWidth: ultima ? 0 : 1, borderBottomColor: '#E1E8F2' }}
    >
      <View className="flex-1">
        <Text className="text-ink text-[15px] font-sansBold">{titulo}</Text>
        <Text className="text-inkMuted text-[13px] mt-0.5">{ayuda}</Text>
      </View>
      <Switch
        value={prefs[clave]}
        onValueChange={(v) => cambiar(clave, v)}
        trackColor={{ false: '#C9D5E8', true: colors.action }}
        thumbColor="#FFFFFF"
        accessibilityLabel={titulo}
      />
    </View>
  );

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {error !== null && <Text className="text-error text-sm mb-3">{error}</Text>}

      <View className="bg-surface rounded-3xl p-4 border border-border">
        <Text className="text-ink text-[15px] font-sansBold">Avisos en este móvil</Text>
        {permiso === 'concedido' ? (
          <Text className="text-inkMuted text-[13px] mt-1">Los avisos con la app cerrada están activados.</Text>
        ) : permiso === 'denegado' ? (
          <>
            <Text className="text-inkMuted text-[13px] mt-1">Están desactivados en los ajustes de tu móvil. Dentro de la app los verás igualmente.</Text>
            <Pressable onPress={() => Linking.openSettings()} className="rounded-xl py-3 items-center mt-3" style={{ backgroundColor: colors.action }}>
              <Text className="text-white text-sm font-sansBold">Abrir ajustes del móvil</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Text className="text-inkMuted text-[13px] mt-1">Para recibirlos con la app cerrada, permite las notificaciones.</Text>
            <Pressable onPress={permitir} className="rounded-xl py-3 items-center mt-3" style={{ backgroundColor: colors.action }}>
              <Text className="text-white text-sm font-sansBold">Permitir avisos</Text>
            </Pressable>
          </>
        )}
      </View>

      <View className="bg-surface rounded-3xl px-4 mt-4 border border-border">
        {OPCIONES.map((o) => fila(o.clave, o.titulo, o.ayuda, false))}
        {fila('silencio', 'No molestar', 'De 22:00 a 08:00 no se envían avisos al móvil. Seguirás viéndolos en la app.', true)}
      </View>

      <Text className="text-inkMuted text-[13px] mt-4 leading-5">
        Puedes cambiarlo cuando quieras. Solo enviamos avisos de tu cuenta y no compartimos tus datos.
      </Text>
    </ScrollView>
  );
}