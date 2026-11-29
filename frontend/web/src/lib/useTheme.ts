// Núcleo de modo oscuro: resolución inicial, aplicación sobre el documento y hook React con persistencia.
import { useEffect, useState } from 'react'

// ===== Constantes y tipos =====

export const CLAVE_TEMA = 'rutaahorro-tema'

export type TemaAplicacion = 'light' | 'dark'

type RaizDocumento = {
  classList: {
    toggle: (nombreClase: string, activo?: boolean) => void
  }
}

// ===== Funciones puras de tema =====

/** Determina el tema inicial priorizando la preferencia guardada y luego la del sistema. */
export function resolverTemaInicial(
  temaGuardado: string | null,
  prefiereOscuro: boolean,
): TemaAplicacion {
  if (temaGuardado === 'dark') return 'dark'
  if (temaGuardado === 'light') return 'light'
  return prefiereOscuro ? 'dark' : 'light'
}

/** Sincroniza la clase `.dark` en el elemento raíz del documento sin lanzar errores si es nulo. */
export function aplicarTemaDocumento(
  raiz: RaizDocumento | null,
  tema: TemaAplicacion,
): void {
  raiz?.classList.toggle('dark', tema === 'dark')
}

function leerPreferenciaSistema(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return window.matchMedia('(prefers-color-scheme: dark)').matches
}

function leerTemaGuardado(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(CLAVE_TEMA)
  } catch {
    return null
  }
}

function guardarTema(tema: TemaAplicacion): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(CLAVE_TEMA, tema)
  } catch {
    // Si el almacenamiento está bloqueado, el tema igual sigue operando en memoria.
  }
}

// ===== Hook de tema =====

/** Expone el estado del tema claro/oscuro, sincronizado con `.dark` y `localStorage`. */
export function useTheme() {
  const [tema, setTema] = useState<TemaAplicacion>(() =>
    resolverTemaInicial(leerTemaGuardado(), leerPreferenciaSistema()),
  )

  useEffect(() => {
    aplicarTemaDocumento(document.documentElement, tema)
  }, [tema])

  useEffect(() => {
    const manejarCambioAlmacenamiento = (eventoAlmacenamiento: StorageEvent) => {
      if (eventoAlmacenamiento.key !== CLAVE_TEMA) return
      setTema(
        resolverTemaInicial(
          eventoAlmacenamiento.newValue,
          leerPreferenciaSistema(),
        ),
      )
    }
    window.addEventListener('storage', manejarCambioAlmacenamiento)
    return () =>
      window.removeEventListener('storage', manejarCambioAlmacenamiento)
  }, [])

  const establecerTema = (nuevoTema: TemaAplicacion) => {
    guardarTema(nuevoTema)
    setTema(nuevoTema)
  }

  const alternarTema = () => {
    const siguienteTema: TemaAplicacion = tema === 'dark' ? 'light' : 'dark'
    establecerTema(siguienteTema)
  }

  return {
    tema,
    esOscuro: tema === 'dark',
    alternarTema,
    establecerTema,
  }
}
