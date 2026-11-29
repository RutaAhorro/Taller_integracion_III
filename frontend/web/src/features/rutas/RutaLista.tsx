// Conecta lista, origen y perfil con Motor; pide ubicación únicamente por acción explícita.
// Por defecto muestra la ruta estimada; el recorrido por calles (ORS) solo se
// pide al pulsar "Ver recorrido por calles", para no gastar cuota ni depender
// de ese proveedor al cambiar de medio u origen.
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bike, CarFront, Footprints } from "lucide-react";
import { ROUTES } from "@/app/routes";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/autenticacion/useAuth";
import {
  ErrorSolicitudRutas,
  esListaIDValida,
  mensajeErrorRuta,
  orientacionErrorRuta,
  productosSinCobertura,
  type MedioTransporte,
  type Combustible,
} from "./rutas-api";
import { MapaRuta } from "./MapaRuta";
import { SelectorOrigen } from "./SelectorOrigen";
import { ArticulosSinCobertura, ResultadoRuta } from "./ResultadoRuta";
import { useRutaLista, type EstadoRuta } from "./useRutaLista";

// ===== Supuestos editables del combustible; no representan precios en vivo =====
const RENDIMIENTO_INICIAL_KM_L = 12;
const PRECIO_INICIAL_LITRO = 1300;
const RENDIMIENTO_MINIMO_KM_L = 1;
const RENDIMIENTO_MAXIMO_KM_L = 100;
const PRECIO_MINIMO_LITRO = 1;
const PRECIO_MAXIMO_LITRO = 10000;
const PASO_RENDIMIENTO_KM_L = 0.1;
const PASO_PRECIO_LITRO = 1;
const AVISO_COMBUSTIBLE_INVALIDO = `Ingresa un rendimiento entre ${RENDIMIENTO_MINIMO_KM_L} y ${RENDIMIENTO_MAXIMO_KM_L} km/l y un precio entre ${PRECIO_MINIMO_LITRO} y ${PRECIO_MAXIMO_LITRO} CLP/l. No se aplicaron cambios.`;

/** Valida el borrador antes de modificar los supuestos usados en la ruta. */
export function combustibleValido(combustible: Combustible): boolean {
  return (
    Number.isFinite(combustible.rendimiento_km_l) &&
    Number.isFinite(combustible.precio_litro) &&
    combustible.rendimiento_km_l >= RENDIMIENTO_MINIMO_KM_L &&
    combustible.rendimiento_km_l <= RENDIMIENTO_MAXIMO_KM_L &&
    combustible.precio_litro >= PRECIO_MINIMO_LITRO &&
    combustible.precio_litro <= PRECIO_MAXIMO_LITRO
  );
}

const OPCIONES_TRANSPORTE: {
  valor: MedioTransporte;
  etiqueta: string;
  Icono: typeof CarFront;
}[] = [
  { valor: "vehiculo", etiqueta: "Vehículo particular", Icono: CarFront },
  { valor: "bicicleta", etiqueta: "Bicicleta", Icono: Bike },
  { valor: "pie", etiqueta: "A pie", Icono: Footprints },
];

/** Remonta el cálculo por cuenta y lista para no mostrar una recomendación de la selección anterior. */
export default function RutaLista() {
  const [parametros] = useSearchParams();
  const listaID = parametros.get("lista")?.trim() || null;
  const { user } = useAuth();
  return (
    <ContenidoRuta
      key={`${user?.id ?? ""}:${listaID ?? ""}`}
      listaID={listaID}
    />
  );
}

