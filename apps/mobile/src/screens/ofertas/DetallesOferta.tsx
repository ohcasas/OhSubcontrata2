import { useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../../design-system/tokens';
import { mensajeDeError } from '../../services/peticiones';
import { CONCEPTOS_INCLUIDOS, guardarDetallesOferta } from '../../services/ofertas';

/**
 * Detalles opcionales de la oferta de una subcontrata (plazo, qué incluye, forma de pago, garantía).
 * Solo informativos: ayudan a quien publica la obra a comparar. Nada de teléfonos ni correos.
 */
export default function DetallesOferta({ postulacionId, onGuardado }: { postulacionId: string; onGuardado?: () => void }) {
  const [abierto, setAbierto] = useState(false);
  const [plazo, setPlazo] = useState('');
  const [inicio, setInicio] = useState('');
  const [incluye, setIncluye] = useState<string[]>([]);
  const [noIncluye, setNoIncluye] = useState('');
  const [pago, setPago] = useState('');
  const [garantia, setGarantia] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const entero = (t: string): number | null => (t.trim() === '' ? null : Number.parseInt(t, 10));
  const fechaIso = (t: string): string | null => {
    const m = t.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    return m ? `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}` : null;
  };

  const guardar = async () => {
    setError(null);
    setOk(false);
    const p = entero(plazo);
    const g = entero(garantia);
    if ((p !== null && Number.isNaN(p)) || (g !== null && Number.isNaN(g))) {
      setError('El plazo y la garantía deben ser números.');
      return;
    }
    if (inicio.trim() !== '' && fechaIso(inicio) === null) {
      setError('Escribe la fecha de inicio así: 15/12/2026.');
      return;
    }
    setGuardando(true);
    try {
      await guardarDetallesOferta({ postulacionId, plazoDias: p, inicio: fechaIso(inicio), incluye, noIncluye, formaPago: pago, garantiaMeses: g });
      setOk(true);
      onGuardado?.();
    } catch (e) {
      setError(mensajeDeError(e));
    } finally {
      setGuardando(false);
    }
  };

  const campo = 'bg-white border border-border rounded-2xl px-3.5 py-2.5 mt-1 text-ink';

  if (!abierto) {
    return (
      <Pressable onPress={() => setAbierto(true)} className="flex-row items-center mt-3" style={{ gap: 6 }} accessibilityRole="button">
        <Feather name="plus-circle" size={16} color={colors.action} />
        <Text className="text-action text-sm font-sansSemiBold">Añadir plazo, qué incluye y forma de pago</Text>
      </Pressable>
    );
  }

  return (
    <View className="bg-white/90 rounded-3xl border border-white p-4 mt-3">
      <Text className="text-ink text-sm font-sansBold">Detalles de tu oferta (opcional)</Text>
      <Text className="text-inkMuted text-[12.5px] mt-0.5">Ayudan a comparar tu oferta con otras. No escribas teléfonos ni correos.</Text>

      <View className="flex-row mt-2" style={{ gap: 10 }}>
        <View className="flex-1">
          <Text className="text-ink text-[12.5px] font-sansSemiBold mt-1">Plazo (días)</Text>
          <TextInput value={plazo} onChangeText={setPlazo} keyboardType="number-pad" maxLength={4} className={campo} placeholder="12" placeholderTextColor={colors.inkSubtle} />
        </View>
        <View className="flex-1">
          <Text className="text-ink text-[12.5px] font-sansSemiBold mt-1">Inicio previsto</Text>
          <TextInput value={inicio} onChangeText={setInicio} maxLength={10} className={campo} placeholder="15/12/2026" placeholderTextColor={colors.inkSubtle} />
        </View>
      </View>

      <Text className="text-ink text-[12.5px] font-sansSemiBold mt-3">Qué incluye</Text>
      <View className="flex-row flex-wrap mt-1" style={{ gap: 8 }}>
        {CONCEPTOS_INCLUIDOS.map((c) => {
          const on = incluye.includes(c);
          return (
            <Pressable
              key={c}
              onPress={() => setIncluye((a) => (on ? a.filter((x) => x !== c) : [...a, c]))}
              className={`rounded-full px-3 py-1.5 border ${on ? 'bg-action border-action' : 'bg-white border-border'}`}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
            >
              <Text className={`text-[12.5px] font-sansSemiBold ${on ? 'text-white' : 'text-ink'}`}>{c}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text className="text-ink text-[12.5px] font-sansSemiBold mt-3">Qué no incluye</Text>
      <TextInput value={noIncluye} onChangeText={setNoIncluye} maxLength={200} className={campo} placeholder="Mueble de baño" placeholderTextColor={colors.inkSubtle} />
      <Text className="text-ink text-[12.5px] font-sansSemiBold mt-3">Forma de pago</Text>
      <TextInput value={pago} onChangeText={setPago} maxLength={200} className={campo} placeholder="50 % al empezar, 50 % al acabar" placeholderTextColor={colors.inkSubtle} />
      <Text className="text-ink text-[12.5px] font-sansSemiBold mt-3">Garantía (meses)</Text>
      <TextInput value={garantia} onChangeText={setGarantia} keyboardType="number-pad" maxLength={3} className={campo} placeholder="24" placeholderTextColor={colors.inkSubtle} />

      {error !== null && <Text className="text-error text-[12.5px] mt-2">{error}</Text>}
      {ok && <Text className="text-[12.5px] mt-2" style={{ color: colors.success }}>Detalles guardados.</Text>}

      <Pressable onPress={guardar} disabled={guardando} className="bg-action rounded-2xl py-3 items-center mt-3" accessibilityRole="button">
        <Text className="text-white text-sm font-sansBold">{guardando ? 'Guardando…' : 'Guardar detalles'}</Text>
      </Pressable>
    </View>
  );
}