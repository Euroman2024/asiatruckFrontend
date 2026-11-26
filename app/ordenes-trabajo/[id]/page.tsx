"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Edit, Printer, Download, User, Car, Wrench, Clock, CheckCircle, FileText, DollarSign, AlertCircle, Mail } from "lucide-react"
import Link from "next/link"
import { useEffect, useState, useRef, use } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { puede } from "@/lib/permisos"
import { mensajeDeError } from "@/lib/api"
import { apiClientes, apiVehiculos, apiOrdenesTrabajo, apiOrdenTrabajoItems, apiRepuestos, apiEntidades, apiRequest, BASE_URL } from "@/lib/api"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { useToast } from "@/hooks/use-toast"
import { OTPDFPreview } from "@/components/ot-pdf-preview"
import { OTPDFDocument } from "@/components/OTPDFDocument"
import { OTPDFBodegero } from "@/components/OTPDFBodegero"
import { PDFDownloadLink, pdf } from "@react-pdf/renderer"
import * as XLSX from 'xlsx'

function getStatusColor(s: string) {
  switch (s) {
    case "ingresado": return "bg-blue-100 text-blue-800 border-blue-300 hover:bg-blue-100"
    case "en_proceso": return "bg-amber-100 text-amber-800 border-amber-300 hover:bg-amber-100"
    case "terminado": return "bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-100"
    case "facturado": return "bg-slate-100 text-slate-800 border-slate-300 hover:bg-slate-100"
    default: return "bg-gray-100 text-gray-800 border-gray-300 hover:bg-gray-100"
  }
}
function getStatusIcon(s: string) {
  switch (s) {
    case "ingresado": return Clock; case "en_proceso": return Wrench; case "terminado": return CheckCircle; case "facturado": return FileText; default: return Clock
  }
}

export default function DetalleOrdenTrabajoPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter()
  const { user } = useAuth()
  const nombreEmpresa = user?.empresa_nombre ?? ""
  // Nombre que sale en el PDF y el Excel de la orden (EUROMAN o ASIATRUK, según la sesión)
  const empresaDocumento = (nombreEmpresa || "Euroman").toUpperCase()
  // Facturar descuenta stock (kárdex): solo los roles autorizados
  const puedeFacturar = puede(user, "documentos.facturar")
  const { id } = use(params)
  const { toast } = useToast()
  const headerRef = useRef<HTMLDivElement>(null)

  const [orden, setOrden] = useState<any>(null)
  const [cliente, setCliente] = useState<any>(null)
  const [vehiculo, setVehiculo] = useState<any>(null)
  const [items, setItems] = useState<any[]>([])
  const [entidad, setEntidad] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [savingEstado, setSavingEstado] = useState(false)
  const [estadoPendiente, setEstadoPendiente] = useState<string | null>(null)
  const [showConfirm, setShowConfirm] = useState(false)
  const [sending, setSending] = useState(false)
  const [showEmailModal, setShowEmailModal] = useState(false)
  const [emailResult, setEmailResult] = useState<string | null>(null)
  const [showResultModal, setShowResultModal] = useState(false)
  const [emailDestino, setEmailDestino] = useState("")

  useEffect(() => { fetchData() }, [id])

  const fetchData = async () => {
    setLoading(true)
    try {
      const resOrden = await apiOrdenesTrabajo.get(id)
      if (!resOrden) throw new Error("Orden no encontrada")
      setOrden(resOrden)

      // Items + Repuestos para enriquecer
      try {
        const [resItems, resRepuestos] = await Promise.all([apiOrdenTrabajoItems.list(id), apiRepuestos.list()])
        const itemsEnriquecidos = (resItems || []).map((item: any) => {
          if (item.tipo === 'repuesto' && item.repuesto_id) {
            const rep = (resRepuestos || []).find((r: any) => String(r.id) === String(item.repuesto_id))
            if (rep) return { ...item, descripcion: rep.descripcion, codigo: rep.codigo }
          }
          return item
        })
        setItems(itemsEnriquecidos)
      } catch { setItems([]) }

      // Entidad
      try { const e = await apiEntidades.list(); if (Array.isArray(e) && e.length > 0) setEntidad(e[0]) } catch {}

      // Cliente
      if (resOrden.cliente_id && resOrden.cliente_id != "0") {
        try { const r = await apiClientes.get(resOrden.cliente_id); setCliente(r?.cliente || r || null); if (r?.email) setEmailDestino(r.email) } catch { setCliente(null) }
      }
      // Vehículo
      if (resOrden.vehiculo_id) {
        try {
          const resVehiculo = await apiVehiculos.get(resOrden.vehiculo_id)
          if (resVehiculo) {
            setVehiculo(resVehiculo?.vehiculo || resVehiculo)
            if (resVehiculo.cliente_id) {
              try {
                const resCliente = await apiClientes.get(resVehiculo.cliente_id)
                if (resCliente) {
                  setCliente(resCliente?.cliente || resCliente)
                  if (resCliente.email || resCliente?.cliente?.email) {
                    setEmailDestino(resCliente.email || resCliente?.cliente?.email)
                  }
                }
              } catch (e) {
                console.error("Error cargando cliente desde vehiculo", e)
              }
            }
          }
        } catch (e) {
          setVehiculo(null)
          console.error("Vehículo no encontrado", e)
        }
      }
    } catch (error) {
      console.error("Error cargando detalle:", error)
      toast({ title: "Error", description: "No se pudo cargar la orden.", variant: "destructive" })
    } finally { setLoading(false) }
  }

  const handleEstadoChange = (nuevoEstado: string) => { setEstadoPendiente(nuevoEstado); setShowConfirm(true) }
  const confirmarCambioEstado = async () => {
    if (!orden || !estadoPendiente) return
    setSavingEstado(true); setShowConfirm(false)
    try {
      const respuesta = await apiOrdenesTrabajo.update(id, { ...orden, estado: estadoPendiente })
      setOrden((prev: any) => ({ ...prev, estado: estadoPendiente }))
      toast({
        title: "¡Éxito!",
        description: respuesta?.egreso?.numero
          ? `Estado actualizado. Se descontó el stock con el egreso ${respuesta.egreso.numero}.`
          : "Estado actualizado.",
      })
    } catch (e) {
      toast({ title: "No se pudo actualizar", description: mensajeDeError(e, "Intenta nuevamente."), variant: "destructive" })
    }
    finally { setSavingEstado(false); setEstadoPendiente(null) }
  }

  const handleExportExcel = () => {
    if (!orden) return
    const wb = XLSX.utils.book_new()
    const ws: any[][] = []
    ws.push(['', `${empresaDocumento} - ORDEN DE TRABAJO`, '', '', ''])
    ws.push(['', `Número: ${orden.numero}`, '', `Fecha: ${orden.fecha_ingreso ? new Date(orden.fecha_ingreso).toLocaleDateString('es-EC') : ''}`, ''])
    ws.push([])
    ws.push(['CLIENTE', cliente?.nombre || '', '', 'VEHÍCULO', vehiculo?.placa || ''])
    ws.push(['RUC/CI', cliente?.ruc || '', '', 'Marca/Modelo', `${vehiculo?.marca || ''} ${vehiculo?.modelo || ''}`])
    ws.push(['Teléfono', cliente?.telefono || '', '', 'Año', vehiculo?.anio || ''])
    ws.push(['Kilometraje', orden.kilometraje || '', '', 'Color', vehiculo?.color || ''])
    ws.push([])
    ws.push(['', 'DETALLE DE TRABAJO', '', '', ''])
    ws.push(['#', 'Descripción', 'Cant.', 'P. Unit.', 'Total'])
    const iT = items.filter(i => i.tipo === 'trabajo')
    iT.forEach((item, idx) => { ws.push([idx + 1, item.descripcion, item.cantidad, parseFloat(item.precio_unitario), item.cantidad * item.precio_unitario]) })
    ws.push([])
    ws.push(['', 'REPUESTOS', '', '', ''])
    ws.push(['#', 'Descripción', 'Cant.', 'P. Unit.', 'Total'])
    const iR = items.filter(i => i.tipo === 'repuesto')
    iR.forEach((item, idx) => { ws.push([idx + 1, item.descripcion, item.cantidad, parseFloat(item.precio_unitario), item.cantidad * item.precio_unitario]) })
    ws.push([]); ws.push(['', '', '', 'Subtotal Trabajo:', parseFloat(orden.subtotal_trabajo)])
    ws.push(['', '', '', 'Subtotal Repuestos:', parseFloat(orden.subtotal_repuestos)])
    ws.push(['', '', '', 'IVA (15%):', parseFloat(orden.iva_valor)])
    ws.push(['', '', '', 'TOTAL:', parseFloat(orden.total)])
    const sheet = XLSX.utils.aoa_to_sheet(ws)
    sheet['!cols'] = [{ wch: 8 }, { wch: 35 }, { wch: 10 }, { wch: 15 }, { wch: 15 }]
    XLSX.utils.book_append_sheet(wb, sheet, 'OT')
    XLSX.writeFile(wb, `OT-${orden.numero || 'documento'}.xlsx`)
  }

  // Función para enviar por correo
  const handleSendEmailWithPDF = async () => {
    setSending(true)
    setEmailResult(null)
    try {
      if (!previewData) {
        setEmailResult("No se pudo generar el PDF")
        setSending(false)
        setShowEmailModal(false)
        setShowResultModal(true)
        return
      }
      
      const pdfInstance = pdf(<OTPDFDocument data={previewData} />)
      const pdfBlob = await pdfInstance.toBlob()
      const formData = new FormData()
      const documentName = `Orden_de_Trabajo_${previewData.numero || 'documento'}.pdf`
      formData.append('pdf', pdfBlob, documentName)
      formData.append('filename', documentName)
      formData.append('email', emailDestino || cliente?.email || '')
      formData.append('sender_name', `Ordenes de Trabajo ${nombreEmpresa}`)
      formData.append('asunto', `Orden de Trabajo ${previewData.numero}`)
      formData.append('mensaje', `Estimado/a ${cliente?.nombre || 'Cliente'},\n\nAdjunto la Orden de Trabajo ${previewData.numero}.\n\nAtentamente,\nEl equipo de ${nombreEmpresa}`)
      
      const res = await fetch(`${BASE_URL}/repuestos/api_enviar_proforma.php`, {
        method: "POST",
        headers: {
          'ngrok-skip-browser-warning': 'any'
        },
        body: formData,
      })
      
      const data = await res.json()
      if (data.success) setEmailResult("El correo se envió correctamente.")
      else setEmailResult(`Error al enviar: ${data.error || 'Problema desconocido'}`)
    } catch (e: any) {
      setEmailResult(`Error de conexión al intentar enviar el correo: ${e.message}`)
    } finally {
      setSending(false)
      setShowEmailModal(false)
      setShowResultModal(true)
    }
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen bg-slate-50 font-medium text-slate-500">Cargando detalles de la orden...</div>
  if (!orden) return <div className="flex items-center justify-center min-h-screen bg-slate-50 text-red-500">Orden no encontrada</div>

  const StatusIcon = getStatusIcon(orden.estado)
  const itemsTrabajo = items.filter(i => i.tipo === 'trabajo')
  const itemsRepuestos = items.filter(i => i.tipo === 'repuesto')
  const fmt = (n: any) => `$${Number(n || 0).toFixed(2)}`

  // Datos para vista previa
  const previewData = {
    numero: orden.numero || "", fecha_ingreso: orden.fecha_ingreso || "", kilometraje: orden.kilometraje,
    factura_ne_nro: orden.factura_ne_nro, estado: orden.estado, trabajos_pendientes: orden.trabajos_pendientes,
    empresa: empresaDocumento,
    entidad: entidad || {},
    cliente: cliente || { nombre: "", ruc: "" },
    vehiculo: vehiculo || { marca: "", modelo: "", placa: "" },
    itemsTrabajo: itemsTrabajo.map(i => ({ descripcion: i.descripcion, cantidad: Number(i.cantidad), precio_unitario: Number(i.precio_unitario) })),
    itemsRepuestos: itemsRepuestos.map(i => ({ codigo: i.codigo, descripcion: i.descripcion, cantidad: Number(i.cantidad), precio_unitario: Number(i.precio_unitario) })),
    subtotal_trabajo: Number(orden.subtotal_trabajo) || 0, subtotal_repuestos: Number(orden.subtotal_repuestos) || 0,
    iva_valor: Number(orden.iva_valor) || 0, total: Number(orden.total) || 0,
  }

  return (
    <>
      <div className="min-h-screen bg-slate-50">
        {/* Header Sticky */}
        <div className="sticky top-0 z-40 bg-gradient-to-r from-slate-700 via-slate-800 to-slate-700 border-b border-slate-600 shadow-md">
          <div className="max-w-[1800px] mx-auto px-6 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Link href="/ordenes-trabajo">
                  <Button variant="outline" size="sm" className="h-9 px-4 border border-white/20 bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm text-sm">
                    <ArrowLeft className="h-4 w-4 mr-2" />Volver
                  </Button>
                </Link>
                <div className="border-l border-white/20 pl-3">
                  <h1 className="text-lg font-bold text-white flex items-center gap-2">
                    🔧 OT #{orden.numero}
                  </h1>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Versión {orden.version || 1} • {orden.fecha_ingreso ? new Date(orden.fecha_ingreso + 'T00:00:00').toLocaleDateString('es-EC') : 'Sin fecha'}
                  </p>
                </div>
              </div>
              <Link href={`/ordenes-trabajo/${id}/editar`}>
                <Button variant="default" size="sm" className="h-9 px-4 bg-white/20 hover:bg-white/30 text-white border border-white/30 backdrop-blur-sm text-sm">
                  <Edit className="mr-2 h-4 w-4" />Editar
                </Button>
              </Link>
            </div>
          </div>
        </div>

        <div className="max-w-[1800px] mx-auto px-6 py-4">
          {/* Barra de acciones */}
          <Card className="border border-slate-200 shadow-sm mb-4">
            <CardContent className="py-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Badge className={`${getStatusColor(orden.estado)} text-xs px-3 py-1`} variant="outline">
                    <StatusIcon className="h-3.5 w-3.5 mr-1" /> {orden.estado?.toUpperCase()}
                  </Badge>
                  <Select
                    value={orden.estado}
                    onValueChange={handleEstadoChange}
                    disabled={savingEstado || (orden.estado === "facturado" && !puedeFacturar)}
                  >
                    <SelectTrigger className="w-[160px] h-9 border-slate-300 text-sm">
                      <SelectValue placeholder="Cambiar estado" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ingresado">Ingresado</SelectItem>
                      <SelectItem value="en_proceso">En Proceso</SelectItem>
                      <SelectItem value="terminado">Terminado</SelectItem>
                      {(puedeFacturar || orden.estado === "facturado") && (
                        <SelectItem value="facturado" disabled={!puedeFacturar}>Facturado</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  {previewData && (
                    <PDFDownloadLink
                      document={<OTPDFDocument data={previewData} />}
                      fileName={`OT_${previewData.numero || "documento"}.pdf`}
                      className="inline-flex items-center px-3 h-8 text-xs font-medium bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors"
                    >
                      <Download className="mr-1.5 h-3.5 w-3.5" />
                      PDF (para cliente)
                    </PDFDownloadLink>
                  )}
                  {previewData && (
                    <PDFDownloadLink
                      document={<OTPDFBodegero data={previewData} />}
                      fileName={`OT_${previewData.numero || "documento"}.pdf`}
                      className="inline-flex items-center px-3 h-8 text-xs font-medium bg-orange-500 text-white rounded-md hover:bg-orange-600 transition-colors"
                    >
                      <Download className="mr-1.5 h-3.5 w-3.5" />
                      PDF (con códigos)
                    </PDFDownloadLink>
                  )}
                  <Button variant="outline" size="sm" onClick={handleExportExcel} className="h-8 px-3 bg-green-500 text-white border-none hover:bg-green-600 text-xs">
                    <Download className="mr-1.5 h-3.5 w-3.5" />Excel
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setShowEmailModal(true)} 
                    className="h-8 px-3 bg-amber-500 text-white border-none hover:bg-amber-600 text-xs"
                  >
                    <Mail className="mr-1.5 h-3.5 w-3.5" />Enviar
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Información principal */}
          <div className="grid gap-4 xl:grid-cols-[1fr_350px]">
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                {/* Cliente */}
                <Card className="border border-blue-200 shadow-sm">
                  <CardHeader className="bg-blue-50/50 border-b border-blue-100 py-3">
                    <CardTitle className="text-sm font-semibold text-blue-900 flex items-center gap-2">👤 Información del Cliente</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="space-y-3">
                      {[["Nombre", cliente?.nombre], ["RUC/CI", cliente?.ruc], ["Teléfono", cliente?.telefono], ["Email", cliente?.email]].map(([l, v]) => (
                        <div key={l as string} className="flex justify-between">
                          <span className="text-sm font-medium text-slate-600">{l}:</span>
                          <span className="text-sm font-medium text-slate-900">{(v as string) || '-'}</span>
                        </div>
                      ))}
                      {cliente?.direccion && (
                        <div className="pt-3 border-t border-slate-200">
                          <span className="text-sm font-medium text-slate-600">Dirección:</span>
                          <p className="text-sm text-slate-700 mt-1">{cliente.direccion}</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Vehículo */}
                <Card className="border border-purple-200 shadow-sm">
                  <CardHeader className="bg-purple-50/50 border-b border-purple-100 py-3">
                    <CardTitle className="text-sm font-semibold text-purple-900 flex items-center gap-2">🚗 Información del Vehículo</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="space-y-3">
                      {[["Marca", vehiculo?.marca], ["Modelo", vehiculo?.modelo], ["Año", vehiculo?.anio], ["Placa", vehiculo?.placa], ["Color", vehiculo?.color], ["Kilometraje", `${orden.kilometraje || '-'} km`]].map(([l, v]) => (
                        <div key={l as string} className="flex justify-between">
                          <span className="text-sm font-medium text-slate-600">{l}:</span>
                          <span className={`text-sm text-slate-900 ${l === 'Placa' ? 'font-mono font-bold bg-slate-100 px-2 py-0.5 rounded' : 'font-medium'}`}>{(v as string) || '-'}</span>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Detalles OT */}
              <Card className="border border-green-200 shadow-sm">
                <CardHeader className="bg-green-50/50 border-b border-green-100 py-3">
                  <CardTitle className="text-sm font-semibold text-green-900 flex items-center gap-2">📝 Detalles de la Orden</CardTitle>
                </CardHeader>
                <CardContent className="pt-6 grid md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div><span className="text-xs font-bold text-slate-400 uppercase">Factura / NE Nro</span><p className="text-base font-bold text-slate-800 mt-1">{orden.factura_ne_nro || "Sin asignar"}</p></div>
                    <div><span className="text-xs font-bold text-slate-400 uppercase">Fecha de Ingreso</span><p className="text-sm text-slate-600 mt-1">{orden.fecha_ingreso ? new Date(orden.fecha_ingreso + 'T00:00:00').toLocaleDateString('es-EC', { dateStyle: 'full' }) : 'Sin fecha'}</p></div>
                  </div>
                  <div className="bg-amber-50 p-4 rounded-lg border border-amber-100">
                    <span className="text-xs font-bold text-amber-700 flex items-center gap-1 uppercase"><AlertCircle className="h-3 w-3" /> Trabajos Pendientes</span>
                    <p className="text-sm text-amber-800 mt-2 italic leading-relaxed">{orden.trabajos_pendientes || "Sin observaciones pendientes."}</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Panel lateral sticky */}
            <Card className="border border-slate-200 shadow-sm sticky top-20 self-start">
              <CardHeader className="bg-slate-50 border-b border-slate-200 py-3">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">💰 Resumen Financiero</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 pt-3 pb-3 text-sm">
                <div className="flex justify-between items-center p-2 bg-blue-50/50 rounded border border-blue-100">
                  <span className="font-medium text-blue-800 text-xs">Mano de Obra:</span>
                  <span className="font-bold text-blue-900 font-mono text-sm">{fmt(orden.subtotal_trabajo)}</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-purple-50/50 rounded border border-purple-100">
                  <span className="font-medium text-purple-800 text-xs">Repuestos:</span>
                  <span className="font-bold text-purple-900 font-mono text-sm">{fmt(orden.subtotal_repuestos)}</span>
                </div>
                <div className="h-px bg-slate-200"></div>
                <div className="flex justify-between items-center p-2 bg-slate-50 rounded border border-slate-200">
                  <span className="font-medium text-slate-700 text-xs">Subtotal:</span>
                  <span className="font-bold text-slate-900 font-mono text-sm">{fmt(Number(orden.subtotal_trabajo) + Number(orden.subtotal_repuestos))}</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-amber-50/50 rounded border border-amber-100">
                  <span className="font-medium text-amber-800 text-xs">IVA (15%):</span>
                  <span className="font-bold text-amber-900 font-mono text-sm">{fmt(orden.iva_valor)}</span>
                </div>
                <div className="h-px bg-slate-200"></div>
                <div className="flex justify-between items-center p-3 bg-green-50 rounded border border-green-200">
                  <span className="text-sm font-bold text-green-800">TOTAL:</span>
                  <span className="text-lg font-bold text-green-900 font-mono">{fmt(orden.total)}</span>
                </div>
                <div className="border-t border-slate-200 pt-3">
                  <div className="text-center">
                    <p className="text-xs text-slate-500 mb-1.5">Estado actual</p>
                    <Badge className={`${getStatusColor(orden.estado)} text-xs px-3 py-1`} variant="outline">
                      {orden.estado?.charAt(0).toUpperCase() + orden.estado?.slice(1)}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Tabla de Items */}
          <Card className="border border-slate-200 shadow-sm mt-4">
            <CardHeader className="bg-slate-50 border-b border-slate-200 py-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">📋 Servicios y Repuestos</CardTitle>
                <Badge variant="secondary" className="bg-slate-100 text-slate-700 border border-slate-300 px-2 py-0.5 text-xs">{items.length} items</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50">
                      <TableHead className="text-center w-12 text-slate-700 font-semibold">#</TableHead>
                      <TableHead className="text-slate-700 font-semibold">Código</TableHead>
                      <TableHead className="text-slate-700 font-semibold">Descripción</TableHead>
                      <TableHead className="text-center w-20 text-slate-700 font-semibold">Cant.</TableHead>
                      <TableHead className="text-right w-24 text-slate-700 font-semibold">P. Unit.</TableHead>
                      <TableHead className="text-right w-24 text-slate-700 font-semibold">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {itemsTrabajo.length > 0 && (<>
                      <TableRow className="bg-blue-50/30"><TableCell colSpan={6} className="py-2 px-4 text-[10px] font-bold text-blue-600 uppercase tracking-widest">Mano de Obra y Servicios</TableCell></TableRow>
                      {itemsTrabajo.map((item, idx) => (
                        <TableRow key={item.id} className="hover:bg-slate-50 transition-colors">
                          <TableCell className="text-center font-mono text-xs text-slate-400">{idx + 1}</TableCell>
                          <TableCell><code className="bg-slate-100 px-2 py-1 rounded text-xs text-slate-500">—</code></TableCell>
                          <TableCell className="text-sm font-medium text-slate-700">{item.descripcion}</TableCell>
                          <TableCell className="text-center"><span className="bg-slate-100 px-2 py-0.5 rounded text-xs font-bold text-slate-600">{item.cantidad}</span></TableCell>
                          <TableCell className="text-right font-mono text-sm text-slate-600">{fmt(item.precio_unitario)}</TableCell>
                          <TableCell className="text-right font-mono font-semibold text-slate-900 text-sm">{fmt(item.cantidad * item.precio_unitario)}</TableCell>
                        </TableRow>
                      ))}
                    </>)}
                    {itemsRepuestos.length > 0 && (<>
                      <TableRow className="bg-purple-50/30"><TableCell colSpan={6} className="py-2 px-4 text-[10px] font-bold text-purple-600 uppercase tracking-widest border-t border-slate-100">Repuestos y Materiales</TableCell></TableRow>
                      {itemsRepuestos.map((item, idx) => (
                        <TableRow key={item.id} className="hover:bg-slate-50 transition-colors">
                          <TableCell className="text-center font-mono text-xs text-slate-400">{idx + 1}</TableCell>
                          <TableCell><code className="bg-slate-100 px-2 py-1 rounded text-xs text-slate-700 font-medium">{item.codigo || '-'}</code></TableCell>
                          <TableCell className="text-sm font-medium text-slate-700">{item.descripcion}</TableCell>
                          <TableCell className="text-center"><span className="bg-slate-100 px-2 py-0.5 rounded text-xs font-bold text-slate-600">{item.cantidad}</span></TableCell>
                          <TableCell className="text-right font-mono text-sm text-slate-600">{fmt(item.precio_unitario)}</TableCell>
                          <TableCell className="text-right font-mono font-semibold text-slate-900 text-sm">{fmt(item.cantidad * item.precio_unitario)}</TableCell>
                        </TableRow>
                      ))}
                    </>)}
                    {items.length === 0 && (
                      <TableRow><TableCell colSpan={6} className="py-16 text-center text-slate-400 italic">
                        <span className="text-4xl block mb-2">📦</span>No hay ítems registrados
                      </TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Vista Previa del Documento */}
          <Card className="border border-slate-200 shadow-sm mt-4">
            <CardHeader className="bg-slate-50 border-b border-slate-200 py-3">
              <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">📄 Vista Previa del Documento</CardTitle>
              <CardDescription className="text-slate-500">Así se verá la orden de trabajo al imprimirla</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="bg-gradient-to-br from-gray-50 to-gray-100 p-8 rounded-xl">
                <div className="max-w-4xl mx-auto">
                  <div className="bg-white shadow-xl rounded-lg overflow-hidden border border-gray-200" ref={headerRef} style={{ transform: 'scale(0.85)', transformOrigin: 'top center', marginBottom: '-50px' }}>
                    <OTPDFPreview data={previewData} />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* AlertDialog confirmación de estado */}
      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Confirmar cambio de estado?</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de cambiar el estado de la orden a <b>{estadoPendiente && estadoPendiente.charAt(0).toUpperCase() + estadoPendiente.slice(1)}</b>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowConfirm(false)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarCambioEstado} disabled={savingEstado}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog confirmación de envío de correo */}
      <AlertDialog open={showEmailModal} onOpenChange={setShowEmailModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Enviar Orden de Trabajo por Correo</AlertDialogTitle>
            <AlertDialogDescription>
              Se enviará la orden de trabajo en formato PDF a la siguiente dirección de correo. Puede modificarla si desea enviarlo a otra persona:
            </AlertDialogDescription>
            <div className="mt-4">
              <Input 
                type="email" 
                placeholder="correo@ejemplo.com" 
                value={emailDestino} 
                onChange={(e) => setEmailDestino(e.target.value)} 
                className="w-full"
              />
              {!emailDestino && (
                <span className="text-red-500 block mt-2 text-xs">
                  Debe ingresar un correo electrónico válido para enviar.
                </span>
              )}
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={sending}>Cancelar</AlertDialogCancel>
            <AlertDialogAction 
              onClick={(e) => { e.preventDefault(); handleSendEmailWithPDF(); }} 
              disabled={sending || !emailDestino}
              className="bg-blue-600 hover:bg-blue-700"
            >
              {sending ? "Enviando..." : "Sí, enviar correo"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* AlertDialog resultado del envío */}
      <AlertDialog open={showResultModal} onOpenChange={setShowResultModal}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resultado del Envío</AlertDialogTitle>
            <AlertDialogDescription className={emailResult?.includes("correctamente") ? "text-green-600 font-medium" : "text-red-600 font-medium"}>
              {emailResult}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogAction onClick={() => setShowResultModal(false)}>Aceptar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