/** Distingue errores recuperables de sesión o negocio con acciones explícitas. */
export function EstadoRecomendacion({
  estado,
  nombres,
  recalcular,
}: {
  estado: EstadoRuta;
  nombres: Record<string, string>;
  recalcular: () => void;
}) {
  if (estado.tipo === "sin_lista" || estado.tipo === "lista_invalida")
    return (
      <section
        role={estado.tipo === "lista_invalida" ? "alert" : undefined}
        className="space-y-3 rounded-2xl border-2 border-dashed border-border bg-card p-6 sm:p-8"
      >
        <h2 className="text-xl font-bold">
          {estado.tipo === "lista_invalida"
            ? "El enlace de la lista no es válido"
            : "Empieza con tu lista de compra"}
        </h2>
        <p className="text-sm text-muted-foreground">
          Selecciona una lista para calcular su ruta. No se ha enviado ninguna
          solicitud de cálculo.
        </p>
      </section>
    );
  if (estado.tipo === "cargando")
    return (
      <section
        role="status"
        aria-live="polite"
        className="space-y-4 rounded-2xl border-2 border-border bg-card p-6"
      >
        <p className="font-semibold">Calculando la ruta de tu lista…</p>
        <p className="text-sm text-muted-foreground">
          Estamos consultando precios y comparando las tiendas disponibles.
        </p>
        <div
          aria-hidden="true"
          className="grid animate-pulse gap-3 sm:grid-cols-3"
        >
          {[1, 2, 3].map((indice) => (
            <div key={indice} className="h-20 rounded-xl bg-secondary" />
          ))}
        </div>
      </section>
    );
  if (estado.tipo === "resultado")
    return (
      <>
        {estado.aviso && (
          <p
            role="status"
            className="rounded-xl border border-border bg-secondary/60 px-4 py-3 text-sm"
          >
            {estado.aviso}
          </p>
        )}
        <ResultadoRuta datos={estado.datos} nombres={nombres} />
      </>
    );

  const codigo =
    estado.error instanceof ErrorSolicitudRutas ? estado.error.estado : null;
  return (
    <section
      role="alert"
      className="space-y-4 rounded-2xl border-2 border-border bg-card p-5 shadow-[4px_4px_0px_var(--color-border)] sm:p-7"
    >
      <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
        Revisa tu compra
      </p>
      <h2 className="text-lg font-bold">{mensajeErrorRuta(estado.error)}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        {orientacionErrorRuta(estado.error)}
      </p>
      {productosSinCobertura(estado.error).length > 0 && (
        <div className="space-y-3">
          <h3 className="font-semibold">Artículos sin cobertura en el radio</h3>
          <ArticulosSinCobertura
            identificadores={productosSinCobertura(estado.error)}
            nombres={nombres}
          />
        </div>
      )}
      {codigo === 401 ? (
        <Link to={ROUTES.LOGIN} className="underline">
          Ir a iniciar sesión
        </Link>
      ) : codigo === 400 ||
        codigo === 403 ||
        codigo === 404 ||
        codigo === 422 ? (
        <Link
          to={ROUTES.LISTAS}
          className="inline-block text-sm font-semibold underline underline-offset-4"
        >
          Revisar mis listas
        </Link>
      ) : (
        <Button variant="outline" onClick={recalcular}>
          Reintentar cálculo
        </Button>
      )}
    </section>
  );
}

