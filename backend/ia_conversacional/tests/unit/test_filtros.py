"""
Tests unitarios para el módulo de saneamiento y filtrado determinista (app.filtros).

Verifica:
1. sanitizar_filtros_crudos: conversión de precios/distancias en string a float, descarte de valores no numéricos y normalización de palabras_clave tanto en lista como en string separado por comas.
2. rescatar_filtros_de_error_groq: extracción robusta de JSON embebido dentro del campo failed_generation ante respuestas de error de Groq.
3. filtrar_productos: ordenamiento ascendente por precio, aplicación de filtros combinados (categoría, precio_max, distancia_max) y prevención de falsos positivos en términos cortos ("bajo consumo" no debe coincidir con "Ajo").
"""

from unittest.mock import MagicMock

import httpx

from app.domain.filtros import (
    categoria_mencionada_en_mensaje,
    dividir_frases_compuestas,
    extraer_medidas,
    extraer_terminos_respaldo,
    filtrar_productos,
    sanitizar_filtros_crudos,
    singularizar_palabra,
    vincular_ingredientes_catalogo,
)
from app.repositories.groq import rescatar_filtros_de_error_groq


def test_sanitizar_filtros_crudos_valores_validos_y_strings_numericos():
    """Verifica que números y strings numéricos se conviertan a float correctamente."""
    crudo = {
        "precio_max": "1500.50",
        "distancia_max": "3.5",
        "categoria": " lacteos ",
        "palabras_clave": [" leche ", "yogurt"],
    }
    limpio = sanitizar_filtros_crudos(crudo)
    assert limpio["precio_max"] == 1500.50
    assert limpio["distancia_max"] == 3.5
    assert limpio["categoria"] == " lacteos "
    assert limpio["palabras_clave"] == ["leche", "yogurt"]


def test_sanitizar_filtros_crudos_descarta_valores_invalidos():
    """Verifica que valores de texto no numérico se descarten sin romper los demás campos."""
    crudo = {
        "precio_max": "omision",
        "distancia_max": "desconocida",
        "categoria": "verduras",
    }
    limpio = sanitizar_filtros_crudos(crudo)
    assert "precio_max" not in limpio
    assert "distancia_max" not in limpio
    assert limpio["categoria"] == "verduras"


def test_sanitizar_filtros_crudos_palabras_clave_string_separado_por_comas():
    """Verifica que palabras_clave entregado como string separado por comas se transforme en lista limpia."""
    crudo = {
        "palabras_clave": "tomate, cebolla , , ajo",
    }
    limpio = sanitizar_filtros_crudos(crudo)
    assert limpio["palabras_clave"] == ["tomate", "cebolla", "ajo"]


def test_rescatar_filtros_de_error_groq_json_en_texto():
    """Verifica la recuperación y saneamiento de filtros desde el campo failed_generation como texto."""
    cuerpo_error = {
        "error": {
            "failed_generation": 'Llamada fallida con {"categoria": "frutas", "precio_max": "2000"} en el payload'
        }
    }
    mock_respuesta = MagicMock(spec=httpx.Response)
    mock_respuesta.json.return_value = cuerpo_error

    resultado = rescatar_filtros_de_error_groq(mock_respuesta)
    assert resultado is not None
    assert resultado["categoria"] == "frutas"
    assert resultado["precio_max"] == 2000.0


def test_rescatar_filtros_de_error_groq_json_en_diccionario():
    """Verifica la recuperación cuando failed_generation ya es un diccionario estructurado."""
    cuerpo_error = {"error": {"failed_generation": {"categoria": "panaderia", "distancia_max": 2.0}}}
    mock_respuesta = MagicMock(spec=httpx.Response)
    mock_respuesta.json.return_value = cuerpo_error

    resultado = rescatar_filtros_de_error_groq(mock_respuesta)
    assert resultado == {"categoria": "panaderia", "distancia_max": 2.0}


def test_rescatar_filtros_de_error_groq_retorna_none_si_no_hay_datos_utiles():
    """Verifica retorno None ante respuestas de error sin failed_generation o con JSON inválido."""
    mock_respuesta_sin_error = MagicMock(spec=httpx.Response)
    mock_respuesta_sin_error.json.return_value = {"error": {}}
    assert rescatar_filtros_de_error_groq(mock_respuesta_sin_error) is None

    mock_respuesta_texto_plano = MagicMock(spec=httpx.Response)
    mock_respuesta_texto_plano.json.return_value = {"error": {"failed_generation": "sin llaves"}}
    assert rescatar_filtros_de_error_groq(mock_respuesta_texto_plano) is None


