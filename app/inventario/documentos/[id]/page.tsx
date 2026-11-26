"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ArrowLeft, Ban } from "lucide-react"
import { apiInventario, mensajeDeError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { puede } from "@/lib/permisos"
import { IVA, dinero } from "@/lib/iva"

const ORIGEN: Record<string, { nombre: string; ruta: string }> = {
  proforma: { nombre: "Proforma", ruta: "/proformas" },
  orden_trabajo: { nombre: "Orden de trabajo", ruta: "/ordenes-trabajo" },
}

export default function DocumentoInventarioPage() {
  const params = useParams()
  const id = params?.id as string
  const { user } = useAuth()
  const verCostos = puede(user, "repuestos.ver_costos")
  const [doc, setDoc] = useState<any>(null)
  const [error, setError] = useState<string | null>(null)
  const [anulando, setAnulando] = useState(false)
  const [motivo, setMotivo] = useState("")
  const [errorAnular, setErrorAnular] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(() => {
    apiInventario.documento(id).then(setDoc).catch((e) => setError(mensajeDeError(e, "No se pudo cargar el documento")))
  }, [id])

  useEffect(() => { cargar() }, [cargar])

  async function anular() {
    setErrorAnular(null)
    if (!motivo.trim()) return setErrorAnular("Escribe el motivo de la anulación")
    setGuardando(true)
    try {
      await apiInventario.anular(Number(id), motivo)
      setAnulando(false)
      setMotivo("")
      cargar()
    } catch (e) {
      setErrorAnular(mensajeDeError(e, "No se pudo anular"))
    } finally {
      setGuardando(false)
    }
  }

  if (error) return <div className="container py-10"><Alert className="border-red-200 bg-red-50"><AlertDescription className="text-red-800">{error}</AlertDescription></Alert></div>
  if (!doc) return <div className="container py-10">Cargando...</div>

  const esIngreso = doc.naturaleza === "ingreso"
  const sePuedeAnular = doc.estado === "vigente" && doc.tipo !== "anulacion" && !doc.origen_tipo && puede(user, "inventario.anular")
  const origen = doc.origen_tipo ? ORIGEN[doc.origen_tipo] : null

  return (
    <div className="container py-10 space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/inventario"><Button variant="outline" size="icon"><ArrowLeft className="h-4 w-4" /></Button></Link>
          <div>
            <h1 className="text-3xl font-bold font-mono">{doc.numero}</h1>
            <p className={esIngreso ? "text-emerald-700" : "text-rose-700"}>{esIngreso ? "↓ Ingreso" : "↑ Egreso"} · {doc.tipo_nombre}</p>
          </div>
          <Badge variant="outline" className={doc.estado === "anulado" ? "border-red-300 text-red-700" : "border-emerald-300 text-emerald-700"}>
            {doc.estado === "anulado" ? "Anulado" : "Vigente"}
          </Badge>
        </div>
        {sePuedeAnular && (
          <Button variant="outline" className="border-red-300 text-red-700 hover:bg-red-50" onClick={() => setAnulando(true)}>
            <Ban className="mr-2 h-4 w-4" />Anular documento
          </Button>
        )}
      </div>

      {doc.estado === "anulado" && (
        <Alert className="border-red-200 bg-red-50">
          <AlertDescription className="text-red-800">
            Anulado por {doc.anulado_por_nombre} el {doc.anulado_en}. Motivo: {doc.motivo_anulacion}.
            {doc.anulacion && <> Revertido con <Link className="underline" href={`/inventario/documentos/${doc.anulacion.id}`}>{doc.anulacion.numero}</Link>.</>}
          </AlertDescription>
        </Alert>
      )}
      {origen && (
        <Alert>
          <AlertDescription>
            Generado automáticamente por la {origen.nombre.toLowerCase()} <strong>{doc.documento_respaldo}</strong>
            {doc.origen_id && <> (<Link className="underline" href={`${origen.ruta}/${doc.origen_id}`}>ver</Link>)</>}. Para revertirlo, cambia el estado de ese documento.
          </AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader><CardTitle>Datos del documento</CardTitle></CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <div><span className="text-muted-foreground">Fecha: </span>{doc.fecha}</div>
          <div><span className="text-muted-foreground">Registrado por: </span>{doc.usuario_nombre} · {doc.creado_en}</div>
          {doc.proveedor && <div><span className="text-muted-foreground">Proveedor: </span>{doc.proveedor}</div>}
          {doc.cliente && <div><span className="text-muted-foreground">Cliente: </span>{doc.cliente}</div>}
          {doc.documento_respaldo && <div><span className="text-muted-foreground">Respaldo: </span>{doc.documento_respaldo}</div>}
          {doc.anula_a_numero && <div><span className="text-muted-foreground">Anula a: </span><Link className="underline" href={`/inventario/documentos/${doc.anula_a_id}`}>{doc.anula_a_numero}</Link></div>}
          {doc.observacion && <div className="sm:col-span-2"><span className="text-muted-foreground">Observación: </span>{doc.observacion}</div>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Detalle</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Repuesto</TableHead>
                <TableHead className="text-right">Cantidad</TableHead>
                <TableHead className="text-right">Stock antes → después</TableHead>
                {verCostos && <TableHead className="text-right">Costo unit. sin IVA</TableHead>}
                {verCostos && <TableHead className="text-right">Con IVA</TableHead>}
                {verCostos && <TableHead className="text-right">Total sin IVA</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {doc.lineas.map((l: any) => (
                <TableRow key={l.id}>
                  <TableCell>
                    <Link href={`/inventario/kardex/${l.repuesto_id}`} className="font-mono text-sm text-blue-600 hover:underline">{l.codigo}</Link>
                    <div className="text-xs text-muted-foreground">{l.descripcion}</div>
                    {Number(l.cantidad_fuera_inventario) > 0 && (
                      <div className="text-xs text-amber-700">+ {l.cantidad_fuera_inventario} fuera de inventario (no había stock)</div>
                    )}
                  </TableCell>
                  <TableCell className="text-right">{l.cantidad}</TableCell>
                  <TableCell className="text-right">{l.stock_anterior} → {l.stock_nuevo}</TableCell>
                  {verCostos && <TableCell className="text-right">{dinero(l.costo_unitario, 4)}</TableCell>}
                  {verCostos && <TableCell className="text-right">{dinero(l.costo_unitario_iva)}</TableCell>}
                  {verCostos && <TableCell className="text-right">{dinero(l.costo_total)}</TableCell>}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {verCostos && (
            <div className="ml-auto mt-4 w-full max-w-xs space-y-1 text-sm">
              <div className="flex justify-between"><span>Total sin IVA</span><span>{dinero(doc.total_costo)}</span></div>
              <div className="flex justify-between font-semibold"><span>Total con IVA ({IVA * 100}%)</span><span>{dinero(doc.total_costo_iva)}</span></div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={anulando} onOpenChange={setAnulando}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Anular {doc.numero}</DialogTitle>
            <DialogDescription>
              Se registrará un documento contrario que revierte el stock. Ambos quedan en el historial; esto no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Motivo *</Label>
            <Textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: factura registrada dos veces" />
            {errorAnular && <p className="text-sm text-red-600">{errorAnular}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAnulando(false)}>Cancelar</Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={anular} disabled={guardando}>{guardando ? "Anulando..." : "Anular"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
