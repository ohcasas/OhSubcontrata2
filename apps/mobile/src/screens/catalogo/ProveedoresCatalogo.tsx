import { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, ActivityIndicator, Image, Linking } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors } from '../../design-system/tokens';
import { mensajeDeError } from '../../services/peticiones';
import { abrirConversacion, enviarTexto } from '../../services/chat';
import { listarProveedores, proveedorCuentaChat, ETIQUETA_ACABADO, type LineaCesta, type ProveedorCatalogo } from '../../services/catalogo';
import { iconoCatalogo } from './iconosCatalogo';
import { useCesta } from './CestaContext';
import { normalizar } from './catalogoDatos';
import { AZUL_TEXTO, CabeceraMarca, FondoLuz, SOMBRA_AZUL, Vidrio } from './cristal';

const ETIQUETA_MODALIDAD = { mano_obra_materiales: 'con materiales', solo_mano_obra: 'sin materiales' } as const;

const abrirEnlace = (url: string) => {
  Linking.openURL(url).catch(() => undefined);
};
/** Solo se deja el número para marcar (se conserva el + inicial). */
const soloNumero = (t: string) => t.replace(/[^\d+]/g, '');

/** Texto del pedido SIN precios, para que el proveedor sepa qué necesita el cliente. */
function resumenPedido(cesta: LineaCesta[]): string {
  const lineas = cesta.map((l) => {
    const q = String(Math.round(l.cantidad * 100) / 100).replace('.', ',');
    const ac = l.acabado !== 'unico' ? `, acabado ${ETIQUETA_ACABADO[l.acabado].toLowerCase()}` : '';
    return `• ${l.nombre}: ${q} ${l.unidad} (${ETIQUETA_MODALIDAD[l.modalidad]}${ac})`;
  });
  return `Mi pedido:\n${lineas.join('\n')}`;
}

function Atras({ onPress, texto }: { onPress: () => void; texto: string }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={texto} className="flex-row items-center gap-1 px-4 pb-2">
      <Feather name="chevron-left" size={18} color={colors.action} />
      <Text className="text-action text-sm font-sansSemiBold">{texto}</Text>
    </Pressable>
  );
}

function Chip({ texto, activo, onPress }: { texto: string; activo: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
      className={`rounded-full px-4 py-2 border ${activo ? 'bg-action border-action' : 'bg-white border-border'}`}
    >
      <Text className={`text-[13px] font-sansSemiBold ${activo ? 'text-white' : 'text-ink'}`}>{texto}</Text>
    </Pressable>
  );
}

function Accion({ icono, texto, onPress, principal = false }: { icono: React.ComponentProps<typeof Feather>['name']; texto: string; onPress: () => void; principal?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={texto}
      className={`flex-row items-center gap-1.5 rounded-full px-3.5 ${principal ? 'bg-action' : 'bg-white'}`}
      style={{ height: 38 }}
    >
      <Feather name={icono} size={16} color={principal ? colors.white : AZUL_TEXTO} />
      <Text className={`text-[13px] font-sansBold ${principal ? 'text-white' : ''}`} style={principal ? undefined : { color: AZUL_TEXTO }}>
        {texto}
      </Text>
    </Pressable>
  );
}

function CajaError({ texto }: { texto: string }) {
  return (
    <View className="bg-errorTint rounded-lg px-3 py-2 mb-3 flex-row items-center gap-2">
      <Feather name="alert-circle" size={16} color={colors.error} />
      <Text className="text-error text-sm flex-1">{texto}</Text>
    </View>
  );
}

/**
 * Pestaña «Proveedores»: el cliente contacta DIRECTAMENTE con el proveedor, llamando, por correo o con un mensaje dentro
 * de la app. Administración decide quién aparece (solo con su consentimiento), si se enseñan sus datos de contacto y
 * si tiene cuenta en la app para recibir mensajes. Sin puntuaciones ni ránking: el orden lo fija Administración.
 */
