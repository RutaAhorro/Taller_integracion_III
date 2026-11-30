# Alcance del MVP frente a la propuesta (29-11-2026)

Este documento consolida **qué es el MVP, qué quedó como propuesta y por qué se recortó**. Es la vista de defensa del proyecto: los identificadores `RN-xx`, `RF-xx` y `RNF-xx` se conservan sin renumerar y sus descripciones normativas siguen en [Requisitos](Requisitos/README.md).

**Estado real:** el backend y las rutas de API están integrados de punta a punta. Faltan **solo ajustes de visualización en el frontend**; no funcionalidad de backend pendiente. Si este documento contradice al código, al SQL o a `docker-compose.yml`, prevalece el repositorio.

## 1. Objetivo de la aplicación

RutaAhorro responde una pregunta concreta: **dada una lista de compras y un punto de partida, ¿en qué supermercados conviene comprar, en qué orden visitarlos y cuánto cuesta en total?** Para eso:

1. ingiere precios obtenidos por scraping de cadenas reales, de forma idempotente;
2. los compara por producto y por equivalente exacto de EAN entre sucursales físicas;
3. calcula el costo total como `productos + desplazamiento`, con stock confirmado;
4. ofrece un asistente que recomienda productos reales del catálogo, sin inventar precios ni stock;
5. muestra el resultado en el navegador, con origen, paradas, total y ahorro.

El objetivo académico es demostrar una arquitectura de **microservicios por dominio** detrás de un Gateway único, desplegada con un solo `docker compose up` y compatible con las cuotas del clúster de Kubernetes del curso.

## 2. Estado del MVP por componente

| Componente | Estado | Nota |
| --- | --- | --- |
| Gateway, Identidad, Catálogo, Control de scraping | Implementado | Enrutados por `/api/v1`, con roles de base de datos separados |
| Motor de rutas y listas | Implementado | Listas, carrito, artículos, optimización y trazado ORS opcional |
| IA conversacional | Implementado | `POST /api/v1/chat`, Groq principal con respaldo Gemini |
| Scraper Go | Implementado | Corre en Compose; en el manifiesto K8s está en 0 réplicas por cuota |
| Bot de Discord | Implementado | Interfaz operativa; manifiesto con 1 réplica (confirmar réplicas en el clúster en vivo) |
| Frontend | Funcional, **pendiente solo de visualización** | Ya consume catálogo, carrito, listas, chat, ruta y administración |
| Misiones, planes, historial, preferencias dietéticas | Fuera del MVP | Pantallas o tablas reservadas, sin backend funcional |

## 3. Reglas de negocio: MVP frente a lo propuesto

| Regla | MVP implementado | Propuesto / fuera de alcance |
| --- | --- | --- |
| RN-00 Mejor alternativa | Mínimo `precio de productos + costo de desplazamiento`, con stock confirmado y hasta 3 tiendas. Compara contra la mejor tienda sola. | Presupuesto del usuario y restricciones dietéticas: fuera de alcance. |
| RN-01 Vigencia de precios | `CATALOGO_DISPONIBILIDAD_ANTIGUEDAD_MAXIMA=2160h` (90 días) en la configuración actual; los precios vencidos se ocultan. | La propuesta original era 48 h. Solo se puede volver a ese valor con scraping fresco periódico; con la instantánea de demo marcaría todo como vencido. |
| RN-02 Stock | Sin stock se excluye de la ruta y se informa; nunca se elimina en silencio. | Igual en la propuesta. |
| RN-06 Validación de la IA | Pipeline anti-alucinación: extraer → filtrar en Catálogo por HTTP → redactar solo con datos validados. | Igual en la propuesta. |
| RN-07 Límites de locales | Máximo 3 paradas (`RUTAS_MAX_PARADAS`). | Ampliable por configuración en una iteración futura. |
| RN-08 Umbral de rentabilidad | `RUTAS_UMBRAL_AHORRO=500` CLP; si la diferencia no supera el umbral, se recomienda una sola tienda. | El umbral ya es configurable; no requiere cambio de diseño. |
| RN-11 Control de acceso | Roles `registrado`, `colaborador` y `admin`; invitado solo lee. Cada servicio autoriza sus rutas. | Cuota de IA por rol: propuesta, no implementada. |
| RN-14 Capacidad de proceso | Máximo 30 artículos por cálculo (`RUTAS_MAX_ARTICULOS`). | Igual en la propuesta. |
| RN-20 Monto mínimo | Diferido: no se rechaza una lista por subtotal bajo. | Propuesta: sugerir agregar productos cuando el subtotal sea menor al mínimo. |
| RN-22 Medio de transporte | `vehiculo`, `bicicleta` o `pie`. En vehículo, 12 km/L y $1.300/L son **supuestos editables**, no una cotización vigente. | Precio real de combustible desde CNE/Energía Abierta y transporte público basado en GTFS/OpenTripPlanner. |
| RN-25 / RN-26 Misiones | Fuera de alcance. | Puntos y tokens de IA por validar precios: propuesta de crowdsourcing. |
| Sesión | JWT HS256 en cookie HttpOnly `jwt`, 24 h, sin refresh. Login local desactivado por defecto; ingreso con Google. | Access token de 15 min con refresh de 7 días, según la especificación original. |