def test_filtrar_productos_orden_ascendente_por_precio():
    """Verifica que los productos resultantes se ordenen estrictamente de menor a mayor precio."""
    catalogo = [
        {"id": 1, "nombre": "Pan Hallulla", "precio": 1800.0, "categoria": "panaderia", "distancia_km": 1.0},
        {"id": 2, "nombre": "Pan Marraqueta", "precio": 1400.0, "categoria": "panaderia", "distancia_km": 1.0},
        {"id": 3, "nombre": "Pan Integral", "precio": 2100.0, "categoria": "panaderia", "distancia_km": 1.0},
    ]
    filtros = {"categoria": "panaderia"}
    filtrados = filtrar_productos(catalogo, filtros)

    assert len(filtrados) == 3
    precios = [producto["precio"] for producto in filtrados]
    assert precios == [1400.0, 1800.0, 2100.0]


def test_filtrar_productos_categoria_precio_y_distancia_combinados():
    """Verifica la aplicación simultánea de filtros de categoría, precio máximo y distancia máxima."""
    catalogo = [
        {"id": 1, "nombre": "Leche Entera", "precio": 1100.0, "categoria": "lacteos", "distancia_km": 1.0},
        {"id": 2, "nombre": "Leche Descremada", "precio": 1600.0, "categoria": "lacteos", "distancia_km": 1.0},
        {"id": 3, "nombre": "Leche Sin Lactosa", "precio": 1200.0, "categoria": "lacteos", "distancia_km": 4.5},
        {"id": 4, "nombre": "Manzana", "precio": 900.0, "categoria": "frutas", "distancia_km": 0.5},
    ]
    filtros = {
        "categoria": "lacteos",
        "precio_max": 1500.0,
        "distancia_max": 2.0,
    }
    filtrados = filtrar_productos(catalogo, filtros)

    assert len(filtrados) == 1
    assert filtrados[0]["nombre"] == "Leche Entera"


def test_filtrar_productos_proteccion_falsos_positivos_cortos():
    """
    Verifica que frases como 'bajo consumo' no coincidan con 'Ajo'.
    Para tokens cortos (< 4 caracteres), debe exigirse igualdad estricta.
    """
    catalogo = [
        {"id": 10, "nombre": "Ajo Chilote", "categoria": "verduras", "precio": 600.0, "distancia_km": 1.0},
        {
            "id": 20,
            "nombre": "Ampolleta bajo consumo",
            "categoria": "iluminacion",
            "precio": 1500.0,
            "distancia_km": 1.0,
        },
    ]
    filtros = {"categoria": "bajo consumo"}
    filtrados = filtrar_productos(catalogo, filtros)

    nombres = [producto["nombre"] for producto in filtrados]
    assert "Ampolleta bajo consumo" in nombres
    assert "Ajo Chilote" not in nombres


def test_filtrar_productos_coincide_ignorando_tildes():
    """Verifica que las tildes se pliegan al comparar: 'limon' calza con 'Limón'."""
    catalogo = [
        {"id": 1, "nombre": "Limón", "categoria": "frutas", "precio": 700.0, "distancia_km": 1.0},
        {"id": 2, "nombre": "Manzana", "categoria": "frutas", "precio": 600.0, "distancia_km": 1.0},
    ]
    filtros = {"palabras_clave": ["limon"]}
    filtrados = filtrar_productos(catalogo, filtros)

    assert len(filtrados) == 1
    assert filtrados[0]["nombre"] == "Limón"


def test_filtrar_productos_coincide_con_palabra_corta_del_nombre():
    """Verifica que una palabra corta del nombre ('sal') calza por igualdad exacta."""
    catalogo = [
        {"id": 1, "nombre": "Sal de mar", "categoria": "especias", "precio": 900.0, "distancia_km": 1.0},
        {"id": 2, "nombre": "Ajo Chilote", "categoria": "verduras", "precio": 600.0, "distancia_km": 1.0},
    ]
    filtros = {"palabras_clave": ["sal"]}
    filtrados = filtrar_productos(catalogo, filtros)

    nombres = [producto["nombre"] for producto in filtrados]
    assert nombres == ["Sal de mar"]


def test_filtrar_productos_filtra_por_palabras_clave():
    """Verifica que palabras_clave conserva solo los productos que coinciden con la clave."""
    catalogo = [
        {"id": 1, "nombre": "Leche Entera", "categoria": "lacteos", "precio": 1100.0, "distancia_km": 1.0},
        {"id": 2, "nombre": "Manzana", "categoria": "frutas", "precio": 600.0, "distancia_km": 1.0},
    ]
    filtros = {"palabras_clave": ["leche"]}
    filtrados = filtrar_productos(catalogo, filtros)

    assert len(filtrados) == 1
    assert filtrados[0]["nombre"] == "Leche Entera"


def test_sanitizar_filtros_crudos_ingredientes_validos_con_defaults():
    """Verifica saneamiento de ingredientes de receta: nombre limpio y cantidad con default."""
    crudo = {
        "ingredientes": [
            {"nombre": " tomate ", "cantidad_envases": 2},
            {"nombre": "cebolla"},
        ],
    }
    limpio = sanitizar_filtros_crudos(crudo)
    assert limpio["ingredientes"] == [
        {"nombre": "tomate", "cantidad_envases": 2},
        {"nombre": "cebolla", "cantidad_envases": 1},
    ]


