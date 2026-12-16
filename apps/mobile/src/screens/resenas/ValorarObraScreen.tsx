import { useCallback, useState } from 'react';
import { View, Text, ScrollView, TextInput, Pressable, ActivityIndicator, Alert } from 'react-native';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors } from '../../design-system/tokens';
import type { RootStackParamList } from '../../navigation/types';
import { mensajeDeError } from '../../services/peticiones';
import {
  enviarResena,
  ETIQUETAS_RESENA,
  MAX_COMENTARIO,
  misObrasValorables,
  type ObraValorable,
} from '../../services/resenas';
import Estrellas from './Estrellas';

const TEXTO_ESTRELLAS = ['', 'Muy mal', 'Mal', 'Regular', 'Bien', 'Muy bien'];

/**
 * Valorar una obra cerrada. Solo se puede una vez por obra; Administración revisa la reseña antes de publicarla
 * y, si hace falta, pide un cambio (por ejemplo, quitar un teléfono). La valoración es solo informativa.
 */
export default function ValorarObraScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'ValorarObra'>>();
  const [obra, setObra] = useState<ObraValorable | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [estrellas, setEstrellas] = useState(0);
  const [etiquetas, setEtiquetas] = useState<string[]>([]);
  const [comentario, setComentario] = useState('');
  const [enviando, setEnviando] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        try {
          const lista = await misObrasValorables();
          const o = lista.find((x) => x.obra_id === params.obraId) ?? null;
          setObra(o);
          if (o?.resena && o.resena.estado === 'cambios') {
            setEstrellas(o.resena.estrellas);
            setEtiquetas(o.resena.etiquetas);
            setComentario(o.resena.comentario ?? '');
          }
          setError(o === null ? 'No encontramos esta obra o todavía no se puede valorar.' : null);
        } catch (e) {
          setError(mensajeDeError(e));
        }
        setCargando(false);
      })();
    }, [params.obraId]),
  );

  const alternar = (id: string) =>
    setEtiquetas((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length < 5 ? [...l, id] : l));

  const enviar = async () => {
    if (obra === null || estrellas < 1) return;
    setEnviando(true);
    try {
      await enviarResena(obra.obra_id, estrellas, etiquetas, comentario);
      Alert.alert('Enviada para revisión', 'Administración la revisará antes de publicarla. Te avisaremos cuando esté lista.');
      navigation.goBack();
    } catch (e) {
      Alert.alert('No se ha podido enviar', mensajeDeError(e));
    }
    setEnviando(false);
  };

  if (cargando) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas">
        <ActivityIndicator color={colors.action} />
      </View>
    );
  }
  if (obra === null) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        <Text className="text-inkMuted text-sm text-center">{error}</Text>
      </View>
    );
  }

  const r = obra.resena;
  const editable = r === null || r.estado === 'cambios';

  const cabecera = (
    <View className="bg-surface rounded-3xl p-4 border border-border">
      <Text className="text-success text-[12px] font-sansBold">Obra cerrada</Text>
      <Text className="text-ink text-[16px] font-sansBold mt-1">{obra.titulo}</Text>
      <Text className="text-inkMuted text-[13px] mt-0.5">Profesional: {obra.empresa}</Text>
    </View>
  );

  if (!editable && r !== null) {
    const estado =
      r.estado === 'pendiente'
        ? { t: 'En revisión', a: 'Administración la está revisando antes de publicarla.' }
        : r.estado === 'aprobada'
          ? { t: 'Publicada', a: 'Gracias por ayudar a otras personas con tu opinión.' }
          : { t: 'No publicada', a: r.motivo ?? 'No hemos podido publicarla.' };
    return (
      <ScrollView className="flex-1 bg-canvas" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {cabecera}
        <View className="bg-surface rounded-3xl p-4 border border-border mt-4">
          <Text className="text-ink text-[15px] font-sansBold">Tu reseña · {estado.t}</Text>
          <View className="mt-2">
            <Estrellas valor={r.estrellas} />
          </View>
          {r.comentario !== null && <Text className="text-ink text-sm mt-3 leading-5">{r.comentario}</Text>}
          <Text className="text-inkMuted text-[13px] mt-3">{estado.a}</Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('ResenasEmpresa', { empresaId: obra.empresa_id })}
          className="rounded-xl py-3 items-center mt-4 border border-border bg-surface"
        >
          <Text className="text-action text-sm font-sansBold">Ver reseñas de esta empresa</Text>
        </Pressable>
      </ScrollView>
    );
  }

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      {cabecera}

      {r !== null && r.estado === 'cambios' && (
        <View className="rounded-2xl mt-4 p-3.5" style={{ backgroundColor: '#FFF8E6', borderWidth: 1, borderColor: '#F2DDA6' }}>
          <Text className="text-[13px] font-sansBold" style={{ color: '#6B4E00' }}>Administración te pide un cambio</Text>
          <Text className="text-[13px] mt-1" style={{ color: '#6B4E00' }}>{r.motivo ?? 'Revisa el comentario y vuelve a enviarla.'}</Text>
        </View>
      )}

      <Text className="text-ink text-[15px] font-sansBold mt-5">¿Qué tal fue?</Text>
      <View className="mt-2">
        <Estrellas valor={estrellas} onChange={setEstrellas} tamano={38} />
      </View>
      <Text className="text-inkMuted text-[13px] mt-1">{TEXTO_ESTRELLAS[estrellas] || 'Elige de 1 a 5 estrellas'}</Text>

      <Text className="text-ink text-[15px] font-sansBold mt-5">¿Qué destacarías?</Text>
      <View className="flex-row flex-wrap mt-2" style={{ gap: 8 }}>
        {ETIQUETAS_RESENA.map((e) => {
          const on = etiquetas.includes(e.id);
          return (
            <Pressable
              key={e.id}
              onPress={() => alternar(e.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              className="rounded-full px-3.5 py-2.5"
              style={{ backgroundColor: on ? '#E6EEFF' : '#FFFFFF', borderWidth: on ? 1.5 : 1, borderColor: on ? colors.action : '#D3DEEE' }}
            >
              <Text className="text-[13px] font-sansBold" style={{ color: on ? '#0B2CB1' : '#0B1F35' }}>
                {on ? '✓ ' : ''}
                {e.texto}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text className="text-ink text-[15px] font-sansBold mt-5">
        Cuéntalo en pocas palabras <Text className="text-inkMuted font-sans">(opcional)</Text>
      </Text>
      <TextInput
        value={comentario}
        onChangeText={setComentario}
        maxLength={MAX_COMENTARIO}
        multiline
        placeholder="Por ejemplo: terminaron en el plazo acordado."
        placeholderTextColor="#8A9BB3"
        className="bg-surface border border-border rounded-2xl mt-2 px-3.5 py-3 text-ink text-sm"
        style={{ minHeight: 96, textAlignVertical: 'top' }}
        accessibilityLabel="Comentario"
      />
      <Text className="text-inkMuted text-[12px] mt-1 text-right">
        {comentario.length}/{MAX_COMENTARIO}
      </Text>

      <View className="rounded-2xl mt-3 p-3.5" style={{ backgroundColor: '#EAF2FF', borderWidth: 1, borderColor: '#CFE0FF' }}>
        <Text className="text-[12.5px] leading-5" style={{ color: '#0B2CB1' }}>
          Administración revisa tu reseña antes de publicarla. No escribas teléfonos, DNI, direcciones ni nombres de otras personas.
        </Text>
      </View>

      <Pressable
        onPress={enviar}
        disabled={estrellas < 1 || enviando}
        className="rounded-2xl py-4 items-center mt-4"
        style={{ backgroundColor: colors.action, opacity: estrellas < 1 || enviando ? 0.5 : 1 }}
        accessibilityRole="button"
      >
        {enviando ? <ActivityIndicator color="#fff" /> : <Text className="text-white text-[15px] font-sansBold">Enviar para revisión</Text>}
      </Pressable>
      <Text className="text-inkMuted text-[12px] mt-2 text-center">Solo puedes valorar obras cerradas en las que has participado.</Text>
    </ScrollView>
  );
}