La fórmula de desplazamiento vigente es:

```text
distancia_km   = Σ Haversine(tramo) × RUTAS_FACTOR_DISTANCIA   (modo estimado)
               o Matrix de OpenRouteService                    (modo vial)
costo_traslado = (distancia_km ÷ rendimiento_km_l) × precio_litro
total          = costo_productos + costo_traslado
ahorro         = total de la mejor tienda sola − total de la ruta elegida
```

En modo vial, `Directions` entrega la geometría **después** de elegir las tiendas: no altera la comparación. El precio de combustible **no se consulta a la CNE**; se informa como supuesto editable en `parametros.combustible`.

## 4. Alcance por dominio

| Dominio | Entra en el MVP | Queda como propuesta |
| --- | --- | --- |
| Catálogo | Búsqueda, filtros, detalle, administración de fuentes, ingesta idempotente, equivalencia por EAN, precios comparables y disponibilidad internos. | Vista agrupada del mismo producto en varias tiendas, herramienta manual de homologación, `url_producto` en la API pública. |
| Identidad | Login con Google, perfil, direcciones, administración de usuarios y logout en servidor. | Registro/local habilitable, verificación de correo, envío de correos y recuperación pública de token. |
| Listas y carrito | CRUD de listas, artículos con idempotencia, carrito persistente y guardado como lista. | Historial de compras, listas compartidas. |
| IA | Chat con tarjetas de productos reales, filtros extraídos y explicación sobre datos validados. | Recetas con restricciones dietéticas, cuota de tokens por rol, misiones. |
| Motor de rutas | Origen opcional (centro de Temuco), hasta 3 tiendas, orden de visita, ahorro neto con combustible, mapa con teselas OSM y recorrido vial opcional con ORS. | Horarios de sucursales, transporte público, peajes, estacionamiento, tiempos reales, límite por plan, historial de cálculos. |
| Scraping | Trabajos, outbox en PostgreSQL, publicación en Redis Streams, worker Go con spool SQLite y reentrega idempotente a Catálogo. | Más cadenas y ejecución continua en el clúster (hoy 0 réplicas por cuota). |
| Administración | Usuarios, fuentes de scraping y panel básico. | Métricas completas por servicio: uso de IA, ahorro promedio y productos más agregados. |
| Monetización | Fuera de alcance. | Planes `basico`/`premium`, comisiones y tarjetas de fidelidad. |

## 5. Recortes justificados

- **Login solo con Google:** delega la identidad a un proveedor externo y evita mantener correo/SMTP. El código local existe, pero está desactivado por defecto (`AUTH_LOCAL_HABILITADO=false`).
- **Misiones, historial, planes, onboarding y preferencias dietéticas:** se ocultan o quedan como tablas reservadas para no dejar pantallas a medias.
- **CNE / Energía Abierta no se consulta:** evita una dependencia externa adicional y sus condiciones de uso; el motor usa valores editables y los muestra como supuestos.
- **Transporte público, horarios, peajes y estacionamiento:** fuera por complejidad y por las cuotas del clúster del curso.
- **Vigencia ampliada a 2160 h:** el catálogo de demo es una instantánea; con 48 h todos los precios aparecerían vencidos y la ruta respondería 422.
- **Worker de scraping en 0 réplicas en Kubernetes:** el namespace tiene 2 CPU, 2 GB y 12 pods de límite. Está probado y se despliega cuando hay cuota; en Compose corre por defecto.
- **Métricas por servicio:** quedan como *Could*; el panel admin muestra lo que los endpoints ya entregan.
- **TLS en Ingress sin verificar:** los manifiestos no declaran bloque `tls`. Se depende de lo que entregue el clúster del curso; queda por confirmar (RNF-11).
- **Diagramas PNG:** se conservan como históricos/diseño objetivo; otro compañero los está actualizando. Los diagramas vigentes son los Mermaid de [Arquitectura](Arquitectura/README.md).

