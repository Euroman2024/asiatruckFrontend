// Lectura del Excel de carga masiva de repuestos (empresas con kárdex).
// - Busca la fila de encabezados (no tiene que ser la primera) y reconoce las columnas por nombre.
// - Saca las fotos incrustadas en la hoja y las asigna a la fila donde están pegadas.
// - Genera la plantilla vacía para descargar.
import * as XLSX from "xlsx"
import type { FilaCargaMasiva } from "@/lib/api"

export type Campo = Exclude<keyof FilaCargaMasiva, "fila" | "imagenes">

/** Nombres de columna aceptados (sin tildes, espacios ni signos) */
const ALIAS: Record<Campo, string[]> = {
  codigo: ["codigo", "cod", "sku", "modelo", "referencia", "numerodeparte", "cbarras"],
  descripcion: ["descripcion", "nombre", "producto", "detalle"],
  categoria: ["categoria"],
  marcas: ["marcas", "marca"],
  proveedor: ["proveedor"],
  precio: ["preciosiniva", "preciounitariosiniva", "precio", "preciounitario", "pvp", "costosiniva", "costo"],
  stock: ["stock", "cantidad", "qty", "existencia", "existencias"],
  stock_minimo: ["stockminimo", "minimo"],
  ubicacion: ["ubicacion"],
  notas: ["notas", "nota", "observaciones", "observacion", "observacionessobrelacalidad", "calidad"],
  cod_cliente: ["codigocliente", "codcliente", "codclientes", "codigoalterno", "codigoreferencia", "codigoequivalente"],
}

export const NOMBRE_CAMPO: Record<Campo, string> = {
  codigo: "Código",
  descripcion: "Descripción",
  categoria: "Categoría",
  marcas: "Marcas",
  proveedor: "Proveedor",
  precio: "Precio sin IVA",
  stock: "Stock",
  stock_minimo: "Stock mínimo",
  ubicacion: "Ubicación",
  notas: "Notas",
  cod_cliente: "Código cliente",
}

const OBLIGATORIOS: Campo[] = ["codigo", "descripcion", "categoria", "precio"]

function normalizar(texto: unknown): string {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
}

export interface FotoExcel {
  /** data URL lista para enviar */
  src: string
  ancho: number
  alto: number
}

export interface ExcelLeido {
  hoja: string
  /** Fila (1, 2, 3…) donde están los encabezados */
  filaEncabezados: number
  /** Campo => nombre de la columna en el Excel */
  columnas: Partial<Record<Campo, string>>
  faltantes: Campo[]
  filas: (FilaCargaMasiva & { fotos: FotoExcel[] })[]
  totalFotos: number
  /** Lado mayor de la foto más grande, para avisar si son miniaturas */
  ladoMaximoFotos: number
}

