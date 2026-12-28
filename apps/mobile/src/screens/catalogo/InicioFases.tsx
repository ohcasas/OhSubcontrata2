import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator, Image, RefreshControl, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { colors } from '../../design-system/tokens';
import { mensajeDeError, misPeticiones, type Peticion } from '../../services/peticiones';
import { supabase } from '../../services/supabase';
import Entrada from '../../components/Entrada';
import { BarraProgreso, PASOS_OBRA, pasoDeEstado } from '../../components/SeguimientoObra';
import { listarCategorias, listarCategoriasInicio, type CategoriaCatalogo, type CategoriaInicio } from '../../services/catalogo';
import { iconoCatalogo } from './iconosCatalogo';
import { AZUL_TEXTO, CabeceraMarca, FondoLuz, Vidrio } from './cristal';

const SOMBRA = {
  shadowColor: '#0B1F35',
  shadowOffset: { width: 0, height: 3 },
  shadowOpacity: 0.08,
  shadowRadius: 14,
  elevation: 3,
};

type Grupo = { nombre: string; numero: number | null; categorias: CategoriaInicio[] };

/** Agrupa por fase de obra, en el orden de construcción de una casa. Solo las fases «numeradas» llevan número (1, 2, 3…). */
function agrupar(lista: CategoriaInicio[]): Grupo[] {
  const por = new Map<string, CategoriaInicio[]>();
  for (const c of [...lista].sort((a, b) => a.grupo_orden - b.grupo_orden || a.orden - b.orden)) {
    por.set(c.grupo, [...(por.get(c.grupo) ?? []), c]);
  }
  let n = 0;
  return [...por.entries()].map(([nombre, categorias]) => ({ nombre, numero: categorias[0].grupo_numerado ? ++n : null, categorias }));
}

/** Si la función nueva todavía no está en Supabase, se enseñan las categorías activas de siempre en un solo bloque. */
async function cargarInicio(): Promise<CategoriaInicio[]> {
  try {
    const l = await listarCategoriasInicio();
    if (l.length > 0) return l;
  } catch {
    // sigue con la lista antigua
  }
  const viejas = await listarCategorias();
  return viejas
    .filter((c) => !c.es_formulario)
    .map((c) => ({ ...c, grupo: 'Categorías', grupo_orden: 1, grupo_numerado: false, activa: true, n_partidas: 0 }));
}

/**
 * Inicio del particular: todas las categorías a la vista, de arriba abajo y por fases de obra (de empezar a vivir en la casa).
 * Al pulsar una se abre su pantalla con sus partidas; el pedido y sus complementos se ven en otra pantalla.
 */
