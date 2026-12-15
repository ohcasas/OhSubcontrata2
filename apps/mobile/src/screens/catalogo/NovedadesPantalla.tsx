import { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, Modal, ScrollView, Image, RefreshControl, ActivityIndicator, useWindowDimensions, type NativeSyntheticEvent, type NativeScrollEvent } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../design-system/tokens';
import { cargarContenidos, compartirContenido, esCompartible, ETIQUETA_TIPO, esReciente, fechaLarga, PORTADA_TIPO, urlImagen, type Contenido, type TipoContenido } from '../../services/contenidos';

const FILTROS: { clave: TipoContenido | 'todo'; etiqueta: string }[] = [
  { clave: 'todo', etiqueta: 'Todo' },
  { clave: 'obra', etiqueta: 'Obras realizadas' },
  { clave: 'consejo', etiqueta: 'Consejos' },
  { clave: 'novedad', etiqueta: 'Novedades' },
];
const TARJETA = { backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 28, borderWidth: 1, borderColor: '#FFFFFF', overflow: 'hidden' as const, shadowColor: '#1951FC', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 22, elevation: 5 };

function Etiqueta({ texto, fondo, color }: { texto: string; fondo: string; color: string }) {
  return (
    <View style={{ backgroundColor: fondo, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 5 }}>
      <Text style={{ color, fontSize: 11.5 }} className="font-sansBold">
        {texto}
      </Text>
    </View>
  );
}

function Portada({ c, alto }: { c: Contenido; alto: number }) {
  const primera = c.imagenes[0];
  return (
    <View style={{ height: alto, backgroundColor: '#DCEEFF' }}>
      {primera ? (
        <Image source={{ uri: urlImagen(primera) }} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityIgnoresInvertColors />
      ) : (
        <LinearGradient colors={PORTADA_TIPO[c.tipo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} />
      )}
      <View style={{ position: 'absolute', left: 14, top: 14 }}>
        <Etiqueta texto={ETIQUETA_TIPO[c.tipo]} fondo="rgba(255,255,255,0.94)" color="#0B2CB1" />
      </View>
    </View>
  );
}

function Tarjeta({ c, grande, onAbrir }: { c: Contenido; grande: boolean; onAbrir: (c: Contenido) => void }) {
  return (
    <Pressable onPress={() => onAbrir(c)} accessibilityRole="button" accessibilityLabel={`${ETIQUETA_TIPO[c.tipo]}: ${c.titulo}. Leer`} style={TARJETA}>
      <Portada c={c} alto={grande ? 190 : 150} />
      <View style={{ padding: 18 }}>
        <View className="flex-row items-center flex-wrap gap-2">
          <Text style={{ color: '#2B4260', fontSize: 12.5 }} className="font-sansSemiBold">
            {fechaLarga(c.fecha)}
          </Text>
          {c.categoria ? <Etiqueta texto={c.categoria} fondo="#DCEEFF" color="#0B2CB1" /> : null}
          {esReciente(c.fecha) ? <Etiqueta texto="Nueva" fondo="#FF5A7A" color="#FFFFFF" /> : null}
        </View>
        <Text style={{ color: '#0B1F35', fontSize: 19, lineHeight: 24, marginTop: 9 }} className="font-sansBold">
          {c.titulo}
        </Text>
        {c.texto ? (
          <Text style={{ color: '#2B4260', fontSize: 14, lineHeight: 21, marginTop: 8 }} numberOfLines={3}>
            {c.texto}
          </Text>
        ) : null}
        <Text style={{ color: '#1951FC', fontSize: 14, marginTop: 12 }} className="font-sansBold">
          Leer
        </Text>
      </View>
    </Pressable>
  );
}

function Detalle({ c, onCerrar }: { c: Contenido; onCerrar: () => void }) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [pagina, setPagina] = useState(0);
  const [compartible, setCompartible] = useState(false);
  useEffect(() => {
    let vivo = true;
    esCompartible(c.id).then((v) => { if (vivo) setCompartible(v); });
    return () => { vivo = false; };
  }, [c.id]);
  return (
    <View style={{ flex: 1, backgroundColor: '#F2F7FF' }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}>
        <View style={{ height: 290, backgroundColor: '#DCEEFF' }}>
          {c.imagenes.length > 0 ? (
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e: NativeSyntheticEvent<NativeScrollEvent>) => setPagina(Math.round(e.nativeEvent.contentOffset.x / width))}
            >
              {c.imagenes.map((r) => (
                <Image key={r} source={{ uri: urlImagen(r) }} style={{ width, height: 290 }} resizeMode="cover" accessibilityIgnoresInvertColors />
              ))}
            </ScrollView>
          ) : (
            <LinearGradient colors={PORTADA_TIPO[c.tipo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }} />
          )}
          {c.imagenes.length > 1 && (
            <View style={{ position: 'absolute', right: 16, bottom: 40, backgroundColor: 'rgba(11,31,53,0.62)', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 12 }} className="font-sansBold">{`${pagina + 1} / ${c.imagenes.length}`}</Text>
            </View>
          )}
        </View>
        <View style={{ marginTop: -28, backgroundColor: '#F2F7FF', borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 26 }}>
          <View className="flex-row items-center flex-wrap gap-2">
            <Etiqueta texto={ETIQUETA_TIPO[c.tipo]} fondo="#1951FC" color="#FFFFFF" />
            <Text style={{ color: '#2B4260', fontSize: 12.5 }} className="font-sansSemiBold">
              {fechaLarga(c.fecha)}
            </Text>
            {c.categoria ? <Etiqueta texto={c.categoria} fondo="#DCEEFF" color="#0B2CB1" /> : null}
          </View>
          <Text accessibilityRole="header" style={{ color: '#0B1F35', fontSize: 25, lineHeight: 31, marginTop: 12 }} className="font-sansBold">
            {c.titulo}
          </Text>
          {c.texto ? (
            <Text style={{ color: '#0B1F35', fontSize: 16, lineHeight: 25, marginTop: 16 }} selectable>
              {c.texto}
            </Text>
          ) : null}
          <Text style={{ color: '#2B4260', fontSize: 13, marginTop: 24 }}>Publicado por 3B Conecta</Text>
          {compartible ? (
            <View style={{ marginTop: 20 }}>
              <Pressable
                onPress={() => { compartirContenido(c).catch(() => {}); }}
                accessibilityRole="button"
                accessibilityLabel="Compartir esta novedad"
                accessibilityHint="Abre las opciones para enviar el enlace. El enlace no lleva tu nombre ni tu cuenta."
                style={{ height: 48, borderRadius: 24, backgroundColor: '#1951FC', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              >
                <Feather name="share-2" size={18} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 16 }} className="font-sansBold">Compartir</Text>
              </Pressable>
              <Text style={{ color: '#2B4260', fontSize: 12.5, marginTop: 8, textAlign: 'center' }}>El enlace no lleva tu nombre, tu cuenta ni tu teléfono.</Text>
            </View>
          ) : null}
        </View>
      </ScrollView>
      <Pressable
        onPress={onCerrar}
        accessibilityRole="button"
        accessibilityLabel="Volver"
        style={{ position: 'absolute', left: 20, top: insets.top + 10, width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' }}
      >
        <Feather name="chevron-left" size={22} color={colors.ink} />
      </Pressable>
    </View>
  );
}