export async function leerExcelCarga(archivo: File): Promise<ExcelLeido> {
  const datos = new Uint8Array(await archivo.arrayBuffer())
  const libro = XLSX.read(datos, { type: "array" })
  const hoja = libro.SheetNames[0]
  const sheet = libro.Sheets[hoja]
  if (!sheet || !sheet["!ref"]) throw new Error("La primera hoja del archivo está vacía")

  const inicio = XLSX.utils.decode_range(sheet["!ref"]).s.r
  const matriz = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: null, raw: true, blankrows: true })

  // Encabezados: la primera fila (de las 30 primeras) que tenga al menos código y descripción
  let filaEnc = -1
  let indices: Partial<Record<Campo, number>> = {}
  for (let i = 0; i < Math.min(30, matriz.length); i++) {
    const celdas = (matriz[i] ?? []).map(normalizar)
    const encontrados: Partial<Record<Campo, number>> = {}
    for (const campo of Object.keys(ALIAS) as Campo[]) {
      // Se respeta el orden de preferencia de los alias ("precio sin iva" antes que "costo")
      for (const alias of ALIAS[campo]) {
        const j = celdas.findIndex((c, k) => c === alias && !Object.values(encontrados).includes(k))
        if (j >= 0) {
          encontrados[campo] = j
          break
        }
      }
    }
    if (encontrados.codigo !== undefined && encontrados.descripcion !== undefined) {
      filaEnc = i
      indices = encontrados
      break
    }
  }
  if (filaEnc < 0) {
    throw new Error("No se encontró la fila de encabezados: el archivo necesita al menos las columnas «codigo» y «descripcion». Descarga la plantilla para ver el formato.")
  }

  const encabezados = matriz[filaEnc] ?? []
  const columnas: Partial<Record<Campo, string>> = {}
  for (const [campo, j] of Object.entries(indices) as [Campo, number][]) {
    columnas[campo] = String(encabezados[j] ?? "").trim()
  }

  const fotosPorFila = await leerFotos(datos, libro, hoja)
  let ladoMaximo = 0
  fotosPorFila.forEach((fotos) => fotos.forEach((f) => (ladoMaximo = Math.max(ladoMaximo, f.ancho, f.alto))))

  const celda = (fila: unknown[], campo: Campo) => {
    const j = indices[campo]
    return j === undefined ? null : fila[j] ?? null
  }
  const texto = (fila: unknown[], campo: Campo) => {
    const v = celda(fila, campo)
    return v === null ? "" : String(v).trim()
  }
  const numero = (fila: unknown[], campo: Campo) => {
    const v = celda(fila, campo)
    return typeof v === "number" ? v : v === null || String(v).trim() === "" ? null : String(v).trim()
  }

  const filas: ExcelLeido["filas"] = []
  let totalFotos = 0
  for (let i = filaEnc + 1; i < matriz.length; i++) {
    const fila = matriz[i] ?? []
    const filaExcel = inicio + i // 0 = fila 1 del Excel (así cuenta también el dibujo de las fotos)
    const fotos = fotosPorFila.get(filaExcel) ?? []
    const vacia = (Object.keys(indices) as Campo[]).every((c) => texto(fila, c) === "")
    if (vacia) continue
    totalFotos += fotos.length
    filas.push({
      fila: filaExcel + 1,
      codigo: texto(fila, "codigo"),
      descripcion: texto(fila, "descripcion"),
      categoria: texto(fila, "categoria"),
      marcas: texto(fila, "marcas"),
      proveedor: texto(fila, "proveedor"),
      precio: numero(fila, "precio"),
      stock: numero(fila, "stock"),
      stock_minimo: numero(fila, "stock_minimo"),
      ubicacion: texto(fila, "ubicacion"),
      notas: texto(fila, "notas"),
      cod_cliente: texto(fila, "cod_cliente"),
      fotos,
    })
  }

  return {
    hoja,
    filaEncabezados: inicio + filaEnc + 1,
    columnas,
    faltantes: OBLIGATORIOS.filter((c) => indices[c] === undefined),
    filas,
    totalFotos,
    ladoMaximoFotos: ladoMaximo,
  }
}

// ── Fotos incrustadas ────────────────────────────────────────────────────────
// Un .xlsx es un ZIP: la hoja apunta a un "dibujo" (xl/drawings/drawingN.xml) que dice en qué
// fila está cada imagen (xl/media/...). SheetJS no lo lee, así que se arma a mano.

type Contenedor = ReturnType<typeof XLSX.CFB.read>

function archivoZip(zip: Contenedor, ruta: string): Uint8Array | null {
  const entrada = XLSX.CFB.find(zip, "/" + ruta.replace(/^\/+/, ""))
  if (!entrada || !entrada.content) return null
  return entrada.content instanceof Uint8Array ? entrada.content : new Uint8Array(entrada.content as ArrayLike<number>)
}

function xmlZip(zip: Contenedor, ruta: string): Document | null {
  const bytes = archivoZip(zip, ruta)
  return bytes ? new DOMParser().parseFromString(new TextDecoder().decode(bytes), "application/xml") : null
}

/** Relaciones de un archivo del ZIP: id => ruta completa */
function relaciones(zip: Contenedor, ruta: string): Map<string, string> {
  const carpeta = ruta.slice(0, ruta.lastIndexOf("/") + 1)
  const nombre = ruta.slice(ruta.lastIndexOf("/") + 1)
  const doc = xmlZip(zip, `${carpeta}_rels/${nombre}.rels`)
  const mapa = new Map<string, string>()
  if (!doc) return mapa
  for (const rel of Array.from(doc.getElementsByTagName("Relationship"))) {
    const destino = rel.getAttribute("Target") ?? ""
    mapa.set(rel.getAttribute("Id") ?? "", resolverRuta(carpeta, destino))
  }
  return mapa
}

