import { useCallback, useState } from 'react';
import { View, Text, TextInput, ScrollView, ActivityIndicator, Switch, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors } from '../../design-system/tokens';
import type { RootStackParamList } from '../../navigation/types';
import BotonDegradado from '../../components/BotonDegradado';
import { mensajeDeError } from '../../services/peticiones';
import { guardarPerfilPublico, miPerfilPublico, MAX_PRESENTACION, type MiPerfilPublico } from '../../services/perfilPublico';

const ESTADO: Record<string, { texto: string; fondo: string; color: string }> = {
  borrador: { texto: 'Sin publicar', fondo: '#E1E8F2', color: '#2B4260' },
  pendiente: { texto: 'En revisión por Administración', fondo: '#FFF0CC', color: '#8A5A00' },
  publicado: { texto: 'Publicado', fondo: '#E6F7EE', color: '#0E7A45' },
  cambios: { texto: 'Necesita un cambio', fondo: '#FFF0CC', color: '#8A5A00' },
  rechazado: { texto: 'No se ha podido publicar', fondo: '#FCE8E8', color: '#B33A3A' },
};

/** Editar el perfil público de mi empresa. Los textos van a revisión; los interruptores se aplican al momento. */
export default function PerfilPublicoEditarScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [mi, setMi] = useState<MiPerfilPublico | null>(null);
  const [nombre, setNombre] = useState('');
  const [presentacion, setPresentacion] = useState('');
  const [zona, setZona] = useState('');
  const [obras, setObras] = useState(true);
  const [resenas, setResenas] = useState(true);
  const [web, setWeb] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  useFocusEffect(
    useCallback(() => {
      miPerfilPublico()
        .then((d) => {
          setMi(d);
          setNombre(d.nombre);
          setPresentacion(d.presentacion);
          setZona(d.zona);
          setObras(d.mostrar_obras);
          setResenas(d.mostrar_resenas);
          setWeb(d.en_web);
          setError(null);
        })
        .catch((e) => setError(mensajeDeError(e)));
    }, []),
  );

  const guardar = async () => {
    setError(null);
    setGuardando(true);
    try {
      const estado = await guardarPerfilPublico({ nombre, presentacion, zona, mostrarObras: obras, mostrarResenas: resenas, enWeb: web });
      setMi((m) => (m ? { ...m, estado } : m));
      Alert.alert(
        estado === 'publicado' ? 'Guardado' : 'Enviado a revisión',
        estado === 'publicado'
          ? 'Tus cambios ya se aplican.'
          : 'Administración revisará tu perfil. Te avisaremos cuando esté publicado. Mientras tanto no se ve nada nuevo.',
      );
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  if (mi === null) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        {error !== null ? <Text className="text-ink text-sm text-center">{error}</Text> : <ActivityIndicator color={colors.action} />}
      </View>
    );
  }
  const est = ESTADO[mi.estado] ?? ESTADO.borrador;

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <LinearGradient
        colors={['#8fd0ff', '#3781fc', '#1951fc', '#0b2cb1']}
        locations={[0, 0.34, 0.68, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ borderRadius: 28, padding: 18 }}
      >
        <Text className="text-white font-sansBold" style={{ fontSize: 17 }}>
          {mi.empresa}
        </Text>
        <View className="self-start rounded-xl px-2.5 py-1 mt-2" style={{ backgroundColor: est.fondo }}>
          <Text className="font-sansBold" style={{ fontSize: 12, color: est.color }}>
            {est.texto}
          </Text>
        </View>
      </LinearGradient>

      {(mi.estado === 'cambios' || mi.estado === 'rechazado') && mi.motivo !== null && (
        <View className="rounded-2xl mt-3 p-3.5" style={{ backgroundColor: '#FFF8E6', borderWidth: 1, borderColor: '#F2DDA6' }}>
          <Text className="text-[12.5px] leading-5" style={{ color: '#6B4E00' }}>
            Motivo de Administración: {mi.motivo}
          </Text>
        </View>
      )}
      {!mi.verificada && (
        <View className="rounded-2xl mt-3 p-3.5" style={{ backgroundColor: '#EAF2FF', borderWidth: 1, borderColor: '#CFE0FF' }}>
          <Text className="text-[12.5px] leading-5" style={{ color: '#0B2CB1' }}>
            Tu perfil se verá cuando tu cuenta esté verificada.
          </Text>
        </View>
      )}

      <View className="bg-white/90 rounded-3xl border border-white p-4 mt-3.5">
        <Text className="text-ink text-[13px] font-sansBold">Nombre que se muestra</Text>
        <TextInput
          value={nombre}
          onChangeText={setNombre}
          maxLength={80}
          editable={!guardando}
          className="bg-white border border-border rounded-2xl px-3.5 py-3 mt-1.5 text-ink"
        />
        <Text className="text-ink text-[13px] font-sansBold mt-3.5">Presentación</Text>
        <TextInput
          value={presentacion}
          onChangeText={setPresentacion}
          maxLength={MAX_PRESENTACION}
          multiline
          editable={!guardando}
          placeholder="Qué hacéis y cuántos años de experiencia tenéis."
          placeholderTextColor={colors.inkSubtle}
          className="bg-white border border-border rounded-2xl px-3.5 py-3 mt-1.5 text-ink"
          style={{ minHeight: 96, textAlignVertical: 'top' }}
        />
        <Text className="text-inkMuted text-[11.5px] mt-1 text-right">
          {presentacion.length}/{MAX_PRESENTACION}
        </Text>
        <Text className="text-ink text-[13px] font-sansBold mt-2">Zona de trabajo</Text>
        <TextInput
          value={zona}
          onChangeText={setZona}
          maxLength={80}
          editable={!guardando}
          placeholder="Albacete y provincia"
          placeholderTextColor={colors.inkSubtle}
          className="bg-white border border-border rounded-2xl px-3.5 py-3 mt-1.5 text-ink"
        />
      </View>

      <View className="bg-white/90 rounded-3xl border border-white p-4 mt-3.5">
        <Text className="text-ink text-[15px] font-sansBold">Qué ve el público</Text>
        <Text className="text-inkMuted text-[12.5px] mt-0.5">Tú decides qué se muestra. Los datos de contacto nunca se muestran.</Text>
        <Fila titulo="Obras realizadas" sub="Número de obras cerradas en 3B Conecta." valor={obras} onChange={setObras} />
        <Fila titulo="Reseñas verificadas" sub="Solo de obras cerradas y revisadas por Administración." valor={resenas} onChange={setResenas} />
        {mi.web_activa && (
          <Fila titulo="Mostrar también en la web" sub="3bconecta.com: solo nombre, oficio, zona, presentación y valoración media." valor={web} onChange={setWeb} />
        )}
        <View className="flex-row items-center mt-3.5" style={{ gap: 10 }}>
          <Feather name="lock" size={20} color={colors.inkSubtle} />
          <View className="flex-1">
            <Text className="text-ink text-[14px] font-sansBold">Teléfono y correo</Text>
            <Text className="text-inkMuted text-[12.5px] mt-0.5">Siempre ocultos. Te escriben por el chat.</Text>
          </View>
        </View>
      </View>

      <View className="rounded-2xl mt-3.5 p-3.5" style={{ backgroundColor: '#EAF2FF', borderWidth: 1, borderColor: '#CFE0FF' }}>
        <Text className="text-[12.5px] leading-5" style={{ color: '#0B2CB1' }}>
          Los cambios en tu nombre, presentación y zona los revisa Administración antes de que se vean. No incluyas teléfonos, correos ni datos de clientes.
        </Text>
      </View>

      {error !== null && (
        <View className="bg-errorTint rounded-xl px-3 py-2 mt-3 flex-row items-center" style={{ gap: 8 }}>
          <Feather name="alert-circle" size={17} color={colors.error} />
          <Text className="text-error text-sm flex-1">{error}</Text>
        </View>
      )}

      <View className="flex-row mt-4" style={{ gap: 10 }}>
        {mi.estado === 'publicado' && (
          <View className="flex-1">
            <BotonDegradado etiqueta="Ver cómo se ve" icono="eye" onPress={() => navigation.navigate('PerfilPublico', { empresaId: mi.empresa_id })} />
          </View>
        )}
        <View className="flex-1">
          <BotonDegradado etiqueta="Enviar a revisión" cargando={guardando} onPress={guardar} />
        </View>
      </View>
    </ScrollView>
  );
}

function Fila({ titulo, sub, valor, onChange }: { titulo: string; sub: string; valor: boolean; onChange: (v: boolean) => void }) {
  return (
    <View className="flex-row items-center mt-3.5" style={{ gap: 12 }}>
      <View className="flex-1">
        <Text className="text-ink text-[14px] font-sansBold">{titulo}</Text>
        <Text className="text-inkMuted text-[12.5px] mt-0.5">{sub}</Text>
      </View>
      <Switch value={valor} onValueChange={onChange} trackColor={{ true: colors.action }} accessibilityLabel={titulo} />
    </View>
  );
}