-- PR #236: corrige la ubicación de Jumbo Los Pablos para no subestimar combustible.
-- Preparada para revisión; no implica autorización para ejecutarla en una base.
-- Aplicar como operador después de 17, con psql -X -v ON_ERROR_STOP=1.
-- Idempotente; no cambia IDs, productos, precios, horarios, stock ni permisos.
--
-- Fuentes consultadas el 29-11-2026:
-- https://www.jumbo.cl/llms-full.txt (sección Región de La Araucanía)
-- confirma "Jumbo Temuco (Los Pablos)", Av. Los Pablos N°1800.
-- https://www.openstreetmap.org/api/0.6/way/375822999/full
-- identifica el mismo local: branch=Los Pablos, addr:housenumber=1800.
-- Coordenada representativa del edificio OSM: -38.74372, -72.63791.
-- No es una entrada vehicular verificada; ORS ajusta los puntos a su red vial.
-- Datos © OpenStreetMap contributors, ODbL:
-- https://www.openstreetmap.org/copyright
--
-- En una base nueva este archivo corre antes de init.sql y no hay fila que
-- actualizar; init.sql siembra los mismos valores. En una base existente
-- debe existir exactamente una sucursal de la cadena 1 con este código.

BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

DO $$
DECLARE
  cadena_jumbo_existente boolean;
  filas_jumbo integer;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM scraper.cadenas_supermercado WHERE id = 1
  ) INTO cadena_jumbo_existente;

  UPDATE scraper.sucursales_supermercado
  SET direccion = 'Av. Los Pablos 1800',
      lat = -38.74372000,
      lon = -72.63791000
  WHERE codigo_sucursal = 'JUMBO-LOS-PABLOS' AND cadena_id = 1;
  GET DIAGNOSTICS filas_jumbo = ROW_COUNT;

  IF filas_jumbo > 1 OR (cadena_jumbo_existente AND filas_jumbo <> 1) THEN
    RAISE EXCEPTION 'se esperaba una sucursal JUMBO-LOS-PABLOS de la cadena 1; filas actualizadas=%', filas_jumbo;
  END IF;
END $$;

COMMIT;
