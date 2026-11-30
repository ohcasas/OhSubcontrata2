import { Image } from 'react-native';

export type ExpresionBibo = 'hola' | 'piensa' | 'contento' | 'nose' | 'atento';

const IMAGENES = {
  hola: require('../../assets/bibo/bibo-hola.png'),
  piensa: require('../../assets/bibo/bibo-piensa.png'),
  contento: require('../../assets/bibo/bibo-contento.png'),
  nose: require('../../assets/bibo/bibo-nose.png'),
  atento: require('../../assets/bibo/bibo-atento.png'),
} as const;

/**
 * Bibo, la casita que habla: la mascota del asistente de ayuda.
 * Expresiones: hola (saluda), piensa (cargando), contento (respuesta útil), nose (sin respuesta), atento (aviso de datos).
 * Tamaños pensados: 24, 32, 44 y 72 en la interfaz; 120 en la bienvenida.
 */
export default function Bibo({ expresion = 'hola', size = 44, descripcion }: { expresion?: ExpresionBibo; size?: number; descripcion?: string }) {
  return (
    <Image
      source={IMAGENES[expresion]}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessible={descripcion !== undefined}
      accessibilityLabel={descripcion}
      accessibilityElementsHidden={descripcion === undefined}
      importantForAccessibility={descripcion === undefined ? 'no' : 'yes'}
    />
  );
}