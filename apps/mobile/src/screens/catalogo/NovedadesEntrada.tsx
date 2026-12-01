import { useEffect, useState } from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { cargarContenidos, esReciente, PORTADA_TIPO, urlImagen, type Contenido } from '../../services/contenidos';
import NovedadesPantalla from './NovedadesPantalla';

/** Tarjeta de entrada a la pantalla de Novedades (Inicio y Tablón). Sin contenidos, o si algo falla, no se ve nada. */
export default function NovedadesEntrada({ margen = 16, arriba = 24 }: { margen?: number; arriba?: number }) {
  const [items, setItems] = useState<Contenido[]>([]);
  const [abierta, setAbierta] = useState(false);

  useEffect(() => {
    let vivo = true;
    cargarContenidos(null, 10)
      .then((c) => vivo && setItems(c))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  const ultimo = items[0];
  if (!ultimo) return <NovedadesPantalla visible={abierta} onCerrar={() => setAbierta(false)} />;
  const nuevas = items.filter((c) => esReciente(c.fecha)).length;
  const img = ultimo.imagenes[0];

  return (
    <View style={{ marginHorizontal: margen, marginTop: arriba }}>
      <Pressable
        onPress={() => setAbierta(true)}
        accessibilityRole="button"
        accessibilityLabel={`Novedades de 3B Conecta. ${ultimo.titulo}. Abrir`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 28, backgroundColor: 'rgba(255,255,255,0.9)', borderWidth: 1, borderColor: '#FFFFFF', shadowColor: '#1951FC', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 22, elevation: 5 }}
      >
        <View style={{ width: 72, height: 72, borderRadius: 20, overflow: 'hidden' }}>
          {img ? (
            <Image source={{ uri: urlImagen(img) }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors />
          ) : (
            <LinearGradient colors={PORTADA_TIPO[ultimo.tipo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <View className="flex-row items-center" style={{ gap: 8 }}>
            <Text style={{ color: '#1951FC', fontSize: 12.5 }} className="font-sansBold">
              Novedades de 3B Conecta
            </Text>
            {nuevas > 0 && (
              <View style={{ backgroundColor: '#FF5A7A', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 }}>
                <Text style={{ color: '#FFFFFF', fontSize: 11 }} className="font-sansBold">{nuevas === 1 ? '1 nueva' : `${nuevas} nuevas`}</Text>
              </View>
            )}
          </View>
          <Text numberOfLines={2} style={{ color: '#0B1F35', fontSize: 15, lineHeight: 20, marginTop: 5 }} className="font-sansBold">
            {ultimo.titulo}
          </Text>
        </View>
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#1951FC', alignItems: 'center', justifyContent: 'center' }}>
          <Feather name="chevron-right" size={18} color="#FFFFFF" />
        </View>
      </Pressable>
      <NovedadesPantalla visible={abierta} onCerrar={() => setAbierta(false)} />
    </View>
  );
}