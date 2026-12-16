import { useCallback, useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors } from '../../design-system/tokens';
import type { RootStackParamList } from '../../navigation/types';
import { mensajeDeError } from '../../services/peticiones';
import { agendaMia, borrarRecordatorio, diaCorto, encabezadoDia, hoyIso, numeroDia, sumarDias, type EventoAgenda, type TipoEvento } from '../../services/agenda';

type Icono = React.ComponentProps<typeof Feather>['name'];
const ESTILO: Record<TipoEvento, { color: string; fondo: string; icono: Icono }> = {
  plazo: { color: '#8A5A00', fondo: '#FFF0CC', icono: 'clock' },
  visita: { color: '#1951FC', fondo: '#E6EEFF', icono: 'tool' },
  obra: { color: '#0E7A45', fondo: '#E6F7EE', icono: 'home' },
  documento: { color: '#B33A3A', fondo: '#FCE8E8', icono: 'file-text' },
  mio: { color: '#6A2FC0', fondo: '#EFE9FF', icono: 'bell' },
};
const FILTROS: { id: 'todo' | 'visita' | 'obra' | 'plazo' | 'mio'; texto: string }[] = [
  { id: 'todo', texto: 'Todo' },
  { id: 'visita', texto: 'Visitas' },
  { id: 'obra', texto: 'Obras' },
  { id: 'plazo', texto: 'Plazos' },
  { id: 'mio', texto: 'Míos' },
];
const DIAS_VISTA = 60;

