"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ArrowLeft, Download, Edit, Mail, PackageCheck } from "lucide-react"
import { abrirChat } from "@/components/mensajes-chat"
import Link from "next/link"
import { useEffect, useState, useRef } from "react"
import { useParams } from "next/navigation"
import { apiProformas, apiClientes, apiVehiculos, apiProformaItems, apiRepuestos, apiEntidades } from "@/lib/api"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PDFDownloadLink, pdf } from "@react-pdf/renderer"
import { ProformaPDFDocument } from "@/components/ProformaPDFDocument"
import * as XLSX from 'xlsx'
import { ProformaPDFPreview } from "@/components/proforma-pdf-preview"
import { ProformaPDFBodegero } from "@/components/ProformaPDFBodegero"
import { mensajeDeError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { puede } from "@/lib/permisos"
import { useToast } from "@/hooks/use-toast"

function getStatusColor(status: string) {
  switch (status) {
    case "ingresado":
      return "bg-cyan-100 text-cyan-800 hover:bg-cyan-100"
    case "pendiente":
      return "bg-yellow-100 text-yellow-800 hover:bg-yellow-100"
    case "aprobada":
      return "bg-green-100 text-green-800 hover:bg-green-100"
    case "rechazada":
      return "bg-red-100 text-red-800 hover:bg-red-100"
    case "facturada":
      return "bg-blue-100 text-blue-800 hover:bg-blue-100"
    default:
      return "bg-gray-100 text-gray-800 hover:bg-gray-100"
  }
}

export default function ProformaDetailPage() {
  const params = useParams()
  const { user } = useAuth()
  const { toast } = useToast()
  // Facturar descuenta stock (kárdex): solo los roles autorizados
  const puedeFacturar = puede(user, 'documentos.facturar')
  const [proforma, setProforma] = useState<any>(null)
  const [cliente, setCliente] = useState<any>(null)
  const [vehiculo, setVehiculo] = useState<any>(null)
  const [items, setItems] = useState<any[]>([])
  const [repuestos, setRepuestos] = useState<any[]>([])
  const [entidad, setEntidad] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [estadoEdit, setEstadoEdit] = useState<string>("")
  const [savingEstado, setSavingEstado] = useState(false)
  const [estadoPendiente, setEstadoPendiente] = useState<string | null>(null)
  const [showConfirm, setShowConfirm] = useState(false)
  const [showEmailModal, setShowEmailModal] = useState(false)
  const [emailToSend, setEmailToSend] = useState("")
  const [sending, setSending] = useState(false)
  const [emailResult, setEmailResult] = useState<string | null>(null)
  const [showResultModal, setShowResultModal] = useState(false)
  const previewRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const id = Array.isArray(params.id) ? params.id[0] : params.id;
        if (!id) {
          setError("ID de proforma no válido");
          setLoading(false);
          return;
        }
        const data = await apiProformas.get(id)
        console.log('Proforma data:', data)
        setProforma(data)
        setEstadoEdit(data.estado)
        if (data.cliente_id) {
          console.log('Fetching client with ID:', data.cliente_id)
          try {
            const clientResponse = await apiClientes.get(data.cliente_id)
            console.log('Client response received:', clientResponse)
            console.log('Client response type:', typeof clientResponse)
            console.log('Client response keys:', Object.keys(clientResponse || {}))
            
            // Handle both formats: response.cliente or direct response
            const clientData = clientResponse?.cliente || clientResponse
            console.log('Processed client data:', clientData)
            setCliente(clientData)
          } catch (clientError) {
            console.error('Error fetching client:', clientError)
            setCliente(null)
          }
        } else {
          console.log('No cliente_id found in proforma data')
        }
        if (data.vehiculo_id) {
          console.log('Fetching vehicle with ID:', data.vehiculo_id)
          try {
            const vehiculoResponse = await apiVehiculos.get(data.vehiculo_id)
            console.log('Vehicle response received:', vehiculoResponse)
            
            // Handle both formats: response.vehiculo or direct response
            const vehiculoData = vehiculoResponse?.vehiculo || vehiculoResponse
            console.log('Processed vehicle data:', vehiculoData)
            setVehiculo(vehiculoData)
          } catch (vehicleError) {
            console.error('Error fetching vehicle:', vehicleError)
            setVehiculo(null)
          }
        } else {
          console.log('No vehiculo_id found in proforma data')
        }
        // Cargar entidad
        if (data.entidad_id) {
          const entidadData = await apiEntidades.get(data.entidad_id)
          setEntidad(entidadData)
        }
        const itemsData = await apiProformaItems.list(id)
        setItems(itemsData)
        setRepuestos(await apiRepuestos.list())
      } catch (e: any) {
        console.error('Error fetching proforma data:', e)
        setError("No se pudo cargar la proforma")
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [params.id])

  const handleEstadoChange = (nuevoEstado: string) => {
    setEstadoPendiente(nuevoEstado)
    setShowConfirm(true)
  }

  const confirmarCambioEstado = async () => {
    if (!proforma || !estadoPendiente) return
    setSavingEstado(true)
    setShowConfirm(false)
    try {
      const respuesta = await apiProformas.update(proforma.id, { ...proforma, estado: estadoPendiente })
      setProforma((prev: any) => ({ ...prev, estado: estadoPendiente }))
      setEstadoEdit(estadoPendiente)
      if (respuesta?.egreso?.numero) {
        toast({ title: "Proforma facturada", description: `Se descontó el stock con el egreso ${respuesta.egreso.numero}.` })
      }
      // Facturada: se manda a bodega por el chat, con el PDF con códigos ya adjunto
      if (estadoPendiente === "facturada" && user?.modulos?.mensajes) {
        enviarABodega()
      }
    } catch (e) {
      // Por ejemplo: stock insuficiente para facturar, o rol sin permiso
      toast({ title: "No se pudo cambiar el estado", description: mensajeDeError(e, "Intenta nuevamente."), variant: "destructive" })
    } finally {
      setSavingEstado(false)
      setEstadoPendiente(null)
    }
  }

  /**
   * Abre el chat interno con la proforma y su PDF con códigos (el de bodega) ya adjuntos:
   * solo queda elegir a quién de bodega se envía. Si el PDF no se puede generar, va solo la proforma.
   */
  const [preparandoBodega, setPreparandoBodega] = useState(false)
  const enviarABodega = async () => {
    if (!proforma || !pdfDataForDownload) return
    setPreparandoBodega(true)
    let archivo: File | undefined
    try {
      const blob = await pdf(<ProformaPDFBodegero data={pdfDataForDownload} />).toBlob()
      archivo = new File([blob], `proforma_${proforma.numero || proforma.id}_bodega.pdf`, { type: "application/pdf" })
    } catch (e) {
      console.error("No se pudo generar el PDF para bodega:", e)
      toast({ title: "No se pudo generar el PDF", description: "Se enviará la proforma sin el PDF adjunto.", variant: "destructive" })
    } finally {
      setPreparandoBodega(false)
    }
    abrirChat({
      referencia: { tipo: "proforma", id: Number(proforma.id), etiqueta: `la proforma ${proforma.numero}` },
      archivo,
    })
  }

  // Función para exportar a Excel
  const handleExportExcel = () => {
    if (!pdfData || !pdfData.items) return

    const wb = XLSX.utils.book_new()
    const wsData = []
    
    // Cabecera de empresa
    wsData.push(['', '', '', '', ''])
    wsData.push(['', '', pdfData.entidad?.nombre || '', '', ''])
    wsData.push(['', '', `Propietario: ${pdfData.entidad?.propietario || ''}`, '', ''])
    wsData.push(['', '', `RUC: ${pdfData.entidad?.ruc || ''}`, '', ''])
    wsData.push(['', '', pdfData.entidad?.direccion || '', '', ''])
    wsData.push(['', '', `Tel: ${pdfData.entidad?.telefono || ''} | Email: ${pdfData.entidad?.email || ''}`, '', ''])
    wsData.push(['', '', '', '', ''])
    
    // Título proforma
    wsData.push(['', '', 'PROFORMA', '', ''])
    wsData.push(['', `Número: ${pdfData.numero || ''}`, '', `Fecha: ${pdfData.fecha ? new Date(pdfData.fecha.includes('T') ? pdfData.fecha : pdfData.fecha + 'T00:00:00').toLocaleDateString('es-ES') : ''}`, ''])
    wsData.push(['', '', '', '', ''])
      // Datos del cliente y vehículo
    wsData.push(['DATOS DEL CLIENTE', '', '', 'DATOS DEL VEHÍCULO', ''])
    wsData.push([`Nombre: ${pdfData.cliente?.nombre || ''}`, '', '', `Marca: ${pdfData.vehiculo?.marca || ''}`, ''])
    wsData.push([`RUC/CI: ${pdfData.cliente?.ruc || ''}`, '', '', `Modelo: ${pdfData.vehiculo?.modelo || ''}`, ''])
    wsData.push([`Dirección: ${pdfData.cliente?.direccion || ''}`, '', '', `Año: ${pdfData.vehiculo?.anio || ''}`, ''])
    wsData.push([`Teléfono: ${pdfData.cliente?.telefono || ''}`, '', '', `Color: ${pdfData.vehiculo?.color || ''}`, ''])
    wsData.push([`Email: ${pdfData.cliente?.email || ''}`, '', '', `Placa: ${pdfData.vehiculo?.placa || ''}`, ''])
    wsData.push([`Regional: ${pdfData.regional || ''}`, '', '', `Kilometraje: ${pdfData.vehiculo?.km || ''} km`, ''])
    wsData.push(['', '', '', '', ''])
    
    // Descripción del trabajo
    wsData.push(['DESCRIPCIÓN DEL TRABAJO', '', '', '', ''])
    wsData.push([pdfData.descripcion || '', '', '', '', ''])
    wsData.push(['', '', '', '', ''])
    
    // Tabla de items
    wsData.push(['No. Item', 'Descripción', 'Cant.', 'P. Unit.', 'Total'])
    pdfData.items.forEach((item: any, index: number) => {
      wsData.push([
        index + 1,
        item.descripcion || '',
        item.cantidad || 0,
        parseFloat(item.precioUnitario || 0),
        parseFloat(item.precioTotal || 0)
      ])
    })
    
    wsData.push(['', '', '', '', ''])
    
    // Resumen
    wsData.push(['', '', '', 'Subtotal:', pdfData.subtotal || 0])
    wsData.push(['', '', '', 'IVA (15%):', pdfData.iva || 0])
    wsData.push(['', '', '', 'TOTAL:', pdfData.total || 0])
    wsData.push(['', '', '', '', ''])
    
    // Nota importante
    wsData.push(['NOTA IMPORTANTE:', '', '', '', ''])
    wsData.push([pdfData.notaAviso || '', '', '', '', ''])
    wsData.push(['', '', '', '', ''])
    
    // Términos y condiciones
    wsData.push(['TÉRMINOS Y CONDICIONES:', '', '', '', ''])
    wsData.push([pdfData.aviso || '', '', '', '', ''])
    wsData.push(['', '', '', '', ''])
    
    // Firmas
    wsData.push(['', '', '', '', ''])
    wsData.push(['_____________________', '', '', '_____________________', ''])
    wsData.push(['FIRMA DEL CLIENTE', '', '', 'AUTORIZADO POR', ''])
    wsData.push([`CI: ${pdfData.cliente?.ruc || ''}`, '', '', pdfData.entidad?.propietario || '', ''])
    
    const ws = XLSX.utils.aoa_to_sheet(wsData)
    
    ws['!cols'] = [
      { wch: 25 },
      { wch: 30 },
      { wch: 15 },
      { wch: 20 },
      { wch: 15 }
    ]
    
    XLSX.utils.book_append_sheet(wb, ws, 'Proforma')
    XLSX.writeFile(wb, `proforma-${pdfData.numero || 'documento'}.xlsx`)
  }

  // Función para enviar por correo
  const handleSendEmailWithPDF = async () => {
    setSending(true)
    setEmailResult(null)
    try {
      if (!pdfDataForDownload) {
        setEmailResult("No se pudo generar el PDF")
        setSending(false)
        setShowEmailModal(false)
        setShowResultModal(true)
        return
      }
      
      const pdfInstance = pdf(<ProformaPDFDocument data={pdfDataForDownload} />)
      const pdfBlob = await pdfInstance.toBlob()
      const formData = new FormData()
      formData.append("pdf", pdfBlob, `proforma_${pdfDataForDownload.numero || "documento"}.pdf`)
      formData.append("email", emailToSend)
      
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/repuestos/api_enviar_proforma.php`, {
        method: "POST",
        headers: {
          'ngrok-skip-browser-warning': 'any'
        },
        body: formData,
      })
      
      const data = await res.json()
      if (data.success) {
        setEmailResult("Correo enviado correctamente.")
      } else {
        setEmailResult(data.error || "No se pudo enviar el correo.")
      }
    } catch (e) {
      setEmailResult("Error de red o del servidor.")
    } finally {
      setSending(false)
      setShowEmailModal(false)
      setShowResultModal(true)
    }
  }

  const API_BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL || ""


  // Construir el objeto pdfData de forma segura
  const pdfData = proforma && cliente && vehiculo && items.length >= 0
    ? {
        numero: proforma.numero || "",
        fecha: proforma.fecha || "",
        entidad: entidad || {
          nombre: "",
          propietario: "",
          ruc: "",
          direccion: "",
          telefono: "",
          email: "",
          logo: ""
        },
        cliente: cliente || {
          nombre: "",
          ruc: "",
          direccion: "",
          telefono: "",
          email: ""
        },
        vehiculo: vehiculo || {
          marca: "",
          modelo: "",
          anio: "",
          color: "",
          placa: "",
          km: ""
        },
        descripcion: proforma.descripcion || "",
        items: items.map(item => ({
          ...item,
          codigo: item.codigo || "",
          descripcion: item.descripcion || "",
          cantidad: Number(item.cantidad) || 0,
          precioUnitario: Number(item.precio_unitario || item.precioUnitario) || 0,
          precioTotal: Number(item.cantidad * (item.precio_unitario || item.precioUnitario)) || 0
        })),
        subtotal: Number(proforma.subtotal) || 0,
        iva: Number(proforma.iva) || 0,
        total: Number(proforma.total) || 0,
        notaAviso: proforma.nota_aviso || proforma.notaAviso || "",
        aviso: proforma.aviso || "",
        regional: proforma.regional || ""
      }
    : null

  // Construir pdfDataForDownload para react-pdf
  const pdfDataForDownload = proforma
    ? {
        ...proforma,
        cliente: cliente || {
          nombre: "",
          ruc: "",
          direccion: "",
          telefono: "",
          email: ""
        },
        vehiculo: vehiculo || {
          marca: "",
          modelo: "",
          anio: "",
          color: "",
          placa: "",
          km: ""
        },
        items: (items || []).map(item => ({
          ...item,
          codigo: item.codigo || (item.repuesto?.codigo ?? ""),
          descripcion: item.descripcion || (item.repuesto?.descripcion ?? ""),
          cantidad: Number(item.cantidad) || 0,
          precioUnitario: Number(item.precio_unitario || item.precioUnitario) || 0,
          precioTotal: Number(item.cantidad * (item.precio_unitario || item.precioUnitario)) || 0
        })),
        entidad: entidad || {
          nombre: "",
          propietario: "",
          ruc: "",
          direccion: "",
          telefono: "",
          email: "",
          logo: ""        },
        subtotal: Number(proforma.subtotal) || 0,
        iva: Number(proforma.iva) || 0,
        total: Number(proforma.total) || 0,
        notaAviso: proforma.nota_aviso || proforma.notaAviso || "",
        aviso: proforma.aviso || "",
        regional: proforma.regional || ""
      }
    : null;  if (loading) return <div className="p-8 text-center">Cargando...</div>
  if (error || !proforma) return <div className="p-8 text-center text-red-500">{error || "Proforma no encontrada"}</div>
  return (
    <>
      <div className="min-h-screen bg-slate-50">
        {/* Header Sticky Suavizado */}
        <div className="sticky top-0 z-40 bg-gradient-to-r from-slate-700 via-slate-800 to-slate-700 border-b border-slate-600 shadow-md">
          <div className="max-w-[1800px] mx-auto px-6 py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Link href="/proformas">
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="h-9 px-4 border border-white/20 bg-white/10 text-white hover:bg-white/20 backdrop-blur-sm text-sm"
                  >
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Volver
                  </Button>
                </Link>
                <div className="border-l border-white/20 pl-3">
                  <h1 className="text-lg font-bold text-white flex items-center gap-2">
                    📄 {proforma.numero}
                  </h1>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {new Date(proforma.fecha).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <Link href={`/proformas/${proforma.id}/editar`}>
                <Button 
                  variant="default" 
                  size="sm"
                  className="h-9 px-4 bg-white/20 hover:bg-white/30 text-white border border-white/30 backdrop-blur-sm text-sm"
                >
                  <Edit className="mr-2 h-4 w-4" />
                  Editar
                </Button>
              </Link>
            </div>
          </div>
        </div>        {/* Container principal */}
        <div className="max-w-[1800px] mx-auto px-6 py-4">
          {/* Card de acciones Compacto */}
          <Card className="border border-slate-200 shadow-sm mb-4">
            <CardContent className="py-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Badge className={`${getStatusColor(proforma.estado)} text-xs px-3 py-1`} variant="outline">
                    Estado actual
                  </Badge>
                  <Select
                    value={estadoEdit}
                    onValueChange={handleEstadoChange}
                    disabled={savingEstado || (estadoEdit === "facturada" && !puedeFacturar)}
                  >
                    <SelectTrigger className="w-[160px] h-9 border-slate-300 text-sm">
                      <SelectValue placeholder="Cambiar estado" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ingresado">Ingresado</SelectItem>
                      <SelectItem value="pendiente">Pendiente</SelectItem>
                      <SelectItem value="aprobada">Aprobada</SelectItem>
                      <SelectItem value="rechazada">Rechazada</SelectItem>
                      {(puedeFacturar || estadoEdit === "facturada") && (
                        <SelectItem value="facturada" disabled={!puedeFacturar}>Facturada</SelectItem>
                      )}
                    </SelectContent>
                  </Select>
                </div>                <div className="flex items-center gap-2">
                  {pdfDataForDownload && (
                    <PDFDownloadLink
                      document={<ProformaPDFDocument data={pdfDataForDownload} />}
                      fileName={`proforma_${pdfDataForDownload.numero || "documento"}.pdf`}
                      className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-blue-500 text-white rounded-md hover:bg-blue-600 transition-colors"
                    >
                      <Download className="mr-1.5 h-3.5 w-3.5" />
                      PDF (para cliente)
                    </PDFDownloadLink>
                  )}

                  {pdfDataForDownload && (
                    <PDFDownloadLink
                      document={<ProformaPDFBodegero data={pdfDataForDownload} />}
                      fileName={`proforma_${pdfDataForDownload.numero || "documento"}.pdf`}
                      className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-orange-500 text-white rounded-md hover:bg-orange-600 transition-colors"
                    >
                      <Download className="mr-1.5 h-3.5 w-3.5" />
                      PDF (con códigos)
                    </PDFDownloadLink>
                  )}
                  
                  <Button variant="outline" size="sm" onClick={handleExportExcel} className="h-8 px-3 bg-green-500 text-white border-none hover:bg-green-600 text-xs">
                    <svg xmlns="http://www.w3.org/2000/svg" className="mr-1.5 h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Excel
                  </Button>
                  
                  <Button variant="outline" size="sm" onClick={() => setShowEmailModal(true)} className="h-8 px-3 bg-yellow-500 text-white border-none hover:bg-yellow-600 text-xs">
                    <Mail className="mr-1.5 h-3.5 w-3.5" />
                    Enviar
                  </Button>

                  {/* Aprobada o facturada: se manda por el chat interno para que bodega la despache */}
                  {user?.modulos?.mensajes && ["aprobada", "facturada"].includes(proforma.estado) && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={enviarABodega}
                      disabled={preparandoBodega}
                      className="h-8 px-3 bg-indigo-600 text-white border-none hover:bg-indigo-700 text-xs"
                      title="Enviar por mensaje interno, con el PDF con códigos, para que bodega saque los repuestos"
                    >
                      <PackageCheck className="mr-1.5 h-3.5 w-3.5" />
                      {preparandoBodega ? "Preparando PDF..." : "Enviar a bodega"}
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>          {/* Información principal */}
          <div className="grid gap-4 xl:grid-cols-[1fr_350px]">
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                {/* Datos del cliente */}
                <Card className="border border-blue-200 shadow-sm">
                  <CardHeader className="bg-blue-50/50 border-b border-blue-100 py-3">
                    <CardTitle className="text-sm font-semibold text-blue-900 flex items-center gap-2">
                      👤 Información del Cliente
                    </CardTitle>
                  </CardHeader>                  <CardContent className="pt-6">
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Nombre:</span>
                        <span className="text-sm font-medium text-slate-900">{cliente?.nombre || 'No especificado'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">RUC/CI:</span>
                        <span className="text-sm text-slate-700 font-mono">{cliente?.ruc || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Teléfono:</span>
                        <span className="text-sm text-slate-700">{cliente?.telefono || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Email:</span>
                        <span className="text-sm text-slate-700 truncate">{cliente?.email || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Regional:</span>
                        <span className="text-sm text-slate-700">{proforma?.regional || '-'}</span>
                      </div>
                      {cliente?.direccion && (
                        <div className="pt-3 border-t border-slate-200">
                          <span className="text-sm font-medium text-slate-600">Dirección:</span>
                          <p className="text-sm text-slate-700 mt-1">{cliente.direccion}</p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>{/* Datos del vehículo */}
                <Card className="border border-purple-200 shadow-sm">
                  <CardHeader className="bg-purple-50/50 border-b border-purple-100 py-3">
                    <CardTitle className="text-sm font-semibold text-purple-900 flex items-center gap-2">
                      🚗 Información del Vehículo
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-6">
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Marca:</span>
                        <span className="text-sm font-medium text-slate-900">{vehiculo?.marca || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Modelo:</span>
                        <span className="text-sm text-slate-700">{vehiculo?.modelo || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Año:</span>
                        <span className="text-sm text-slate-700">{vehiculo?.anio || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Placa:</span>
                        <span className="text-sm font-medium text-slate-900 bg-slate-100 px-2 py-1 rounded">{vehiculo?.placa || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Color:</span>
                        <span className="text-sm text-slate-700">{vehiculo?.color || '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Kilometraje:</span>
                        <span className="text-sm text-slate-700">{vehiculo?.km ?? vehiculo?.kilometraje ?? '-'}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-sm font-medium text-slate-600">Nº Chasis/VIN:</span>
                        <span className="text-sm text-slate-700">{vehiculo?.chasis || vehiculo?.numero_chasis || vehiculo?.nro_chasis || vehiculo?.vin || '-'}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>              {/* Descripción */}
              <Card className="border border-green-200 shadow-sm">
                <CardHeader className="bg-green-50/50 border-b border-green-100 py-3">
                  <CardTitle className="text-sm font-semibold text-green-900 flex items-center gap-2">
                    📝 Descripción del Trabajo
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <p className="text-sm text-slate-700 leading-relaxed bg-green-50/30 p-3 rounded border border-green-200">{proforma.descripcion}</p>
                </CardContent>
              </Card>            </div>

            {/* Resumen financiero - Panel lateral STICKY Compacto */}
            <Card className="border border-slate-200 shadow-sm sticky top-20 self-start">
              <CardHeader className="bg-slate-50 border-b border-slate-200 py-3">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  💰 Resumen Financiero
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 pt-3 pb-3 text-sm">
                <div className="flex justify-between items-center p-2 bg-blue-50/50 rounded border border-blue-100">
                  <span className="font-medium text-blue-800 text-xs">Subtotal:</span>
                  <span className="font-bold text-blue-900 font-mono text-sm">${Number(proforma.subtotal).toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center p-2 bg-purple-50/50 rounded border border-purple-100">
                  <span className="font-medium text-purple-800 text-xs">IVA (15%):</span>
                  <span className="font-bold text-purple-900 font-mono text-sm">${Number(proforma.iva).toFixed(2)}</span>
                </div>
                <div className="h-px bg-slate-200"></div>
                <div className="flex justify-between items-center p-3 bg-green-50 rounded border border-green-200">
                  <span className="text-sm font-bold text-green-800">TOTAL:</span>
                  <span className="text-lg font-bold text-green-900 font-mono">${Number(proforma.total).toFixed(2)}</span>
                </div>
                
                <div className="border-t border-slate-200 pt-3">
                  <div className="text-center">
                    <p className="text-xs text-slate-500 mb-1.5">Estado actual</p>
                    <Badge className={`${getStatusColor(proforma.estado)} text-xs px-3 py-1`} variant="outline">
                      {proforma.estado.charAt(0).toUpperCase() + proforma.estado.slice(1)}
                    </Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>          {/* Detalle de repuestos */}
          <Card className="border border-slate-200 shadow-sm mt-4">
            <CardHeader className="bg-slate-50 border-b border-slate-200 py-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                  📋 Detalle de Repuestos y Servicios
                </CardTitle>
                <Badge variant="secondary" className="bg-slate-100 text-slate-700 border border-slate-300 px-2 py-0.5 text-xs">
                  {items.length} {items.length === 1 ? 'item' : 'items'}
                </Badge>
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
                    {items.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-12 text-slate-500">
                          <div className="flex flex-col items-center gap-2">
                            <span className="text-4xl text-slate-300">📦</span>
                            <span>No hay items registrados en esta proforma</span>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : (
                      items.map((item: any, index: number) => {
                        const repuesto = item.repuesto_id ? repuestos.find(r => r.id === item.repuesto_id) : null;
                        const codigo = item.codigo || repuesto?.codigo || "-";
                        const descripcion = item.descripcion || repuesto?.descripcion || "-";
                        const precioUnit = item.precio_unitario !== undefined ? item.precio_unitario : (item.precioUnitario !== undefined ? item.precioUnitario : 0);
                        const total = Number(item.cantidad * precioUnit);
                        
                        return (
                          <TableRow key={index} className="hover:bg-slate-50 transition-colors">
                            <TableCell className="text-center font-mono text-xs text-slate-500">{index + 1}</TableCell>
                            <TableCell>
                              <code className="bg-slate-100 px-2 py-1 rounded text-xs text-slate-700 font-medium">{codigo}</code>
                            </TableCell>
                            <TableCell className="text-sm text-slate-700">{descripcion}</TableCell>
                            <TableCell className="text-center">
                              <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-xs font-semibold">{item.cantidad}</span>
                            </TableCell>
                            <TableCell className="text-right font-mono text-sm text-slate-700">${Number(precioUnit).toFixed(2)}</TableCell>
                            <TableCell className="text-right font-mono font-semibold text-slate-900 text-sm">${total.toFixed(2)}</TableCell>
                          </TableRow>
                        )
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>{/* Notas y avisos */}
          {(proforma.nota_aviso || proforma.aviso) && (
            <div className="grid gap-4 md:grid-cols-2">
              {proforma.nota_aviso && (
                <Card className="border border-yellow-200 shadow-sm">
                  <CardHeader className="bg-yellow-50/50 border-b border-yellow-100 py-3">
                    <CardTitle className="text-sm font-semibold text-yellow-900 flex items-center gap-2">
                      📋 Nota Importante
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-3">
                    <p className="text-sm text-slate-700 bg-yellow-50/30 p-3 rounded border border-yellow-200 leading-relaxed">{proforma.nota_aviso}</p>
                  </CardContent>
                </Card>
              )}

              {proforma.aviso && (
                <Card className="border border-orange-200 shadow-sm">
                  <CardHeader className="bg-orange-50/50 border-b border-orange-100 py-3">
                    <CardTitle className="text-sm font-semibold text-orange-900 flex items-center gap-2">
                      📄 Términos y Condiciones
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="pt-3">
                    <p className="text-sm text-slate-700 bg-orange-50/30 p-3 rounded border border-orange-200 leading-relaxed">{proforma.aviso}</p>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Vista Previa del PDF */}
          <Card className="border border-slate-200 shadow-sm">
            <CardHeader className="bg-slate-50 border-b border-slate-200 py-3">
              <CardTitle className="text-sm font-semibold text-slate-700 flex items-center gap-2">
                📄 Vista Previa del Documento
              </CardTitle>
              <CardDescription className="text-slate-500">Así se verá la proforma al imprimirla o enviarla por correo</CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <div className="bg-gradient-to-br from-gray-50 to-gray-100 p-8 rounded-xl">
                {pdfData ? (
                  <div className="max-w-4xl mx-auto">
                    {/* Simulación de hoja de papel */}
                    <div className="bg-white shadow-xl rounded-lg overflow-hidden border border-gray-200" ref={headerRef} style={{
                      transform: 'scale(0.85)',
                      transformOrigin: 'top center',
                      marginBottom: '-50px'
                    }}>
                      <ProformaPDFPreview data={pdfData} />
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-16 text-gray-500">
                    <div className="animate-pulse">
                      <span className="text-5xl block mb-4">📄</span>
                      <p className="text-lg">Cargando vista previa...</p>
                    </div>
                  </div>
                )}              </div>
            </CardContent>
          </Card>
        </div>
        {/* Fin del container principal */}
      </div>
      {/* Fin del div min-h-screen */}

      {/* Modal para enviar por correo */}
      <Dialog open={showEmailModal} onOpenChange={setShowEmailModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Enviar proforma por correo</DialogTitle>
            <DialogDescription>
              Ingresa el correo electrónico del destinatario
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Input
              type="email"
              placeholder="correo@ejemplo.com"
              value={emailToSend}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmailToSend(e.target.value)}
              disabled={sending}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowEmailModal(false)}
              disabled={sending}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleSendEmailWithPDF}
              disabled={sending || !emailToSend}
            >
              {sending ? "Enviando..." : "Enviar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de resultado del envío */}
      <Dialog open={showResultModal} onOpenChange={setShowResultModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Resultado del envío</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <p>{emailResult}</p>
          </div>
          <DialogFooter>
            <Button onClick={() => setShowResultModal(false)}>
              Aceptar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* AlertDialog para confirmación de cambio de estado */}
      <AlertDialog open={showConfirm} onOpenChange={setShowConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Confirmar cambio de estado?</AlertDialogTitle>
            <AlertDialogDescription>
              ¿Estás seguro de cambiar el estado de la proforma a <b>{estadoPendiente && estadoPendiente.charAt(0).toUpperCase() + estadoPendiente.slice(1)}</b>?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowConfirm(false)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmarCambioEstado} disabled={savingEstado}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
