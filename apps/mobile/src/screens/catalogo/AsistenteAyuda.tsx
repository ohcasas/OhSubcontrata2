import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Modal, TextInput, ScrollView, KeyboardAvoidingView, Platform, Switch } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../../design-system/tokens';
import Bibo, { type ExpresionBibo } from '../../components/Bibo';
import { asistenteActivo } from '../../services/asistente';
import {
  categoriasDe,
  grupoDeRol,
  llevaDatoPersonal,
  responderBibo,
  respuestaDeTema,
  sugerenciasIniciales,
  temasDeCategoria,
  type AccionBibo,
  type CategoriaBibo,
} from '../../services/asistenteLocal';
import { compartirPreguntaBibo, registrarConsultaBibo, registrarValoracionBibo } from '../../services/bibo';
import { abrirChatAdministracion } from '../../services/chat';
import { mensajeDeError } from '../../services/peticiones';
const AZUL_TEXTO = '#0B2CB1';

type Burbuja = {
  rol: 'usuario' | 'asistente';
  texto: string;
  sugerencias?: string[];
  temaId?: string | null;
  accion?: AccionBibo;
  /** Pregunta que no se ha entendido: ofrece Administración y compartirla (si la persona quiere). */
  sinRespuesta?: boolean;
  /** Texto que escribió la persona (solo se usa si decide compartirlo). */
  pregunta?: string;
  valorada?: boolean | null;
};
const MAX = 500;

/** Botón «?» de la cabecera del catálogo. Solo aparece si Administración ha encendido el asistente. */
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
      <AsistenteBibo visible={abierto} onCerrar={() => setAbierto(false)} />
    </>
  );
}

/** La cara de Bibo según lo que dice: aviso de datos, «no lo sé» o respuesta normal. */
function expresionDe(texto: string): ExpresionBibo {
  if (texto.includes('dato personal')) return 'atento';
  if (texto.startsWith('Eso no lo sé') || texto.includes('no lo sé con seguridad')) return 'nose';
  return 'contento';
}

/** Ofrece compartir una pregunta que Bibo no ha sabido responder. Desmarcado de entrada; nada sale sin pulsar el botón. */
function CompartirPregunta({ texto }: { texto: string }) {
  const [activo, setActivo] = useState(false);
  const [estado, setEstado] = useState<'libre' | 'enviando' | 'enviada'>('libre');
  const [error, setError] = useState<string | null>(null);
  const dato = llevaDatoPersonal(texto);

  const compartir = async () => {
    setEstado('enviando');
    setError(null);
    try {
      await compartirPreguntaBibo(texto);
      setEstado('enviada');
    } catch (e) {
      setEstado('libre');
      setError(mensajeDeError(e));
    }
  };

  return (
    <View className="bg-white rounded-2xl p-3.5" style={{ borderWidth: 1, borderColor: '#E1E8F2' }}>
      <View className="flex-row items-center" style={{ gap: 12 }}>
        <View className="flex-1">
          <Text className="text-ink text-[14.5px] font-sansBold">Ayudar a mejorar Bibo</Text>
          <Text className="text-[12.5px] mt-0.5" style={{ color: '#2B4260' }}>
            Compartir esta pregunta sin tu nombre ni tu cuenta, para que Bibo aprenda a responderla.
          </Text>
        </View>
        <Switch value={activo} onValueChange={setActivo} disabled={estado !== 'libre' || dato} trackColor={{ true: colors.action }} accessibilityLabel="Ayudar a mejorar Bibo" />
      </View>
      {dato && (
        <Text className="text-[12px] mt-2" style={{ color: '#8A5A00' }}>
          Tu pregunta parece llevar un dato personal. No se puede compartir.
        </Text>
      )}
      {activo && !dato && estado !== 'enviada' && (
        <View className="mt-3">
          <View className="rounded-2xl px-3 py-2.5" style={{ backgroundColor: '#F3F7FF' }}>
            <Text className="text-[13.5px]" style={{ color: '#0B1F35' }}>
              «{texto}»
            </Text>
          </View>
          <Pressable
            onPress={compartir}
            disabled={estado === 'enviando'}
            accessibilityRole="button"
            accessibilityLabel="Compartir esta pregunta"
            className="rounded-full items-center justify-center mt-2.5"
            style={{ height: 42, backgroundColor: '#1951FC', opacity: estado === 'enviando' ? 0.6 : 1 }}
          >
            <Text className="text-white text-sm font-sansBold">{estado === 'enviando' ? 'Compartiendo…' : 'Compartir esta pregunta'}</Text>
          </Pressable>
        </View>
      )}
      {estado === 'enviada' && (
        <Text className="text-[13px] font-sansBold mt-2.5" style={{ color: '#0E7A45' }}>
          ¡Gracias! Hemos recibido tu pregunta, sin tu nombre ni tu cuenta.
        </Text>
      )}
      {error !== null && (
        <Text accessibilityRole="alert" className="text-[12.5px] mt-2" style={{ color: colors.error }}>
          {error}
        </Text>
      )}
      <Text className="text-[11.5px] mt-2" style={{ color: '#5B6F8A' }}>
        Viene desmarcado. Se guarda solo el texto de la pregunta, nunca quién la hizo. Aparte de esto, nada de lo que escribes sale de tu móvil.
      </Text>
    </View>
  );
}

