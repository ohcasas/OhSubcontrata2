import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, type StyleProp, type ViewStyle } from 'react-native';

/**
 * Aparece subiendo un poco y con fundido, una sola vez al abrir la pantalla. `orden` escalona unos bloques tras otros.
 * Es solo un adorno: si la animación no llega a arrancar (según el dispositivo), a los 1,5 s el contenido se muestra igualmente.
 */
export default function Entrada({ children, orden = 0, style }: { children: ReactNode; orden?: number; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: 450,
      delay: orden * 80,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    // Red de seguridad: el contenido nunca se queda invisible
    const seguro = setTimeout(() => v.setValue(1), 1500 + orden * 80);
    return () => {
      clearTimeout(seguro);
      anim.stop();
      v.setValue(1);
    };
  }, [v, orden]);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}