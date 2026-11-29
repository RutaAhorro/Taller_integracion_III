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
