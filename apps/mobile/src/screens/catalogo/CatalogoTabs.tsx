import { useRoute, type RouteProp } from '@react-navigation/native';
import type { ParticularTabParamList } from '../../navigation/types';
import { Explorador } from './CatalogoScreen';
import ProveedoresCatalogo from './ProveedoresCatalogo';

/** Las pestañas del catálogo en la app del particular (estilo Uber). Comparten el pedido mediante CestaProvider. */
export function InicioScreen() {
  return <Explorador raiz="inicio" />;
}
export function BuscarScreen() {
  return <Explorador raiz="buscar" />;
}
export function PedidoScreen() {
  return <Explorador raiz="pedido" />;
}
/** Proveedores: el cliente los contacta directamente (llamar, correo o mensaje dentro de la app). */
export function ProveedoresScreen() {
  const route = useRoute<RouteProp<ParticularTabParamList, 'Proveedores'>>();
  return <ProveedoresCatalogo abrirId={route.params?.abrirId} clave={route.params?.t} />;
}