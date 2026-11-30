# Objetivo y estado del MVP (29-11-2026)

RutaAhorro demuestra, con un solo `docker compose up`, que es posible comparar
precios reales de supermercados y decidir **dónde conviene comprar una lista**,
cuánto cuesta el desplazamiento y cuál es el ahorro neto.

**Estado:** backend y rutas de API integrados de punta a punta. Quedan **solo
ajustes de visualización en el frontend**; no hay funcionalidad de backend
pendiente. El detalle completo está en
[Alcance del MVP frente a la propuesta](ALCANCE_MVP_VS_PROPUESTO.md).

## Historia que funciona de punta a punta

1. Entro con mi cuenta de Google (`POST /api/v1/auth/google`) y recibo la cookie
   `jwt` HttpOnly de 24 h.
2. Busco un producto y veo precios por cadena (`GET /api/v1/productos`), sin
   valores imposibles.
3. Agrego productos al carrito persistente y lo guardo como lista
   (`POST /api/v1/listas`, `POST /api/v1/listas/{id}/articulos`).
4. Pregunto al chat (`POST /api/v1/chat`) y veo tarjetas de productos reales, con
   precio y stock validados por Catálogo.
5. Pido la ruta de mi lista (`POST /api/v1/rutas/optimizar`): veo la cadena o
   combinación más barata, el orden de visita si hay datos, el total con
   combustible en vehículo y el ahorro frente a una sola tienda. Si lo pido, veo
   el recorrido por calles sobre el mapa.
6. Un administrador (correo en `ADMIN_EMAILS`) ve el panel de usuarios y fuentes
   de scraping.

## Verificación ejecutable

- `bash scripts/recorrido_mvp.sh` ejecuta **6 pasos**: sesión JWT de prueba (o
  registro local con `--registro-local`), búsqueda, lista, artículo, chat y
  optimización. No imprime cookies ni secretos.
- `bash scripts/demo/probar_ruta.sh` valida la ruta con datos reales de
  `bd_supermercados`: crea una lista de prueba y llama a
  `POST /api/v1/rutas/optimizar` (consulta de solo lectura sobre el catálogo).

## Recortes declarados (y por qué)

- **Login solo con Google:** la identidad se delega a un proveedor externo. El
  login local existe en el código, pero está desactivado por defecto
  (`AUTH_LOCAL_HABILITADO=false`).
- **Misiones, historial, planes y onboarding:** ocultos o como tablas reservadas,
  sin backend completo, para no dejar pantallas a medias.
- **Métricas de Catálogo y Control fuera del MVP:** el panel admin muestra solo lo
  que los endpoints ya entregan; el resto quedó como *Could*.
- **Vigencia de precios:** la configuración actual es
  `CATALOGO_DISPONIBILIDAD_ANTIGUEDAD_MAXIMA=2160h` (90 días), necesaria porque
  el catálogo de demo es una instantánea. La propuesta original de 48 h exige
  scraping fresco periódico; con los datos actuales marcaría todo como vencido y
  la ruta respondería 422.
- **Combustible sin CNE:** 12 km/L y $1.300/L son supuestos editables que se
  informan en la respuesta. No se consulta Energía Abierta ni se inventa una
  cotización vigente.
- **Sin transporte público, horarios, peajes ni estacionamiento:** fuera por
  complejidad y por las cuotas del clúster del curso.
- **Worker de scraping en 0 réplicas en Kubernetes:** el namespace tiene 2 CPU,
  2 GB y 12 pods de límite. En Compose corre por defecto y está probado para
  desplegarse cuando haya cuota.
- **TLS en Ingress sin verificar:** los manifiestos no declaran `tls`; depende de
  lo que entregue el clúster del curso (RNF-11).

## Terminado significa (los 5 puntos)

Backend con tests, enrutado en Gateway y compose por defecto; pantalla que lo
usa; paso en `scripts/recorrido_mvp.sh` que pasa; y una línea en la
documentación. **Excepción vigente:** el backend cumple los 5 puntos; solo falta
el ajuste visual del frontend, sin cambios de contrato.

## Prioridad

La prioridad original se cumplió: P0 entorno y datos · P1 catálogo y Google ·
P2 listas y chat · P3 ruta · P4 ocultar secciones y documentar. La prioridad
actual es: **P1** ajustes visuales del frontend · **P2** consistencia de la
documentación · **P3** propuestas de [implementación futura](ALCANCE_MVP_VS_PROPUESTO.md#11-implementación-a-futuro).

## Cómo se toma una tarea

- Anota tu nombre junto a la tarea en la lista del equipo y crea la rama
  `mvp/<área>/<tarea>-<nombre>`.
- PR chicos hacia `develop`. Nadie toca `docker-compose.yml`, `.env.example` ni
  `CLAUDE.md` sin avisar.
- Si una tarea lleva más de 2 horas sin avanzar o su dueño no responde, cualquiera
  puede tomarla.
- Siempre: sin secretos en el repo, sin commit directo a `develop`, sin
  migraciones ni despliegue sin autorización.