## 6. Flujo de punta a punta

1. **Ingreso:** el usuario pulsa “Continuar con Google”; `POST /api/v1/auth/google` valida el `id_token` y devuelve la cookie `jwt` (HttpOnly, 24 h).
2. **Catálogo:** `GET /api/v1/productos?...` muestra precios por cadena con filtros de categoría y búsqueda por frase.
3. **Carrito y lista:** el carrito persistente se guarda como lista; `POST /api/v1/listas` y `POST /api/v1/listas/{id}/articulos` (con `Idempotency-Key`) dejan los artículos listos.
4. **Chat:** `POST /api/v1/chat` extrae filtros, busca candidatos en Catálogo y devuelve tarjetas con datos validados.
5. **Ruta:** `POST /api/v1/rutas/optimizar` consulta precios comparables, elige tiendas y orden, calcula ahorro neto y, si se pide, muestra el recorrido por calles sobre teselas OSM.
6. **Administración:** un correo en `ADMIN_EMAILS` entra al panel de usuarios y fuentes de scraping.

La verificación ejecutable es `bash scripts/recorrido_mvp.sh`: **6 pasos** (cookie JWT de prueba o registro local, búsqueda, lista, artículo, chat y optimización). No imprime secretos ni cookies. La comprobación de solo lectura con datos reales es `bash scripts/demo/probar_ruta.sh`.

## 7. Recorrido en código

| Paso | Frontend | Gateway | Servicio | Datos |
| --- | --- | --- | --- | --- |
| Login | `src/features/autenticacion/AuthContext.tsx` | `backend/gateway/internal/config/config.go` (prefijos) y `internal/api/pasarela.go` | `backend/identidad/internal/api/rutas.go`, `auth.go`; `internal/services/auth.go` | `api.usuarios` (`app_identity`), Redis para límite por IP |
| Catálogo | `src/features/catalogo/products-api.ts` | `/api/v1/productos` → Catálogo | `backend/catalogo/internal/api/rutas.go` | `scraper.cadenas_supermercado`, `sucursales_supermercado`, `productos_crudos`, `capturas_precios` (`app_catalogo`) |
| Carrito y lista | `src/features/catalogo/carrito-api.ts`, `src/features/listas/listas-api.ts` | `/api/v1/listas` → Motor | `backend/motor_rutas/internal/httpapi/server.go`, `rutas.go` | `rutas.carritos`, `listas_compras`, `articulos_lista_compras`, `lotes_articulos_aplicados` (`app_rutas`) |
| Chat | `src/features/chat/useChatbot.ts` | `/api/v1/chat` → IA | `backend/ia_conversacional/app/api/chat.py`, `app/services/fallback.py`, `app/repositories/catalogo.py` | Sin BD propia; consulta Catálogo por HTTP |
| Ruta | `src/features/rutas/rutas-api.ts`, `MapaRuta.tsx` | `/api/v1/rutas` → Motor | `backend/motor_rutas/internal/httpapi/rutas.go`, `internal/optimizacion/`, `internal/vial/ors.go` | Catálogo interno (`precios-comparables`) y ORS solo en modo vial |
| Scraping | Panel admin y bot | `/api/v1/scraper` → Control | `backend/control_scraping/internal/api/rutas.go`, `internal/services/entregas.go`, `internal/repositories/ejecuciones.go`; `backend/scraper_go/internal/worker/worker.go` | `scraper.trabajos_scraper`, `entregas_trabajos`, `entregas_ingesta`, `lotes_catalogo`; Redis Streams `scraper:jobs:stream` |
| Arranque y permisos | `docker-compose.yml`, `frontend/web/nginx.conf` | `backend/gateway/internal/api/salud.go` | `infrastructure/db/init.sql`, `06_propiedad_permisos.sql` | Un solo PostgreSQL/PostGIS con esquemas `api`, `rutas`, `scraper` |

El Router real está en `frontend/web/src/app/router.tsx`: `/dashboard`, `/producto/:id`, `/listas`, `/route`, `/chat`, `/profile` y `/admin`. `/planes`, `/colaborador` e `/history` redirigen al catálogo.

## 8. Servicios externos

