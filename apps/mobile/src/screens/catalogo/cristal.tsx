import type { ReactNode } from 'react';
import { View, Text, Pressable, StyleSheet, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BotonMensajes from '../../components/BotonMensajes';
import { colors } from '../../design-system/tokens';
import { useCesta } from './CestaContext';
import { BotonAyuda } from './AsistenteAyuda';
import CampanaNotificaciones from '../../components/CampanaNotificaciones';

// Estilo «cristal azul», el mismo lenguaje que las tarjetas del perfil (degradado azul, luz suave, borde claro).
export const VIDRIO = ['#DCEEFF', '#A5D0FF', '#74B2FF'] as const;
export const AZUL_TEXTO = '#0B2CB1';
export const SOMBRA_AZUL = {
  shadowColor: '#1951FC',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.22,
  shadowRadius: 18,
  elevation: 5,
};

/** Tarjeta de cristal azul (pulsable si recibe onPress). Los textos de dentro van en tinta oscura para leerse bien. */
export function Vidrio({
  children,
  style,
  className,
  ...resto
}: Omit<PressableProps, 'style' | 'children'> & { className?: string; style?: StyleProp<ViewStyle>; children?: ReactNode }) {
  return (
    <Pressable
      {...resto}
      className={className}
      style={[{ borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.75)', backgroundColor: '#A5D0FF' }, SOMBRA_AZUL, style]}
    >
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 23, overflow: 'hidden' }]}>
        <LinearGradient colors={VIDRIO} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={{ position: 'absolute', right: -30, top: -40, width: 120, height: 120, borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.4)' }} />
      </View>
      {children}
    </Pressable>
  );
}

/** Difuminado azul en la parte de arriba: azul oscuro en la cabecera que se va aclarando hasta el fondo claro. */
export function FondoLuz() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 340, overflow: 'hidden' }}>
      <LinearGradient
        colors={['#0A2A8F', '#1951FC', '#6FA8FF', '#C4DEFF', '#F2F7FF']}
        locations={[0, 0.2, 0.45, 0.72, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={{ position: 'absolute', right: -100, top: 20, width: 240, height: 240, borderRadius: 120, backgroundColor: 'rgba(255,255,255,0.14)' }} />
    </View>
  );
}

/** Bolsa del pedido con el número de partidas. El pedido ya no tiene pestaña propia: se abre desde aquí. */
function BotonPedido() {
  const { cesta } = useCesta();
  const navigation = useNavigation<any>();
  const n = cesta.length;
  return (
    <Pressable
      onPress={() => navigation.navigate('Pedido')}
      accessibilityRole="button"
      accessibilityLabel={n > 0 ? `Mi pedido, ${n} partida${n === 1 ? '' : 's'}` : 'Mi pedido'}
      className="bg-surface border border-border rounded-full items-center justify-center"
      style={{ width: 40, height: 40 }}
    >
      <Feather name="shopping-bag" size={18} color={colors.ink} />
      {n > 0 && (
        <View className="absolute items-center justify-center rounded-full bg-action" style={{ top: -3, right: -3, minWidth: 18, height: 18, paddingHorizontal: 4 }}>
          <Text className="text-white text-[12px] font-sansBold">{n > 9 ? '9+' : n}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Cabecera mínima: la pestaña activa ya dice dónde estás, así que solo lleva la marca, el pedido y los mensajes. */
export function CabeceraMarca({ conPedido = true }: { conPedido?: boolean }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="px-4 pb-4 flex-row items-center justify-between" style={{ paddingTop: insets.top + 16 }}>
      <Text className="text-white text-[13px] font-sansSemiBold uppercase" style={{ letterSpacing: 2.2 }}>
        3B CONECTA
      </Text>
      <View className="flex-row items-center gap-2">
        {conPedido && <BotonAyuda />}
        {conPedido && <BotonPedido />}
        <CampanaNotificaciones />
        <BotonMensajes />
      </View>
    </View>
  );
}