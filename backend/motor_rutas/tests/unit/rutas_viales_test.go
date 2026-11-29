// Pruebas HTTP de origen, perfil y geometría: repositorio aislado en memoria.
package unit_test

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"os"
	"testing"

	"github.com/danirc2024/Taller_integracion_III/backend/motor_rutas/internal/httpapi"
	"github.com/danirc2024/Taller_integracion_III/backend/motor_rutas/internal/listas"
	"github.com/danirc2024/Taller_integracion_III/backend/motor_rutas/internal/optimizacion"
	"github.com/danirc2024/Taller_integracion_III/backend/motor_rutas/internal/vial"
)

// vialFalso distingue fallos del proveedor de una matriz sin conectividad.
type vialFalso struct {
	fallar        bool
	vacia         bool
	fallarTrazado bool
}

// proveedorObservado solo registra errores ya sanitizados del cliente, nunca claves ni cuerpos.
type proveedorObservado struct {
	vial.Proveedor
	prueba *testing.T
}

// Matriz informa la fase que falla en la comprobación opt-in.
func (observado proveedorObservado) Matriz(contexto context.Context, modo string, origen optimizacion.Coordenada, sucursales []optimizacion.Sucursal) (map[[2]int]optimizacion.TrayectoVial, error) {
	resultado, errorObtenido := observado.Proveedor.Matriz(contexto, modo, origen, sucursales)
	if errorObtenido != nil {
		observado.prueba.Logf("Matrix (%s): %v", modo, errorObtenido)
	}
	return resultado, errorObtenido
}

// Trazar distingue un fallo de geometría de un fallo de matriz.
func (observado proveedorObservado) Trazar(contexto context.Context, modo string, origen optimizacion.Coordenada, ruta *optimizacion.Ruta) error {
	errorObtenido := observado.Proveedor.Trazar(contexto, modo, origen, ruta)
	if errorObtenido != nil {
		observado.prueba.Logf("Directions (%s): %v", modo, errorObtenido)
	}
	return errorObtenido
}

// Trazar permite simular una caída posterior a Matrix sin devolver una ruta a medias.
func (falso vialFalso) Trazar(contexto context.Context, modo string, origen optimizacion.Coordenada, ruta *optimizacion.Ruta) error {
	if falso.fallarTrazado {
		return errors.New("sin geometría")
	}
	return nil
}

// Matriz genera distancias controladas exclusivamente para pruebas.
func (falso vialFalso) Matriz(contexto context.Context, modo string, origen optimizacion.Coordenada, sucursales []optimizacion.Sucursal) (map[[2]int]optimizacion.TrayectoVial, error) {
	if falso.fallar {
		return nil, errors.New("sin proveedor")
	}
	matriz := map[[2]int]optimizacion.TrayectoVial{}
	if falso.vacia {
		return matriz, nil
	}
	puntos := append([]optimizacion.Sucursal{{ID: 0}}, sucursales...)
	for _, desde := range puntos {
		for _, hasta := range puntos {
			if desde.ID != hasta.ID {
				matriz[[2]int{desde.ID, hasta.ID}] = optimizacion.TrayectoVial{DistanciaKm: 1, DuracionSegundos: 60, Geometrias: []string{"_p~iF~ps|U_ulLnnqC_mqNvxq`@"}}
			}
		}
	}
	return matriz, nil
}

// preciosVialesPrueba usa puntos públicos de Temuco y un precio controlado.
func preciosVialesPrueba() *preciosFalso {
	return &preciosFalso{respuesta: listas.RespuestaPreciosComparables{
		Sucursales: sucursalesTemucoPrueba()[:2],
		Productos: []listas.ProductoPreciosComparable{{
			ProductoID: productoLeche, Estado: "comparable", Ofertas: []listas.OfertaComparable{
				{ProductoIDOferta: productoLeche, SucursalID: 5, Precio: ptrFloat(1100), EnStock: ptrBool(true)},
				{ProductoIDOferta: productoLeche, SucursalID: 6, Precio: ptrFloat(1200), EnStock: ptrBool(true)},
			},
		}},
	}}
}