def test_sanitizar_filtros_crudos_ingredientes_invalidos_se_descartan():
    """Verifica descarte de ingredientes mal tipados y default de cantidad invalida."""
    crudo = {
        "ingredientes": [
            {"nombre": "  ", "cantidad_envases": 2},
            {"nombre": "aguacate", "cantidad_envases": True},
            {"nombre": 42, "cantidad_envases": 2},
            {"cantidad_envases": 2},
            {"nombre": "pimiento", "cantidad_envases": 0},
        ],
    }
    limpio = sanitizar_filtros_crudos(crudo)
    assert limpio["ingredientes"] == [
        {"nombre": "aguacate", "cantidad_envases": 1},
        {"nombre": "pimiento", "cantidad_envases": 1},
    ]


def test_sanitizar_filtros_crudos_ingredientes_lista_vacia_no_se_guarda():
    """Verifica que una lista de ingredientes vacia no se guarda en el filtro limpio."""
    limpio = sanitizar_filtros_crudos({"ingredientes": []})
    assert "ingredientes" not in limpio


def test_vincular_ingredientes_catalogo_encuentra_candidatos_y_falta():
    """Verifica vinculacion de ingredientes con candidatos del catalogo y nombres faltantes."""
    catalogo = [
        {"id": 1, "nombre": "Tomate", "categoria": "abrupto", "precio": 1500.0, "distancia_km": 1.0},
        {"id": 2, "nombre": "Tomate", "categoria": "abrupto", "precio": 900.0, "distancia_km": 1.0},
        {"nombre": "Cilantro", "categoria": "condimentos", "precio": 800.0, "distancia_km": 1.0},
    ]
    ingredientes = [
        {"nombre": "Tomate", "cantidad_envases": 2},
        {"nombre": "Perejil", "cantidad_envases": 1},
    ]

    receta, faltantes = vincular_ingredientes_catalogo(catalogo, ingredientes)

    assert len(receta) == 1
    assert receta[0]["ingrediente"] == "Tomate"
    assert receta[0]["cantidad_sugerida"] == 2
    assert len(receta[0]["candidatos"]) == 2
    assert receta[0]["candidatos"][0]["producto_id"] == "2"
    assert receta[0]["candidatos"][0]["nombre"] == "Tomate"
    assert receta[0]["candidatos"][0]["precio"] == 900.0
    assert receta[0]["candidatos"][1]["producto_id"] == "1"
    assert faltantes == ["Perejil"]


def test_vincular_ingredientes_catalogo_orden_y_limite_de_candidatos():
    """Verifica que los candidatos se ordenen por precio ascendente y se respeten el limite."""
    catalogo = [
        {"id": 1, "nombre": "Tomate", "categoria": "abrupto", "precio": 1500.0, "distancia_km": 1.0},
        {"id": 2, "nombre": "Tomate", "categoria": "abrupto", "precio": 900.0, "distancia_km": 1.0},
        {"id": 3, "nombre": "Tomate", "categoria": "abrupto", "precio": 1200.0, "distancia_km": 1.0},
        {"id": 4, "nombre": "Tomate", "categoria": "abrupto", "precio": 700.0, "distancia_km": 1.0},
    ]

    receta, faltantes = vincular_ingredientes_catalogo(
        catalogo, [{"nombre": "Tomate", "cantidad_envases": 1}], limite_candidatos=2
    )

    candidatos = receta[0]["candidatos"]
    assert [candidato["producto_id"] for candidato in candidatos] == ["4", "2"]
    assert faltantes == []


def test_filtrar_productos_coincide_frase_multipalabra_aji_verde():
    """Verifica que 'aji verde' no calza con 'Té Verde Supremo' ni 'Aceitunas Verdes'."""
    catalogo = [
        {"id": 1, "nombre": "Té Verde Supremo", "categoria": "especias", "precio": 900.0, "distancia_km": 1.0},
        {"id": 2, "nombre": "Aceitunas Verdes", "categoria": "conservas", "precio": 700.0, "distancia_km": 1.0},
        {"id": 3, "nombre": "Ají Verde 250g", "categoria": "especias", "precio": 800.0, "distancia_km": 1.0},
    ]
    filtros = {"categoria": "aji verde"}
    filtrados = filtrar_productos(catalogo, filtros)

    assert len(filtrados) == 1
    assert filtrados[0]["nombre"] == "Ají Verde 250g"


def test_sanitizar_filtros_crudos_ingredientes_float_entero_conviene_a_int():
    """Verifica que una cantidad de envases entera en float (2.0) se convierte a int 2."""
    crudo = {
        "ingredientes": [
            {"nombre": "tomate", "cantidad_envases": 2.0},
        ],
    }
    limpio = sanitizar_filtros_crudos(crudo)
    assert limpio["ingredientes"] == [{"nombre": "tomate", "cantidad_envases": 2}]


