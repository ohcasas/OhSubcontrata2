import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Modal, TextInput, ScrollView, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../design-system/tokens';
import Bibo, { type ExpresionBibo } from '../../components/Bibo';
import { asistenteActivo, preguntarAsistente, type MensajeAsistente } from '../../services/asistente';
import { abrirChatAdministracion } from '../../services/chat';
const AZUL_TEXTO = '#0B2CB1';

const SUGERENCIAS = ['¿Cómo hago un pedido?', '¿Qué significa «En revisión»?', '¿Cómo contacto con un proveedor?', '¿Para qué sirven las fotos?'];
const MAX = 500;

/** Botón «?» de la cabecera. Solo aparece si Administración ha encendido el asistente. */
export function BotonAyuda() {
  const [activo, setActivo] = useState(false);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    let vivo = true;
    asistenteActivo().then((a) => vivo && setActivo(a));
    return () => {
      vivo = false;
    };
  }, []);
  if (!activo) return null;
  return (
    <>
      <Pressable
        onPress={() => setAbierto(true)}
        accessibilityRole="button"
        accessibilityLabel="Ayuda: preguntar a Bibo"
        className="bg-surface border border-border rounded-full items-center justify-center"
        style={{ width: 40, height: 40 }}
      >
        <Bibo expresion="hola" size={30} />
      </Pressable>
      <Asistente visible={abierto} onCerrar={() => setAbierto(false)} />
    </>
  );
}

/** La cara de Bibo según lo que dice: aviso de datos, «no lo sé» o respuesta normal. */
function expresionDe(texto: string): ExpresionBibo {
  if (texto.includes('dato personal')) return 'atento';
  if (texto.startsWith('Eso no lo sé') || texto.includes('no lo sé con seguridad')) return 'nose';
  return 'contento';
}

