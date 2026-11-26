"use client"

import { Suspense, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ArrowLeft, Plus, Save, Search, Trash2 } from "lucide-react"
import { apiInventario, mensajeDeError, type TipoDocumento } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { puede, type Accion } from "@/lib/permisos"
import { IVA, conIva, dinero } from "@/lib/iva"
import { useCatalogosRepuesto, CatalogoSelect, NuevoProveedor } from "@/components/repuesto-catalogos"

/** Movimientos que se registran a mano (las ventas y órdenes de trabajo se registran solas al facturar) */
const TIPOS: {
  id: TipoDocumento
  nombre: string
  naturaleza: "ingreso" | "egreso"
  permiso: Accion
  ayuda: string
}[] = [
  { id: "compra", nombre: "Compra a proveedor", naturaleza: "ingreso", permiso: "inventario.ingresar", ayuda: "Mercadería que entra con factura de compra." },
  { id: "devolucion_cliente", nombre: "Devolución de cliente", naturaleza: "ingreso", permiso: "inventario.ingresar", ayuda: "Un cliente devuelve mercadería." },
  { id: "ajuste_positivo", nombre: "Ajuste positivo", naturaleza: "ingreso", permiso: "inventario.ajustar", ayuda: "Sobrante encontrado en conteo físico." },
  { id: "saldo_inicial", nombre: "Saldo inicial", naturaleza: "ingreso", permiso: "inventario.ajustar", ayuda: "Stock con el que arranca un producto en el sistema." },
  { id: "devolucion_proveedor", nombre: "Devolución a proveedor", naturaleza: "egreso", permiso: "inventario.ingresar", ayuda: "Se devuelve mercadería al proveedor." },
  { id: "ajuste_negativo", nombre: "Ajuste negativo", naturaleza: "egreso", permiso: "inventario.ajustar", ayuda: "Faltante en conteo, daño o pérdida." },
]

interface Producto {
  id: number
  codigo: string
  descripcion: string
  stock: number
  costo?: number
}

interface Linea {
  producto: Producto
  cantidad: string
  /** Sin IVA */
  costo: string
}