def test_filtrar_productos_categoria_compuesta_frutas_y_verduras():
    """Verifica que la categoria compuesta 'frutas y verduras' matchea productos de frutas o verduras."""
    catalogo = [
        {"id": 1, "nombre": "Manzana", "categoria": "frutas", "precio": 600.0, "distancia_km": 0.5},
        {"id": 2, "nombre": "Tomate", "categoria": "verduras", "precio": 900.0, "distancia_km": 1.0},
        {"id": 3, "nombre": "Leche Entera", "categoria": "lacteos", "precio": 1100.0, "distancia_km": 1.0},
    ]
    filtros = {"categoria": "frutas y verduras"}
    filtrados = filtrar_productos(catalogo, filtros)

    nombres = [producto["nombre"] for producto in filtrados]
    assert len(filtrados) == 2
    assert "Manzana" in nombres
    assert "Tomate" in nombres
    assert "Leche Entera" not in nombres


def test_filtrar_productos_palabra_completa_o_prefijo_no_subcadena_interna():
    """'leche' no debe calzar con 'Loncoleche', pero sí con 'Leche Entera' y su plural 'Leches'."""
    catalogo = [
        {"id": 1, "nombre": "Yoghurt Batido Loncoleche", "categoria": "lacteos", "precio": 350.0, "distancia_km": 1.0},
        {"id": 2, "nombre": "Leche Entera 1 L", "categoria": "lacteos", "precio": 1190.0, "distancia_km": 1.0},
        {"id": 3, "nombre": "Leches Vegetales Pack", "categoria": "lacteos", "precio": 1890.0, "distancia_km": 1.0},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["leche"]})

    nombres = [producto["nombre"] for producto in filtrados]
    assert nombres == ["Leche Entera 1 L", "Leches Vegetales Pack"]


def test_filtrar_productos_prioriza_relevancia_antes_que_precio():
    """Con palabra clave, coincidencia en primera palabra o categoría va antes que mención secundaria, manteniendo precio ascendente dentro de cada nivel."""
    catalogo = [
        {"id": 1, "nombre": "Bebida Leche Láctea", "categoria": "lacteos", "precio": 790.0, "distancia_km": 1.0},
        {"id": 2, "nombre": "Leche Entera 1 L", "categoria": "lacteos", "precio": 1190.0, "distancia_km": 1.0},
        {"id": 3, "nombre": "Leche Descremada 1 L", "categoria": "lacteos", "precio": 990.0, "distancia_km": 1.0},
        {"id": 4, "nombre": "Pack Desayuno", "categoria": "leches", "precio": 1490.0, "distancia_km": 1.0},
        {"id": 5, "nombre": "Postre de Leche Asada", "categoria": "postres", "precio": 650.0, "distancia_km": 1.0},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["leche"]})

    nombres = [producto["nombre"] for producto in filtrados]
    assert nombres == [
        "Leche Descremada 1 L",
        "Leche Entera 1 L",
        "Pack Desayuno",
        "Postre de Leche Asada",
        "Bebida Leche Láctea",
    ]


def test_extraer_terminos_respaldo_quita_palabras_vacias_y_precios():
    """Conserva la frase completa de cada producto y devuelve vacío si el mensaje solo habla de precio o disponibilidad."""
    assert extraer_terminos_respaldo("Busco leche por menos de $2.000") == ["leche"]
    assert extraer_terminos_respaldo("Busco harina de almendras") == ["harina almendras"]
    assert extraer_terminos_respaldo("¿Tienen harina de almendras disponibles en stock por menos de $5.000?") == [
        "harina almendras"
    ]
    assert extraer_terminos_respaldo("Quiero pan y queso bajo 3000 pesos") == ["pan", "queso"]
    assert extraer_terminos_respaldo("Busco harina de almendras y leche de avena") == [
        "harina almendras",
        "leche avena",
    ]
    assert extraer_terminos_respaldo("Algo barato por menos de $2.000") == []
    assert extraer_terminos_respaldo("¿Qué productos hay disponibles en catálogo ahora?") == []
    assert extraer_terminos_respaldo("   ") == []


def test_respaldo_harina_de_almendras_no_devuelve_harina_tostada():
    """Al priorizar el mayor número de términos coincidentes, 'Busco harina de almendras' descarta harina tostada si existe harina de almendras."""
    catalogo = [
        {"id": 1, "nombre": "Harina Tostada Granel", "categoria": "despensa", "precio": 1200.0, "distancia_km": 1.0},
        {
            "id": 2,
            "nombre": "Harina de Almendras 500 g",
            "categoria": "despensa",
            "precio": 4990.0,
            "distancia_km": 1.0,
        },
    ]
    terminos = extraer_terminos_respaldo("Busco harina de almendras")
    filtrados = filtrar_productos(catalogo, {"palabras_clave": terminos})

    assert terminos == ["harina almendras"]
    assert [producto["nombre"] for producto in filtrados] == ["Harina de Almendras 500 g"]