/** Pantalla aparte (a pantalla completa) con las obras realizadas, los consejos y las novedades de 3B Conecta. */
export default function NovedadesPantalla({ visible, onCerrar }: { visible: boolean; onCerrar: () => void }) {
  const insets = useSafeAreaInsets();
  const [filtro, setFiltro] = useState<TipoContenido | 'todo'>('todo');
  const [items, setItems] = useState<Contenido[] | null>(null);
  const [error, setError] = useState(false);
  const [refrescando, setRefrescando] = useState(false);
  const [abierto, setAbierto] = useState<Contenido | null>(null);

  const cargar = useCallback(async () => {
    setError(false);
    try {
      setItems(await cargarContenidos(null, 60));
    } catch {
      setError(true);
    }
  }, []);

  useEffect(() => {
    if (visible) cargar();
  }, [visible, cargar]);

  const visibles = (items ?? []).filter((c) => filtro === 'todo' || c.tipo === filtro);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={abierto ? () => setAbierto(null) : onCerrar}>
      {abierto ? (
        <Detalle c={abierto} onCerrar={() => setAbierto(null)} />
      ) : (
        <View style={{ flex: 1, backgroundColor: '#F2F7FF' }}>
          <LinearGradient pointerEvents="none" colors={['#CBE4FF', '#F2F7FF']} style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 320 }} />
          <View className="flex-row items-center" style={{ paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: 12, gap: 14 }}>
            <Pressable onPress={onCerrar} accessibilityRole="button" accessibilityLabel="Volver" style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.8)', alignItems: 'center', justifyContent: 'center' }}>
              <Feather name="chevron-left" size={22} color={colors.ink} />
            </Pressable>
            <View>
              <Text accessibilityRole="header" style={{ color: '#0B1F35', fontSize: 26 }} className="font-sansBold">
                Novedades
              </Text>
              <Text style={{ color: '#2B4260', fontSize: 13 }}>Obras, consejos y novedades de 3B Conecta</Text>
            </View>
          </View>
          <View style={{ height: 52 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, gap: 8, alignItems: 'center' }}>
              {FILTROS.map((f) => {
                const on = filtro === f.clave;
                return (
                  <Pressable
                    key={f.clave}
                    onPress={() => setFiltro(f.clave)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    style={{ height: 40, paddingHorizontal: 16, borderRadius: 20, justifyContent: 'center', backgroundColor: on ? '#1951FC' : '#FFFFFF', borderWidth: 1, borderColor: on ? '#1951FC' : '#D3DEEE' }}
                  >
                    <Text style={{ color: on ? '#FFFFFF' : '#0B2CB1', fontSize: 13 }} className="font-sansBold">
                      {f.etiqueta}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
          {items === null && !error ? (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator color={colors.action} />
            </View>
          ) : (
            <ScrollView
              contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 32, gap: 26 }}
              refreshControl={<RefreshControl refreshing={refrescando} onRefresh={async () => { setRefrescando(true); await cargar(); setRefrescando(false); }} tintColor={colors.action} />}
            >
              {error ? (
                <View style={{ alignItems: 'center', gap: 12, paddingTop: 40 }}>
                  <Text style={{ color: '#0B1F35', textAlign: 'center' }}>No se han podido cargar las novedades.</Text>
                  <Pressable onPress={cargar} accessibilityRole="button" style={{ height: 44, paddingHorizontal: 22, borderRadius: 22, backgroundColor: '#1951FC', justifyContent: 'center' }}>
                    <Text style={{ color: '#FFFFFF' }} className="font-sansBold">Reintentar</Text>
                  </Pressable>
                </View>
              ) : visibles.length === 0 ? (
                <Text style={{ color: '#2B4260', textAlign: 'center', paddingTop: 40 }}>Todavía no hay nada aquí. Vuelve pronto.</Text>
              ) : (
                visibles.map((c, i) => <Tarjeta key={c.id} c={c} grande={i === 0} onAbrir={setAbierto} />)
              )}
            </ScrollView>
          )}
        </View>
      )}
    </Modal>
  );
}