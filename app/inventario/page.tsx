"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ArrowDownToLine, ArrowUpFromLine, Globe, Search, Warehouse } from "lucide-react"
import { apiInventario, mensajeDeError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { puede } from "@/lib/permisos"
import { dinero } from "@/lib/iva"

interface FilaStock {
  id: number
  codigo: string
  descripcion: string
  categoria: string | null
  stock: number
  stock_reservado: number
  disponible: number
  stock_minimo: number
  costo?: number
  costo_iva?: number
  valor_total?: number
  web_sincronizado_en: string | null
  web_error: string | null
}

interface Documento {
  id: number
  numero: string
  tipo: string
  tipo_nombre: string
  naturaleza: "ingreso" | "egreso"
  fecha: string
  documento_respaldo: string | null
  proveedor: string | null
  cliente: string | null
  total_costo?: number
  estado: "vigente" | "anulado"
  usuario_nombre: string
  lineas: number
}

export default function InventarioPage() {
  const { user } = useAuth()
  const verCostos = puede(user, "repuestos.ver_costos")
  const puedeRegistrar = puede(user, "inventario.ingresar") || puede(user, "inventario.ajustar")
  const conWeb = !!user?.modulos?.pagina_web
  const puedeSincronizar = conWeb && puede(user, "repuestos.editar")
  const [sincronizando, setSincronizando] = useState(false)
  const [avisoWeb, setAvisoWeb] = useState<string | null>(null)
  const [recargar, setRecargar] = useState(0)

  async function sincronizarWeb(repuestoId?: number) {
    setSincronizando(true)
    setAvisoWeb(null)
    try {
      const r = await apiInventario.sincronizarWeb(repuestoId)
      setAvisoWeb(
        r.errores === 0
          ? `✅ ${r.enviados} repuesto(s) enviados a la página web.`
          : `⚠️ Enviados: ${r.enviados}. Con error: ${r.errores}. ${r.detalle_errores[0] ?? ""}`,
      )
    } catch (e) {
      setAvisoWeb(`⚠️ ${mensajeDeError(e, "No se pudo sincronizar con la página web")}`)
    } finally {
      setSincronizando(false)
      setRecargar((n) => n + 1)
    }
  }

  const [busqueda, setBusqueda] = useState("")
  const [stock, setStock] = useState<FilaStock[]>([])
  const [resumen, setResumen] = useState<{ productos: number; unidades: number; bajo_minimo: number; valor_total?: number } | null>(null)
  const [documentos, setDocumentos] = useState<Documento[]>([])
  const [filtros, setFiltros] = useState({ naturaleza: "todos", desde: "", hasta: "" })
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => {
      apiInventario
        .stock(busqueda)
        .then((r) => {
          setStock(r.data)
          setResumen(r.resumen)
        })
        .catch((e) => setError(mensajeDeError(e, "No se pudo cargar el inventario")))
    }, 250)
    return () => clearTimeout(t)
  }, [busqueda, recargar])

  useEffect(() => {
    apiInventario
      .documentos({
        naturaleza: filtros.naturaleza === "todos" ? undefined : filtros.naturaleza,
        desde: filtros.desde || undefined,
        hasta: filtros.hasta || undefined,
      })
      .then(setDocumentos)
      .catch((e) => setError(mensajeDeError(e, "No se pudieron cargar los documentos")))
  }, [filtros])

  if (!puede(user, "inventario.ver")) {
    return (
      <div className="container py-10">
        <Alert><AlertDescription>El control de inventario no está activo para tu empresa o tu rol.</AlertDescription></Alert>
      </div>
    )
  }

  return (
    <div className="container py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Warehouse className="h-8 w-8" />
          <div>
            <h1 className="text-3xl font-bold">Inventario</h1>
            <p className="text-muted-foreground">Kárdex: cada ingreso y egreso queda registrado con su documento</p>
          </div>
        </div>
        {(puedeRegistrar || puedeSincronizar) && (
          <div className="flex flex-wrap gap-2">
            {puedeSincronizar && (
              <Button variant="outline" onClick={() => sincronizarWeb()} disabled={sincronizando}>
                <Globe className="mr-2 h-4 w-4" />{sincronizando ? "Enviando..." : "Enviar todo a la web"}
              </Button>
            )}
            {puedeRegistrar && (
              <>
                <Link href="/inventario/nuevo?naturaleza=ingreso">
                  <Button><ArrowDownToLine className="mr-2 h-4 w-4" />Registrar ingreso</Button>
                </Link>
                <Link href="/inventario/nuevo?naturaleza=egreso">
                  <Button variant="outline"><ArrowUpFromLine className="mr-2 h-4 w-4" />Registrar egreso</Button>
                </Link>
              </>
            )}
          </div>
        )}
      </div>

      {avisoWeb && <Alert><AlertDescription>{avisoWeb}</AlertDescription></Alert>}

      {error && <Alert className="border-red-200 bg-red-50"><AlertDescription className="text-red-800">{error}</AlertDescription></Alert>}

      {resumen && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card><CardHeader className="pb-2"><CardDescription>Productos</CardDescription><CardTitle>{resumen.productos}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription>Unidades en bodega</CardDescription><CardTitle>{resumen.unidades}</CardTitle></CardHeader></Card>
          <Card><CardHeader className="pb-2"><CardDescription>En o bajo el mínimo</CardDescription><CardTitle className={resumen.bajo_minimo ? "text-amber-600" : ""}>{resumen.bajo_minimo}</CardTitle></CardHeader></Card>
          {verCostos && resumen.valor_total !== undefined && (
            <Card><CardHeader className="pb-2"><CardDescription>Valor del inventario (costo sin IVA)</CardDescription><CardTitle>{dinero(resumen.valor_total)}</CardTitle></CardHeader></Card>
          )}
        </div>
      )}

      <Tabs defaultValue="stock">
        <TabsList>
          <TabsTrigger value="stock">Stock</TabsTrigger>
          <TabsTrigger value="documentos">Documentos</TabsTrigger>
        </TabsList>

        <TabsContent value="stock">
          <Card>
            <CardHeader>
              <div className="relative max-w-sm">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input className="pl-9" placeholder="Buscar por código o descripción" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Código</TableHead>
                    <TableHead>Descripción</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead className="text-right">Reservado</TableHead>
                    <TableHead className="text-right">Disponible</TableHead>
                    <TableHead className="text-right">Mínimo</TableHead>
                    {verCostos && <TableHead className="text-right">Costo sin IVA</TableHead>}
                    {verCostos && <TableHead className="text-right">Costo con IVA</TableHead>}
                    {verCostos && <TableHead className="text-right">Valor</TableHead>}
                    {conWeb && <TableHead>Página web</TableHead>}
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {stock.length === 0 && (
                    <TableRow><TableCell colSpan={11} className="text-center text-muted-foreground py-8">No hay repuestos.</TableCell></TableRow>
                  )}
                  {stock.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-sm">{r.codigo}</TableCell>
                      <TableCell className="max-w-xs truncate">{r.descripcion}</TableCell>
                      <TableCell className="text-right font-medium">{r.stock}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{r.stock_reservado || "—"}</TableCell>
                      <TableCell className={`text-right ${r.disponible <= r.stock_minimo ? "text-amber-600 font-medium" : ""}`}>{r.disponible}</TableCell>
                      <TableCell className="text-right text-muted-foreground">{r.stock_minimo}</TableCell>
                      {verCostos && <TableCell className="text-right">{dinero(r.costo, 4)}</TableCell>}
                      {verCostos && <TableCell className="text-right">{dinero(r.costo_iva)}</TableCell>}
                      {verCostos && <TableCell className="text-right">{dinero(r.valor_total)}</TableCell>}
                      {conWeb && (
                        <TableCell className="text-sm">
                          {r.web_error ? (
                            <span className="text-red-600" title={r.web_error}>
                              ✗ Error{puedeSincronizar && (
                                <button type="button" className="ml-2 underline" onClick={() => sincronizarWeb(r.id)} disabled={sincronizando}>reintentar</button>
                              )}
                            </span>
                          ) : r.web_sincronizado_en ? (
                            <span className="text-emerald-700" title={`Enviado el ${r.web_sincronizado_en}`}>✓ Publicado</span>
                          ) : (
                            <span className="text-muted-foreground">Pendiente</span>
                          )}
                        </TableCell>
                      )}
                      <TableCell className="text-right">
                        <Link href={`/inventario/kardex/${r.id}`}><Button variant="ghost" size="sm">Kárdex</Button></Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documentos">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-end gap-3 space-y-0">
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Tipo</span>
                <Select value={filtros.naturaleza} onValueChange={(v) => setFiltros((f) => ({ ...f, naturaleza: v }))}>
                  <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todos">Todos</SelectItem>
                    <SelectItem value="ingreso">Ingresos</SelectItem>
                    <SelectItem value="egreso">Egresos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Desde</span>
                <Input type="date" value={filtros.desde} onChange={(e) => setFiltros((f) => ({ ...f, desde: e.target.value }))} />
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Hasta</span>
                <Input type="date" value={filtros.hasta} onChange={(e) => setFiltros((f) => ({ ...f, hasta: e.target.value }))} />
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Número</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Respaldo</TableHead>
                    <TableHead>Proveedor / Cliente</TableHead>
                    {verCostos && <TableHead className="text-right">Costo total</TableHead>}
                    <TableHead>Registrado por</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {documentos.length === 0 && (
                    <TableRow><TableCell colSpan={8} className="text-center text-muted-foreground py-8">No hay documentos.</TableCell></TableRow>
                  )}
                  {documentos.map((d) => (
                    <TableRow key={d.id}>
                      <TableCell>
                        <Link href={`/inventario/documentos/${d.id}`} className="font-mono text-sm text-blue-600 hover:underline">{d.numero}</Link>
                      </TableCell>
                      <TableCell>{d.fecha}</TableCell>
                      <TableCell>
                        <span className={d.naturaleza === "ingreso" ? "text-emerald-700" : "text-rose-700"}>
                          {d.naturaleza === "ingreso" ? "↓ " : "↑ "}{d.tipo_nombre}
                        </span>
                      </TableCell>
                      <TableCell className="text-sm">{d.documento_respaldo ?? "—"}</TableCell>
                      <TableCell className="text-sm">{d.proveedor ?? d.cliente ?? "—"}</TableCell>
                      {verCostos && <TableCell className="text-right">{dinero(d.total_costo)}</TableCell>}
                      <TableCell className="text-sm">{d.usuario_nombre}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className={d.estado === "anulado" ? "border-red-300 text-red-700" : "border-emerald-300 text-emerald-700"}>
                          {d.estado === "anulado" ? "Anulado" : "Vigente"}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