// comprobarEndpointVial ejecuta todo el handler con autorización y datos aislados.
func comprobarEndpointVial(prueba *testing.T, proveedor vial.Proveedor, modo string) int {
	prueba.Helper()
	clienteHTTP := nuevoClienteRutas(prueba, preciosVialesPrueba(), httpapi.OpcionesOptimizacion{}, proveedor)
	listaID := crearListaConArticulos(prueba, clienteHTTP.repo, usuarioA, []listas.ArticuloLote{{ProductoID: productoLeche, Cantidad: 1}})
	respuesta := clienteHTTP.pedir(http.MethodPost, rutaOptimizar, `{"lista_id":"`+listaID+`","medio_transporte":"`+modo+`","origen":{"lat":-38.7359,"lon":-72.5904}}`, nil)
	if respuesta.Code == http.StatusOK {
		var datos struct {
			Fuente string `json:"fuente_recorrido"`
			Modo   string `json:"medio_transporte"`
			Ruta   struct {
				Total          int `json:"total"`
				CostoProductos int `json:"costo_productos"`
				CostoTraslado  int `json:"costo_traslado"`
				Tramos         []struct {
					Geometrias []string `json:"geometrias"`
				} `json:"tramos"`
			} `json:"ruta"`
			Origen struct {
				PorDefecto bool `json:"por_defecto"`
			} `json:"origen"`
			Parametros struct {
				MaxParadas int `json:"max_paradas"`
			} `json:"parametros"`
		}
		if json.Unmarshal(respuesta.Body.Bytes(), &datos) != nil {
			prueba.Fatal("JSON inválido")
		}
		if datos.Fuente != "ors_osm" || datos.Modo != modo || datos.Origen.PorDefecto || datos.Parametros.MaxParadas != 3 ||
			len(datos.Ruta.Tramos[0].Geometrias) == 0 ||
			(datos.Ruta.CostoProductos != 1100 && (modo != "vehiculo" || datos.Ruta.CostoProductos != 1200)) ||
			datos.Ruta.Total != datos.Ruta.CostoProductos+datos.Ruta.CostoTraslado ||
			(modo == "vehiculo" && datos.Ruta.CostoTraslado <= 0) ||
			(modo != "vehiculo" && datos.Ruta.CostoTraslado != 0) {
			prueba.Fatalf("respuesta vial incorrecta: %s", respuesta.Body)
		}
	}
	return respuesta.Code
}

// vialCostosFalso diferencia una tienda económica lejana de otra más cercana.
type vialCostosFalso struct{ vialFalso }

// rutaCostosPrueba lee solo el desglose público, sin deserializar los extremos polimórficos de tramos.
type rutaCostosPrueba struct {
	Paradas []struct {
		SucursalID int `json:"sucursal_id"`
	} `json:"paradas"`
	CostoProductos int `json:"costo_productos"`
	CostoTraslado  int `json:"costo_traslado"`
	Total          int `json:"total"`
}

// Matriz fija kilómetros dirigidos conocidos para probar que el combustible cambia la elección.
func (falso vialCostosFalso) Matriz(contexto context.Context, modo string, origen optimizacion.Coordenada, sucursales []optimizacion.Sucursal) (map[[2]int]optimizacion.TrayectoVial, error) {
	matriz, errorObtenido := falso.vialFalso.Matriz(contexto, modo, origen, sucursales)
	for extremos, tramo := range matriz {
		if extremos[0] == 5 || extremos[1] == 5 {
			tramo.DistanciaKm = 10
			matriz[extremos] = tramo
		}
	}
	return matriz, errorObtenido
}

// TestCombustibleIntervieneEnEleccion verifica HTTP, costeo y desglose comparable con datos aislados.
func TestCombustibleIntervieneEnEleccion(prueba *testing.T) {
	for _, caso := range []struct {
		modo     string
		sucursal int
		traslado int
	}{
		{"vehiculo", 6, 200}, {"pie", 5, 0}, {"bicicleta", 5, 0},
	} {
		clienteHTTP := nuevoClienteRutas(prueba, preciosVialesPrueba(), httpapi.OpcionesOptimizacion{MaxParadas: 1}, vialCostosFalso{})
		listaID := crearListaConArticulos(prueba, clienteHTTP.repo, usuarioA, []listas.ArticuloLote{{ProductoID: productoLeche, Cantidad: 1}})
		combustible := ""
		if caso.modo == "vehiculo" {
			combustible = `,"combustible":{"rendimiento_km_l":10,"precio_litro":1000}`
		}
		respuesta := clienteHTTP.pedir(http.MethodPost, rutaOptimizar, `{"lista_id":"`+listaID+`","medio_transporte":"`+caso.modo+`"`+combustible+`}`, nil)
		var datos struct {
			Ruta          rutaCostosPrueba            `json:"ruta"`
			BaseUnaTienda *optimizacion.BaseUnaTienda `json:"base_una_tienda"`
		}
		if respuesta.Code != 200 || json.Unmarshal(respuesta.Body.Bytes(), &datos) != nil {
			prueba.Fatalf("%s", respuesta.Body)
		}
		if datos.Ruta.Paradas[0].SucursalID != caso.sucursal || datos.Ruta.CostoTraslado != caso.traslado ||
			datos.Ruta.Total != datos.Ruta.CostoProductos+caso.traslado ||
			datos.BaseUnaTienda == nil || datos.BaseUnaTienda.CostoTraslado != caso.traslado ||
			datos.BaseUnaTienda.Total != datos.BaseUnaTienda.CostoProductos+caso.traslado {
			prueba.Fatalf("%s: %+v, base %+v", caso.modo, datos.Ruta, datos.BaseUnaTienda)
		}
	}
}