/** El enlace de regreso conserva la selección; recalcular nunca modifica la lista. */
function ContenidoRuta({ listaID }: { listaID: string | null }) {
  const seleccionValida = esListaIDValida(listaID);
  const [medioTransporteSeleccionado, setMedioTransporteSeleccionado] =
    useState<MedioTransporte>("vehiculo");
  const [combustible, setCombustible] = useState<Combustible>({
    rendimiento_km_l: RENDIMIENTO_INICIAL_KM_L,
    precio_litro: PRECIO_INICIAL_LITRO,
  });
  const [avisoCombustible, setAvisoCombustible] = useState("");
  // null = ruta estimada; un medio solo se fija con la acción explícita.
  const [medioSolicitado, setMedioSolicitado] =
    useState<MedioTransporte | null>(null);
  const [origen, setOrigen] = useState<{ lat: number; lon: number } | null>(
    null,
  );
  const [ubicando, setUbicando] = useState(false);
  const [seleccionandoOrigen, setSeleccionandoOrigen] = useState(false);
  const [origenManual, setOrigenManual] = useState(false);
  const [precisionUbicacion, setPrecisionUbicacion] = useState<number | null>(
    null,
  );
  const [avisoUbicacion, setAvisoUbicacion] = useState("");
  const solicitudUbicacion = useRef(0);
  useEffect(
    () => () => {
      solicitudUbicacion.current++;
    },
    [],
  );
  const { estado, nombres, recalcular } = useRutaLista(
    listaID,
    medioSolicitado ?? undefined,
    origen,
    { medio: medioTransporteSeleccionado, combustible },
  );
  const recorridoVialVigente =
    estado.tipo === "resultado" &&
    estado.datos.fuente_recorrido === "ors_osm" &&
    estado.datos.medio_transporte === medioTransporteSeleccionado;
  /** Pide el recorrido por calles una vez; repetir el mismo medio reintenta tras un fallo. */
  function verRecorridoPorCalles() {
    if (medioSolicitado === medioTransporteSeleccionado) recalcular();
    else setMedioSolicitado(medioTransporteSeleccionado);
  }
  /** Cambiar el origen vuelve a la ruta estimada para no consultar ORS por cada cambio. */
  function cambiarOrigen(punto: { lat: number; lon: number } | null) {
    setOrigen(punto);
    setMedioSolicitado(null);
  }
  /** Solicita permiso sin persistir coordenadas ni consultar ubicación al entrar. */
  function usarUbicacion() {
    setSeleccionandoOrigen(false);
    if (!navigator.geolocation) {
      setAvisoUbicacion(
        "Este navegador no permite obtener tu ubicación. Puedes usar el centro de Temuco.",
      );
      return;
    }
    const numeroSolicitud = ++solicitudUbicacion.current;
    setUbicando(true);
    setAvisoUbicacion("");
    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        if (numeroSolicitud !== solicitudUbicacion.current) return;
        setUbicando(false);
        cambiarOrigen({
          lat: posicion.coords.latitude,
          lon: posicion.coords.longitude,
        });
        setOrigenManual(false);
        setPrecisionUbicacion(posicion.coords.accuracy);
        setAvisoUbicacion(
          `El navegador indicó una ubicación (precisión aproximada: ${Math.round(posicion.coords.accuracy)} m). Confirma el marcador O en el mapa; en un computador puede no corresponder a tu posición física exacta.`,
        );
      },
      (errorObtenido) => {
        if (numeroSolicitud !== solicitudUbicacion.current) return;
        setUbicando(false);
        setAvisoUbicacion(
          errorObtenido.code === 1
            ? "No concediste permiso de ubicación. Se conserva el origen indicado; puedes elegir el centro de Temuco."
            : "No se pudo obtener tu ubicación. Se conserva el origen indicado.",
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  }
  /** Resumen del origen actual para el encabezado del panel de ajustes. */
  const origenResumen = origen
    ? origenManual
      ? "Punto elegido en el mapa"
      : "Ubicación indicada desde este navegador"
    : "Centro de Temuco (por defecto)";
  /** Muestra el medio usado en la ruta o el estado estimado cuando no hay recorrido vial. */
  const modoResumen =
    estado.tipo === "resultado" &&
    estado.datos.fuente_recorrido === "ors_osm" &&
    estado.datos.medio_transporte !== undefined
      ? (OPCIONES_TRANSPORTE.find(
          (opcion) => opcion.valor === estado.datos.medio_transporte,
        )?.etiqueta ?? "Medio de transporte")
      : "Estimado";
  return (
    <div className="relative flex h-full w-full flex-1 overflow-hidden bg-background">
      <main className="relative z-10 mx-auto flex w-full max-w-[1600px] flex-1 flex-col overflow-hidden px-4 py-6 md:px-6">
        <div className="min-h-0 flex-1 overflow-y-auto pb-2 pr-1 -mr-1 scrollbar-hide">
          <div className="mx-auto w-full max-w-5xl space-y-6 p-4 pb-24 md:px-8 md:pt-8 md:pb-16">
            <header className="relative isolate overflow-hidden rounded-xl border-2 border-border bg-primary px-6 py-3 text-primary-foreground shadow-[8px_8px_0px_var(--color-border)] sm:px-8 md:py-4">
              <div
                className="absolute inset-0 -z-20 bg-[url('/images/dashboard-seamless.jpg')] bg-cover bg-center opacity-25 dark:bg-[url('/images/dashboard-seamless-dark.jpg')] dark:opacity-20"
                aria-hidden="true"
              />
              <div
                className="absolute inset-0 -z-10 bg-primary/85"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-y-0 right-0 z-0 hidden w-[38%] overflow-hidden sm:block"
                aria-hidden="true"
              >
                <img
                  src="/mapa_isometrico_ruta_supermercado.png"
                  alt=""
                  className="absolute -bottom-[25%] -right-[28%] w-[135%] max-w-none opacity-35 grayscale mix-blend-multiply"
                />
              </div>
              <div className="relative z-10 max-w-2xl space-y-4">
                <span className="inline-flex rounded-full border border-primary-foreground/30 bg-primary-foreground/10 px-3 py-1 text-xs font-bold">
                  Tu lista, tienda por tienda
                </span>
                <h1 className="font-display text-xl font-extrabold text-balance sm:text-2xl">
                  Ruta recomendada
                </h1>
                <div className="flex flex-wrap items-center gap-4">
                  <Link
                    className="font-semibold underline underline-offset-4"
                    to={
                      seleccionValida
                        ? `${ROUTES.LISTAS}?lista=${encodeURIComponent(listaID)}`
                        : ROUTES.LISTAS
                    }
                  >
                    {seleccionValida ? "Volver a mi lista" : "Ir a mis listas"}
                  </Link>
                  {estado.tipo === "resultado" && (
                    <Button
                      variant="outline"
                      onClick={recalcular}
                      className="border-primary-foreground/40 bg-primary-foreground/10 text-primary-foreground hover:bg-primary-foreground/20 hover:text-primary-foreground"
                    >
                      Recalcular ruta
                    </Button>
                  )}
                </div>
              </div>
            </header>
            {seleccionValida && (
              <details className="space-y-3 rounded-xl border border-border bg-card px-4 py-2.5">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-lg py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 truncate">
                    Ajustes de viaje · Origen: {origenResumen} · Modo:{" "}
                    {modoResumen}
                  </span>
                  <span className="shrink-0 rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    Cambiar
                  </span>
                </summary>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2
                      id="medio-transporte-titulo"
                      className="font-display text-lg font-bold"
                    >
                      Medio de transporte
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      La ruta se muestra estimada. Elige cómo viajar y pulsa
                      “Ver recorrido por calles” para trazarla en el mapa con
                      ese perfil, hasta tres tiendas y regreso al origen.
                    </p>
                  </div>
                  <span className="rounded-full border border-border bg-secondary/60 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    Recorrido vial
                  </span>
                </div>
                <fieldset>
                  <legend className="sr-only">
                    Elige un medio de transporte
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {OPCIONES_TRANSPORTE.map(({ valor, etiqueta, Icono }) => (
                      <label
                        key={valor}
                        className={`flex min-h-14 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors focus-within:ring-4 focus-within:ring-ring/20 ${medioTransporteSeleccionado === valor ? "border-primary bg-primary/10 text-foreground" : "border-border bg-card hover:border-primary/50"}`}
                      >
                        <input
                          type="radio"
                          name="medio-transporte"
                          value={valor}
                          checked={medioTransporteSeleccionado === valor}
                          onChange={() => {
                            setMedioTransporteSeleccionado(valor);
                            setMedioSolicitado(null);
                          }}
                          className="sr-only"
                        />
                        <span className="grid size-9 shrink-0 place-items-center rounded-md bg-secondary text-primary">
                          <Icono className="size-5" aria-hidden="true" />
                        </span>
                        <span>{etiqueta}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                {medioTransporteSeleccionado === "vehiculo" && (
                  <form
                    className="flex flex-wrap items-end gap-3"
                    onInvalid={() =>
                      setAvisoCombustible(AVISO_COMBUSTIBLE_INVALIDO)
                    }
                    onInput={() => setAvisoCombustible("")}
                    onSubmit={(evento) => {
                      evento.preventDefault();
                      const formulario = new FormData(evento.currentTarget);
                      const rendimiento = Number(formulario.get("rendimiento"));
                      const precio = Number(formulario.get("precio"));
                      if (
                        !combustibleValido({
                          rendimiento_km_l: rendimiento,
                          precio_litro: precio,
                        })
                      ) {
                        setAvisoCombustible(AVISO_COMBUSTIBLE_INVALIDO);
                        return;
                      }
                      setAvisoCombustible("");
                      setCombustible({
                        rendimiento_km_l: rendimiento,
                        precio_litro: precio,
                      });
                    }}
                  >
                    <label className="text-sm">
                      Rendimiento (km/l)
                      <input
                        className="ml-2 w-24 rounded border border-border p-2"
                        name="rendimiento"
                        type="number"
                        min={RENDIMIENTO_MINIMO_KM_L}
                        max={RENDIMIENTO_MAXIMO_KM_L}
                        step={PASO_RENDIMIENTO_KM_L}
                        required
                        defaultValue={combustible.rendimiento_km_l}
                      />
                    </label>
                    <label className="text-sm">
                      Combustible (CLP/l)
                      <input
                        className="ml-2 w-28 rounded border border-border p-2"
                        name="precio"
                        type="number"
                        min={PRECIO_MINIMO_LITRO}
                        max={PRECIO_MAXIMO_LITRO}
                        step={PASO_PRECIO_LITRO}
                        required
                        defaultValue={combustible.precio_litro}
                      />
                    </label>
                    <Button type="submit" variant="outline">
                      Aplicar combustible
                    </Button>
                    {avisoCombustible && (
                      <p role="alert" className="w-full text-sm">
                        {avisoCombustible}
                      </p>
                    )}
                    <p className="w-full text-xs text-muted-foreground">
                      Valores de ejemplo editables, no precios en vivo. El
                      combustible de ida y regreso interviene al elegir las
                      tiendas.
                    </p>
                  </form>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    onClick={verRecorridoPorCalles}
                    disabled={
                      estado.tipo === "cargando" || recorridoVialVigente
                    }
                  >
                    Ver recorrido por calles
                  </Button>
                  {estado.tipo === "resultado" &&
                    estado.datos.fuente_recorrido === "ors_osm" &&
                    !recorridoVialVigente && (
                      <p className="text-xs text-muted-foreground">
                        El mapa muestra el medio calculado antes; pulsa el botón
                        para trazar el medio elegido.
                      </p>
                    )}
                </div>
                <div className="space-y-3 border-t border-border pt-3">
                  <p className="text-sm">
                    <strong>Punto de partida:</strong>{" "}
                    {origen
                      ? origenManual
                        ? "Punto elegido en el mapa"
                        : "Ubicación indicada desde este navegador"
                      : "Centro de Temuco (por defecto)"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      onClick={usarUbicacion}
                      disabled={ubicando}
                    >
                      {ubicando
                        ? "Obteniendo ubicación…"
                        : "Usar mi ubicación actual"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        solicitudUbicacion.current++;
                        setUbicando(false);
                        setSeleccionandoOrigen(true);
                      }}
                    >
                      Elegir punto de partida en el mapa
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        solicitudUbicacion.current++;
                        setUbicando(false);
                        cambiarOrigen(null);
                        setOrigenManual(false);
                        setSeleccionandoOrigen(false);
                        setPrecisionUbicacion(null);
                        setAvisoUbicacion("Se usará el centro de Temuco.");
                      }}
                    >
                      Usar centro de Temuco
                    </Button>
                  </div>
                  {seleccionandoOrigen && (
                    <SelectorOrigen
                      inicial={origen}
                      cancelar={() => setSeleccionandoOrigen(false)}
                      confirmar={(punto) => {
                        solicitudUbicacion.current++;
                        setUbicando(false);
                        cambiarOrigen(punto);
                        setOrigenManual(true);
                        setPrecisionUbicacion(null);
                        setSeleccionandoOrigen(false);
                        setAvisoUbicacion(
                          "Punto de partida confirmado en el mapa. Se recalcula la ruta estimada desde ese lugar.",
                        );
                      }}
                    />
                  )}
                  <p className="text-xs text-muted-foreground">
                    La ubicación solo se solicita con tu permiso y no se guarda
                    en tu perfil
                  </p>
                  <details className="text-xs text-muted-foreground">
                    <summary className="cursor-pointer py-2">
                      Más información
                    </summary>
                    <p>
                      Al pedir el recorrido por calles, el Motor envía el origen
                      y las sucursales a openrouteservice. Los mapas cargan
                      teselas desde los servidores de OpenStreetMap, que reciben
                      la zona visible y la dirección IP de tu navegador. En
                      cualquier dispositivo se necesita HTTPS o localhost para
                      obtener tu ubicación. Se solicita una sola lectura al
                      pulsar el botón; no se sigue tu movimiento.
                    </p>
                  </details>
                  {avisoUbicacion && (
                    <p role="status" className="text-sm">
                      {avisoUbicacion}
                    </p>
                  )}
                </div>
              </details>
            )}
            <EstadoRecomendacion
              estado={estado}
              nombres={nombres}
              recalcular={recalcular}
            />
            {estado.tipo === "resultado" &&
              estado.datos.ruta.paradas.length > 0 && (
                <MapaRuta
                  datos={estado.datos}
                  origenManual={origenManual}
                  precisionMetros={origen ? precisionUbicacion : null}
                  onPedirRecorridoVial={verRecorridoPorCalles}
                />
              )}
          </div>
        </div>
      </main>
    </div>
  );
}