def test_respaldo_recomiendas_leche_y_leche_de_un_litro_devuelven_leche():
    """'¿Me recomiendas leche?' y 'Busco leche de 1 litro' devuelven leche incluso cuando sobran términos como 'litro'."""
    catalogo = [
        {"id": 1, "nombre": "Leche Entera 1 L", "categoria": "lacteos", "precio": 1190.0, "distancia_km": 1.0},
        {"id": 2, "nombre": "Pan Marraqueta", "categoria": "panaderia", "precio": 1400.0, "distancia_km": 1.0},
    ]

    terminos_recomiendas = extraer_terminos_respaldo("¿Me recomiendas leche?")
    assert terminos_recomiendas == ["leche"]
    assert [
        producto["nombre"] for producto in filtrar_productos(catalogo, {"palabras_clave": terminos_recomiendas})
    ] == ["Leche Entera 1 L"]

    terminos_litro = extraer_terminos_respaldo("Busco leche de 1 litro")
    assert terminos_litro == ["leche"]
    assert [producto["nombre"] for producto in filtrar_productos(catalogo, {"palabras_clave": terminos_litro})] == [
        "Leche Entera 1 L"
    ]


def test_extraer_terminos_respaldo_descarta_verbos_conversacionales_adicionales():
    """Verbos frecuentes como recomiendas, recomiendo, quisiera, busca y necesita se descartan como palabras vacías."""
    assert extraer_terminos_respaldo("Quisiera queso gauda") == ["queso gauda"]
    assert extraer_terminos_respaldo("Recomiendo pan integral") == ["pan integral"]
    assert extraer_terminos_respaldo("Busca arroz y necesita fideos") == ["arroz", "fideos"]
    assert extraer_terminos_respaldo("Que zanahorias estan baratas?") == ["zanahorias"]
    assert extraer_terminos_respaldo("qué zanahorias o verduras tienes baratas") == ["zanahorias", "verduras"]


def test_singularizar_palabra_casos_frecuentes_supermercado():
    """Reglas simples de plural a singular en español sin librerías externas."""
    assert singularizar_palabra("zanahorias") == "zanahoria"
    assert singularizar_palabra("verduras") == "verdura"
    assert singularizar_palabra("limones") == "limón"
    assert singularizar_palabra("nueces") == "nuez"
    assert singularizar_palabra("panes") == "pan"
    assert singularizar_palabra("yogures") == "yogur"
    assert singularizar_palabra("carnes") == "carne"
    assert singularizar_palabra("leches") == "leche"
    assert singularizar_palabra("gas") == "gas"


def test_dividir_frases_compuestas_separa_o_y_comas():
    """Separa frases unidas por 'o', 'y' o comas sin alterar frases de un solo producto."""
    assert dividir_frases_compuestas("zanahorias o verduras") == ["zanahorias", "verduras"]
    assert dividir_frases_compuestas("tomate, cebolla y ajo") == ["tomate", "cebolla", "ajo"]
    assert dividir_frases_compuestas("harina de almendras") == ["harina de almendras"]


def test_filtrar_productos_exige_todas_las_palabras_en_terminos_multipalabra():
    """Los términos multipalabra exigen todas sus palabras (incluyendo dígitos como 'arroz grado 2' y 'sin' en 'leche sin lactosa')."""
    catalogo = [
        {"id": 1, "nombre": "Almendras Tostadas 200 g", "categoria": "despensa", "precio": 3990.0, "distancia_km": 1.0},
        {"id": 2, "nombre": "Aceite de Maravilla 1 L", "categoria": "despensa", "precio": 1890.0, "distancia_km": 1.0},
        {
            "id": 3,
            "nombre": "Aceite de Oliva Extra Virgen 500 ml",
            "categoria": "despensa",
            "precio": 5490.0,
            "distancia_km": 1.0,
        },
        {"id": 4, "nombre": "Leche Entera 1 L", "categoria": "lacteos", "precio": 1190.0, "distancia_km": 1.0},
        {"id": 5, "nombre": "Leche Sin Lactosa 1 L", "categoria": "lacteos", "precio": 1390.0, "distancia_km": 1.0},
        {"id": 6, "nombre": "Arroz Grado 1 1 kg", "categoria": "despensa", "precio": 1490.0, "distancia_km": 1.0},
        {"id": 7, "nombre": "Arroz Grado 2 1 kg", "categoria": "despensa", "precio": 1190.0, "distancia_km": 1.0},
    ]

    assert filtrar_productos(catalogo, {"palabras_clave": ["harina de almendras"]}) == []
    assert [producto["id"] for producto in filtrar_productos(catalogo, {"palabras_clave": ["aceite de oliva"]})] == [3]
    assert [producto["id"] for producto in filtrar_productos(catalogo, {"palabras_clave": ["leche sin lactosa"]})] == [
        5
    ]
    assert [producto["id"] for producto in filtrar_productos(catalogo, {"palabras_clave": ["arroz grado 2"]})] == [7]