function resolverRuta(carpeta: string, destino: string): string {
  if (destino.startsWith("/")) return destino.slice(1)
  const partes = (carpeta + destino).split("/")
  const final: string[] = []
  for (const p of partes) {
    if (p === "..") final.pop()
    else if (p !== "." && p !== "") final.push(p)
  }
  return final.join("/")
}

function porNombreLocal(nodo: Element | Document, nombre: string): Element[] {
  return Array.from(nodo.getElementsByTagName("*")).filter((e) => e.localName === nombre)
}

async function leerFotos(datos: Uint8Array, libro: XLSX.WorkBook, hoja: string): Promise<Map<number, FotoExcel[]>> {
  const resultado = new Map<number, FotoExcel[]>()
  try {
    const zip = XLSX.CFB.read(datos, { type: "array" })
    const workbook = xmlZip(zip, "xl/workbook.xml")
    if (!workbook) return resultado
    const nodoHoja = porNombreLocal(workbook, "sheet").find((s) => s.getAttribute("name") === hoja)
    const idHoja = nodoHoja?.getAttribute("r:id") ?? nodoHoja?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id")
    const rutaHoja = idHoja ? relaciones(zip, "xl/workbook.xml").get(idHoja) : undefined
    if (!rutaHoja) return resultado

    const relHoja = relaciones(zip, rutaHoja)
    const sheetXml = xmlZip(zip, rutaHoja)
    const nodoDibujo = sheetXml ? porNombreLocal(sheetXml, "drawing")[0] : undefined
    const idDibujo = nodoDibujo?.getAttribute("r:id") ?? nodoDibujo?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id")
    const rutaDibujo = idDibujo ? relHoja.get(idDibujo) : undefined
    if (!rutaDibujo) return resultado

    const dibujo = xmlZip(zip, rutaDibujo)
    if (!dibujo) return resultado
    const relDibujo = relaciones(zip, rutaDibujo)
    const anclas = [...porNombreLocal(dibujo, "twoCellAnchor"), ...porNombreLocal(dibujo, "oneCellAnchor")]

    // Cada imagen se asigna a la fila de su esquina superior izquierda
    const pendientes: Promise<void>[] = []
    for (const ancla of anclas) {
      const desde = porNombreLocal(ancla, "from")[0]
      const fila = Number(desde ? porNombreLocal(desde, "row")[0]?.textContent : NaN)
      const blip = porNombreLocal(ancla, "blip")[0]
      const idImagen = blip?.getAttribute("r:embed") ?? blip?.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "embed")
      const rutaImagen = idImagen ? relDibujo.get(idImagen) : undefined
      if (!Number.isFinite(fila) || !rutaImagen) continue
      const bytes = archivoZip(zip, rutaImagen)
      if (!bytes) continue
      pendientes.push(
        prepararFoto(bytes, rutaImagen)
          .then((foto) => {
            if (!foto) return
            resultado.set(fila, [...(resultado.get(fila) ?? []), foto])
          })
          .catch(() => undefined),
      )
    }
    await Promise.all(pendientes)
  } catch {
    // Si el archivo no tiene fotos o no se pueden leer, se carga igual sin ellas
  }
  return resultado
}

const LADO_MAXIMO = 1600 // igual que las fotos subidas a mano

function prepararFoto(bytes: Uint8Array, ruta: string): Promise<FotoExcel | null> {
  const extension = ruta.split(".").pop()?.toLowerCase() ?? ""
  const tipo = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" }[extension]
  if (!tipo) return Promise.resolve(null) // emf, wmf…: el navegador no los muestra
  return new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: tipo }))
    const img = new Image()
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(null)
    }
    img.onload = () => {
      const escala = Math.min(1, LADO_MAXIMO / Math.max(img.width, img.height))
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(img.width * escala)
      canvas.height = Math.round(img.height * escala)
      const ctx = canvas.getContext("2d")
      URL.revokeObjectURL(url)
      if (!ctx) return resolve(null)
      ctx.fillStyle = "#ffffff" // fondo blanco para PNG con transparencia
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      resolve({ src: canvas.toDataURL("image/jpeg", 0.85), ancho: img.width, alto: img.height })
    }
    img.src = url
  })
}