| Integración | Uso real | Configuración (solo nombres) | Estado |
| --- | --- | --- | --- |
| Google Identity | Valida firma, audiencia, emisor y `email_verified` del `id_token` | `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID` | MVP |
| OpenRouteService | Matrix para elegir tiendas y Directions para la geometría, solo en modo vial explícito | `RUTAS_ORS_URL`, `RUTAS_ORS_API_KEY` | MVP opcional |
| Groq / Gemini | Extrae filtros y redacta la explicación del chat; Groq principal, Gemini respaldo | `GROQ_API_KEY`, `GEMINI_API_KEY` | MVP |
| Catálogo interno por HTTP | Motor consulta precios comparables; IA busca y valida disponibilidad; Control reenvía lotes | `CATALOGO_CONSULTA_TOKEN`, `CATALOGO_INTERNAL_TOKEN` | MVP (nunca expuesto al navegador) |
| Redis | Límites de autenticación y outbox/cola `scraper:jobs:stream` | Variables de Redis compartidas | MVP |
| OpenStreetMap / Leaflet | Teselas del mapa de la ruta, cargadas por el navegador | — | MVP |
| Discord / GitHub Webhook | Comandos operativos (`!ping`, `!scrapear`, `!help`) y avisos de push | `DISCORD_BOT_TOKEN`, `DISCORD_CHANNEL_ID`, `DISCORD_PUSH_CHANNEL_ID` | MVP operativo |
| CNE / Energía Abierta | **No se consulta.** Precio de combustible editable con valores por defecto. | `RUTAS_*` (ver README de Motor) | Propuesta |
| OpenTripPlanner / GTFS | Transporte público y horarios | — | Propuesta |

## 9. Diagramas vigentes

Los diagramas que describen el sistema implementado son los Mermaid de `docs/Arquitectura/`: [arquitectura actual](Arquitectura/07_Arquitectura_actual.md), [flujo de una petición](Arquitectura/03_Flujo_de_una_peticion.md), [calcular ruta](Arquitectura/08_Flujo_calcular_ruta.md), [modelo de datos](Arquitectura/09_Modelo_de_datos_MVP.md) y [flujo de usuario](Arquitectura/10_Flujo_de_usuario_MVP.md). Los PNG de `docs/Diagramas/` se mantienen sin cambios como históricos o diseño objetivo.

## 10. Limitaciones técnicas y aprendizaje del curso

- **Un solo clúster con cuota estricta:** 2 CPU, 2 GB y 12 pods por namespace. De ahí vienen las 0 réplicas del worker de scraping, los HPA acotados (Identidad y Control 1–4, Catálogo y Motor 1–2) y las imágenes ligeras (`alpine`, `slim`, `distroless`).
- **Persistencia única, aislamiento por roles:** una PostgreSQL/PostGIS con esquemas `api`, `rutas` y `scraper`. No hay SQL cruzado entre dominios: se comunican por HTTP con tokens de servicio.
- **El Gateway no decide:** solo enruta por prefijo y limpia cabeceras de identidad; cada servicio valida la cookie `jwt`.
- **Idempotencia y recuperación:** outbox en PostgreSQL para publicar trabajos y reenviar lotes; la ingesta de Catálogo usa recibos de lote para no duplicar datos.
- **Secretos fuera del navegador:** tokens internos y claves de proveedores no se envían al frontend; solo `VITE_*` son públicas por diseño.
- **Sesión deliberadamente simple:** JWT de 24 h sin refresh, para reducir superficie frente al par access/refresh de la especificación original.
- **Distancias honestas:** sin modo vial se rotula todo como estimado; con ORS se aclara que tampoco es medición en vivo y que las polilíneas son codificadas.
- **Sin TLS declarado en Ingress:** queda como verificación pendiente del entorno del curso.
- **Build del frontend:** `npm run build` tolera errores de `tsc`; la comprobación de tipos se ejecuta por separado.

## 11. Implementación a futuro

1. Cerrar los ajustes de visualización pendientes en el frontend.
2. Consultar el precio real del combustible a CNE/Energía Abierta con caché y respaldo explícito.
3. Transporte público con OpenTripPlanner/GTFS y horarios de sucursales.
4. Vista agrupada del mismo producto entre cadenas y exposición de `url_producto` en la API pública.
5. Panel de métricas completo: éxito de scraping, uso de IA, ahorro promedio y artículos más agregados.
6. Verificación de correo, envío de correos y solicitud pública de recuperación, si el alcance lo permite.
7. Habilitar réplicas del worker de scraping en el clúster cuando haya cuota.
8. Misiones de colaborador, planes, historial y preferencias dietéticas como un incremento nuevo, no como pantallas simuladas.
