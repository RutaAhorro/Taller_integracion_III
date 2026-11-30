# 02 — Arquitectura

Describe la arquitectura vigente en `develop` (commit `ca591f3`, 29-11-2026).
Fuente de verdad: código, SQL y `docker-compose.yml`. Si un plan, un documento o
un diagrama antiguo contradice al código, prevalece el código.

La vista de defensa del alcance (qué es MVP, qué se recortó y qué se propone)
está en [Alcance del MVP frente a la propuesta](../ALCANCE_MVP_VS_PROPUESTO.md).

| # | Documento | Contenido |
|---|---|---|
| 01 | [Visión general](01_Vision_general.md) | Diagrama, estilo arquitectónico y estado de cada componente |
| 02 | [Servicios](02_Servicios.md) | Ficha por servicio: tecnología, puerto, responsabilidad y límites |
| 03 | [Flujo de una petición](03_Flujo_de_una_peticion.md) | Recorrido navegador → Gateway → servicio, y flujo de scraping |
| 04 | [Datos y permisos](04_Datos_y_permisos.md) | PostgreSQL único, esquemas, roles por dominio, Redis |
| 05 | [Redes y despliegue](05_Redes_y_despliegue.md) | Compose, redes, puertos, límites de memoria, Kubernetes |
| 06 | [Seguridad transversal](06_Seguridad_transversal.md) | Sesión, tokens de servicio, límites de tasa, cabeceras |
| 07 | [Arquitectura actual](07_Arquitectura_actual.md) | Servicios, Gateway, datos y dependencias externas del MVP (Google, ORS, Groq/Gemini) |
| 08 | [Flujo de calcular ruta](08_Flujo_calcular_ruta.md) | Secuencia y decisión del motor de rutas implementado |
| 09 | [Modelo de datos del MVP](09_Modelo_de_datos_MVP.md) | Tablas en uso, claves foráneas reales y referencias lógicas entre dominios |
| 10 | [Flujo de usuario del MVP](10_Flujo_de_usuario_MVP.md) | Recorrido implementado: catálogo, carrito, listas, ruta, chat y admin |

**Convención de estado:**

- ✅ integrado y funcionando en `develop` (backend y rutas de API).
- 🟡 funcional, pero con trabajo pendiente declarado (hoy solo visualización en
  el frontend, o despliegue condicionado por cuota).
- ⚪ diseño objetivo o vista simulada; no es funcionalidad del MVP.

[← Glosario](../Glosario.md)
