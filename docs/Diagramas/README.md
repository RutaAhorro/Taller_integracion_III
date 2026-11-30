# Diagramas

Cada diagrama indica si describe el sistema actual o un diseño objetivo. Un diagrama no es evidencia de que algo esté implementado: para eso valen el código, el SQL y la configuración.

## Sistema actual (MVP, actualizado al 29-11-2026)

Están en Mermaid para que GitHub los dibuje y se revisen en los PR:

| Diagrama | Contenido |
| --- | --- |
| [Arquitectura actual](../Arquitectura/07_Arquitectura_actual.md) | Servicios, Gateway, datos y dependencias externas (Google, ORS, Groq/Gemini) |
| [Login y enrutamiento](../Arquitectura/03_Flujo_de_una_peticion.md) | Tabla de prefijos del Gateway y login con Google |
| [Calcular ruta](../Arquitectura/08_Flujo_calcular_ruta.md) | Secuencia y decisión del motor de rutas implementado |
| [Modelo de datos del MVP](../Arquitectura/09_Modelo_de_datos_MVP.md) | Tablas en uso, FK reales y referencias lógicas entre dominios |
| [Flujo de usuario del MVP](../Arquitectura/10_Flujo_de_usuario_MVP.md) | Recorrido implementado: catálogo, carrito, listas, ruta, chat y admin |

### Versión visual en draw.io

Los mismos diagramas, editados en draw.io con un color por dominio. El SVG se ve en GitHub y se puede reabrir en draw.io; el `.drawio` es su fuente. El Mermaid de `docs/Arquitectura/` sigue siendo la referencia en texto: si el sistema cambia, se actualizan ambos.

| Diagrama | Archivo | Mermaid equivalente |
| --- | --- | --- |
| Arquitectura de peticiones | [SVG](MVP/diagrama_arquitectura_peticiones.drawio.svg) ([.drawio](MVP/diagrama_arquitectura_peticiones.drawio)) | [07_Arquitectura_actual.md](../Arquitectura/07_Arquitectura_actual.md) |
| Arquitectura de scraping | [SVG](MVP/diagrama_arquitectura_scraping.drawio.svg) ([.drawio](MVP/diagrama_arquitectura_scraping.drawio)) | [07_Arquitectura_actual.md](../Arquitectura/07_Arquitectura_actual.md) |
| Secuencia: login con Google | [SVG](MVP/diagrama_secuencia_login_google.drawio.svg) ([.drawio](MVP/diagrama_secuencia_login_google.drawio)) | [03_Flujo_de_una_peticion.md](../Arquitectura/03_Flujo_de_una_peticion.md) |
| Secuencia: ciclo de scraping | [SVG](MVP/diagrama_secuencia_scraping.drawio.svg) ([.drawio](MVP/diagrama_secuencia_scraping.drawio)) | [03_Flujo_de_una_peticion.md](../Arquitectura/03_Flujo_de_una_peticion.md) |
| Secuencia: calcular ruta | [SVG](MVP/diagrama_secuencia_ruta.drawio.svg) ([.drawio](MVP/diagrama_secuencia_ruta.drawio)) | [08_Flujo_calcular_ruta.md](../Arquitectura/08_Flujo_calcular_ruta.md) |
| Flujo de decisión: calcular ruta | [SVG](MVP/diagrama_flujo_ruta.drawio.svg) ([.drawio](MVP/diagrama_flujo_ruta.drawio)) | [08_Flujo_calcular_ruta.md](../Arquitectura/08_Flujo_calcular_ruta.md) |
| Modelo entidad-relación (MER) | [SVG](MVP/diagrama_mer.drawio.svg) ([.drawio](MVP/diagrama_mer.drawio)) | [09_Modelo_de_datos_MVP.md](../Arquitectura/09_Modelo_de_datos_MVP.md) |
| Flujo de usuario | [SVG](MVP/diagrama_flujo_usuario.drawio.svg) ([.drawio](MVP/diagrama_flujo_usuario.drawio)) | [10_Flujo_de_usuario_MVP.md](../Arquitectura/10_Flujo_de_usuario_MVP.md) |

Colores: azul Identidad, verde Catálogo, naranja Motor de rutas y Listas, morado IA, amarillo Control de scraping y Scraper, gris datos, rojo claro servicios externos. En el MER, el color indica el rol de BD con permisos sobre la tabla.

## Imágenes históricas o de diseño objetivo

| Imagen | Estado | Nota |
| --- | --- | --- |
| [Arquitectura de software, Sprint 2](Diagrama_Arquitectura_de_Software_Sprint2.drawio.png) | Histórico (01-11-2026) | No incluye Motor de rutas, IA ni ORS. Muestra recuperación de contraseña y SMTP, que ya no se usan |
| [Modelo entidad-relación](Diagrama%20Mer%20-%20Sprint%20I.png) | Histórico (04-10-2026) | Faltan 7 tablas actuales. `articulos_lista_compras` hoy usa `producto_id`. Incluye tablas reservadas sin uso |
| [Flujo de usuarios](Diagrama_flujo_usuarios.drawio.png) | Diseño objetivo | Registro por correo, preferencias, historial premium, misiones y tarjetas no están implementados |
| [Casos de uso v2](diagrama_casos_de_uso_v2.drawio.png) | Diseño objetivo | Ver el estado de cada caso en [requisitos](../Requisitos/Requisitos_Funcionales.md) |
| [Optimización de ruta de compra](Diagrama_flujo_optim_rutas.drawio.png) | Diseño objetivo | Planes, horarios, transporte público, tarjetas e historial no entran al MVP. Ver [Calcular ruta](../Arquitectura/08_Flujo_calcular_ruta.md) |

## Al agregar o cambiar un diagrama

- Preferir Mermaid dentro del documento que lo explica: se versiona como texto y se revisa en el PR.
- Si es una imagen, guardar también el archivo fuente (`.drawio`) e indicar aquí su estado.