function hoy() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`
}

function NuevoMovimiento() {
  const router = useRouter()
  const params = useSearchParams()
  const { user } = useAuth()
  const { proveedores, agregarProveedor } = useCatalogosRepuesto()

  const disponibles = TIPOS.filter((t) => puede(user, t.permiso))
  const naturalezaInicial = params.get("naturaleza") === "egreso" ? "egreso" : "ingreso"
  const [tipo, setTipo] = useState<TipoDocumento | "">("")
  const [fecha, setFecha] = useState(hoy())
  const [proveedorId, setProveedorId] = useState("")
  const [respaldo, setRespaldo] = useState("")
  const [observacion, setObservacion] = useState("")
  const [lineas, setLineas] = useState<Linea[]>([])
  const [productos, setProductos] = useState<Producto[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (!tipo) {
      const primero = disponibles.find((t) => t.naturaleza === naturalezaInicial) ?? disponibles[0]
      if (primero) setTipo(primero.id)
    }
  }, [disponibles, naturalezaInicial, tipo])

  useEffect(() => {
    apiInventario.stock().then((r) => setProductos(r.data)).catch(() => setError("No se pudieron cargar los repuestos"))
  }, [])

  const tipoActual = TIPOS.find((t) => t.id === tipo)
  const esIngreso = tipoActual?.naturaleza === "ingreso"
  const pideProveedor = tipo === "compra" || tipo === "devolucion_proveedor"
  const pideMotivo = tipo !== "compra" && tipo !== "saldo_inicial"

  const resultados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    if (!q) return []
    return productos
      .filter((p) => !lineas.some((l) => l.producto.id === p.id))
      .filter((p) => p.codigo.toLowerCase().includes(q) || p.descripcion.toLowerCase().includes(q))
      .slice(0, 8)
  }, [busqueda, productos, lineas])

  const totalSinIva = lineas.reduce((s, l) => s + (Number(l.cantidad) || 0) * (Number(l.costo) || 0), 0)

  function agregar(p: Producto) {
    setLineas((ls) => [...ls, { producto: p, cantidad: "1", costo: p.costo !== undefined && p.costo > 0 ? String(p.costo) : "" }])
    setBusqueda("")
  }

  function cambiarLinea(i: number, cambios: Partial<Linea>) {
    setLineas((ls) => ls.map((l, j) => (j === i ? { ...l, ...cambios } : l)))
  }

  async function guardar() {
    setError(null)
    if (!tipoActual) return setError("Selecciona el tipo de movimiento")
    if (lineas.length === 0) return setError("Agrega al menos un repuesto")
    if (pideProveedor && !proveedorId) return setError("Selecciona el proveedor")
    if (tipo === "compra" && !respaldo.trim()) return setError("Indica el número de la factura de compra")
    if (pideMotivo && !observacion.trim()) return setError("Escribe el motivo del movimiento")
    for (const l of lineas) {
      const cantidad = Number(l.cantidad)
      if (!Number.isInteger(cantidad) || cantidad <= 0) return setError(`Cantidad no válida en ${l.producto.codigo}`)
      if (!esIngreso && cantidad > l.producto.stock) return setError(`Stock insuficiente de ${l.producto.codigo}: hay ${l.producto.stock}`)
      if (esIngreso && (l.costo.trim() === "" || Number(l.costo) < 0 || isNaN(Number(l.costo)))) {
        return setError(`Indica el costo unitario sin IVA de ${l.producto.codigo}`)
      }
    }

    setGuardando(true)
    try {
      const r = await apiInventario.registrar({
        tipo: tipoActual.id,
        fecha,
        proveedor_id: pideProveedor ? Number(proveedorId) : null,
        documento_respaldo: respaldo,
        observacion,
        lineas: lineas.map((l) => ({
          repuesto_id: l.producto.id,
          cantidad: Number(l.cantidad),
          ...(esIngreso ? { costo_unitario: Number(l.costo) } : {}),
        })),
      })
      router.push(`/inventario/documentos/${r.documento.id}`)
    } catch (e) {
      setError(mensajeDeError(e, "No se pudo registrar el movimiento"))
      setGuardando(false)
    }
  }

  if (disponibles.length === 0) {
    return (
      <div className="container py-10">
        <Alert><AlertDescription>Tu rol no puede registrar movimientos de inventario.</AlertDescription></Alert>
      </div>
    )
  }

  return (
    <div className="container py-10 space-y-6 max-w-5xl">
      <div className="flex items-center gap-4">
        <Link href="/inventario"><Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button></Link>
        <div>
          <h1 className="text-3xl font-bold">Registrar movimiento</h1>
          <p className="text-muted-foreground">Queda en el kárdex con número, fecha y tu usuario. No se puede editar: solo anular.</p>
        </div>
      </div>

      {error && <Alert className="border-red-200 bg-red-50"><AlertDescription className="text-red-800">{error}</AlertDescription></Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Documento</CardTitle>
          {tipoActual && <CardDescription>{tipoActual.ayuda}</CardDescription>}
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Tipo de movimiento *</Label>
            <Select value={tipo} onValueChange={(v) => { setTipo(v as TipoDocumento); setLineas([]) }}>
              <SelectTrigger><SelectValue placeholder="Seleccionar" /></SelectTrigger>
              <SelectContent>
                {disponibles.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.naturaleza === "ingreso" ? "↓ Ingreso · " : "↑ Egreso · "}{t.nombre}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Fecha *</Label>
            <Input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
          </div>
          {pideProveedor && (
            <div className="space-y-2">
              <Label>Proveedor *</Label>
              <CatalogoSelect opciones={proveedores} value={proveedorId} onChange={setProveedorId} placeholder="Seleccionar proveedor" />
              {puede(user, "proveedores.crear") && (
                <NuevoProveedor onCreado={(p) => { agregarProveedor(p); setProveedorId(String(p.id)) }} />
              )}
            </div>
          )}
          <div className="space-y-2">
            <Label>{tipo === "compra" ? "N.º de factura de compra *" : "Documento de respaldo (opcional)"}</Label>
            <Input placeholder={tipo === "compra" ? "001-001-000004521" : "Guía, nota de crédito, acta..."} value={respaldo} onChange={(e) => setRespaldo(e.target.value)} />
          </div>
          <div className="space-y-2 md:col-span-2">
            <Label>{pideMotivo ? "Motivo *" : "Observación"}</Label>
            <Textarea rows={2} value={observacion} onChange={(e) => setObservacion(e.target.value)} placeholder={pideMotivo ? "Explica por qué se registra este movimiento" : ""} />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Repuestos</CardTitle>
          <CardDescription>
            {esIngreso
              ? `Escribe el costo unitario SIN IVA; el sistema calcula el valor con IVA (${IVA * 100}%) y actualiza el costo promedio.`
              : "Las salidas se valoran al costo promedio actual de cada repuesto."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Buscar repuesto por código o descripción" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
            {resultados.length > 0 && (
              <div className="absolute z-10 mt-1 w-full rounded-md border bg-white shadow-lg">
                {resultados.map((p) => (
                  <button key={p.id} type="button" onClick={() => agregar(p)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-slate-50">
                    <span><span className="font-mono">{p.codigo}</span> · {p.descripcion}</span>
                    <span className="flex items-center gap-1 text-muted-foreground">stock {p.stock}<Plus className="h-3 w-3" /></span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Repuesto</TableHead>
                <TableHead className="text-right">Stock actual</TableHead>
                <TableHead className="w-28">Cantidad</TableHead>
                {esIngreso && <TableHead className="w-36">Costo unit. sin IVA</TableHead>}
                {esIngreso && <TableHead className="text-right">Con IVA</TableHead>}
                {esIngreso && <TableHead className="text-right">Subtotal sin IVA</TableHead>}
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {lineas.length === 0 && (
                <TableRow><TableCell colSpan={7} className="py-6 text-center text-muted-foreground">Busca y agrega los repuestos del documento.</TableCell></TableRow>
              )}
              {lineas.map((l, i) => (
                <TableRow key={l.producto.id}>
                  <TableCell><span className="font-mono text-sm">{l.producto.codigo}</span><div className="text-xs text-muted-foreground">{l.producto.descripcion}</div></TableCell>
                  <TableCell className="text-right">{l.producto.stock}</TableCell>
                  <TableCell><Input type="number" min="1" step="1" value={l.cantidad} onChange={(e) => cambiarLinea(i, { cantidad: e.target.value })} /></TableCell>
                  {esIngreso && <TableCell><Input type="number" min="0" step="0.01" placeholder="0.00" value={l.costo} onChange={(e) => cambiarLinea(i, { costo: e.target.value })} /></TableCell>}
                  {esIngreso && <TableCell className="text-right">{l.costo ? dinero(conIva(l.costo)) : "—"}</TableCell>}
                  {esIngreso && <TableCell className="text-right">{dinero((Number(l.cantidad) || 0) * (Number(l.costo) || 0))}</TableCell>}
                  <TableCell className="text-right">
                    <Button variant="ghost" size="icon" onClick={() => setLineas((ls) => ls.filter((_, j) => j !== i))} aria-label="Quitar"><Trash2 className="h-4 w-4" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {esIngreso && lineas.length > 0 && (
            <div className="ml-auto w-full max-w-xs space-y-1 text-sm">
              <div className="flex justify-between"><span>Subtotal sin IVA</span><span>{dinero(totalSinIva)}</span></div>
              <div className="flex justify-between text-muted-foreground"><span>IVA {IVA * 100}%</span><span>{dinero(conIva(totalSinIva) - Math.round(totalSinIva * 100) / 100)}</span></div>
              <div className="flex justify-between border-t pt-1 font-semibold"><span>Total con IVA</span><span>{dinero(conIva(totalSinIva))}</span></div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex gap-4">
        <Button onClick={guardar} disabled={guardando} className="flex-1">
          <Save className="mr-2 h-4 w-4" />{guardando ? "Registrando..." : "Registrar movimiento"}
        </Button>
        <Link href="/inventario" className="flex-1"><Button variant="outline" className="w-full">Cancelar</Button></Link>
      </div>
    </div>
  )
}

export default function NuevoMovimientoPage() {
  // useSearchParams necesita un Suspense alrededor para poder compilar la página
  return (
    <Suspense fallback={<div className="container py-10">Cargando...</div>}>
      <NuevoMovimiento />
    </Suspense>
  )
}
