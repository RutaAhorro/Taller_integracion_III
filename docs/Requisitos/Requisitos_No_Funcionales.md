# Requisitos no funcionales

Condiciones que el sistema debe cumplir, más allá de sus funciones. Los
identificadores `RNF-xx` son los del documento de requerimientos v2.5 y **no se
renumeran**. Cada requisito tiene una sola condición; la estrategia indica cómo
se cumple en el MVP vigente (29-11-2026).

La vista comparativa con la propuesta original y las limitaciones del curso están
en [Alcance del MVP frente a la propuesta](../ALCANCE_MVP_VS_PROPUESTO.md).

## Scraping y actualización

| ID | Requisito | Condición | Cómo se cumple hoy |
| --- | --- | --- | --- |
| RNF-01 | Extracción concurrente | La extracción no bloquea las demás operaciones | Implementado: Scraper Go como worker separado, con trabajos por Redis Streams |
| RNF-02 | Integridad de la información | Si la tienda se cae a mitad de la extracción, no se pierden los precios anteriores | Implementado: ingesta transaccional e idempotente en Catálogo ([D07](../Decisiones/07_Ingesta_idempotente.md)) |
| RNF-03 | Frecuencia de actualización | Las actualizaciones masivas corren en horarios de baja demanda, sin detener la plataforma | Implementado: CronJob `scraping-scheduler` (`infrastructure/k8s/control-scraping/cronjob.yaml`) a las 03:00 de `America/Santiago` (horario configurable). Encola las cinco cadenas por `Service/api` con `SCRAPING_SERVICE_TOKEN` desde Secret ([guía](../Guias/GUIA_CONTROL_SCRAPING_DESACOPLADO.md#programación-de-actualizaciones-sup-366)) |
| RNF-04 | Incorporación de fuentes | Agregar un supermercado no afecta a los ya integrados | Implementado: un archivo por cadena (spider y parser) en `scraper_go/internal/extraccion/` |

## IA y servicios externos

| ID | Requisito | Condición | Cómo se cumple hoy |
| --- | --- | --- | --- |
| RNF-05 | Límite de acción de la IA | La IA nunca modifica, infiere ni altera precios ni disponibilidad | Implementado: patrón anti-alucinación de las [reglas de negocio](Reglas_de_Negocio.md). *Cambio:* la versión original limitaba la IA a normalizar nombres; hoy también extrae filtros y redacta recetas, siempre sobre datos validados |
| RNF-06 | Resiliencia de servicios externos | Si la IA o un servicio externo rechaza peticiones, el sistema se recupera sin caerse | Parcial: Groq principal con respaldo Gemini (`app/services/fallback.py`). ORS sin respuesta devuelve 503 en modo vial, sin caída silenciosa a líneas rectas |

## Mapas y ubicación

| ID | Requisito | Condición | Cómo se cumple hoy |
| --- | --- | --- | --- |
| RNF-07 | Cálculo realista del desplazamiento | El costo se calcula por calles reales y según el medio de transporte | Parcial: con `medio_transporte` y sin `recorrido_estimado` se usa Matrix/Directions de OpenRouteService. El modo por defecto sigue siendo Haversine × factor declarado y se rotula como estimado ([D11](../Decisiones/11_Motor_de_rutas_en_Go.md)) |
| RNF-08 | Privacidad geográfica | La ubicación exacta del usuario no se guarda de forma persistente después del cálculo | Implementado: las coordenadas viajan en la solicitud y no se guardan ni se registran en logs (SUP-316, SUP-338) |

## Visualización

| ID | Requisito | Condición | Cómo se cumple hoy |
| --- | --- | --- | --- |
| RNF-09 | Agrupación visual de precios | El mismo producto de distintas tiendas se muestra en una sola vista comparativa | Parcial: equivalencia por EAN (SUP-244) y precios comparables por HTTP; la vista agrupada queda pendiente (SUP-254) |
| RNF-10 | Retroalimentación visual | Los cálculos largos muestran un indicador de carga | Implementado en las pantallas del recorrido (SUP-330, SUP-261). Quedan ajustes visuales de frontend, sin cambios de backend |

## Seguridad y comunicaciones

| ID | Requisito | Condición | Cómo se cumple hoy |
| --- | --- | --- | --- |
| RNF-11 | Protección de comunicaciones | Toda comunicación entre cliente y servidor va cifrada | **Sin verificar:** los manifiestos de Ingress no declaran TLS. Confirmar si el clúster del curso entrega HTTPS por su cuenta |
| RNF-12 | Protección de acceso | Los puntos críticos resisten la automatización y la fuerza bruta | Implementado: rate limit en Redis para login, registro y Google; contraseñas con bcrypt ([D08](../Decisiones/08_Rate_limit_falla_cerrado.md)) |

## Restricciones del entorno

- **Todo corre en el clúster de Kubernetes del curso**, con cuotas estrictas de
  memoria y CPU por namespace ([escalado y recursos](../Metricas/02_Escalado_y_recursos.md)).
  Una fuga de memoria o una consulta sin paginar puede matar un pod: toda
  consulta de listas se pagina y las imágenes parten de bases `-alpine`, `-slim`
  o `distroless`.
- **El worker de scraping está en 0 réplicas en Kubernetes** por cuota (2 CPU,
  2 GB, 12 pods). En Docker Compose corre por defecto y está probado para
  desplegarse cuando haya cuota.
- **El desarrollo local usa Docker Compose** con límites de memoria parecidos,
  para que lo que funciona en local funcione en el clúster.
- **La IA se usa como servicio externo** (Gemini o Groq); no hay modelos locales.
- **El sistema debe levantarse con un solo comando** (`docker compose up`).

## Criterios de calidad

- **Usabilidad:** entender la comparación de precios y si el desplazamiento
  compensa el ahorro. Queda pendiente el ajuste visual del frontend.
- **Rendimiento:** respuesta ágil en las búsquedas más frecuentes.
- **Seguridad:** autenticación protegida y comunicaciones cifradas (RNF-11 por
  verificar según el entorno del curso).
