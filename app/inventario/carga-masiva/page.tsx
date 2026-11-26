"use client"

import { useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet, SearchCheck, Upload } from "lucide-react"
import { apiInventario, mensajeDeError, type FilaCargaMasiva, type ResultadoCargaMasiva } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { puede } from "@/lib/permisos"
import { conIva, dinero } from "@/lib/iva"
import { descargarPlantilla, leerExcelCarga, NOMBRE_CAMPO, type Campo, type ExcelLeido } from "@/lib/carga-excel"

/** Fotos más chicas que esto se consideran miniaturas (se ven mal en la página web) */
const LADO_MINIMO_FOTO = 300

function hoy() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

type Filtro = "todas" | "errores" | "avisos"

export default function CargaMasivaPage() {
  const router = useRouter()
  const { user } = useAuth()
  const entrada = useRef<HTMLInputElement>(null)

  const [archivo, setArchivo] = useState<File | null>(null)
  const [excel, setExcel] = useState<ExcelLeido | null>(null)
  const [leyendo, setLeyendo] = useState(false)
  const [fecha, setFecha] = useState(hoy())
  const [respaldo, setRespaldo] = useState("")
  const [observacion, setObservacion] = useState("")
  const [conFotos, setConFotos] = useState(true)

  const [revision, setRevision] = useState<ResultadoCargaMasiva | null>(null)
  const [revisando, setRevisando] = useState(false)
  const [filtro, setFiltro] = useState<Filtro>("todas")
  const [confirmar, setConfirmar] = useState(false)
  const [cargando, setCargando] = useState(false)
  const [final, setFinal] = useState<ResultadoCargaMasiva | null>(null)
  const [error, setError] = useState<string | null>(null)

  const habilitado = user?.modulos?.ingresos_egresos && puede(user, "repuestos.carga_masiva")
  const fotosChicas = !!excel && excel.totalFotos > 0 && excel.ladoMaximoFotos < LADO_MINIMO_FOTO

  /** Cualquier cambio invalida la revisión anterior */
  function cambiar<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v)
      setRevision(null)
    }
  }

  async function elegirArchivo(f: File | null) {
    setError(null)
    setRevision(null)
    setExcel(null)
    setArchivo(f)
    if (!f) return
    setLeyendo(true)
    try {
      const leido = await leerExcelCarga(f)
      setExcel(leido)
      if (!respaldo) setRespaldo(f.name.replace(/\.[^.]+$/, "").slice(0, 100))
      // Las miniaturas se ven mal en la página web: por defecto no se cargan
      setConFotos(leido.totalFotos > 0 && leido.ladoMaximoFotos >= LADO_MINIMO_FOTO)
      if (leido.filas.length === 0) setError("El archivo no tiene repuestos debajo de los encabezados")
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo leer el archivo")
    } finally {
      setLeyendo(false)
      if (entrada.current) entrada.current.value = ""
    }
  }

  function filasParaEnviar(): FilaCargaMasiva[] {
    return (excel?.filas ?? []).map(({ fotos, ...fila }) => ({
      ...fila,
      ...(conFotos && fotos.length > 0 ? { imagenes: fotos.map((f) => f.src) } : {}),
    }))
  }

  async function enviar(simular: boolean) {
    return apiInventario.cargaMasiva({ simular, fecha, documento_respaldo: respaldo, observacion, filas: filasParaEnviar() })
  }

  async function revisar() {
    if (!excel) return
    setError(null)
    setRevisando(true)
    try {
      const r = await enviar(true)
      setRevision(r)
      setFiltro(r.resumen.con_errores > 0 ? "errores" : "todas")
    } catch (e) {
      setError(mensajeDeError(e, "No se pudo revisar el archivo"))
    } finally {
      setRevisando(false)
    }
  }

  async function cargar() {
    setConfirmar(false)
    setError(null)
    setCargando(true)
    try {
      setFinal(await enviar(false))
    } catch (e) {
      setError(mensajeDeError(e, "No se pudo completar la carga. No se guardó nada."))
    } finally {
      setCargando(false)
    }
  }

  // Datos del Excel + resultado de la revisión, por número de fila
  const filasVista = useMemo(() => {
    const porFila = new Map((revision?.filas ?? []).map((r) => [r.fila, r]))
    return (excel?.filas ?? []).map((f) => ({ ...f, revision: porFila.get(f.fila) }))
  }, [excel, revision])

  const filasFiltradas = filasVista.filter((f) =>
    filtro === "errores" ? (f.revision?.errores.length ?? 0) > 0 : filtro === "avisos" ? (f.revision?.avisos.length ?? 0) > 0 : true,
  )

  if (!habilitado) {
    return (
      <div className="container py-10">
        <Alert><AlertDescription>La carga masiva con kárdex no está disponible para tu usuario o tu empresa.</AlertDescription></Alert>
      </div>
    )
  }

  const r = revision?.resumen
  const listo = !!revision?.puede_cargar

  return (
    <div className="container max-w-[1600px] space-y-6 py-8">
      {/* Encabezado con las acciones arriba */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/repuestos"><Button variant="outline" size="icon" aria-label="Volver"><ArrowLeft className="h-4 w-4" /></Button></Link>
          <div>
            <h1 className="text-3xl font-bold">Carga masiva de repuestos</h1>
            <p className="text-muted-foreground">Sube el Excel, revisa fila por fila y confirma. El stock entra como saldo inicial en el kárdex.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={descargarPlantilla}><Download className="mr-2 h-4 w-4" />Descargar plantilla</Button>
          <Button variant="outline" onClick={revisar} disabled={!excel || excel.faltantes.length > 0 || excel.filas.length === 0 || revisando || cargando}>
            <SearchCheck className="mr-2 h-4 w-4" />{revisando ? "Revisando..." : revision ? "Revisar de nuevo" : "Revisar archivo"}
          </Button>
          <Button onClick={() => setConfirmar(true)} disabled={!listo || cargando}>
            <Upload className="mr-2 h-4 w-4" />{cargando ? "Cargando..." : "Cargar al sistema"}
          </Button>
        </div>
      </div>

      {error && <Alert className="border-red-200 bg-red-50"><AlertDescription className="text-red-800">{error}</AlertDescription></Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>1. Archivo</CardTitle>
            <CardDescription>Excel (.xlsx). Se lee la primera hoja; los encabezados pueden estar en cualquier fila.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <input ref={entrada} type="file" accept=".xlsx" className="hidden" onChange={(e) => elegirArchivo(e.target.files?.[0] ?? null)} />
            <Button variant="outline" className="w-full" onClick={() => entrada.current?.click()} disabled={leyendo || cargando}>
              <FileSpreadsheet className="mr-2 h-4 w-4" />{leyendo ? "Leyendo..." : archivo ? "Cambiar archivo" : "Elegir archivo"}
            </Button>
            {archivo && excel && (
              <div className="space-y-1 text-sm">
                <div className="font-medium">{archivo.name}</div>
                <div className="text-muted-foreground">Hoja «{excel.hoja}» · encabezados en la fila {excel.filaEncabezados}</div>
                <div className="text-muted-foreground">{excel.filas.length} repuestos · {excel.totalFotos} fotos</div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>2. Saldo inicial</CardTitle>
            <CardDescription>El stock de los repuestos nuevos entra en un solo documento SI, valorado al precio sin IVA.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Fecha</Label>
              <Input type="date" max={hoy()} value={fecha} onChange={(e) => cambiar(setFecha)(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Documento de respaldo</Label>
              <Input value={respaldo} maxLength={100} onChange={(e) => cambiar(setRespaldo)(e.target.value)} placeholder="Inventario inicial, pedido…" />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Observación</Label>
              <Input value={observacion} maxLength={500} onChange={(e) => cambiar(setObservacion)(e.target.value)} placeholder="Opcional" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>3. Columnas encontradas</CardTitle>
            <CardDescription>Obligatorias: código, descripción, categoría y precio sin IVA.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!excel ? (
              <p className="text-sm text-muted-foreground">Elige un archivo para ver cómo se leen sus columnas.</p>
            ) : (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(NOMBRE_CAMPO) as Campo[]).map((c) => (
                    <Badge key={c} variant="outline" className={excel.columnas[c] ? "border-green-300 bg-green-50 text-green-800" : excel.faltantes.includes(c) ? "border-red-300 bg-red-50 text-red-800" : "text-muted-foreground"}>
                      {NOMBRE_CAMPO[c]}{excel.columnas[c] ? ` ← ${excel.columnas[c]}` : excel.faltantes.includes(c) ? " (falta)" : " (no viene)"}
                    </Badge>
                  ))}
                </div>
                {excel.faltantes.length > 0 && (
                  <p className="text-sm text-red-700">
                    Faltan columnas obligatorias: {excel.faltantes.map((c) => NOMBRE_CAMPO[c]).join(", ")}. Agrégalas al Excel (mira la plantilla).
                  </p>
                )}
                {excel.totalFotos > 0 && (
                  <label className="flex items-start gap-2 text-sm">
                    <Checkbox checked={conFotos} onCheckedChange={(v) => cambiar(setConFotos)(v === true)} className="mt-0.5" />
                    <span>
                      Cargar las {excel.totalFotos} fotos del Excel
                      {fotosChicas && (
                        <span className="block text-xs text-amber-700">
                          Son miniaturas (máx. {excel.ladoMaximoFotos} px): en la página web se verían borrosas. Mejor súbelas después en buena calidad.
                        </span>
                      )}
                    </span>
                  </label>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {revision && r && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            <Resumen titulo="Repuestos nuevos" valor={r.crear} />
            <Resumen titulo="Se actualizan" valor={r.actualizar} />
            <Resumen titulo="Con errores" valor={r.con_errores} tono={r.con_errores > 0 ? "rojo" : undefined} />
            <Resumen titulo="Con avisos" valor={r.con_avisos} tono={r.con_avisos > 0 ? "ambar" : undefined} />
            <Resumen titulo="Unidades al kárdex" valor={r.unidades} />
            <Resumen titulo="Valor sin IVA / con IVA" valor={dinero(r.valor_sin_iva)} detalle={dinero(r.valor_con_iva)} />
          </div>

          {revision.errores_generales.length > 0 && (
            <Alert className="border-red-200 bg-red-50"><AlertDescription className="space-y-1 text-red-800">{revision.errores_generales.map((e) => <div key={e}>{e}</div>)}</AlertDescription></Alert>
          )}
          {r.con_errores > 0 && (
            <Alert className="border-red-200 bg-red-50">
              <AlertDescription className="text-red-800">
                {r.con_errores} fila(s) con errores. Corrígelas en el Excel, vuelve a elegir el archivo y revisa otra vez. Mientras haya errores no se carga nada.
              </AlertDescription>
            </Alert>
          )}
          {listo && (
            <Alert className="border-green-200 bg-green-50">
              <AlertDescription className="text-green-800">Todo está correcto. Revisa la tabla y presiona «Cargar al sistema».</AlertDescription>
            </Alert>
          )}
          {(r.categorias_nuevas.length > 0 || r.marcas_nuevas.length > 0 || r.proveedores_nuevos.length > 0) && (
            <Card>
              <CardContent className="flex flex-wrap gap-x-8 gap-y-2 pt-6 text-sm">
                <Nuevos titulo="Categorías que se crearán" nombres={r.categorias_nuevas} />
                <Nuevos titulo="Marcas que se crearán" nombres={r.marcas_nuevas} />
                <Nuevos titulo="Proveedores que se crearán" nombres={r.proveedores_nuevos} />
              </CardContent>
            </Card>
          )}
        </>
      )}

      {excel && excel.filas.length > 0 && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle>Vista previa</CardTitle>
              <CardDescription>{revision ? "Resultado de la revisión, fila por fila." : "Así se leyó el archivo. Presiona «Revisar archivo» para validar contra el sistema."}</CardDescription>
            </div>
            {revision && (
              <div className="flex gap-1">
                {(["todas", "errores", "avisos"] as Filtro[]).map((f) => (
                  <Button key={f} size="sm" variant={filtro === f ? "default" : "outline"} onClick={() => setFiltro(f)}>
                    {f === "todas" ? `Todas (${filasVista.length})` : f === "errores" ? `Con errores (${r?.con_errores ?? 0})` : `Con avisos (${r?.con_avisos ?? 0})`}
                  </Button>
                ))}
              </div>
            )}
          </CardHeader>
          <CardContent>
            <div className="max-h-[70vh] overflow-auto rounded-md border">
              <Table>
                <TableHeader className="sticky top-0 z-10 bg-white">
                  <TableRow>
                    <TableHead className="w-14">Fila</TableHead>
                    <TableHead className="w-14">Foto</TableHead>
                    <TableHead>Código</TableHead>
                    <TableHead className="min-w-[260px]">Descripción</TableHead>
                    <TableHead>Categoría</TableHead>
                    <TableHead>Marcas</TableHead>
                    <TableHead className="text-right">Precio sin IVA</TableHead>
                    <TableHead className="text-right">Con IVA</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead>Resultado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filasFiltradas.map((f) => {
                    const rev = f.revision
                    const precio = Number(String(f.precio ?? "").replace(",", "."))
                    return (
                      <TableRow key={f.fila} className={rev?.errores.length ? "bg-red-50/60" : rev?.avisos.length ? "bg-amber-50/60" : undefined}>
                        <TableCell className="text-muted-foreground">{f.fila}</TableCell>
                        <TableCell>
                          {f.fotos[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={f.fotos[0].src} alt="" className={`h-10 w-10 rounded border object-contain ${conFotos ? "" : "opacity-30"}`} />
                          ) : <span className="text-xs text-muted-foreground">—</span>}
                        </TableCell>
                        <TableCell className="whitespace-nowrap font-mono text-sm">{f.codigo || <span className="text-red-600">vacío</span>}</TableCell>
                        <TableCell>
                          <div>{f.descripcion}</div>
                          {f.notas && <div className="text-xs text-muted-foreground">{f.notas}</div>}
                        </TableCell>
                        <TableCell>{f.categoria || <span className="text-red-600">—</span>}</TableCell>
                        <TableCell className="text-sm">{f.marcas || "—"}</TableCell>
                        <TableCell className="text-right">{f.precio === null || f.precio === "" ? <span className="text-red-600">—</span> : Number.isFinite(precio) ? dinero(precio) : String(f.precio)}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{Number.isFinite(precio) && precio > 0 ? dinero(conIva(precio)) : "—"}</TableCell>
                        <TableCell className="text-right">{f.stock ?? 0}</TableCell>
                        <TableCell className="min-w-[220px] text-sm">
                          {!rev ? (
                            <span className="text-muted-foreground">Sin revisar</span>
                          ) : (
                            <div className="space-y-1">
                              {rev.errores.length === 0 && (
                                <Badge variant="outline" className={rev.accion === "crear" ? "border-green-300 bg-green-50 text-green-800" : "border-blue-300 bg-blue-50 text-blue-800"}>
                                  {rev.accion === "crear" ? "Nuevo" : "Se actualiza"}
                                </Badge>
                              )}
                              {rev.errores.map((e) => <div key={e} className="text-red-700">✕ {e}</div>)}
                              {rev.avisos.map((a) => <div key={a} className="text-amber-700">⚠ {a}</div>)}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  {filasFiltradas.length === 0 && (
                    <TableRow><TableCell colSpan={10} className="py-6 text-center text-muted-foreground">No hay filas con este filtro.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Confirmación antes de guardar */}
      <AlertDialog open={confirmar} onOpenChange={setConfirmar}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cargar al sistema?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Se crearán <b>{r?.crear ?? 0}</b> repuestos y se actualizarán <b>{r?.actualizar ?? 0}</b>.</p>
                {(r?.unidades ?? 0) > 0 && (
                  <p>Entran <b>{r?.unidades}</b> unidades al kárdex como saldo inicial del {fecha}, por {dinero(r?.valor_sin_iva)} sin IVA. Ese documento no se puede editar: solo anular.</p>
                )}
                {user?.modulos?.pagina_web && <p>Los repuestos también se envían a la página web.</p>}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={cargar}>Sí, cargar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Resultado */}
      <AlertDialog open={!!final}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2"><CheckCircle2 className="h-5 w-5 text-green-600" />Carga completada</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Repuestos creados: <b>{final?.creados ?? 0}</b> · actualizados: <b>{final?.actualizados ?? 0}</b>.</p>
                {final?.documento && <p>Saldo inicial registrado: <b>{final.documento.numero}</b>.</p>}
                {user?.modulos?.pagina_web && (
                  <p>El envío a la página web sigue en segundo plano; su estado se ve en Inventario, columna «Página web».</p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            {final?.documento && (
              <Button variant="outline" onClick={() => router.push(`/inventario/documentos/${final.documento!.id}`)}>Ver saldo inicial</Button>
            )}
            <Button onClick={() => router.push("/repuestos")}>Ir a repuestos</Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function Resumen({ titulo, valor, detalle, tono }: { titulo: string; valor: number | string; detalle?: string; tono?: "rojo" | "ambar" }) {
  const color = tono === "rojo" ? "border-red-200 bg-red-50 text-red-800" : tono === "ambar" ? "border-amber-200 bg-amber-50 text-amber-800" : ""
  return (
    <div className={`rounded-lg border p-4 ${color}`}>
      <div className="text-xs font-medium uppercase tracking-wide opacity-70">{titulo}</div>
      <div className="mt-1 text-2xl font-bold">{valor}</div>
      {detalle && <div className="text-sm opacity-70">{detalle}</div>}
    </div>
  )
}

function Nuevos({ titulo, nombres }: { titulo: string; nombres: string[] }) {
  if (nombres.length === 0) return null
  return (
    <div>
      <span className="font-medium">{titulo}: </span>
      {nombres.map((n) => <Badge key={n} variant="outline" className="mr-1">{n}</Badge>)}
    </div>
  )
}