function Asistente({ visible, onCerrar }: { visible: boolean; onCerrar: () => void }) {
  const insets = useSafeAreaInsets();
  const [mensajes, setMensajes] = useState<MensajeAsistente[]>([]);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroll = useRef<ScrollView>(null);
  const navigation = useNavigation<any>();
  const [abriendo, setAbriendo] = useState(false);

  const irAAdministracion = async () => {
    setAbriendo(true);
    try {
      const conversacionId = await abrirChatAdministracion();
      onCerrar();
      navigation.navigate('Chat', { conversacionId, nombre: 'Administración', tipo: 'soporte', otroId: null });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido abrir el chat con Administración.');
    }
    setAbriendo(false);
  };
  const ultima = mensajes[mensajes.length - 1];
  const sugiereAdmin = error !== null || (ultima?.rol === 'asistente' && ultima.texto.includes('Administración'));
  const expresionError: ExpresionBibo = error !== null && error.includes('dato personal') ? 'atento' : 'nose';

  const enviar = async (t: string) => {
    const limpio = t.trim();
    if (limpio === '' || enviando) return;
    const nuevos: MensajeAsistente[] = [...mensajes, { rol: 'usuario', texto: limpio.slice(0, MAX) }];
    setMensajes(nuevos);
    setTexto('');
    setError(null);
    setEnviando(true);
    try {
      const r = await preguntarAsistente(nuevos);
      setMensajes([...nuevos, { rol: 'asistente', texto: r }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No he podido responder.');
    }
    setEnviando(false);
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar} transparent={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-canvas">
        <View className="flex-row items-center justify-between px-4 pb-3" style={{ paddingTop: insets.top + 12 }}>
          <View className="flex-row items-center gap-2.5">
            <Bibo expresion="hola" size={40} />
            <View>
              <Text className="text-ink text-lg font-sansBold">Ayuda</Text>
              <Text className="text-xs" style={{ color: '#2B4260' }}>
                Asistente automático de 3B Conecta
              </Text>
            </View>
          </View>
          <Pressable onPress={onCerrar} accessibilityRole="button" accessibilityLabel="Cerrar la ayuda" hitSlop={10} className="bg-surface border border-border rounded-full items-center justify-center" style={{ width: 40, height: 40 }}>
            <Feather name="x" size={18} color={colors.ink} />
          </Pressable>
        </View>

        <ScrollView ref={scroll} onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })} contentContainerStyle={{ padding: 16, gap: 10 }} keyboardShouldPersistTaps="handled">
          <View className="rounded-2xl p-3" style={{ backgroundColor: '#DCEEFF' }}>
            <Text className="text-[13px]" style={{ color: '#0B1F35' }}>
              Te explico cómo funciona la app. Soy un asistente automático: no veo tu cuenta, no doy presupuestos ni consejos legales y puedo equivocarme. No escribas aquí DNI, tarjetas ni cuentas bancarias. Para algo de tu pedido, escribe a Administración desde Mensajes.
            </Text>
          </View>

          {mensajes.length === 0 && (
            <View className="items-center mt-2">
              <Bibo expresion="hola" size={132} descripcion="Bibo, el asistente de 3B Conecta" />
              <View className="bg-white rounded-2xl px-4 py-3 mt-2" style={{ borderWidth: 1, borderColor: '#E1E8F2', maxWidth: 280 }}>
                <Text className="text-[15px] font-sansSemiBold text-center" style={{ color: '#0B1F35', lineHeight: 21 }}>
                  ¡Hola! Soy Bibo. Te explico cómo funciona la app.
                </Text>
              </View>
            </View>
          )}
          {mensajes.length === 0 && (
            <View className="gap-2 mt-3">
              {SUGERENCIAS.map((s) => (
                <Pressable key={s} onPress={() => enviar(s)} accessibilityRole="button" className="bg-white rounded-full px-4 py-3 border border-border">
                  <Text className="text-[14px] font-sansSemiBold" style={{ color: AZUL_TEXTO }}>
                    {s}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          {mensajes.map((m, i) => (
            <View key={i} className={m.rol === 'usuario' ? 'items-end' : 'flex-row items-end gap-2'}>
              {m.rol === 'asistente' && <Bibo expresion={expresionDe(m.texto)} size={36} />}
              <View
                style={{
                  maxWidth: '86%',
                  borderRadius: 18,
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  backgroundColor: m.rol === 'usuario' ? '#1951FC' : '#FFFFFF',
                  borderWidth: m.rol === 'usuario' ? 0 : 1,
                  borderColor: '#E1E8F2',
                }}
              >
                <Text className="text-[14.5px]" style={{ color: m.rol === 'usuario' ? '#FFFFFF' : '#0B1F35', lineHeight: 20 }} selectable>
                  {m.texto}
                </Text>
              </View>
            </View>
          ))}
          {enviando && (
            <View className="flex-row items-end gap-2">
              <Bibo expresion="piensa" size={36} />
              <View className="bg-white rounded-2xl px-4 py-3 border border-border">
                <ActivityIndicator color={colors.action} />
              </View>
            </View>
          )}
          {error !== null && (
            <View className="flex-row items-end gap-2">
              <Bibo expresion={expresionError} size={36} />
              <View className="bg-white rounded-2xl px-4 py-3 flex-1" style={{ borderWidth: 1, borderColor: '#E1E8F2' }}>
                <Text accessibilityRole="alert" className="text-[14px]" style={{ color: '#0B1F35', lineHeight: 20 }}>
                  {error}
                </Text>
              </View>
            </View>
          )}
          {sugiereAdmin && !enviando && (
            <Pressable
              onPress={irAAdministracion}
              disabled={abriendo}
              accessibilityRole="button"
              accessibilityLabel="Escribir a Administración"
              className="rounded-full items-center justify-center mt-1"
              style={{ height: 44, backgroundColor: abriendo ? '#C9D3E3' : '#1951FC' }}
            >
              <Text className="text-white text-sm font-sansBold">Escribir a Administración</Text>
            </Pressable>
          )}
        </ScrollView>

        <View className="flex-row items-end gap-2 px-4 pt-2" style={{ paddingBottom: insets.bottom + 10 }}>
          <TextInput
            value={texto}
            onChangeText={(t: string) => setTexto(t.slice(0, MAX))}
            placeholder="Escribe tu pregunta"
            placeholderTextColor={colors.inkMuted}
            multiline
            maxLength={MAX}
            editable={!enviando}
            accessibilityLabel="Tu pregunta"
            style={{ flex: 1, maxHeight: 110, backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E1E8F2', paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: '#0B1F35' }}
          />
          <Pressable
            onPress={() => enviar(texto)}
            disabled={enviando || texto.trim() === ''}
            accessibilityRole="button"
            accessibilityLabel="Enviar pregunta"
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: enviando || texto.trim() === '' ? '#C9D3E3' : '#1951FC' }}
          >
            <Feather name="send" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}