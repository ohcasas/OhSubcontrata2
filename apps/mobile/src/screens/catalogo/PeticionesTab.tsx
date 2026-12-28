import { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import MisPeticionesScreen from '../peticiones/MisPeticionesScreen';
import SolicitudesCatalogo, { hayRespuestasNuevas } from './SolicitudesCatalogo';
import ObrasPorValorar from '../resenas/ObrasPorValorar';
import { FondoLuz } from './cristal';

type Parte = 'pedidos' | 'obras';

/**
 * Pestaña «Peticiones» con el catálogo encendido: arriba un selector entre los pedidos del catálogo
 * (estado, precio final y mensaje de Administración) y las peticiones de obra de siempre.
 * Con el catálogo apagado se sigue usando MisPeticionesScreen tal cual.
 */
export default function PeticionesTab() {
  const [parte, setParte] = useState<Parte>('pedidos');
  const [nuevas, setNuevas] = useState(false);

  const comprobar = useCallback(() => {
    hayRespuestasNuevas().then(setNuevas);
  }, []);
  useFocusEffect(comprobar);
  useEffect(comprobar, [comprobar, parte]);

  const opcion = (id: Parte, texto: string, punto: boolean) => {
    const activa = parte === id;
    return (
      <Pressable
        key={id}
        onPress={() => setParte(id)}
        accessibilityRole="tab"
        accessibilityState={{ selected: activa }}
        className="flex-1 items-center justify-center flex-row gap-1.5 rounded-full py-2"
        style={{ backgroundColor: activa ? '#1951FC' : 'transparent' }}
      >
        <Text className="text-sm font-sansBold" style={{ color: activa ? '#FFFFFF' : '#2B4260' }}>
          {texto}
        </Text>
        {punto && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#E5322D' }} />}
      </Pressable>
    );
  };

  return (
    <View className="flex-1 bg-canvas">
      <FondoLuz />
      <SafeAreaView edges={['top']}>
        <View className="flex-row mx-4 my-2 p-1 rounded-full" style={{ backgroundColor: '#DCEEFF' }}>
          {opcion('pedidos', 'Mis pedidos', nuevas)}
          {opcion('obras', 'Mis peticiones', false)}
        </View>
      </SafeAreaView>
      {parte === 'obras' && <ObrasPorValorar />}
      <View className="flex-1">{parte === 'pedidos' ? <SolicitudesCatalogo onCambio={comprobar} /> : <MisPeticionesScreen incrustada />}</View>
    </View>
  );
}