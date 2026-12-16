import { useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, Alert } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors } from '../../design-system/tokens';
import type { RootStackParamList } from '../../navigation/types';
import BotonDegradado from '../../components/BotonDegradado';
import { mensajeDeError } from '../../services/peticiones';
import { ANTELACIONES, crearRecordatorio, hoyIso, isoATexto, normalizarHora, sumarDias, textoAIso } from '../../services/agenda';

const campo = 'bg-white border border-border rounded-2xl px-3.5 py-3 mt-1.5 text-ink';
const RAPIDOS = [
  { texto: 'Hoy', dias: 0 },
  { texto: 'Mañana', dias: 1 },
  { texto: 'En 3 días', dias: 3 },
  { texto: 'En una semana', dias: 7 },
];

/** Crear un recordatorio propio. Solo lo ve quien lo crea. */
export default function AgendaNuevoScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'AgendaNuevo'>>();
  const [titulo, setTitulo] = useState('');
  const [dia, setDia] = useState(isoATexto(sumarDias(hoyIso(), 1)));
  const [hora, setHora] = useState('09:00');
  const [antelacion, setAntelacion] = useState<number>(60);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    setError(null);
    const t = titulo.trim();
    if (t === '') return setError('Escribe qué quieres recordar.');
    const fecha = textoAIso(dia);
    if (fecha === null) return setError('Escribe el día así: 15/12/2026.');
    const h = normalizarHora(hora);
    if (h === undefined) return setError('Escribe la hora así: 09:30.');
    setGuardando(true);
    try {
      await crearRecordatorio({ titulo: t, fecha, hora: h, obraId: params?.obraId ?? null, antelacionMin: antelacion });
      Alert.alert('Recordatorio guardado', 'Lo verás en tu Agenda.');
      navigation.goBack();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View className="bg-white/90 rounded-3xl border border-white p-4">
        <Text className="text-ink text-[13px] font-sansBold">¿Qué quieres recordar?</Text>
        <TextInput
          value={titulo}
          onChangeText={setTitulo}
          maxLength={80}
          editable={!guardando}
          placeholder="Llamar al técnico para confirmar la visita"
          placeholderTextColor={colors.inkSubtle}
          className={campo}
          accessibilityLabel="Qué quieres recordar"
        />
        <View className="flex-row mt-3.5" style={{ gap: 10 }}>
          <View className="flex-1">
            <Text className="text-ink text-[13px] font-sansBold">Día</Text>
            <TextInput value={dia} onChangeText={setDia} maxLength={10} editable={!guardando} placeholder="15/12/2026" placeholderTextColor={colors.inkSubtle} className={campo} keyboardType="numbers-and-punctuation" accessibilityLabel="Día" />
          </View>
          <View style={{ width: 110 }}>
            <Text className="text-ink text-[13px] font-sansBold">Hora</Text>
            <TextInput value={hora} onChangeText={setHora} maxLength={5} editable={!guardando} placeholder="09:30" placeholderTextColor={colors.inkSubtle} className={campo} keyboardType="numbers-and-punctuation" accessibilityLabel="Hora" />
          </View>
        </View>
        <View className="flex-row flex-wrap mt-2.5" style={{ gap: 8 }}>
          {RAPIDOS.map((r) => (
            <Pressable key={r.texto} onPress={() => setDia(isoATexto(sumarDias(hoyIso(), r.dias)))} accessibilityRole="button" className="rounded-full px-3 py-1.5" style={{ backgroundColor: '#E6EEFF' }}>
              <Text style={{ fontSize: 12.5, fontWeight: '700', color: '#0B2CB1' }}>{r.texto}</Text>
            </Pressable>
          ))}
        </View>
        <Text className="text-ink text-[13px] font-sansBold mt-4">Avisarme</Text>
        <View className="flex-row flex-wrap mt-2" style={{ gap: 8 }}>
          {ANTELACIONES.map((a) => (
            <Pressable
              key={a.min}
              onPress={() => setAntelacion(a.min)}
              accessibilityRole="button"
              accessibilityState={{ selected: antelacion === a.min }}
              className="rounded-full px-3.5 py-2"
              style={antelacion === a.min ? { backgroundColor: '#1951FC' } : { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E8F2' }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: antelacion === a.min ? '#FFFFFF' : '#0B1F35' }}>{a.texto}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View className="rounded-2xl mt-3.5 p-3.5" style={{ backgroundColor: '#EAF2FF', borderWidth: 1, borderColor: '#CFE0FF' }}>
        <Text className="text-[12.5px] leading-5" style={{ color: '#0B2CB1' }}>
          Es solo tuyo: nadie más lo ve. No escribas teléfonos, claves ni datos de otras personas. No se borra solo: lo borras tú cuando quieras.
        </Text>
      </View>

      {error !== null && (
        <View className="bg-errorTint rounded-xl px-3 py-2 mt-3 flex-row items-center" style={{ gap: 8 }}>
          <Feather name="alert-circle" size={17} color={colors.error} />
          <Text className="text-error text-sm flex-1">{error}</Text>
        </View>
      )}
      <View className="mt-4">
        <BotonDegradado etiqueta="Guardar recordatorio" cargando={guardando} onPress={guardar} />
      </View>
    </ScrollView>
  );
}