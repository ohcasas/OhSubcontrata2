import { useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../services/supabase';
import { colors } from '../design-system/tokens';

const URL_SEGUIMIENTO = 'https://3bconecta.com/seguimiento.html';

/**
 * Botón «Compartir enlace de seguimiento» de una petición de particular.
 * Pide a la base de datos el código secreto de ESA petición (solo lo entrega a su dueño) y abre el menú de compartir
 * del móvil con el enlace. La web solo enseña en qué paso va la petición, nunca datos personales.
 */
export default function CompartirSeguimiento({ obraId }: { obraId: string }) {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function compartir() {
    if (cargando) return;
    setCargando(true);
    setError(null);
    try {
      const { data, error: err } = await supabase.rpc('app_mi_codigo_seguimiento', { p_obra_id: obraId });
      if (err || typeof data !== 'string' || !/^[0-9a-f]{32}$/.test(data)) {
        setError('No hemos podido crear el enlace. Inténtalo de nuevo en un momento.');
        return;
      }
      const enlace = `${URL_SEGUIMIENTO}?c=${data}`;
      await Share.share({
        message: `Puedes seguir en qué paso está mi petición en 3B Conecta: ${enlace}`,
      });
    } catch {
      setError('No hemos podido abrir el menú de compartir.');
    } finally {
      setCargando(false);   
    }
  }

  return (
    <View className="mt-2 pt-2 border-t border-border">
      <Pressable
        onPress={compartir}
        disabled={cargando}
        accessibilityRole="button"
        accessibilityLabel="Compartir enlace de seguimiento de esta petición"
        className="flex-row items-center gap-1.5 self-start py-1"
      >
        <Feather name="share-2" size={13} color={colors.action} />
        <Text className="text-action text-xs font-sansSemiBold">
          {cargando ? 'Preparando enlace…' : 'Compartir enlace de seguimiento'}
        </Text>
      </Pressable>
      {error !== null && <Text className="text-error text-xs mt-1">{error}</Text>}
    </View>
  );
}