export default function ProveedoresCatalogo({ abrirId, clave }: { abrirId?: string; clave?: number }) {
  const [lista, setLista] = useState<ProveedorCatalogo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<string | null>(null);
  const [vista, setVista] = useState<{ t: 'ficha' | 'escribir'; id: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    listarProveedores(null)
      .then((l) => vivo && setLista(l))
      .catch((e) => vivo && setError(mensajeDeError(e)))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, []);

  // Venir desde Inicio o Buscar con un proveedor ya elegido: se abre su ficha
  useEffect(() => {
    if (abrirId !== undefined && lista.some((p) => p.id === abrirId)) setVista({ t: 'ficha', id: abrirId });
  }, [abrirId, clave, lista]);

  const oficios = useMemo(() => {
    const m = new Map<string, string>();
    lista.forEach((p) => p.categoria !== null && m.set(p.categoria, p.categoria_nombre ?? p.categoria));
    return [...m.entries()];
  }, [lista]);
  const terminos = useMemo(() => normalizar(q).split(/\s+/).filter(Boolean), [q]);
  const visibles = useMemo(
    () =>
      lista.filter((p) => {
        if (filtro !== null && p.categoria !== filtro) return false;
        const texto = normalizar([p.nombre, p.descripcion, p.zona, p.categoria_nombre].join(' '));
        return terminos.every((t) => texto.includes(t));
      }),
    [lista, filtro, terminos],
  );

  const abierto = vista !== null ? lista.find((p) => p.id === vista.id) ?? null : null;
  if (vista !== null && abierto !== null) {
    if (vista.t === 'escribir') return <Escribir proveedor={abierto} onVolver={() => setVista({ t: 'ficha', id: abierto.id })} />;
    return <Ficha proveedor={abierto} onVolver={() => setVista(null)} onEscribir={() => setVista({ t: 'escribir', id: abierto.id })} />;
  }

  return (
    <View className="flex-1 bg-canvas">
      <FondoLuz />
      <CabeceraMarca />
      <View className="mx-4 bg-white rounded-full flex-row items-center px-4 border border-white" style={SOMBRA_AZUL}>
        <Feather name="search" size={18} color={colors.inkMuted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Busca un proveedor u oficio…"
          placeholderTextColor={colors.inkSubtle}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Buscar proveedores"
          className="flex-1 text-ink text-[15px] py-3.5 px-3"
        />
        {q !== '' && (
          <Pressable onPress={() => setQ('')} accessibilityRole="button" accessibilityLabel="Borrar búsqueda" hitSlop={8}>
            <Feather name="x-circle" size={18} color={colors.inkMuted} />
          </Pressable>
        )}
      </View>

      {cargando ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.action} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          {error !== null && <CajaError texto={error} />}
          {oficios.length > 1 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-3" contentContainerStyle={{ gap: 8 }}>
              <Chip texto="Todos" activo={filtro === null} onPress={() => setFiltro(null)} />
              {oficios.map(([c, n]) => (
                <Chip key={c} texto={n} activo={filtro === c} onPress={() => setFiltro(filtro === c ? null : c)} />
              ))}
            </ScrollView>
          )}
          <Text className="text-inkMuted text-xs mb-3">
            {visibles.length} proveedor{visibles.length === 1 ? '' : 'es'}
          </Text>
          {visibles.length === 0 && error === null ? (
            <Text className="text-inkMuted text-sm leading-relaxed">
              {lista.length === 0 ? 'Todavía no hay proveedores publicados. Vuelve pronto.' : 'Ningún proveedor coincide. Prueba con otra palabra o quita el filtro.'}
            </Text>
          ) : (
            <View className="gap-3">
              {visibles.map((p) => (
                <Vidrio key={p.id} onPress={() => setVista({ t: 'ficha', id: p.id })} accessibilityRole="button" accessibilityLabel={p.nombre} className="p-3.5">
                  <View className="flex-row items-center">
                    <Image source={iconoCatalogo(null, p.categoria)} style={{ width: 52, height: 52 }} resizeMode="contain" />
                    <View className="flex-1 px-3">
                      <Text className="text-ink text-[16px] font-sansBold">{p.nombre}</Text>
                      <View className="flex-row items-center gap-1 mt-0.5">
                        <Feather name="map-pin" size={12} color="#2B4260" />
                        <Text className="text-ink opacity-75 text-xs" numberOfLines={1}>
                          {[p.categoria_nombre, p.zona].filter((x) => x !== null && x !== '').join(' · ') || 'Profesional'}
                        </Text>
                      </View>
                    </View>
                  </View>
                  {p.descripcion !== null && p.descripcion !== '' && (
                    <Text className="text-ink opacity-80 text-[13px] mt-2.5 leading-snug" numberOfLines={2}>
                      {p.descripcion}
                    </Text>
                  )}
                  <View className="flex-row flex-wrap gap-2 mt-3">
                    {p.telefono !== null && <Accion icono="phone" texto="Llamar" principal onPress={() => abrirEnlace(`tel:${soloNumero(p.telefono ?? '')}`)} />}
                    {p.chat && <Accion icono="message-circle" texto="Mensaje" principal={p.telefono === null} onPress={() => setVista({ t: 'escribir', id: p.id })} />}
                    {p.email !== null && <Accion icono="mail" texto="Correo" onPress={() => abrirEnlace(`mailto:${p.email}`)} />}
                    {p.telefono === null && !p.chat && p.email === null && (
                      <Text className="text-ink opacity-75 text-xs">Abre su ficha para ver cómo contactar.</Text>
                    )}
                  </View>
                </Vidrio>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
function Ficha({ proveedor: p, onVolver, onEscribir }: { proveedor: ProveedorCatalogo; onVolver: () => void; onEscribir: () => void }) {
  const hayContacto = p.telefono !== null || p.email !== null || p.web !== null;
  const Fila = ({ icono, texto, onPress }: { icono: React.ComponentProps<typeof Feather>['name']; texto: string; onPress: () => void }) => (
    <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={texto} className="flex-row items-center py-3 border-t border-white/70">
      <Feather name={icono} size={20} color={AZUL_TEXTO} />
      <Text className="text-ink text-[14px] font-sansSemiBold flex-1 ml-3" numberOfLines={1}>
        {texto}
      </Text>
      <Feather name="chevron-right" size={18} color="#2B4260" />
    </Pressable>
  );

  return (
    <View className="flex-1 bg-canvas">
      <FondoLuz />
      <View style={{ paddingTop: 56 }}>
        <Atras onPress={onVolver} texto="Proveedores" />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
        <View className="flex-row items-center">
          <Image source={iconoCatalogo(null, p.categoria)} style={{ width: 84, height: 84 }} resizeMode="contain" />
          <View className="flex-1 pl-3">
            <Text className="text-ink text-[22px] font-sansBold">{p.nombre}</Text>
            <Text className="text-inkMuted text-[13px] mt-0.5">{[p.categoria_nombre, p.zona].filter((x) => x !== null && x !== '').join(' · ')}</Text>
          </View>
        </View>
        {p.descripcion !== null && p.descripcion !== '' && <Text className="text-ink text-[14px] leading-relaxed mt-3.5">{p.descripcion}</Text>}

        {hayContacto && (
          <Vidrio className="mt-4 px-4 pt-2.5 pb-1">
            <Text className="text-[13px] font-sansBold pb-1" style={{ color: '#2B4260' }}>
              Contacto directo
            </Text>
            {p.telefono !== null && <Fila icono="phone" texto={p.telefono} onPress={() => abrirEnlace(`tel:${soloNumero(p.telefono ?? '')}`)} />}
            {p.email !== null && <Fila icono="mail" texto={p.email} onPress={() => abrirEnlace(`mailto:${p.email}`)} />}
            {p.web !== null && <Fila icono="globe" texto={p.web} onPress={() => abrirEnlace(p.web ?? '')} />}
          </Vidrio>
        )}
        <Text className="text-inkMuted text-[12.5px] mt-3 leading-snug">
          {hayContacto
            ? 'Los datos de contacto se muestran porque el proveedor ha dado su consentimiento.'
            : p.chat
              ? 'Este proveedor recibe mensajes dentro de la app.'
              : 'Este proveedor todavía no tiene datos de contacto publicados.'}
        </Text>
      </ScrollView>
      {(p.telefono !== null || p.chat) && (
        <View className="px-4 pt-3 pb-4 bg-white/85 border-t border-white flex-row gap-2.5">
          {p.telefono !== null && (
            <Pressable
              onPress={() => abrirEnlace(`tel:${soloNumero(p.telefono ?? '')}`)}
              accessibilityRole="button"
              accessibilityLabel="Llamar"
              className={`flex-row items-center justify-center gap-2 rounded-full ${p.chat ? 'bg-white border border-border' : 'bg-action'}`}
              style={{ flex: 1, height: 52 }}
            >
              <Feather name="phone" size={18} color={p.chat ? AZUL_TEXTO : colors.white} />
              <Text className={`text-[15px] font-sansBold ${p.chat ? '' : 'text-white'}`} style={p.chat ? { color: AZUL_TEXTO } : undefined}>
                Llamar
              </Text>
            </Pressable>
          )}
          {p.chat && (
            <Pressable
              onPress={onEscribir}
              accessibilityRole="button"
              accessibilityLabel="Escribirle"
              className="flex-row items-center justify-center gap-2 rounded-full bg-action"
              style={{ flex: 1.4, height: 52, ...SOMBRA_AZUL }}
            >
              <Feather name="message-circle" size={18} color={colors.white} />
              <Text className="text-white text-[15px] font-sansBold">Escribirle</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
function Casilla({ marcada, onCambiar, texto }: { marcada: boolean; onCambiar: (v: boolean) => void; texto: string }) {
  return (
    <Pressable onPress={() => onCambiar(!marcada)} accessibilityRole="checkbox" accessibilityState={{ checked: marcada }} className="flex-row items-start gap-3 mt-3.5">
      <View
        className={`items-center justify-center rounded-lg ${marcada ? 'bg-action' : 'bg-white border border-border'}`}
        style={{ width: 24, height: 24, marginTop: 1 }}
      >
        {marcada && <Feather name="check" size={16} color={colors.white} />}
      </View>
      <Text className="text-ink text-[13px] flex-1 leading-snug">{texto}</Text>
    </Pressable>
  );
}

/**
 * Mensaje dentro de la app: abre el chat privado con la cuenta del proveedor y envía el texto. Solo el proveedor y el
 * cliente lo ven. Se pide aceptar que el proveedor vea el nombre y el mensaje; los precios nunca se incluyen.
 */
function Escribir({ proveedor: p, onVolver }: { proveedor: ProveedorCatalogo; onVolver: () => void }) {
  const navigation = useNavigation<any>();
  const { cesta } = useCesta();
  const [mensaje, setMensaje] = useState('');
  const [conPedido, setConPedido] = useState(cesta.length > 0);
  const [acepta, setAcepta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const valido = mensaje.trim().length >= 5 && acepta && !/\d{13,19}/.test(mensaje);

  const enviar = async () => {
    setEnviando(true);
    setError(null);
    try {
      const texto = conPedido && cesta.length > 0 ? `${mensaje.trim()}\n\n${resumenPedido(cesta)}` : mensaje.trim();
      const usuario = await proveedorCuentaChat(p.id);
      const conversacion = await abrirConversacion(usuario);
      await enviarTexto(conversacion, texto);
      setMensaje('');
      setAcepta(false);
      onVolver();
      navigation.navigate('Chat', { conversacionId: conversacion, nombre: p.nombre, tipo: 'privado', otroId: usuario });
    } catch (e) {
      setError(mensajeDeError(e));
    }
    setEnviando(false);
  };

  return (
    <View className="flex-1 bg-canvas">
      <FondoLuz />
      <View style={{ paddingTop: 56 }}>
        <Atras onPress={onVolver} texto="Atrás" />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
        <Text className="text-ink text-[22px] font-sansBold mb-3.5">Escribir a {p.nombre}</Text>
        {error !== null && <CajaError texto={error} />}
        <Vidrio className="p-3 flex-row items-center">
          <Image source={iconoCatalogo(null, p.categoria)} style={{ width: 44, height: 44 }} resizeMode="contain" />
          <View className="flex-1 pl-3">
            <Text className="text-ink text-[14px] font-sansBold">{p.nombre}</Text>
            <Text className="text-ink opacity-75 text-xs">{[p.categoria_nombre, p.zona].filter((x) => x !== null && x !== '').join(' · ')}</Text>
          </View>
        </Vidrio>
        <Text className="text-ink text-sm font-sansBold mt-4 mb-2">Tu mensaje</Text>
        <TextInput
          value={mensaje}
          onChangeText={setMensaje}
          placeholder="Hola, necesito un presupuesto para…"
          placeholderTextColor={colors.inkSubtle}
          multiline
          maxLength={800}
          accessibilityLabel="Tu mensaje"
          className="bg-white border border-border rounded-2xl text-ink text-[15px] px-3.5 py-3"
          style={{ minHeight: 130, textAlignVertical: 'top' }}
        />
        {cesta.length > 0 && <Casilla marcada={conPedido} onCambiar={setConPedido} texto={`Incluir mi pedido (${cesta.length} partida${cesta.length === 1 ? '' : 's'}, sin precios) para que vea lo que necesito.`} />}
        <Casilla marcada={acepta} onCambiar={setAcepta} texto="Acepto que este proveedor vea mi nombre y mi mensaje para poder responderme." />
        <Text className="text-inkMuted text-[12.5px] mt-3 leading-snug">La conversación queda en tus Mensajes. No escribas números de tarjeta ni de cuenta.</Text>
      </ScrollView>
      <View className="px-4 pt-3 pb-4 bg-white/85 border-t border-white">
        <Pressable
          onPress={enviar}
          disabled={!valido || enviando}
          accessibilityRole="button"
          className={`rounded-full items-center justify-center ${valido && !enviando ? 'bg-action' : 'bg-border'}`}
          style={{ height: 52, ...(valido ? SOMBRA_AZUL : {}) }}
        >
          {enviando ? <ActivityIndicator color={colors.white} /> : <Text className="text-white text-[15px] font-sansBold">Enviar a {p.nombre}</Text>}
        </Pressable>
      </View>
    </View>
  );
}