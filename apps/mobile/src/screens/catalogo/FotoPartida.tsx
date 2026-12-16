import { useEffect, useState } from 'react';
import { View, Image } from 'react-native';
import { urlImagenPartida } from '../../services/catalogo';

const LOGO = require('../../../assets/branding/logo-3b-simbolo-negro.png');

/**
 * Foto de una partida del catálogo. Si Administración subió una foto se enseña; si no hay foto (o no carga) se enseña
 * el marcador de 3B Conecta sobre el fondo de marca, como en las obras sin foto. Nunca un icono ni un hueco roto.
 */
export default function FotoPartida({ ruta, ancho, alto, radio = 16 }: { ruta?: string | null; ancho: number; alto?: number; radio?: number }) {
  const [fallo, setFallo] = useState(false);
  useEffect(() => setFallo(false), [ruta]);
  const h = alto ?? ancho;
  if (ruta && !fallo) {
    return (
      <Image
        source={{ uri: urlImagenPartida(ruta) }}
        style={{ width: ancho, height: h, borderRadius: radio, backgroundColor: '#DCEEFF' }}
        resizeMode="cover"
        onError={() => setFallo(true)}
        accessibilityIgnoresInvertColors
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    );
  }
  const lado = Math.round(Math.min(ancho, h) * 0.5);
  return (
    <View
      style={{ width: ancho, height: h, borderRadius: radio, alignItems: 'center', justifyContent: 'center' }}
      className="bg-navySurface"
      accessibilityElementsHidden
      importantForAccessibility="no"
    >
      <Image source={LOGO} style={{ width: lado, height: lado, borderRadius: Math.round(lado * 0.18) }} resizeMode="contain" />
    </View>
  );
}