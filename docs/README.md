# Documentación de RutaAhorro

Este índice es la única entrada a la documentación del proyecto: un documento
que no aparece aquí no se considera vigente. Si algo de esta carpeta contradice
al código, al SQL o a la configuración, vale lo que dice el repositorio y se
corrige el documento.

## Por dónde empezar

1. [Alcance del MVP frente a la propuesta](ALCANCE_MVP_VS_PROPUESTO.md): qué está
   implementado, qué se recortó y por qué, con el recorrido en código.
2. [Visión general de la arquitectura](Arquitectura/01_Vision_general.md): diagrama,
   estilo y estado de cada componente.
3. [Glosario](Glosario.md): siglas y términos técnicos del proyecto.
4. [Plan de realización del Sprint 3](Guias/PLAN_REALIZACION_SPRINT3.md): contexto
   histórico de cómo se construyó el MVP; el estado vigente está en el punto 1.

## Secciones

| Sección | Qué contiene |
| --- | --- |
| [Alcance MVP vs propuesto](ALCANCE_MVP_VS_PROPUESTO.md) | Objetivo, reglas y alcance del MVP, recortes, flujo punta a punta, recorrido en código, servicios externos, limitaciones y futuro |
| [Arquitectura](Arquitectura/README.md) | Servicios, flujo de una petición, datos y permisos, redes y despliegue, seguridad |
| [Decisiones](Decisiones/README.md) | Cada decisión de arquitectura con su motivo y la alternativa descartada |
| Contratos | [Artículos de lista](Contratos/CONTRATO_ARTICULOS_LISTA.md) (SUP-321), [carrito persistente](Contratos/CONTRATO_CARRITO.md), [motor de rutas](Contratos/CONTRATO_MOTOR_RUTAS.md) (SUP-323), [equivalencia exacta por EAN](Contratos/CONTRATO_EQUIVALENCIA_EAN.md) (SUP-244) y [landing informativa](Contratos/CONTRATO_LANDING_INFORMATIVA.md) (SUP-354, excepción propuesta) |
| [Métricas](Metricas/README.md) | Lo medido, lo configurado y lo que no se mide; incluye el [benchmark HPA](Metricas/Benchmark_HPA_Catalogo.md) |
| [Requisitos](Requisitos/README.md) | Requisitos, reglas de negocio y términos. Describen objetivos, no funciones ya terminadas |
| [Diagramas](Diagramas/README.md) | Arquitectura, MER, casos de uso y flujos. Los vigentes son los Mermaid de [Arquitectura](Arquitectura/README.md); los PNG históricos los actualiza otro compañero |
| [Glosario](Glosario.md) | Siglas y términos técnicos |

## Guías de trabajo

- [Flujo de ramas y pull requests](Guias/GUIA_GITFLOW_Y_PR.md).
- [Barrido de código](Guias/GUIA_BARRIDO_CODIGO.md): tests, mocks, hardcodeo y
  documentación de cada servicio (Sprint 3), y criterios de compactación de la
  segunda fase.
- [Configuración y variables compartidas](Guias/GUIA_CONFIGURACION.md): nombres
  acordados y reglas de configuración compartida (Sprint 3 · SUP-345).
- [Docker para desarrollo](Guias/GUIA_DOCKER.md). Los límites de recursos están en
  [escalado y recursos](Metricas/02_Escalado_y_recursos.md).
- [Contextos para asistentes de IA](Guias/GUIA_CONTEXTO_IA.md). Se unificarán en
  `AGENTS.md` (SUP-360).

## Operación

- [Guía de despliegue del MVP en Kubernetes](DESPLIEGUE.md): orden de despliegue,
  Secrets, migraciones en el clúster, OAuth de Google y presupuesto de cuota.
- [Datos y permisos del backend](Guias/GUIA_DATOS_Y_PERMISOS_BACKEND.md): roles,
  propiedad de tablas y migraciones.
- [Migraciones y orden de los scripts SQL](../infrastructure/db/README.md): no
  confundir la inicialización de un volumen vacío con migrar una base existente.
- [Control de scraping](Guias/GUIA_CONTROL_SCRAPING_DESACOPLADO.md) y
  [recuperación del scraping](Guias/GUIA_SCRAPING_RECUPERACION.md). En esta
  última, los comandos de Python y de transición requieren adaptación.

## Documentación de cada servicio

Cada servicio mantiene su `README.md` junto al código; su barrido lo deja
verificado. [Frontend](../frontend/web/README.md) ·
[Gateway](../backend/gateway/README.md) · [Identidad](../backend/identidad/README.md) ·
[Catálogo](../backend/catalogo/README.md) ·
[Control de scraping](../backend/control_scraping/README.md) ·
[Bot de Discord](../backend/bot_discord/README.md) ·
[Scraper Go](../backend/scraper_go/README.md) ·
[Motor de rutas](../backend/motor_rutas/README.md).

La guía de extracción de Identidad fue integrada en el [README de Identidad](../backend/identidad/README.md)
en SUP-347.
Las guías de Catálogo e ingesta fueron integradas en el [README de Catálogo](../backend/catalogo/README.md)
en SUP-349. La guía de enrutamiento de Catálogo fue integrada en el [README de Gateway](../backend/gateway/README.md)
en SUP-350.

## Fuera del repositorio

- **Pendientes y tareas:** en Linear, no en documentos.
- **Bibliografía SWEBOK e investigaciones:** en el Drive del equipo
  ([aviso de investigaciones](Investigaciones/README.md)).
- **Orientación académica** (guía de estudio SWEBOK): fuera del repositorio, junto
  con la bibliografía.

## Reglas para mantener esta carpeta

- **Un tema, un documento.** Antes de crear uno nuevo, buscar si ya existe.
- **Ningún documento fuera de `docs/`**, salvo el `README.md` raíz y el de cada servicio.
- **Todo documento nuevo se enlaza aquí.** Una decisión nueva va en `Decisiones/`
  con el número siguiente; una reemplazada no se borra, se marca como reemplazada.
- Una captura, un manifiesto o una prueba local no confirman qué imagen corre en
  Kubernetes. Registrar versión y entorno al validar.