def test_filtrar_productos_preservar_orden_mantiene_orden_de_catalogo():
    """Con preservar_orden=True mantiene el orden de entrada (relevancia de Catálogo) sin reordenar por precio."""
    catalogo = [
        {
            "id": 1,
            "nombre": "Harina de Almendras Premium 500 g",
            "categoria": "despensa",
            "precio": 6990.0,
            "distancia_km": 1.0,
        },
        {"id": 2, "nombre": "Almendras 200 g", "categoria": "despensa", "precio": 2990.0, "distancia_km": 1.0},
        {
            "id": 3,
            "nombre": "Harina de Almendras Granel 500 g",
            "categoria": "despensa",
            "precio": 4990.0,
            "distancia_km": 1.0,
        },
    ]

    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["harina de almendras"]}, preservar_orden=True)

    assert [producto["id"] for producto in filtrados] == [1, 3]


def test_filtrar_productos_categoria_incompatible_con_palabras_clave_no_descarta_coincidencias():
    """Si el modelo infiere una categoría que no calza con los slugs de Catálogo, prevalecen las palabras clave y su orden."""
    catalogo = [
        {
            "id": 10,
            "nombre": "Aceite de Oliva Extra Virgen 500 ml",
            "categoria": "despensa",
            "precio": 5990.0,
            "distancia_km": 0.0,
        },
        {
            "id": 11,
            "nombre": "Aceite de Oliva Clásico 1 L",
            "categoria": "despensa",
            "precio": 8990.0,
            "distancia_km": 0.0,
        },
        {
            "id": 12,
            "nombre": "Aceite Vegetal 1 L",
            "categoria": "despensa",
            "precio": 1890.0,
            "distancia_km": 0.0,
        },
    ]

    filtrados = filtrar_productos(
        catalogo,
        {"categoria": "abarrotes", "palabras_clave": ["aceite de oliva"]},
        preservar_orden=True,
    )

    assert [producto["id"] for producto in filtrados] == [10, 11]


def test_categoria_mencionada_en_mensaje_distingue_explicita_de_inferida():
    """Reconoce categorías nombradas por el usuario (con tildes/plurales) y rechaza categorías inventadas por el LLM."""
    assert categoria_mencionada_en_mensaje("verduras", "Busco verduras bajo $2.000") is True
    assert categoria_mencionada_en_mensaje("lácteos", "Quiero productos lacteos") is True
    assert categoria_mencionada_en_mensaje("frutas y verduras", "Busco frutas baratas") is True
    assert categoria_mencionada_en_mensaje("abarrotes", "Busco aceite de oliva") is False
    assert categoria_mencionada_en_mensaje("despensa", "Busco oliva") is False
    assert categoria_mencionada_en_mensaje("aceites", "Busco oliva") is False
    assert categoria_mencionada_en_mensaje("lacteos", "leche sin lactosa bajo $2.000") is False


def test_rescatar_filtros_de_error_groq_desenvuelve_arguments_de_tool_use_failed():
    """Rescata filtros cuando Groq envuelve la llamada fallida en `{"name": ..., "arguments": ...}`."""
    cuerpo_dict = {
        "error": {
            "code": "tool_use_failed",
            "failed_generation": {
                "name": "extraer_filtros_busqueda",
                "arguments": {"palabras_clave": ["aceite de oliva"], "precio_max": "7000"},
            },
        }
    }
    respuesta_dict = MagicMock(spec=httpx.Response)
    respuesta_dict.json.return_value = cuerpo_dict
    assert rescatar_filtros_de_error_groq(respuesta_dict) == {
        "palabras_clave": ["aceite de oliva"],
        "precio_max": 7000.0,
    }

    cuerpo_texto = {
        "error": {
            "code": "tool_use_failed",
            "failed_generation": (
                '<function=extraer_filtros_busqueda>{"name": "extraer_filtros_busqueda", '
                '"arguments": "{\\"palabras_clave\\": [\\"oliva\\"]}"}</function>'
            ),
        }
    }
    respuesta_texto = MagicMock(spec=httpx.Response)
    respuesta_texto.json.return_value = cuerpo_texto
    assert rescatar_filtros_de_error_groq(respuesta_texto) == {"palabras_clave": ["oliva"]}


# ===== Medidas normalizadas (cantidad y unidad) =====


def test_extraer_medidas_normaliza_volumen_masa_y_conserva_numeros_sin_unidad():
    """Verifica la normalización de medidas a ml/g, el texto restante y que números o abreviaturas sueltas no sean medida."""
    assert extraer_medidas("1lt") == ("", {"1000 ml"})
    assert extraer_medidas("1,5 l") == ("", {"1500 ml"})
    assert extraer_medidas("500 g") == ("", {"500 g"})
    assert extraer_medidas("2 kg") == ("", {"2000 g"})
    assert extraer_medidas("grado 1") == ("grado 1", set())
    assert extraer_medidas("leche l") == ("leche l", set())
    assert extraer_medidas("sal g") == ("sal g", set())
    assert extraer_medidas("bebida ml") == ("bebida ml", set())
    assert extraer_medidas("arroz kg") == ("arroz kg", set())
    assert extraer_medidas("jugo cc") == ("jugo cc", set())


