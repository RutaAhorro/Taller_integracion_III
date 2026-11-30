# Arquitectura — Visión general

[← Índice de arquitectura](README.md)

La comparación entre el MVP y la propuesta original está en
[Alcance del MVP frente a la propuesta](../ALCANCE_MVP_VS_PROPUESTO.md).

## Estilo

La plataforma usa **microservicios por dominio** detrás de un **API Gateway**
único. Este esquema reemplaza a la API monolítica `backend/api`, que se retiró en
SUP-273.

Cada dominio es dueño de sus tablas y se comunica con los demás **solo por HTTP**.
La excepción es el scraping, que además usa Redis Streams. Nunca hay SQL cruzado
entre dominios.

## Diagrama

```text
Navegador ──► Ingress / Nginx ──► Gateway (Go) ──┬─► Identidad ──► PostgreSQL + Redis
                                                   ├─► Catálogo  ──► PostgreSQL
                                                   ├─► Control   ──► PostgreSQL + Redis Streams
                                                   ├─► Motor rutas ──► PostgreSQL + Catálogo (HTTP) + ORS
                                                   └─► IA conversacional ──► Catálogo (HTTP) + Groq/Gemini
Bot Discord ─────────────────────► Gateway                 │
                                                            ▼ (Redis Streams scraper:jobs:stream)
                                                      Scraper Go ──► Supermercados
                                                            │ (HTTP, spool SQLite)
                                                            ▼
                                           Gateway ──► Control ──► Catálogo (HTTP interno)
```

## Estado de los componentes

| Componente | Estado | Nota |
|---|---|---|
| Frontend | 🟡 | Catálogo, auth, admin, listas, carrito, ruta y chat funcionan; falta solo ajuste visual |
| Gateway | ✅ | Solo enruta, sin SQL, Redis ni JWT |
| Identidad | ✅ | Cuentas, sesión Google y administración de usuarios |
| Catálogo | ✅ | Productos, precios, fuentes e ingesta idempotente |
| Control de scraping | ✅ | Trabajos, outboxes y entrega a Catálogo |
| Scraper Go | ✅ | Reemplaza al scraper Python desde #126; 0 réplicas en K8s por cuota, activo en Compose |
| PostgreSQL/PostGIS | ✅ | Una instancia, permisos por tabla |
| Redis | ✅ | Cola de scraping y contadores de autenticación |
| Bot Discord | ✅ | Opera trabajos vía API con un token de servicio |
| Motor de rutas | ✅ | Listas, carrito, artículos, optimización y ruta vial opcional con ORS |
| IA conversacional | ✅ | `POST /api/v1/chat` por Gateway; Groq principal con respaldo Gemini |

## Principios

1. **El Gateway no decide**: no valida JWT, no usa SQL ni Redis y no aplica reglas de negocio.
2. **Cada servicio autoriza** sus propias rutas.
3. **Un dominio, un rol de BD**: el aislamiento viene de los permisos, no de tener instancias separadas.
4. **Integración por HTTP**, con idempotencia en la ingesta.
5. **Secretos fuera del navegador**: los tokens de servicio solo circulan entre backends.
