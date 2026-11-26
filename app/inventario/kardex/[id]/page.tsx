"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ArrowLeft } from "lucide-react"
import { apiInventario, mensajeDeError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { puede } from "@/lib/permisos"
import { dinero } from "@/lib/iva"

export default function KardexPage() {
  const params = useParams()
  const id = params?.id as string
  const { user } = useAuth()
  const verCostos = puede(user, "repuestos.ver_costos")
  const [datos, setDatos] = useState<{ repuesto: any; movimientos: any[] } | null>(null)
  const [desde, setDesde] = useState("")
  const [hasta, setHasta] = useState("")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    apiInventario
      .kardex(id, desde || undefined, hasta || undefined)
      .then(setDatos)
      .catch((e) => setError(mensajeDeError(e, "No se pudo cargar el kárdex")))
  }, [id, desde, hasta])

  if (error) return <div className="container py-10"><Alert className="border-red-200 bg-red-50"><AlertDescription className="text-red-800">{error}</AlertDescription></Alert></div>
  if (!datos) return <div className="container py-10">Cargando...</div>

  const { repuesto, movimientos } = datos
  const reservado = Math.round(Number(repuesto.stock_reservado) || 0)

  return (
    <div className="container py-10 space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/inventario"><Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button></Link>
        <div>
          <h1 className="text-3xl font-bold">Kárdex · <span className="font-mono">{repuesto.codigo}</span></h1>
          <p className="text-muted-foreground">{repuesto.descripcion}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card><CardHeader className="pb-2"><CardDescription>Stock</CardDescription><CardTitle>{repuesto.stock}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Reservado (proformas aprobadas)</CardDescription><CardTitle>{reservado}</CardTitle></CardHeader></Card>
        <Card><CardHeader className="pb-2"><CardDescription>Disponible</CardDescription><CardTitle>{repuesto.stock - reservado}</CardTitle></CardHeader></Card>
        {verCostos && (
          <Card>
            <CardHeader className="pb-2">
              <CardDescription>Costo promedio</CardDescription>
              <CardTitle>{dinero(repuesto.costo, 4)} <span className="text-sm font-normal text-muted-foreground">· con IVA {dinero(repuesto.costo_iva)}</span></CardTitle>
            </CardHeader>
          </Card>
        )}
      </div>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-end gap-3 space-y-0">
          <CardTitle className="mr-auto">Movimientos</CardTitle>
          <div className="space-y-1"><span className="text-xs text-muted-foreground">Desde</span><Input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></div>
          <div className="space-y-1"><span className="text-xs text-muted-foreground">Hasta</span><Input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Fecha</TableHead>
                <TableHead>Documento</TableHead>
                <TableHead>Detalle</TableHead>
                <TableHead className="text-right">Entra</TableHead>
                <TableHead className="text-right">Sale</TableHead>
                <TableHead className="text-right">Saldo</TableHead>
                {verCostos && <TableHead className="text-right">Costo unit. sin IVA</TableHead>}
                {verCostos && <TableHead className="text-right">Costo promedio</TableHead>}
                <TableHead>Usuario</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {movimientos.length === 0 && (
                <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">Sin movimientos en este rango.</TableCell></TableRow>
              )}
              {movimientos.map((m) => (
                <TableRow key={m.id} className={m.estado === "anulado" ? "opacity-60" : ""}>
                  <TableCell>{m.fecha}</TableCell>
                  <TableCell>
                    <Link href={`/inventario/documentos/${m.documento_id}`} className="font-mono text-sm text-blue-600 hover:underline">{m.numero}</Link>
                    {m.estado === "anulado" && <Badge variant="outline" className="ml-2 border-red-300 text-red-700">Anulado</Badge>}
                  </TableCell>
                  <TableCell className="text-sm">
                    {m.tipo_nombre}
                    {(m.proveedor || m.cliente) && <span className="text-muted-foreground"> · {m.proveedor ?? m.cliente}</span>}
                    {m.documento_respaldo && <span className="text-muted-foreground"> · {m.documento_respaldo}</span>}
                    {Number(m.cantidad_fuera_inventario) > 0 && <div className="text-xs text-amber-700">+ {m.cantidad_fuera_inventario} fuera de inventario</div>}
                  </TableCell>
                  <TableCell className="text-right text-emerald-700">{m.naturaleza === "ingreso" ? m.cantidad : ""}</TableCell>
                  <TableCell className="text-right text-rose-700">{m.naturaleza === "egreso" ? m.cantidad : ""}</TableCell>
                  <TableCell className="text-right font-medium">{m.stock_nuevo}</TableCell>
                  {verCostos && <TableCell className="text-right">{dinero(m.costo_unitario, 4)}</TableCell>}
                  {verCostos && <TableCell className="text-right">{dinero(m.costo_promedio_nuevo, 4)}</TableCell>}
                  <TableCell className="text-sm">{m.usuario_nombre}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
