import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  favoritoPoner,
  favoritosListar,
  pedidoGuardar,
  pedidoLeer,
  type Acabado,
  type LineaCesta,
  type Modalidad,
  type PartidaCatalogo,
} from '../../services/catalogo';
import { cargarCatalogo } from './catalogoDatos';

const ORDEN_MODALIDAD: Modalidad[] = ['mano_obra_materiales', 'solo_mano_obra'];

/** Reconstruye una línea del pedido guardado con los datos actuales del catálogo (si la partida o el precio ya no existen, se descarta). */
function reconstruir(p: PartidaCatalogo, acabado: Acabado, modalidad: Modalidad, cantidad: number): LineaCesta | null {
  const precios = p.precios ?? [];
  const modalidades = ORDEN_MODALIDAD.filter((m) => precios.some((x) => x.acabado === acabado && x.modalidad === m));
  if (!modalidades.includes(modalidad)) return null;
  const q = Math.min(p.cantidad_max, Math.max(p.cantidad_min, cantidad));
  return {
    partida_id: p.id,
    nombre: p.nombre,
    unidad: p.unidad,
    acabado,
    modalidad,
    modalidades,
    cantidad: q,
    cantidad_min: p.cantidad_min,
    cantidad_max: p.cantidad_max,
    icono: p.icono ?? null,
    imagen: p.imagen_path ?? null,
    categoria: p.categoria,
  };
}

type CestaValor = {
  cesta: LineaCesta[];
  anadir: (linea: LineaCesta) => void;
  cambiarCantidad: (i: number, cantidad: number) => void;
  cambiarModalidad: (i: number, modalidad: Modalidad) => void;
  quitar: (i: number) => void;
  vaciar: () => void;
  favoritos: Set<string>;
  alternarFavorito: (partidaId: string) => void;
};

const Ctx = createContext<CestaValor | null>(null);

/**
 * El pedido (cesta) se comparte entre las pestañas Inicio, Buscar y Pedido, como en Uber: lo que añades en una
 * se ve en las demás. Se va guardando a medias en la cuenta de la persona (solo partida, acabado, modalidad y cantidad,
 * nunca precios) para no perderlo al cerrar la app; se borra al enviarlo o vaciarlo. También guarda los favoritos.
 */
export function CestaProvider({ children }: { children: ReactNode }) {
  const [cesta, setCesta] = useState<LineaCesta[]>([]);
  const [favoritos, setFavoritos] = useState<Set<string>>(new Set());
  const listo = useRef(false);

  // Al abrir: favoritos y pedido a medias (si ya has empezado a añadir cosas, no se pisa)
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const [fav, guardado, datos] = await Promise.all([favoritosListar(), pedidoLeer(), cargarCatalogo(false)]);
        if (!vivo) return;
        setFavoritos(new Set(fav));
        const todas = Object.values(datos.partidas).flat();
        const lineas = guardado
          .map((g) => {
            const p = todas.find((x) => x.id === g.partida_id);
            return p ? reconstruir(p, g.acabado, g.modalidad, Number(g.cantidad)) : null;
          })
          .filter((l): l is LineaCesta => l !== null);
        setCesta((actual) => (actual.length === 0 ? lineas : actual));
      } catch {
        // Sin conexión o sin permiso: la app funciona igual, solo que sin guardar.
      }
      listo.current = true;
    })();
    return () => {
      vivo = false;
    };
  }, []);

  // Guardado automático (espera 1,5 s sin cambios)
  useEffect(() => {
    if (!listo.current) return undefined;
    const t = setTimeout(() => {
      pedidoGuardar(cesta.map((l) => ({ partida_id: l.partida_id, acabado: l.acabado, modalidad: l.modalidad, cantidad: l.cantidad }))).catch(() => undefined);
    }, 1500);
    return () => clearTimeout(t);
  }, [cesta]);

  const alternarFavorito = useCallback((id: string) => {
    setFavoritos((f) => {
      const n = new Set(f);
      const poner = !n.has(id);
      if (poner) n.add(id);
      else n.delete(id);
      favoritoPoner(id, poner).catch(() => {
        // Si el servidor no lo acepta, se deshace el corazón
        setFavoritos((g) => {
          const m = new Set(g);
          if (poner) m.delete(id);
          else m.add(id);
          return m;
        });
      });
      return n;
    });
  }, []);

  // Si la misma partida, acabado y modalidad ya está en el pedido, se suma la cantidad (sin pasarse del máximo)
  const anadir = useCallback((linea: LineaCesta) => {
    setCesta((c) => {
      const i = c.findIndex((x) => x.partida_id === linea.partida_id && x.acabado === linea.acabado && x.modalidad === linea.modalidad);
      if (i === -1) return [...c, linea];
      const copia = [...c];
      copia[i] = { ...copia[i], cantidad: Math.min(copia[i].cantidad_max, Math.round((copia[i].cantidad + linea.cantidad) * 100) / 100) };
      return copia;
    });
  }, []);
  const cambiarCantidad = useCallback((i: number, cantidad: number) => setCesta((c) => c.map((x, k) => (k === i ? { ...x, cantidad } : x))), []);
  const cambiarModalidad = useCallback((i: number, modalidad: Modalidad) => setCesta((c) => c.map((x, k) => (k === i ? { ...x, modalidad } : x))), []);
  const quitar = useCallback((i: number) => setCesta((c) => c.filter((_, k) => k !== i)), []);
  const vaciar = useCallback(() => setCesta([]), []);

  const valor = useMemo(
    () => ({ cesta, anadir, cambiarCantidad, cambiarModalidad, quitar, vaciar, favoritos, alternarFavorito }),
    [cesta, anadir, cambiarCantidad, cambiarModalidad, quitar, vaciar, favoritos, alternarFavorito],
  );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useCesta(): CestaValor {
  const v = useContext(Ctx);
  if (v === null) throw new Error('useCesta debe usarse dentro de CestaProvider');
  return v;
}

/** Número de partidas del pedido (para el globo de la pestaña). */
export function useCestaCantidad(): number {
  return useCesta().cesta.length;
}