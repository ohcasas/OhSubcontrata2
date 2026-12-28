import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors } from '../design-system/tokens';

/** Círculo azul que aparece con un pequeño rebote y el check que entra después. Para «petición enviada». */
export default function CheckAnimado({ size = 96 }: { size?: number }) {
  const aro = useRef(new Animated.Value(0)).current;
  const marca = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.spring(aro, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true }),
      Animated.timing(marca, { toValue: 1, duration: 280, easing: Easing.out(Easing.back(2)), useNativeDriver: true }),
    ]).start();
  }, [aro, marca]);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.action,
          shadowColor: '#1951FC',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.35,
          shadowRadius: 18,
          elevation: 8,
          opacity: aro,
          transform: [{ scale: aro.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] }) }],
        }}
      />
      <Animated.View style={{ opacity: marca, transform: [{ scale: marca.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] }}>
        <Feather name="check" size={Math.round(size * 0.5)} color={colors.white} />
      </Animated.View>
    </View>
  );
}