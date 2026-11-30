// Coordina un cálculo por selección y descarta respuestas de listas o cuentas abandonadas.
// Sin medio pide la ruta estimada; con medio pide el recorrido por calles y, si
// ese servicio falla, vuelve a la estimada para no dejar la pantalla sin tiendas.
import { useEffect, useState } from "react";
import { listasApi } from "@/features/listas/listas-api";
import {
  ErrorSolicitudRutas,
  esListaIDValida,
  productosSinCobertura,
  rutasApi,
  type RespuestaOptimizacion,
  type MedioTransporte,
  type Combustible,
} from "./rutas-api";

/** El estado único evita presentar simultáneamente un resultado anterior y un error nuevo. */
export type EstadoRuta =
  | { tipo: "sin_lista" }
  | { tipo: "lista_invalida" }
  | { tipo: "cargando" }
  | { tipo: "error"; error: unknown }
  | { tipo: "resultado"; datos: RespuestaOptimizacion; aviso?: string };

// ===== Degradación del recorrido vial =====

const MENSAJE_SIN_RECORRIDO_VIAL =
  "No hay un recorrido por calles para esta compra y medio de transporte.";
const ESTADO_HTTP_ERROR_SERVIDOR = 500;
export const AVISO_RECORRIDO_NO_DISPONIBLE =
  "No se pudo obtener el recorrido por calles. Se recalculó una alternativa con distancias estimadas; las tiendas y el combustible pueden cambiar.";

/**
 * Indica si el fallo pertenece solo al recorrido vial (proveedor caído, sin
 * cuota, plazo agotado o sin camino), de modo que la ruta estimada aún sirve.
 */
function debeDegradarAEstimada(errorObtenido: unknown): boolean {
  if (!(errorObtenido instanceof ErrorSolicitudRutas)) return false;
  return (
    errorObtenido.estado >= ESTADO_HTTP_ERROR_SERVIDOR ||
    (errorObtenido.estado === 422 &&
      errorObtenido.message === MENSAJE_SIN_RECORRIDO_VIAL)
  );
}

/** Lee los nombres faltantes como complemento; la recomendación no depende de esa segunda lectura. */
export function useRutaLista(
  listaID: string | null,
  medio?: MedioTransporte,
  origen?: { lat: number; lon: number } | null,
  viaje?: { medio: MedioTransporte; combustible?: Combustible },
) {
  const firma = JSON.stringify({ listaID, medio, origen, viaje });
  const medioViaje = viaje?.medio;
  const rendimiento = viaje?.combustible?.rendimiento_km_l;
  const precioLitro = viaje?.combustible?.precio_litro;
  const [estado, setEstado] = useState<EstadoRuta & { firma?: string }>(
    !listaID
      ? { tipo: "sin_lista" }
      : esListaIDValida(listaID)
        ? { tipo: "cargando" }
        : { tipo: "lista_invalida" },
  );
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    setNombres({});
    if (!listaID) {
      setEstado({ tipo: "sin_lista" });
      return;
    }
    if (!esListaIDValida(listaID)) {
      setEstado({ tipo: "lista_invalida" });
      return;
    }
    const listaSeleccionada = listaID;
    const controlador = new AbortController();
    setEstado({ tipo: "cargando" });
    /** Enriquece exclusiones confirmadas; un fallo complementario no sustituye el estado principal. */
    function cargarNombres() {
      void listasApi
        .obtener(listaSeleccionada, controlador.signal)
        .then((lista) => {
          if (controlador.signal.aborted) return;
          const nombresConfirmados: Record<string, string> = {};
          for (const articulo of lista.articulos) {
            if (articulo.producto_id && articulo.producto?.nombre)
              nombresConfirmados[articulo.producto_id] =
                articulo.producto.nombre;
          }
          setNombres(nombresConfirmados);
        })
        .catch(() => {
          // Si no hay nombres confirmados, la vista conserva los identificadores públicos.
        });
    }
    /** Separa el perfil de costos del uso explícito del proveedor vial. */
    const pedirRuta = (conMedio: boolean) =>
      rutasApi.optimizar(
        {
          lista_id: listaSeleccionada,
          ...(conMedio && medio ? { medio_transporte: medio } : {}),
          ...(medioViaje
            ? {
                medio_transporte: medioViaje,
                ...(!conMedio || !medio ? { recorrido_estimado: true } : {}),
                ...(medioViaje === "vehiculo" &&
                rendimiento !== undefined &&
                precioLitro !== undefined
                  ? {
                      combustible: {
                        rendimiento_km_l: rendimiento,
                        precio_litro: precioLitro,
                      },
                    }
                  : {}),
              }
            : {}),
          ...(origen ? { origen } : {}),
        },
        controlador.signal,
      );
    /** Publica el resultado y completa nombres solo si hay artículos excluidos. */
    function publicarResultado(datos: RespuestaOptimizacion, aviso?: string) {
      if (controlador.signal.aborted) return;
      setEstado({
        tipo: "resultado",
        datos,
        firma,
        ...(aviso ? { aviso } : {}),
      });
      if (datos.no_cubiertos.length > 0) cargarNombres();
    }
    /** Publica el rechazo definitivo; los nombres solo complementan la cobertura. */
    function publicarError(errorObtenido: unknown) {
      if (controlador.signal.aborted) return;
      setEstado({ tipo: "error", error: errorObtenido, firma });
      if (productosSinCobertura(errorObtenido).length > 0) cargarNombres();
    }
    pedirRuta(true)
      .then((datos) => publicarResultado(datos))
      .catch((errorObtenido: unknown) => {
        if (controlador.signal.aborted) return;
        if (!medio || !debeDegradarAEstimada(errorObtenido)) {
          publicarError(errorObtenido);
          return;
        }
        // Un único reintento estimado: conserva el perfil de costos, no garantiza las mismas tiendas.
        pedirRuta(false)
          .then((datos) =>
            publicarResultado(datos, AVISO_RECORRIDO_NO_DISPONIBLE),
          )
          .catch(publicarError);
      });
    return () => controlador.abort();
  }, [
    listaID,
    revision,
    medio,
    origen,
    firma,
    medioViaje,
    rendimiento,
    precioLitro,
  ]);

  return {
    // No mostrar un resultado del perfil/origen anterior mientras se confirma el efecto.
    estado:
      estado.firma && estado.firma !== firma
        ? ({ tipo: "cargando" } as EstadoRuta)
        : estado,
    nombres,
    recalcular: () => setRevision((actual) => actual + 1),
  };
}
