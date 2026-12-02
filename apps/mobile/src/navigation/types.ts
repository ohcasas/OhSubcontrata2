/**
 * 
 * Tipos de navegación. Se irán ampliando con los parámetros reales de cada
 * pantalla (p.ej. DetalleObra necesitará obraId) en la siguiente fase.
 */

import type { NavigatorScreenParams } from '@react-navigation/native';
import type { OfertaPublica, MiCandidatura } from '../services/seleccion';

export type RolEmpresaColaboradora =
  | 'promotor'
  | 'constructora'
  | 'arquitecto'
  | 'proveedor'
  | 'profesional'
  | 'administrador';

export type AuthStackParamList = {
  Login: undefined;
  RecuperarPassword: undefined;
  ElegirTipoCuenta: undefined;
  Registro: undefined;
  RegistroReferidor: undefined;
  RegistroParticular: undefined;
  RegistroEmpresa: { rol: RolEmpresaColaboradora };
  // «Trabaja con nosotros» (candidatos). Las ofertas se pueden ver sin sesión.
  EmpleoOfertas: undefined;
  EmpleoOferta: { oferta: OfertaPublica };
  RegistroCandidato: undefined;
};

export type CandidatoTabParamList = {
  MiCandidatura: undefined;
  Ofertas: undefined;
  MensajesCandidato: undefined;
  MisDatos: undefined;
};

export type SubcontratistaTabParamList = {
  Obras: undefined;
  Postulaciones: undefined;
  Tablon: undefined;
  Recomienda: undefined;
  Partner: undefined;
  Perfil: undefined;
};

export type ReferidorTabParamList = {
  Recomienda: undefined;
  Tablon: undefined;
  Perfil: undefined;
};

export type ParticularTabParamList = {
  // Con el catálogo apagado solo existen Peticiones y Perfil; con él encendido se añaden Inicio, Buscar y Pedido (estilo Uber).
  Inicio: undefined;
  Buscar: { categoria?: string; foco?: boolean; t?: number } | undefined;
  Pedido: undefined; // sin icono en la barra: se abre desde la bolsa de la cabecera
  Proveedores: { abrirId?: string; t?: number } | undefined;
  Peticiones: undefined;
  Perfil: undefined;
};

export type TecnicoTabParamList = {
  Visitas: undefined;
  Tablon: undefined;
  Perfil: undefined;
};

export type AdminTabParamList = {
  ObrasAdmin: undefined;
  PostulacionesAdmin: undefined;
  Gremios: undefined;
  RecompensasAdmin: undefined;
  Conecta: undefined;
  PerfilAdmin: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  AppSubcontratista: NavigatorScreenParams<SubcontratistaTabParamList> | undefined;
  AppReferidor: NavigatorScreenParams<ReferidorTabParamList> | undefined;
  AppParticular: NavigatorScreenParams<ParticularTabParamList> | undefined;
  AppTecnico: NavigatorScreenParams<TecnicoTabParamList> | undefined;
  AppConecta: undefined;
  CuentaNoActiva: undefined;
  // Espacio del candidato de «Trabaja con nosotros» (cuenta sin perfil del marketplace).
  AppCandidato: undefined;
  CandidatoAlta: undefined;
  CandidatoPendiente: undefined;
  EmpleoOferta: { oferta: OfertaPublica };
  Postular: { oferta: OfertaPublica };
  CandidaturaDetalle: { candidatura: MiCandidatura };
  Notificaciones: undefined;
  AvisosAjustes: undefined;
  ValorarObra: { obraId: string };
  ResenasEmpresa: { empresaId: string };
  PerfilPublico: { empresaId: string };
  PerfilPublicoEditar: undefined;
  Agenda: undefined;
  AgendaNuevo: { obraId?: string } | undefined;
  AgendaAjustes: undefined;
  AgendaObra: { obraId: string };
  Chat: { conversacionId: string; nombre: string; tipo: 'privado' | 'soporte'; otroId: string | null };
  Mensajes: undefined;
  ChatNuevo: undefined;
  AppAdmin: undefined;
  DetalleObra: { obraId: string };
  GremioDetalle: { empresaId: string };
  AdminObraDetalle: { obraId: string };
  MisDocumentos: undefined;
  MisTrabajadores: undefined;
  TrabajadorDetalle: { trabajadorId: string };
  TrabajadorForm: { trabajadorId?: string } | undefined;
  Guia: undefined;
  Tutorial: undefined;
}