/** Agenda de la persona (todos los roles): fechas de sus obras, visitas, plazos y recordatorios propios. */
export default function AgendaScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [eventos, setEventos] = useState<EventoAgenda[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]['id']>('todo');

  const cargar = useCallback(() => {
    const hoy = hoyIso();
    agendaMia(hoy, sumarDias(hoy, DIAS_VISTA))
      .then((e) => {
        setEventos(e);
        setError(null);
      })
      .catch((e) => setError(mensajeDeError(e)));
  }, []);
  useFocusEffect(cargar);

  const hoy = hoyIso();
  const semana = useMemo(() => Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i)), [hoy]);
  const visibles = useMemo(() => {
    const l = (eventos ?? []).filter((e) => (filtro === 'todo' ? true : filtro === 'plazo' ? e.tipo === 'plazo' || e.tipo === 'documento' : e.tipo === filtro));
    const porDia = new Map<string, EventoAgenda[]>();
    for (const e of l) porDia.set(e.fecha, [...(porDia.get(e.fecha) ?? []), e]);
    return [...porDia.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
  }, [eventos, filtro]);

  const enSemana = (eventos ?? []).filter((e) => e.fecha >= hoy && e.fecha <= semana[6]);
  const obras = new Set(enSemana.map((e) => e.obra_id).filter((x): x is string => x !== null)).size;
  const deHoy = enSemana.filter((e) => e.fecha === hoy).length;

  const borrar = (e: EventoAgenda) =>
    Alert.alert('Borrar recordatorio', `¿Borrar «${e.titulo}»?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: () => {
          borrarRecordatorio(e.id).then(cargar).catch((er) => setError(mensajeDeError(er)));
        },
      },
    ]);

  const abrir = (e: EventoAgenda) => {
    if (e.tipo === 'mio') return;
    if (e.obra_id !== null) navigation.navigate('AgendaObra', { obraId: e.obra_id });
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 110 }}>
        <LinearGradient
          colors={['#8fd0ff', '#3781fc', '#1951fc', '#0b2cb1']}
          locations={[0, 0.34, 0.68, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 28, padding: 18 }}
        >
          <View className="flex-row items-start justify-between">
            <View className="flex-1">
              <Text className="text-white font-sansBold" style={{ fontSize: 20 }}>
                Esta semana
              </Text>
              <Text className="text-white/85 mt-1" style={{ fontSize: 13.5 }}>
                {enSemana.length === 0 ? 'No tienes fechas esta semana' : `${enSemana.length} ${enSemana.length === 1 ? 'fecha' : 'fechas'}${obras > 0 ? ` en ${obras} ${obras === 1 ? 'obra' : 'obras'}` : ''} · hoy tienes ${deHoy}`}
              </Text>
            </View>
            <Pressable onPress={() => navigation.navigate('AgendaAjustes')} accessibilityRole="button" accessibilityLabel="Ajustes de recordatorios" hitSlop={10}>
              <Feather name="settings" size={20} color="#FFFFFF" />
            </Pressable>
          </View>
          <View className="flex-row mt-4" style={{ gap: 6 }}>
            {semana.map((d) => {
              const n = (eventos ?? []).filter((e) => e.fecha === d).length;
              const esHoy = d === hoy;
              return (
                <View key={d} className="flex-1 items-center rounded-2xl py-2" style={{ backgroundColor: esHoy ? '#FFFFFF' : 'rgba(255,255,255,.18)' }}>
                  <Text style={{ fontSize: 11, fontWeight: '700', color: esHoy ? '#0B2CB1' : '#FFFFFF' }}>{diaCorto(d)}</Text>
                  <Text style={{ fontSize: 16, fontWeight: '800', color: esHoy ? '#0B2CB1' : '#FFFFFF' }}>{numeroDia(d)}</Text>
                  <View style={{ height: 6, flexDirection: 'row', gap: 2, marginTop: 2 }}>
                    {Array.from({ length: Math.min(n, 3) }).map((_, i) => (
                      <View key={i} style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: esHoy ? '#1951FC' : '#FFFFFF' }} />
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        </LinearGradient>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3.5" contentContainerStyle={{ gap: 8 }}>
          {FILTROS.map((f) => (
            <Pressable
              key={f.id}
              onPress={() => setFiltro(f.id)}
              accessibilityRole="button"
              accessibilityState={{ selected: filtro === f.id }}
              className="rounded-full px-4 py-2"
              style={filtro === f.id ? { backgroundColor: '#1951FC' } : { backgroundColor: 'rgba(255,255,255,.9)', borderWidth: 1, borderColor: '#FFFFFF' }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: filtro === f.id ? '#FFFFFF' : '#0B2CB1' }}>{f.texto}</Text>
            </Pressable>
          ))}
        </ScrollView>

        {error !== null && (
          <View className="bg-errorTint rounded-xl px-3 py-2 mt-3 flex-row items-center" style={{ gap: 8 }}>
            <Feather name="alert-circle" size={17} color={colors.error} />
            <Text className="text-error text-sm flex-1">{error}</Text>
          </View>
        )}
        {eventos === null && error === null && <ActivityIndicator color={colors.action} style={{ marginTop: 28 }} />}
        {eventos !== null && visibles.length === 0 && (
          <View className="bg-white/90 rounded-3xl border border-white p-5 mt-3.5 items-center">
            <Feather name="calendar" size={26} color={colors.action} />
            <Text className="text-ink text-[15px] font-sansBold mt-2">Aquí aparecerán tus fechas</Text>
            <Text className="text-inkMuted text-[12.5px] text-center mt-1">
              Visitas, inicio y fin de obra y cierre de ofertas salen solos. También puedes crear tus recordatorios con el botón «+».
            </Text>
          </View>
        )}

        {visibles.map(([dia, lista]) => (
          <View key={dia} className="mt-4">
            <Text className="text-ink text-[13px] font-sansBold mb-2">{encabezadoDia(dia)}</Text>
            <View style={{ gap: 8 }}>
              {lista.map((e) => {
                const est = ESTILO[e.tipo];
                const tocable = e.tipo !== 'mio' && e.obra_id !== null;
                return (
                  <Pressable
                    key={`${e.tipo}-${e.id}-${e.fecha}-${e.titulo}`}
                    onPress={() => abrir(e)}
                    onLongPress={e.tipo === 'mio' ? () => borrar(e) : undefined}
                    disabled={!tocable && e.tipo !== 'mio'}
                    accessibilityRole={tocable ? 'button' : undefined}
                    accessibilityLabel={`${e.titulo}${e.detalle ? `, ${e.detalle}` : ''}, ${e.hora ?? 'todo el día'}`}
                    className="bg-white/90 rounded-2xl border border-white p-3 flex-row items-center"
                    style={{ gap: 12 }}
                  >
                    <View style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: est.fondo, alignItems: 'center', justifyContent: 'center' }}>
                      <Feather name={est.icono} size={18} color={est.color} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-ink text-[14.5px] font-sansBold">{e.titulo}</Text>
                      {e.detalle !== null && e.detalle !== '' && (
                        <Text className="text-inkMuted text-[12.5px] mt-0.5" numberOfLines={1}>
                          {e.detalle}
                        </Text>
                      )}
                    </View>
                    <View className="items-end">
                      <Text style={{ fontSize: 12.5, fontWeight: '700', color: est.color }}>{e.hora ?? 'Todo el día'}</Text>
                      {e.tipo === 'mio' && (
                        <Pressable onPress={() => borrar(e)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Borrar ${e.titulo}`} className="mt-1">
                          <Feather name="trash-2" size={15} color={colors.inkMuted} />
                        </Pressable>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>

      <Pressable
        onPress={() => navigation.navigate('AgendaNuevo', { obraId: undefined })}
        accessibilityRole="button"
        accessibilityLabel="Nuevo recordatorio"
        style={{ position: 'absolute', right: 20, bottom: 26, width: 58, height: 58, borderRadius: 29, overflow: 'hidden', elevation: 6, shadowColor: '#1951FC', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } }}
      >
        <LinearGradient colors={['#6FB6FF', '#1951FC', '#0B2CB1']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="plus" size={28} color="#FFFFFF" />
        </LinearGradient>
      </Pressable>
    </View>
  );
}