def test_filtrar_productos_leche_descremada_un_litro_acepta_formatos_y_rechaza_otros_tamanos():
    """'leche descremada 1 litro' acepta 1 L, 1Lt y 1000 ml, y rechaza 200 ml y 1.5 L."""
    catalogo = [
        {"id": 1, "nombre": "Leche Blanca Descremada Caja, 1 L", "precio": 1000.0, "categoria": "leches"},
        {"id": 2, "nombre": "Leche Descremada 1Lt", "precio": 1050.0, "categoria": "leches"},
        {"id": 3, "nombre": "Leche Descremada 1000 ml", "precio": 1100.0, "categoria": "leches"},
        {"id": 4, "nombre": "Leche Descremada Caja, 200 ml", "precio": 610.0, "categoria": "leches"},
        {"id": 5, "nombre": "Leche Descremada 1.5 L", "precio": 1490.0, "categoria": "leches"},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["leche descremada 1 litro"]})

    assert [producto["id"] for producto in filtrados] == [1, 2, 3]


def test_filtrar_productos_arroz_un_kilo_rechaza_grado_uno_de_quinientos_gramos():
    """'arroz 1 kilo' exige 1000 g y no confunde el '1' de 'Grado 1' con 1 kilo."""
    catalogo = [
        {"id": 1, "nombre": "Arroz Grado 2 1 kg", "precio": 1290.0, "categoria": "despensa"},
        {"id": 2, "nombre": "Arroz Grado 1 500 g", "precio": 890.0, "categoria": "despensa"},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["arroz 1 kilo"]})

    assert [producto["id"] for producto in filtrados] == [1]


def test_filtrar_productos_arroz_grado_uno_conserva_numero_sin_unidad():
    """Un número sin unidad ('arroz grado 1') sigue filtrando por grado y no calza con '1 kg' de Grado 2."""
    catalogo = [
        {"id": 1, "nombre": "Arroz Grado 1 1 kg", "precio": 1490.0, "categoria": "despensa"},
        {"id": 2, "nombre": "Arroz Grado 2 1 kg", "precio": 1190.0, "categoria": "despensa"},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["arroz grado 1"]})

    assert [producto["id"] for producto in filtrados] == [1]


def test_filtrar_productos_leche_decimal_con_coma_calza_con_punto():
    """'leche 1,5 litros' normaliza a 1500 ml, aceptando '1.5 L' y rechazando '1 L'."""
    catalogo = [
        {"id": 1, "nombre": "Leche Entera 1.5 L", "precio": 1590.0, "categoria": "lacteos"},
        {"id": 2, "nombre": "Leche Entera 1 L", "precio": 1190.0, "categoria": "lacteos"},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["leche 1,5 litros"]})

    assert [producto["id"] for producto in filtrados] == [1]


def test_filtrar_productos_unidad_completa_sin_numero_o_con_un():
    """'un litro de leche' y 'leche de litro' equivalen a 1000 ml y rechazan 200 ml."""
    catalogo = [
        {"id": 1, "nombre": "Leche Entera 1 L", "precio": 1190.0, "categoria": "lacteos"},
        {"id": 2, "nombre": "Leche Entera 200 ml", "precio": 590.0, "categoria": "lacteos"},
    ]
    por_un_litro = filtrar_productos(catalogo, {"palabras_clave": ["un litro de leche"]})
    por_de_litro = filtrar_productos(catalogo, {"palabras_clave": ["leche de litro"]})

    assert [producto["id"] for producto in por_un_litro] == [1]
    assert [producto["id"] for producto in por_de_litro] == [1]


def test_filtrar_productos_medio_kilo_equivale_a_quinientos_gramos():
    """'medio kilo de arroz' normaliza a 500 g, aceptando 500 g y rechazando 1 kg."""
    catalogo = [
        {"id": 1, "nombre": "Arroz Grado 1 500 g", "precio": 890.0, "categoria": "despensa"},
        {"id": 2, "nombre": "Arroz Grado 1 1 kg", "precio": 1490.0, "categoria": "despensa"},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["medio kilo de arroz"]})

    assert [producto["id"] for producto in filtrados] == [1]


def test_filtrar_productos_centimetros_cubicos_equivalen_a_mililitros():
    """'bebida 500 cc' equivale a 500 ml, aceptando '500 ml' y rechazando '1.5 L'."""
    catalogo = [
        {"id": 1, "nombre": "Bebida Cola 500 ml", "precio": 1090.0, "categoria": "bebidas"},
        {"id": 2, "nombre": "Bebida Cola 1.5 L", "precio": 1890.0, "categoria": "bebidas"},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["bebida 500 cc"]})

    assert [producto["id"] for producto in filtrados] == [1]


