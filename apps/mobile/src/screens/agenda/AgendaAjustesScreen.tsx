import { useCallback, useState } from 'react';
import { View, Text, ScrollView, Switch, Pressable, ActivityIndicator } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '../../design-system/tokens';
import { mensajeDeError } from '../../services/peticiones';
import { guardarPreferenciasAgenda, misPreferenciasAgenda, type PreferenciasAgenda } from '../../services/agenda';

type Clave = 'visitas' | 'obras' | 'plazos' | 'documentos' | 'mios';
const FILAS: { clave: Clave; titulo: string; sub: string }[] = [
  { clave: 'visitas', titulo: 'Visitas técnicas', sub: 'El día antes y una hora antes.' },
  { clave: 'obras', titulo: 'Inicio y fin de obra', sub: 'Tres días antes y el mismo día.' },
  { clave: 'plazos', titulo: 'Plazos de ofertas', sub: 'El día antes de que cierre una obra a la que has enviado oferta.' },
  { clave: 'documentos', titulo: 'Documentos que caducan', sub: 'Se ven en la Agenda. El aviso lo seguimos mandando como hasta ahora.' },
  { clave: 'mios', titulo: 'Mis recordatorios', sub: 'Los que creas tú.' },
];
const HORAS = [8, 9, 10, 12, 18];

/** Qué recordatorios quiere la persona y a qué hora le llegan los avisos del día. Se guarda al tocar. */
export default function AgendaAjustesScreen() {
  const [p, setP] = useState<PreferenciasAgenda | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      misPreferenciasAgenda()
        .then((d) => {
          setP(d);
          setError(null);
        })
        .catch((e) => setError(mensajeDeError(e)));
    }, []),
  );

  const cambiar = (cambio: Partial<PreferenciasAgenda>) => {
    if (p === null) return;
    const nuevo = { ...p, ...cambio };
    setP(nuevo);
    guardarPreferenciasAgenda(nuevo).catch((e) => {
      setP(p);
      setError(mensajeDeError(e));
    });
  };

  if (p === null) {
    return (
      <View className="flex-1 items-center justify-center bg-canvas px-6">
        {error !== null ? <Text className="text-ink text-sm text-center">{error}</Text> : <ActivityIndicator color={colors.action} />}
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-canvas" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      <View className="bg-white/90 rounded-3xl border border-white p-4">
        <Text className="text-ink text-[15px] font-sansBold">Qué quieres que te recordemos</Text>
        <Text className="text-inkMuted text-[12.5px] mt-0.5">Te avisamos con una notificación en la app. Sin correos.</Text>
        {FILAS.map((f) => (
          <View key={f.clave} className="flex-row items-center mt-3.5" style={{ gap: 12 }}>
            <View className="flex-1">
              <Text className="text-ink text-[14px] font-sansBold">{f.titulo}</Text>
              <Text className="text-inkMuted text-[12.5px] mt-0.5">{f.sub}</Text>
            </View>
            <Switch value={p[f.clave]} onValueChange={(v) => cambiar({ [f.clave]: v })} trackColor={{ true: colors.action }} accessibilityLabel={f.titulo} />
          </View>
        ))}
      </View>

      <View className="bg-white/90 rounded-3xl border border-white p-4 mt-3.5">
        <Text className="text-ink text-[14px] font-sansBold">Hora de los avisos</Text>
        <Text className="text-inkMuted text-[12.5px] mt-0.5">Los avisos del día llegan a esta hora.</Text>
        <View className="flex-row flex-wrap mt-3" style={{ gap: 8 }}>
          {HORAS.map((h) => (
            <Pressable
              key={h}
              onPress={() => cambiar({ hora_avisos: h })}
              accessibilityRole="button"
              accessibilityState={{ selected: p.hora_avisos === h }}
              className="rounded-full px-4 py-2"
              style={p.hora_avisos === h ? { backgroundColor: '#1951FC' } : { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E1E8F2' }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: p.hora_avisos === h ? '#FFFFFF' : '#0B1F35' }}>{String(h).padStart(2, '0')}:00</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View className="rounded-2xl mt-3.5 p-3.5" style={{ backgroundColor: '#EAF2FF', borderWidth: 1, borderColor: '#CFE0FF' }}>
        <Text className="text-[12.5px] leading-5" style={{ color: '#0B2CB1' }}>
          {p.avisos_activos
            ? 'Los avisos no llevan importes ni datos personales. Si desactivas las notificaciones del móvil, no llegarán.'
            : 'Los recordatorios automáticos todavía no están activados por Administración: por ahora solo ves tus fechas en la Agenda. Tus ajustes se guardan para cuando se activen.'}
        </Text>
      </View>

      {error !== null && (
        <View className="bg-errorTint rounded-xl px-3 py-2 mt-3 flex-row items-center" style={{ gap: 8 }}>
          <Feather name="alert-circle" size={17} color={colors.error} />
          <Text className="text-error text-sm flex-1">{error}</Text>
        </View>
      )}
    </ScrollView>
  );
}