export default function InicioFases({
  enCesta,
  onBuscar,
  onCategoria,
}: {
  enCesta: number;
  onBuscar: () => void;
  onCategoria: (c: CategoriaCatalogo) => void;
}) {
  const { width } = useWindowDimensions();
  const [lista, setLista] = useState<CategoriaInicio[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actualizando, setActualizando] = useState(false);
  const navigation = useNavigation<any>();
  const [nombre, setNombre] = useState<string | null>(null);
  const [obra, setObra] = useState<Peticion | null>(null);

  // Saludo y obra en curso: si algo falla, el inicio se ve igual sin ellos
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const { data: u } = await supabase.auth.getUser();
        if (u.user === null) return;
        const { data } = await supabase.from('profiles').select('nombre_completo').eq('id', u.user.id).maybeSingle();
        const n = (data as { nombre_completo: string | null } | null)?.nombre_completo?.trim().split(/\s+/)[0] ?? null;
        if (vivo && n) setNombre(n);
      } catch {
        // sin nombre
      }
    })();
    return () => {
      vivo = false;
    };
  }, []);
  useFocusEffect(
    useCallback(() => {
      let vivo = true;
      misPeticiones()
        .then((l) => {
          if (!vivo) return;
          const viva = l.find((p) => pasoDeEstado(p.estado) !== null && p.estado !== 'cerrada');
          setObra(viva ?? null);
        })
        .catch(() => undefined);
      return () => {
        vivo = false;
      };
    }, []),
  );
  const hora = new Date().getHours();
  const saludo = hora < 6 ? 'Buenas noches' : hora < 14 ? 'Buenos días' : hora < 21 ? 'Buenas tardes' : 'Buenas noches';

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setLista(await cargarInicio());
    } catch (e) {
      setError(mensajeDeError(e));
    }
  }, []);
  useEffect(() => {
    cargar();
  }, [cargar]);

  const grupos = useMemo(() => agrupar(lista ?? []), [lista]);
  const ancho = Math.floor((width - 32 - 20) / 3);

  return (
    <View className="flex-1 bg-canvas">
      <FondoLuz />
      <CabeceraMarca />
      {lista === null && error === null ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.action} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 32 }}
          refreshControl={
            <RefreshControl
              refreshing={actualizando}
              onRefresh={async () => {
                setActualizando(true);
                await cargar();
                setActualizando(false);
              }}
              tintColor={colors.action}
            />
          }
        >
          <Entrada>
            <Text className="text-ink text-[14px] mx-4">{nombre !== null ? `${saludo}, ${nombre}` : saludo}</Text>
            <Text className="text-ink text-[26px] font-sansBold mx-4" style={{ lineHeight: 31 }}>
              ¿Qué necesitas?
            </Text>
          </Entrada>

          {obra !== null && (
            <Entrada orden={1}>
              <Vidrio
                onPress={() => navigation.navigate('Peticiones')}
                accessibilityRole="button"
                accessibilityLabel={`Tu obra en curso: ${obra.titulo}. Ver seguimiento`}
                className="mx-4 mt-4 p-4"
                style={{ borderRadius: 28 }}
              >
                <View className="flex-row justify-between items-center">
                  <Text className="text-[13px] font-sansBold" style={{ color: AZUL_TEXTO }}>Tu obra en curso</Text>
                  <Text className="text-ink text-[13px] font-sansSemiBold">Ver seguimiento ›</Text>
                </View>
                <Text className="text-ink text-[18px] font-sansBold mt-1" numberOfLines={1}>{obra.titulo}</Text>
                <Text className="text-ink text-[13.5px] mt-0.5">{PASOS_OBRA[pasoDeEstado(obra.estado) ?? 1].titulo}</Text>
                <View className="mt-3">
                  <BarraProgreso paso={pasoDeEstado(obra.estado) ?? 1} claro />
                </View>
                <Text className="text-ink text-[12px] mt-1.5">Paso {(pasoDeEstado(obra.estado) ?? 1) + 1} de {PASOS_OBRA.length}</Text>
              </Vidrio>
            </Entrada>
          )}

          <Pressable
            onPress={onBuscar}
            accessibilityRole="search"
            accessibilityLabel="Buscar en el catálogo"
            className="mx-4 mt-4 bg-white rounded-full flex-row items-center px-4 py-3.5 border border-border"
            style={SOMBRA}
          >
            <Feather name="search" size={18} color={colors.inkMuted} />
            <Text className="text-inkMuted text-[15px] ml-3 flex-1" numberOfLines={1}>
              Busca una partida o un servicio…
            </Text>
          </Pressable>

          {error !== null && (
            <View className="bg-errorTint rounded-lg px-3 py-2 mx-4 mt-4 flex-row items-center gap-2">
              <Feather name="alert-circle" size={16} color={colors.error} />
              <Text className="text-error text-sm flex-1">{error}</Text>
            </View>
          )}

          {grupos.map((g, gi) => (
            <Entrada key={g.nombre} orden={Math.min(gi + 2, 6)} style={{ marginTop: 24, paddingHorizontal: 16 }}>
              <View>
              <View className="flex-row items-center mb-3">
                {g.numero !== null && (
                  <View className="bg-action rounded-full items-center justify-center mr-2.5" style={{ width: 24, height: 24 }}>
                    <Text className="text-white text-[13px] font-sansBold">{g.numero}</Text>
                  </View>
                )}
                <Text className="text-ink text-[17px] font-sansBold">{g.nombre}</Text>
              </View>
              <View className="flex-row flex-wrap" style={{ gap: 10 }}>
                {g.categorias.map((c) => (
                  <Pressable
                    key={c.codigo}
                    onPress={() => onCategoria({ codigo: c.codigo, nombre: c.nombre, icono: c.icono, es_formulario: false, orden: c.orden })}
                    accessibilityRole="button"
                    accessibilityLabel={c.nombre}
                    className="bg-white rounded-3xl items-center px-1.5 pt-3 pb-2.5 border border-border"
                    style={[{ width: ancho }, SOMBRA]}
                  >
                    <Image source={iconoCatalogo(c.codigo, c.codigo)} style={{ width: 58, height: 58 }} resizeMode="contain" accessibilityElementsHidden importantForAccessibility="no" />
                    <Text className="text-ink text-[12px] font-sansSemiBold text-center mt-1.5" numberOfLines={3} style={{ lineHeight: 15, minHeight: 45 }}>
                      {c.nombre}
                    </Text>
                  </Pressable>
                ))}
              </View>
              </View>
            </Entrada>
          ))}
          {enCesta > 0 && <View style={{ height: 8 }} />}
        </ScrollView>
      )}
    </View>
  );
}