// ── Plantilla ────────────────────────────────────────────────────────────────

/** Columnas de la plantilla, en orden. Los nombres coinciden con los alias de arriba */
export const COLUMNAS_PLANTILLA = [
  "codigo", "descripcion", "categoria", "marcas", "proveedor", "precio_sin_iva",
  "stock", "stock_minimo", "ubicacion", "codigo_cliente", "notas", "foto",
]

export function descargarPlantilla() {
  // La hoja de datos va vacía: todo lo que tenga se carga (los ejemplos están en «Instrucciones»)
  const hojaDatos = XLSX.utils.aoa_to_sheet([COLUMNAS_PLANTILLA])
  hojaDatos["!cols"] = [18, 46, 16, 22, 20, 14, 8, 12, 12, 18, 34, 12].map((wch) => ({ wch }))

  const instrucciones = [
    ["Carga masiva de repuestos"],
    [""],
    ["Columna", "Obligatoria", "Qué va"],
    ["codigo", "Sí", "Código del repuesto (único). Si ya existe en el sistema, se actualizan sus datos (nunca su stock)."],
    ["descripcion", "Sí", "Nombre del repuesto: es el que sale en proformas y en la página web."],
    ["categoria", "Sí", "Nombre de la categoría. Si no existe, se crea (escríbela igual siempre para no duplicarla)."],
    ["marcas", "No", "Marcas de camión a las que sirve, separadas por coma (ej.: Sinotruk, Shacman). Si no existen, se crean."],
    ["proveedor", "No", "Nombre del proveedor. Vacío = Proveedor general. Si no existe, se crea."],
    ["precio_sin_iva", "Sí", "Precio unitario SIN IVA, con punto decimal (ej.: 42.80). El sistema calcula el precio con IVA (15 %)."],
    ["stock", "No", "Unidades en bodega. Solo para repuestos nuevos: entra como saldo inicial en el kárdex. Vacío = 0."],
    ["stock_minimo", "No", "Cantidad para la alerta de «stock bajo». Vacío = 0."],
    ["ubicacion", "No", "Percha o lugar en bodega (máx. 50 caracteres)."],
    ["codigo_cliente", "No", "Código alterno o de referencia (equivalencia, código del fabricante). También sirve para buscar el repuesto."],
    ["notas", "No", "Observaciones (calidad, medidas, compatibilidad...). En la página web se ven como descripción."],
    ["foto", "No", "Pega la imagen dentro de la celda del repuesto (Insertar > Imágenes). Mínimo 800×800 px para que se vea bien en la web."],
    [""],
    ["Ejemplo de filas:"],
    COLUMNAS_PLANTILLA,
    ["WG9725520789", "SUSPENSIÓN CONJUNTO BALLESTA POSTERIOR T5G 12 HOJAS", "Suspensión", "Sinotruk", "", 385.5, 4, 1, "A-12", "", "Calidad: Aftermarket", ""],
    ["1297.304.506ZF", "ANILLO SINCRONIZADO DE 1RA Y 2DA 16S 2531", "Transmisión", "Sinotruk, Shacman", "Proveedor general", 42.8, 15, 3, "B-03", "1297304506", "Calidad: Original", ""],
    [""],
    ["Primero se revisa el archivo y se muestran los errores fila por fila; no se guarda nada hasta que confirmes."],
    ["Si una sola fila tiene errores, no se carga ninguna."],
  ]
  const hojaAyuda = XLSX.utils.aoa_to_sheet(instrucciones)
  hojaAyuda["!cols"] = [{ wch: 18 }, { wch: 46 }, { wch: 100 }]

  const libro = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(libro, hojaDatos, "Repuestos")
  XLSX.utils.book_append_sheet(libro, hojaAyuda, "Instrucciones")
  XLSX.writeFile(libro, "plantilla_carga_repuestos.xlsx")
}