// TestCombustibleValidacionYEstimacion evita costos inválidos y no necesita ORS para una estimación.
func TestCombustibleValidacionYEstimacion(prueba *testing.T) {
	clienteHTTP := nuevoClienteRutas(prueba, preciosVialesPrueba(), httpapi.OpcionesOptimizacion{})
	listaID := crearListaConArticulos(prueba, clienteHTTP.repo, usuarioA, []listas.ArticuloLote{{ProductoID: productoLeche, Cantidad: 1}})
	for _, cuerpo := range []string{
		`"medio_transporte":"vehiculo","combustible":{"rendimiento_km_l":0,"precio_litro":1000}`,
		`"medio_transporte":"vehiculo","combustible":{"rendimiento_km_l":101,"precio_litro":1000}`,
		`"medio_transporte":"vehiculo","combustible":{"rendimiento_km_l":10,"precio_litro":-1}`,
		`"medio_transporte":"vehiculo","combustible":{"rendimiento_km_l":10,"precio_litro":10001}`,
		`"medio_transporte":"pie","combustible":{"rendimiento_km_l":10,"precio_litro":1000}`,
		`"recorrido_estimado":true`,
	} {
		respuesta := clienteHTTP.pedir(http.MethodPost, rutaOptimizar, `{"lista_id":"`+listaID+`",`+cuerpo+`}`, nil)
		if respuesta.Code != 400 {
			prueba.Fatalf("se esperaba 400: %s", respuesta.Body)
		}
		if cuerpo == `"recorrido_estimado":true` {
			var errorPublico struct {
				Detalle string `json:"detalle"`
			}
			if json.Unmarshal(respuesta.Body.Bytes(), &errorPublico) != nil ||
				errorPublico.Detalle != "recorrido_estimado: requiere medio_transporte (vehiculo, bicicleta o pie)" {
				prueba.Fatalf("el error debe explicar el medio ausente: %s", respuesta.Body)
			}
		}
	}
	respuesta := clienteHTTP.pedir(http.MethodPost, rutaOptimizar, `{"lista_id":"`+listaID+`","medio_transporte":"vehiculo","recorrido_estimado":true,"combustible":{"rendimiento_km_l":10,"precio_litro":1000}}`, nil)
	var datos struct {
		Fuente string           `json:"fuente_recorrido"`
		Ruta   rutaCostosPrueba `json:"ruta"`
	}
	if respuesta.Code != 200 || json.Unmarshal(respuesta.Body.Bytes(), &datos) != nil ||
		datos.Fuente != "haversine" || datos.Ruta.CostoTraslado <= 0 || datos.Ruta.Total != datos.Ruta.CostoProductos+datos.Ruta.CostoTraslado {
		prueba.Fatalf("estimación sin ORS incorrecta: %s", respuesta.Body)
	}
}

// TestEndpointVial valida contrato nuevo, rechazo de perfiles y fallos sin respaldo.
func TestEndpointVial(prueba *testing.T) {
	for _, modo := range []string{"vehiculo", "bicicleta", "pie"} {
		if codigo := comprobarEndpointVial(prueba, vialFalso{}, modo); codigo != 200 {
			prueba.Fatalf("%s: %d", modo, codigo)
		}
	}
	if codigo := comprobarEndpointVial(prueba, nil, "vehiculo"); codigo != 503 {
		prueba.Fatal(codigo)
	}
	if codigo := comprobarEndpointVial(prueba, vialFalso{fallar: true}, "pie"); codigo != 503 {
		prueba.Fatal(codigo)
	}
	if codigo := comprobarEndpointVial(prueba, vialFalso{vacia: true}, "pie"); codigo != 422 {
		prueba.Fatal(codigo)
	}
	if codigo := comprobarEndpointVial(prueba, vialFalso{fallarTrazado: true}, "pie"); codigo != 503 {
		prueba.Fatal(codigo)
	}
	for _, modo := range []string{"scooter", "publico", "CAR"} {
		if codigo := comprobarEndpointVial(prueba, vialFalso{}, modo); codigo != 400 {
			prueba.Fatal(codigo)
		}
	}
}

// TestEndpointConORSReal es opt-in: consume tres consultas Matrix y tres Directions.
func TestEndpointConORSReal(prueba *testing.T) {
	if os.Getenv("ORS_VIAL_TEST") != "1" {
		prueba.Skip("requiere ORS_VIAL_TEST=1 y configuración ORS; consume cuota")
	}
	urlORS, clave := os.Getenv("RUTAS_ORS_URL"), os.Getenv("RUTAS_ORS_API_KEY")
	if urlORS == "" || clave == "" {
		prueba.Fatal("falta configuración ORS, sin imprimir credenciales")
	}
	for _, modo := range []string{"vehiculo", "bicicleta", "pie"} {
		if codigo := comprobarEndpointVial(prueba, proveedorObservado{Proveedor: vial.Nuevo(urlORS, clave), prueba: prueba}, modo); codigo != 200 {
			prueba.Fatalf("%s: %d", modo, codigo)
		}
	}
}