def test_filtrar_productos_sin_medida_acepta_todos_los_tamanos():
    """'leche descremada' sin medida acepta todas las leches descremadas sin importar el envase."""
    catalogo = [
        {"id": 1, "nombre": "Leche Blanca Descremada Caja, 1 L", "precio": 1000.0, "categoria": "leches"},
        {"id": 2, "nombre": "Leche Descremada Caja, 200 ml", "precio": 610.0, "categoria": "leches"},
        {"id": 3, "nombre": "Leche Descremada 1.5 L", "precio": 1490.0, "categoria": "leches"},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["leche descremada"]})

    assert [producto["id"] for producto in filtrados] == [2, 1, 3]


def test_filtrar_productos_lee_medida_desde_campo_unidad():
    """Un producto cuya medida está solo en el campo 'unidad' ('1 L') calza con 'leche descremada 1 litro'."""
    catalogo = [
        {"id": 1, "nombre": "Leche Descremada", "unidad": "1 L", "precio": 1000.0, "categoria": "leches"},
        {"id": 2, "nombre": "Leche Descremada", "unidad": "200 ml", "precio": 610.0, "categoria": "leches"},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["leche descremada 1 litro"]})

    assert [producto["id"] for producto in filtrados] == [1]


def test_filtrar_productos_frase_solo_con_unidad_filtra_por_medida_unitaria():
    """Una frase compuesta solo por 'litro' equivale a 1 L: acepta 'Caja, 1 L' y rechaza 'Caja, 200 ml'."""
    catalogo = [
        {"id": 1, "nombre": "Leche Blanca Descremada Caja, 1 L", "precio": 1000.0, "categoria": "leches"},
        {"id": 2, "nombre": "Leche Descremada Caja, 200 ml", "precio": 610.0, "categoria": "leches"},
    ]
    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["litro"]})

    assert [producto["id"] for producto in filtrados] == [1]


def test_extraer_medidas_ignora_cantidades_infinitas_y_fuera_de_rango():
    """Una cantidad infinita (309 nueves), desbordada al escalar (308 nueves) o sobre el tope se ignora sin lanzar error."""
    texto_infinito = f"leche {'9' * 309} litros"
    texto_desborde_al_escalar = f"leche {'9' * 308} litros"
    texto_sobre_tope = "leche 99999999999999999999 litros"

    assert extraer_medidas(texto_infinito) == ("leche", set())
    assert extraer_medidas(texto_desborde_al_escalar) == ("leche", set())
    assert extraer_medidas(texto_sobre_tope) == ("leche", set())
    # El límite exacto (1.000 L = 1.000.000 ml) se acepta; por encima se ignora.
    assert extraer_medidas("agua 1000 litros") == ("agua", {"1000000 ml"})
    assert extraer_medidas("agua 1001 litros") == ("agua", set())


def test_filtrar_productos_ignora_medida_infinita_y_filtra_por_resto_de_la_frase():
    """Con 309 nueves en la medida no lanza OverflowError y conserva las leches por el resto de la frase."""
    catalogo = [
        {"id": 1, "nombre": "Leche Entera 1 L", "precio": 1190.0, "categoria": "lacteos"},
        {"id": 2, "nombre": "Leche Descremada 200 ml", "precio": 610.0, "categoria": "lacteos"},
    ]
    frase_medida_enorme = f"leche {'9' * 309} litros"

    filtrados = filtrar_productos(catalogo, {"palabras_clave": [frase_medida_enorme]})

    assert [producto["id"] for producto in filtrados] == [2, 1]


def test_extraer_medidas_distingue_separador_de_miles_y_decimales():
    """Punto + 3 dígitos con parte entera de 1 a 3 cifras (sin cero inicial) es miles; el resto es decimal."""
    assert extraer_medidas("1.000 g") == ("", {"1000 g"})
    assert extraer_medidas("2.500 g") == ("", {"2500 g"})
    assert extraer_medidas("3.785 ml") == ("", {"3785 ml"})
    assert extraer_medidas("1.5 l") == ("", {"1500 ml"})
    assert extraer_medidas("1,5 l") == ("", {"1500 ml"})
    # 0.375 comienza con 0, por lo que el punto es decimal (0,375 g); al redondear a gramos enteros resulta "0 g".
    assert extraer_medidas("0.375 g") == ("", {"0 g"})


def test_filtrar_productos_arroz_mil_gramos_con_separador_de_miles_calza_con_un_kilo():
    """'arroz 1.000 g' normaliza a 1000 g: acepta 'Arroz Grado 1 1 kg' y rechaza 'Arroz Grado 1 500 g'."""
    catalogo = [
        {"id": 1, "nombre": "Arroz Grado 1 1 kg", "precio": 1490.0, "categoria": "despensa"},
        {"id": 2, "nombre": "Arroz Grado 1 500 g", "precio": 890.0, "categoria": "despensa"},
    ]

    filtrados = filtrar_productos(catalogo, {"palabras_clave": ["arroz 1.000 g"]})

    assert [producto["id"] for producto in filtrados] == [1]
