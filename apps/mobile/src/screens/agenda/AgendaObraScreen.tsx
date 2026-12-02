import { useCallback, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors } from '../../design-system/tokens';
import type { RootStackParamList } from '../../navigation/types';
import BotonDegradado from '../../components/BotonDegradado';
import { mensajeDeError } from '../../services/peticiones';
import { agendaDeObra, fechaLarga, hoyIso, type FechasObra } from '../../services/agenda';

type Paso = { titulo: string; fecha: string | null; hora: string | null };

/** El día en hora de Madrid llega como «2026-12-07T08:00:00» (o solo «2026-12-07»). */
const partir = (v: string | null): { dia: string | null; hora: string | null } => {
  if (v === null) return { dia: null, hora: null };
  const dia = v.slice(0, 10);
  const hora = v.length > 10 ? v.slice(11, 16) : null;
  return { dia, hora: hora === '00:00' ? null : hora };
};

/** Las fechas de una obra, en orden, para quien la publicó, la empresa adjudicada, quien la visita y Administración. */
export default function AgendaObraScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'AgendaObra'>>();
  const [f, setF] = useState<FechasObra | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      agendaDeObra(params.obraId)
        .then((d) => {
          setF(d);
          setError(null);
        })
        .catch((e) => setError(mensajeDeError(e)));
    }, [params.obraId]),
  );

  if (f === null) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        {error !== null ? <Text className="text-ink text-sm text-center">{error}</Text> : <ActivityIndicator color={colors.action} />}
      </View>
    );
  }

  const hoy = hoyIso();
  const v = partir(f.visita);
  const c = partir(f.cierre_ofertas);
  const ini = partir(f.inicio_real ?? f.inicio);
  const fin = partir(f.fin_real ?? f.fin);
  const pasos: Paso[] = [
    { titulo: 'Visita técnica', fecha: v.dia, hora: v.hora },
    { titulo: 'Cierre de ofertas', fecha: c.dia, hora: c.hora },
    { titulo: f.inicio_real !== null ? 'Empezó la obra' : 'Empieza la obra', fecha: ini.dia, hora: ini.hora },
    { titulo: f.fin_real !== null ? 'Terminó la obra' : 'Fin previsto', fecha: fin.dia, hora: fin.hora },
  ].filter((p) => p.fecha !== null);
  pasos.sort((a, b) => ((a.fecha ?? '') < (b.fecha ?? '') ? -1 : 1));
  const proximo = pasos.find((p) => (p.fecha ?? '') >= hoy);

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <LinearGradient colors={['#8fd0ff', '#3781fc', '#1951fc', '#0b2cb1']} locations={[0, 0.34, 0.68, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 28, padding: 18 }}>
        <Text className="text-white font-sansBold" style={{ fontSize: 18 }}>
          {f.titulo}
        </Text>
        <Text className="text-white/85 mt-1" style={{ fontSize: 13.5 }}>
          {proximo !== undefined ? `Lo siguiente: ${proximo.titulo.toLowerCase()}, ${fechaLarga(proximo.fecha as string)}` : 'No hay más fechas por delante'}
        </Text>
      </LinearGradient>

      <View className="bg-white/90 rounded-3xl border border-white p-4 mt-3.5">
        <Text className="text-ink text-[15px] font-sansBold">Fechas de esta obra</Text>
        {pasos.length === 0 && <Text className="text-inkMuted text-[12.5px] mt-2">Todavía no hay fechas para esta obra.</Text>}
        {pasos.map((p, i) => {
          const hecho = (p.fecha ?? '') < hoy;
          return (
            <View key={`${p.titulo}-${i}`} className="flex-row mt-3.5" style={{ gap: 12 }}>
              <View className="items-center">
                <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: hecho ? '#0E7A45' : '#FFFFFF', borderWidth: 2, borderColor: hecho ? '#0E7A45' : '#1951FC', alignItems: 'center', justifyContent: 'center' }}>
                  {hecho && <Feather name="check" size={13} color="#FFFFFF" />}
                </View>
                {i < pasos.length - 1 && <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: '#E1E8F2', marginTop: 2 }} />}
              </View>
              <View className="flex-1">
                <Text className="text-ink text-[14px] font-sansBold">{p.titulo}</Text>
                <Text className="text-inkMuted text-[12.5px] mt-0.5">
                  {fechaLarga(p.fecha as string).replace(/^./, (x) => x.toUpperCase())}
                  {p.hora !== null ? `, ${p.hora}` : ''}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <View className="mt-3.5">
        <BotonDegradado etiqueta="Crear un recordatorio de esta obra" icono="bell" onPress={() => navigation.navigate('AgendaNuevo', { obraId: f.obra_id })} />
      </View>

      <View className="rounded-2xl mt-3.5 p-3.5" style={{ backgroundColor: '#EAF2FF', borderWidth: 1, borderColor: '#CFE0FF' }}>
        <Text className="text-[12.5px] leading-5" style={{ color: '#0B2CB1' }}>
          Las fechas las confirma Administración o quien lleva la obra. Si cambian, lo verás aquí.
        </Text>
      </View>
    </ScrollView>
  );
}