/** Bibo: elige un tema o escribe tu duda. Las respuestas dependen del tipo de cuenta (rol). */
export function AsistenteBibo({ visible, onCerrar, rol }: { visible: boolean; onCerrar: () => void; rol?: string }) {
  const insets = useSafeAreaInsets();
  const grupo = grupoDeRol(rol);
  const [mensajes, setMensajes] = useState<Burbuja[]>([]);
  const [categoria, setCategoria] = useState<CategoriaBibo | null>(null);
  const [texto, setTexto] = useState('');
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

  const irA = (a: AccionBibo) => {
    onCerrar();
    try {
      navigation.navigate(a.destino);
    } catch {
      /* la pantalla no existe para este tipo de cuenta: no pasa nada */
    }
  };

  const ultima = mensajes[mensajes.length - 1];
  const sugiereAdmin = error !== null || (ultima?.rol === 'asistente' && (ultima.sinRespuesta === true || ultima.valorada === false || ultima.texto.includes('Administración')));
  const expresionError: ExpresionBibo = error !== null && error.includes('dato personal') ? 'atento' : 'nose';

  const anadir = (usuario: string, r: { texto: string; sugerencias: string[]; temaId: string | null; accion?: AccionBibo; sinRespuesta?: boolean }, pregunta?: string) => {
    setMensajes((prev) => [
      ...prev,
      { rol: 'usuario', texto: usuario.slice(0, MAX) },
      { rol: 'asistente', texto: r.texto, sugerencias: r.sugerencias, temaId: r.temaId, accion: r.accion, sinRespuesta: r.sinRespuesta, pregunta, valorada: null },
    ]);
    setError(null);
    setCategoria(null);
    registrarConsultaBibo(r.temaId);
  };

  const enviar = (t: string) => {
    const limpio = t.trim();
    if (limpio === '') return;
    // Las dudas de la lista se contestan directamente; lo demás pasa por las palabras clave.
    const r = responderBibo(limpio, grupo);
    anadir(limpio, r, r.sinRespuesta === true ? limpio.slice(0, 200) : undefined);
    setTexto('');
  };

  const elegirDuda = (id: string, pregunta: string) => {
    const r = respuestaDeTema(id, grupo);
    if (r) anadir(pregunta, r);
  };

  const valorar = (indice: number, ayudo: boolean) => {
    const b = mensajes[indice];
    if (!b || b.valorada !== null) return;
    setMensajes((prev) => prev.map((m, i) => (i === indice ? { ...m, valorada: ayudo } : m)));
    registrarValoracionBibo(b.temaId ?? null, ayudo);
  };

  const categorias = categoriasDe(grupo);
  const iniciales = sugerenciasIniciales(grupo);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onCerrar} transparent={false}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="flex-1 bg-canvas">
        <View className="flex-row items-center justify-between px-4 pb-3" style={{ paddingTop: insets.top + 12 }}>
          <View className="flex-row items-center gap-2.5">
            {categoria !== null ? (
              <Pressable onPress={() => setCategoria(null)} accessibilityRole="button" accessibilityLabel="Volver a los temas" hitSlop={10} className="bg-surface border border-border rounded-full items-center justify-center" style={{ width: 40, height: 40 }}>
                <Feather name="chevron-left" size={20} color={colors.ink} />
              </Pressable>
            ) : (
              <Bibo expresion="hola" size={40} />
            )}
            <View>
              <Text className="text-ink text-lg font-sansBold">Ayuda</Text>
              <Text className="text-xs" style={{ color: '#2B4260' }}>
                Asistente de ayuda de 3B Conecta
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
              Bibo no usa inteligencia artificial: las respuestas las hemos escrito nosotros. No veo tu cuenta, no doy presupuestos ni consejos legales. No escribas aquí DNI, tarjetas ni cuentas bancarias. Lo que escribes no sale de tu móvil; solo contamos qué temas se consultan y si te han servido, sin saber quién eres.
            </Text>
          </View>

          {mensajes.length === 0 && categoria === null && (
            <>
              <View className="items-center mt-2">
                <Bibo expresion="hola" size={110} descripcion="Bibo, el asistente de 3B Conecta" />
                <View className="bg-white rounded-2xl px-4 py-3 mt-2" style={{ borderWidth: 1, borderColor: '#E1E8F2', maxWidth: 300 }}>
                  <Text className="text-[15px] font-sansSemiBold text-center" style={{ color: '#0B1F35', lineHeight: 21 }}>
                    ¡Hola! Soy Bibo. Elige un tema o escribe tu duda.
                  </Text>
                </View>
              </View>
              <View className="flex-row flex-wrap mt-2" style={{ gap: 10 }}>
                {categorias.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => setCategoria(c.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`${c.titulo}, ${c.n} dudas`}
                    className="bg-white rounded-2xl p-3.5"
                    style={{ width: '48%', borderWidth: 1, borderColor: '#E1E8F2' }}
                  >
                    <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: '#1951FC', alignItems: 'center', justifyContent: 'center' }}>
                      <Feather name={c.icono} size={18} color="#FFFFFF" />
                    </View>
                    <Text className="text-ink text-[14px] font-sansBold mt-2">{c.titulo}</Text>
                    <Text className="text-[12px] mt-0.5" style={{ color: '#5B6F8A' }}>
                      {c.n} {c.n === 1 ? 'duda' : 'dudas'}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {iniciales.length > 0 && (
                <View className="gap-2 mt-2">
                  <Text className="text-[12.5px] font-sansBold" style={{ color: '#2B4260' }}>
                    Dudas frecuentes
                  </Text>
                  {iniciales.map((s) => (
                    <Pressable key={s} onPress={() => enviar(s)} accessibilityRole="button" className="bg-white rounded-full px-4 py-3 border border-border">
                      <Text className="text-[14px] font-sansSemiBold" style={{ color: AZUL_TEXTO }}>
                        {s}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </>
          )}

          {categoria !== null && (
            <View className="gap-2 mt-1">
              <Text className="text-ink text-[15px] font-sansBold">{categorias.find((c) => c.id === categoria)?.titulo}</Text>
              {temasDeCategoria(categoria, grupo).map((t) => (
                <Pressable key={t.id} onPress={() => elegirDuda(t.id, t.pregunta)} accessibilityRole="button" className="bg-white rounded-2xl px-4 py-3.5 border border-border flex-row items-center" style={{ gap: 8 }}>
                  <Text className="flex-1 text-[14px] font-sansSemiBold" style={{ color: '#0B1F35' }}>
                    {t.pregunta}
                  </Text>
                  <Feather name="chevron-right" size={18} color={AZUL_TEXTO} />
                </Pressable>
              ))}
            </View>
          )}

          {mensajes.map((m, i) => (
            <View key={i}>
              <View className={m.rol === 'usuario' ? 'items-end' : 'flex-row items-end gap-2'}>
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
              {m.rol === 'asistente' && m.accion !== undefined && (
                <Pressable onPress={() => irA(m.accion as AccionBibo)} accessibilityRole="button" className="rounded-full items-center justify-center mt-2 bg-white border border-border self-start px-4" style={{ height: 40, marginLeft: 44 }}>
                  <Text className="text-[13.5px] font-sansBold" style={{ color: AZUL_TEXTO }}>
                    {m.accion.texto}
                  </Text>
                </Pressable>
              )}
              {m.rol === 'asistente' && m.temaId !== null && m.temaId !== undefined && m.sinRespuesta !== true && (
                <View className="flex-row items-center mt-2" style={{ marginLeft: 44, gap: 8 }}>
                  {m.valorada === null || m.valorada === undefined ? (
                    <>
                      <Text className="text-[12.5px]" style={{ color: '#5B6F8A' }}>
                        ¿Te ha servido?
                      </Text>
                      <Pressable onPress={() => valorar(i, true)} accessibilityRole="button" accessibilityLabel="Sí, me ha servido" className="rounded-full px-3.5 py-1.5 bg-white border border-border">
                        <Text className="text-[12.5px] font-sansBold" style={{ color: AZUL_TEXTO }}>
                          Sí
                        </Text>
                      </Pressable>
                      <Pressable onPress={() => valorar(i, false)} accessibilityRole="button" accessibilityLabel="No me ha servido" className="rounded-full px-3.5 py-1.5 bg-white border border-border">
                        <Text className="text-[12.5px] font-sansBold" style={{ color: AZUL_TEXTO }}>
                          No
                        </Text>
                      </Pressable>
                    </>
                  ) : (
                    <Text className="text-[12.5px]" style={{ color: '#5B6F8A' }}>
                      {m.valorada ? '¡Gracias!' : 'Gracias. Si quieres, escribe a Administración.'}
                    </Text>
                  )}
                </View>
              )}
            </View>
          ))}

          {ultima?.rol === 'asistente' && (ultima.sugerencias?.length ?? 0) > 0 && (
            <View className="gap-2 mt-1">
              {ultima.sugerencias!.map((q) => (
                <Pressable key={q} onPress={() => enviar(q)} accessibilityRole="button" className="bg-white rounded-full px-4 py-3 border border-border">
                  <Text className="text-[14px] font-sansSemiBold" style={{ color: AZUL_TEXTO }}>
                    {q}
                  </Text>
                </Pressable>
              ))}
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

          {ultima?.rol === 'asistente' && ultima.sinRespuesta === true && ultima.pregunta !== undefined && <CompartirPregunta key={`c-${mensajes.length}`} texto={ultima.pregunta} />}

          {sugiereAdmin && (
            <View className="bg-white rounded-2xl p-3.5 mt-1" style={{ borderWidth: 1, borderColor: '#E1E8F2' }}>
              <Text className="text-ink text-[14.5px] font-sansBold">¿Quieres que lo vea una persona?</Text>
              <Text className="text-[12.5px] mt-0.5" style={{ color: '#2B4260' }}>
                Se abre el chat con Administración. Escribe allí tu duda y te contestará una persona.
              </Text>
              <Pressable
                onPress={irAAdministracion}
                disabled={abriendo}
                accessibilityRole="button"
                accessibilityLabel="Escribir a Administración"
                className="rounded-full items-center justify-center mt-2.5"
                style={{ height: 44, backgroundColor: '#1951FC', opacity: abriendo ? 0.6 : 1 }}
              >
                <Text className="text-white text-sm font-sansBold">Escribir a Administración</Text>
              </Pressable>
            </View>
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
            accessibilityLabel="Tu pregunta"
            style={{ flex: 1, maxHeight: 110, backgroundColor: '#FFFFFF', borderRadius: 20, borderWidth: 1, borderColor: '#E1E8F2', paddingHorizontal: 14, paddingVertical: 10, fontSize: 15, color: '#0B1F35' }}
          />
          <Pressable
            onPress={() => enviar(texto)}
            disabled={texto.trim() === ''}
            accessibilityRole="button"
            accessibilityLabel="Enviar pregunta"
            style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: texto.trim() === '' ? '#C9D3E3' : '#1951FC' }}
          >
            <Feather name="send" size={18} color="#FFFFFF" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}