"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  Eye, 
  FileText, 
  MoreHorizontal, 
  Plus, 
  Printer, 
  Search, 
  Filter, 
  Download, 
  Edit, 
  Trash2, 
  Calendar, 
  User, 
  Car, 
  DollarSign,
  CheckCircle,
  Clock,
  XCircle,
  FileCheck,
  TrendingUp,
  Users,
  Receipt,
  Archive
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import Link from "next/link"
import { useEffect, useState } from "react"
import { apiProformas, apiClientes, apiVehiculos } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { esAdmin, trabajaDocumentos } from "@/lib/permisos"
import { useRouter } from "next/navigation"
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

// Función para obtener el color de la badge según el estado (colores Euroman)
function getStatusColor(status: string) {
  switch (status) {
    case "ingresado":
      return "bg-cyan-100 text-cyan-800 border-cyan-300 font-medium"
    case "pendiente":
      return "bg-amber-100 text-amber-800 border-amber-300 font-medium"
    case "aprobada":
      return "bg-emerald-100 text-emerald-800 border-emerald-300 font-medium"
    case "rechazada":
      return "bg-red-100 text-red-800 border-red-300 font-medium"
    case "facturada":
      return "bg-blue-100 text-[#1246a4] border-blue-300 font-medium"
    default:
      return "bg-slate-100 text-slate-800 border-slate-300 font-medium"
  }
}

// Función para obtener el icono según el estado
function getStatusIcon(status: string) {
  switch (status) {
    case "ingresado":
      return FileText
    case "pendiente":
      return Clock
    case "aprobada":
      return CheckCircle
    case "rechazada":
      return XCircle
    case "facturada":
      return FileCheck
    default:
      return FileText
  }
}

// Función para formatear fecha
function formatDate(dateString: string) {
  const date = new Date(dateString)
  return date.toLocaleDateString('es-EC', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })
}

// Función para formatear moneda
function formatCurrency(amount: number) {
  return new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(amount)
}

interface Proforma {
  id: number;
  numero: string;
  cliente?: string;
  vehiculo?: string;
  placa?: string;
  fecha: string;
  total: number;
  estado: string;
}

export default function ProformasPage() {
  const { user } = useAuth()
  const [proformas, setProformas] = useState<Proforma[]>([])
  const [clientes, setClientes] = useState<Record<string, any>>({})
  const [vehiculos, setVehiculos] = useState<Record<string, any>>({})
  const [busqueda, setBusqueda] = useState("")
  const [filtroEstado, setFiltroEstado] = useState("todos")
    const [ordenamiento, setOrdenamiento] = useState("fecha")
  const [loading, setLoading] = useState(true)
  const [vistaActual, setVistaActual] = useState("tabla")
  const [paginaActual, setPaginaActual] = useState(1)
  const elementosPorPagina = 6

  const canEdit = trabajaDocumentos(user)
  const canCreate = trabajaDocumentos(user)
  const canDelete = esAdmin(user)

  // Estado para el diálogo de confirmación de desactivación
  const [proformaADesactivar, setProformaADesactivar] = useState<Proforma | null>(null)
  const [desactivando, setDesactivando] = useState(false)

  useEffect(() => {
    const fetchProformas = async () => {
      setLoading(true)
      try {
        const data = await apiProformas.list()
        setProformas(Array.isArray(data) ? data : [])
        // Obtener ids únicos
        const clienteIds = [...new Set(data.map((p: any) => String(p.cliente_id)).filter(Boolean))] as string[];
        const vehiculoIds = [...new Set(data.map((p: any) => String(p.vehiculo_id)).filter(Boolean))] as string[];
        const clientesObj: Record<string, any> = {}
        const vehiculosObj: Record<string, any> = {}
        await Promise.all([
          ...clienteIds.map(async (id) => {
            try { 
              const response = await apiClientes.get(id);
              clientesObj[id] = response.cliente || response; // Manejar ambos formatos
            } catch {}
          }),
          ...vehiculoIds.map(async (id) => {
            try { 
              const response = await apiVehiculos.get(id);
              vehiculosObj[id] = response.vehiculo || response; // Manejar ambos formatos
            } catch {}
          })
        ])
        setClientes(clientesObj)
        setVehiculos(vehiculosObj)
      } catch {
        setProformas([])
      } finally {
        setLoading(false)
      }
    }
    fetchProformas()
  }, [])

  // Función para desactivar (soft delete) proforma
  const desactivarProforma = async (proforma: Proforma) => {
    setDesactivando(true)
    try {
      await apiProformas.delete(proforma.id)
      setProformas((prev) => prev.filter((p) => p.id !== proforma.id))
      setProformaADesactivar(null)
    } catch (error) {
      console.error('Error al desactivar la proforma:', error)
    } finally {
      setDesactivando(false)
    }
  }

  // Filtrar y ordenar proformas
  const proformasFiltradas = proformas
    .filter((proforma) => {
      const clienteId = (proforma as any).cliente_id || "";
      const vehiculoId = (proforma as any).vehiculo_id || "";
      const clienteNombre = proforma.cliente || clientes[clienteId]?.nombre || "";
      const vehiculoObj = vehiculos[vehiculoId] || {};
      // Combina marca y modelo para búsqueda más robusta
      const vehiculoMarca = vehiculoObj.marca || "";
      const vehiculoModelo = vehiculoObj.modelo || "";
      const vehiculoNombreCompleto = `${vehiculoMarca} ${vehiculoModelo}`.trim();
      const placa = proforma.placa || vehiculoObj.placa || "";
      const busquedaLower = busqueda.toLowerCase();
      const coincideBusqueda =
        (proforma.numero?.toLowerCase() || "").includes(busquedaLower) ||
        clienteNombre.toLowerCase().includes(busquedaLower) ||
        vehiculoMarca.toLowerCase().includes(busquedaLower) ||
        vehiculoModelo.toLowerCase().includes(busquedaLower) ||
        vehiculoNombreCompleto.toLowerCase().includes(busquedaLower) ||
        placa.toLowerCase().includes(busquedaLower);
      const coincideEstado = filtroEstado === "todos" || proforma.estado === filtroEstado;
      return coincideBusqueda && coincideEstado;
    })
    .sort((a, b) => {
      switch (ordenamiento) {
        case "fecha":
        case "reciente":
          return new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
        case "antiguo":
          return new Date(a.fecha).getTime() - new Date(b.fecha).getTime()
        case "mayor":
          return Number(b.total) - Number(a.total)
        case "menor":
          return Number(a.total) - Number(b.total)
        default:
          return 0      }
    })

  // Calcular paginación
  const totalPaginas = Math.ceil(proformasFiltradas.length / elementosPorPagina)
  const indiceInicio = (paginaActual - 1) * elementosPorPagina
  const indiceFin = indiceInicio + elementosPorPagina
  const proformasPaginadas = proformasFiltradas.slice(indiceInicio, indiceFin)

  // Resetear a página 1 cuando cambian los filtros
  useEffect(() => {
    setPaginaActual(1)
  }, [busqueda, filtroEstado])

  // Agrupar proformas por mes y año
  const proformasPorMes: { [mes: string]: typeof proformasFiltradas } = {};
  proformasFiltradas.forEach((p) => {
    const fecha = new Date(p.fecha);
    const mes = fecha.toLocaleString('es-ES', { month: 'long', year: 'numeric' });
    if (!proformasPorMes[mes]) proformasPorMes[mes] = [];
    proformasPorMes[mes].push(p);
  });

  if (loading) {
    return (
      <div className="container mx-auto py-10">
        <div className="flex items-center justify-center min-h-[500px]">
          <div className="text-center space-y-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
            <p className="text-muted-foreground text-lg">Cargando proformas...</p>
          </div>
        </div>
      </div>
    )
  }  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-[#e8f1fa]">
      {/* Header con diseño Euroman - ULTRA COMPACTO */}
      <div className="border-b border-[#1246a4]/20 bg-white shadow-sm">
        <div className="container mx-auto px-6 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-[#1246a4] tracking-tight">
                Proformas
              </h1>
            </div>
            
            {canCreate && (
              <Link href="/proformas/nueva">
                <Button className="bg-[#1246a4] hover:bg-[#0f3a85] text-white rounded-lg h-9 px-4 text-sm font-semibold shadow-md hover:shadow-lg transition-all duration-200">
                  <Plus className="h-4 w-4 mr-1.5" />
                  Nueva Proforma
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Filtros y búsqueda */}
      <div className="border-b border-[#1246a4]/10 bg-white/80 backdrop-blur-sm">
        <div className="container mx-auto px-6 py-3">          <div className="flex flex-col lg:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[#1246a4]/60" />
              <Input
                type="search"
                placeholder="Buscar por número, cliente, vehículo..."
                className="pl-10 h-10 border-2 border-[#1246a4]/20 rounded-xl text-sm focus:border-[#1246a4] focus:ring-[#1246a4] bg-white"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>            <div className="flex gap-2">
              <Select value={filtroEstado} onValueChange={setFiltroEstado}>
                <SelectTrigger className="w-[180px] h-10 border-2 border-[#1246a4]/20 rounded-xl text-sm font-medium bg-white hover:border-[#1246a4]/40 transition-colors">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos" className="text-sm">Todos los Estados</SelectItem>
                  <SelectItem value="ingresado" className="text-sm">📥 Ingresados</SelectItem>
                  <SelectItem value="pendiente" className="text-sm">⏳ Pendientes</SelectItem>
                  <SelectItem value="aprobada" className="text-sm">✅ Aprobadas</SelectItem>
                  <SelectItem value="rechazada" className="text-sm">❌ Rechazadas</SelectItem>
                  <SelectItem value="facturada" className="text-sm">📄 Facturadas</SelectItem>
                </SelectContent>
              </Select>

              <Select value={ordenamiento} onValueChange={setOrdenamiento}>
                <SelectTrigger className="w-[180px] h-10 border-2 border-[#1246a4]/20 rounded-xl text-sm font-medium bg-white hover:border-[#1246a4]/40 transition-colors">
                  <SelectValue placeholder="Ordenar" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fecha" className="text-sm">📅 Más Recientes</SelectItem>
                  <SelectItem value="antiguo" className="text-sm">📅 Más Antiguos</SelectItem>
                  <SelectItem value="mayor" className="text-sm">💰 Mayor Monto</SelectItem>
                  <SelectItem value="menor" className="text-sm">💰 Menor Monto</SelectItem>
                </SelectContent>
              </Select>
            </div>          </div>
        </div>
      </div>
      {/* Lista de proformas con diseño mejorado */}
      <div className="container mx-auto px-6 py-3">
          <Tabs value={vistaActual} className="w-full">
            {/* Vista de tabla */}
            <TabsContent value="tabla" className="m-0">
              <div className="rounded-2xl border-2 border-slate-200 overflow-hidden bg-white shadow-xl">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-gradient-to-r from-slate-100 to-slate-50 border-b-2 border-slate-200 hover:from-slate-100 hover:to-slate-50">
                      <TableHead className="font-bold text-slate-800 text-sm py-3">Número</TableHead>
                      <TableHead className="font-bold text-slate-800 text-sm py-3">Cliente</TableHead>
                      <TableHead className="font-bold text-slate-800 text-sm py-3">Vehículo</TableHead>
                      <TableHead className="font-bold text-slate-800 text-sm py-3">Fecha</TableHead>
                      <TableHead className="text-right font-bold text-slate-800 text-sm py-3">Total</TableHead>
                      <TableHead className="font-bold text-slate-800 text-sm py-3">Estado</TableHead>
                      <TableHead className="text-center font-bold text-slate-800 text-sm py-3">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {proformasFiltradas.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-20">
                          <div className="flex flex-col items-center gap-4">
                            <div className="p-6 bg-slate-100 rounded-full">
                              <FileText className="h-16 w-16 text-slate-400" />
                            </div>
                            <div className="space-y-2">
                              <p className="text-xl font-bold text-slate-800">No se encontraron proformas</p>
                              <p className="text-slate-600 text-base font-medium">
                                {busqueda || filtroEstado !== 'todos' 
                                  ? 'Intenta ajustar los filtros de búsqueda'
                                  : 'Crea tu primera proforma para comenzar'
                                }
                              </p>
                            </div>
                            {canCreate && !busqueda && filtroEstado === 'todos' && (
                              <Link href="/proformas/nueva">
                                <Button className="mt-4 bg-[#1246a4] hover:bg-[#0f3a85] text-white rounded-lg h-9 px-4 text-sm font-semibold shadow-md">
                                  <Plus className="h-4 w-4 mr-1.5" />
                                  Nueva Proforma
                                </Button>                              </Link>
                            )}
                          </div></TableCell>
                      </TableRow>
                    ) : (
                      proformasPaginadas.map((proforma) => {
                        const clienteId = String((proforma as any).cliente_id || '')
                        const vehiculoId = String((proforma as any).vehiculo_id || '')
                        const cliente = clientes[clienteId]
                        const vehiculo = vehiculos[vehiculoId]
                        const StatusIcon = getStatusIcon(proforma.estado)
                          return (                          <TableRow 
                            key={proforma.id} 
                            className="border-b border-slate-200 hover:bg-slate-50 transition-all duration-200 cursor-pointer group"
                            onClick={() => window.location.href = `/proformas/${proforma.id}`}
                          ><TableCell className="font-mono font-bold text-slate-700 text-sm py-3">{proforma.numero}</TableCell><TableCell className="py-3"><div className="flex items-center gap-2.5">
                                <div className="p-1.5 bg-slate-100 rounded-lg group-hover:bg-slate-200 transition-colors">
                                  <User className="h-4 w-4 text-slate-600" />
                                </div>                                <span className="text-slate-900 font-normal text-sm">{cliente?.nombre || 'Sin cliente'}</span>
                              </div></TableCell><TableCell className="py-3"><div className="flex items-center gap-2.5">
                                <div className="p-1.5 bg-slate-100 rounded-lg group-hover:bg-slate-200 transition-colors">
                                  <Car className="h-4 w-4 text-slate-600" />
                                </div>
                                <div className="flex flex-col">
                                  <span className="text-sm text-slate-800 font-normal">
                                    {vehiculo ? `${vehiculo.marca} ${vehiculo.modelo}` : 'Sin vehículo'}
                                  </span>
                                  {vehiculo?.placa && (
                                    <span className="text-xs text-slate-700 font-bold font-mono bg-slate-100 px-2 py-0.5 rounded-md inline-block w-fit">
                                      {vehiculo.placa}
                                    </span>                                  )}
                                </div>
                              </div></TableCell><TableCell className="py-3"><div className="flex items-center gap-2">                                <Calendar className="h-3.5 w-3.5 text-slate-500" />
                                <span className="text-slate-800 font-medium text-sm">{formatDate(proforma.fecha)}</span>
                              </div></TableCell><TableCell className="text-right font-bold text-slate-900 text-base py-3"><div className="flex items-center justify-end gap-1.5">                                <DollarSign className="h-3.5 w-3.5 text-slate-500" />
                                {formatCurrency(proforma.total)}
                              </div></TableCell><TableCell className="py-3"><Badge 
                                variant="outline" 
                                className={`${getStatusColor(proforma.estado)} flex items-center gap-1.5 w-fit border-2 px-2.5 py-1 text-xs rounded-lg`}
                              ><StatusIcon className="h-3.5 w-3.5" />{proforma.estado.charAt(0).toUpperCase() + proforma.estado.slice(1)}</Badge></TableCell>
                          <TableCell className="py-3 text-center" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-slate-100">
                                  <MoreHorizontal className="h-4 w-4" />
                                  <span className="sr-only">Abrir menú</span>
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem asChild>
                                  <Link href={`/proformas/${proforma.id}`}>
                                    <Eye className="mr-2 h-4 w-4" />
                                    Ver detalles
                                  </Link>
                                </DropdownMenuItem>
                                {canEdit && (
                                  <DropdownMenuItem asChild>
                                    <Link href={`/proformas/${proforma.id}/editar`}>
                                      <Edit className="mr-2 h-4 w-4" />
                                      Editar
                                    </Link>
                                  </DropdownMenuItem>
                                )}
                                {canDelete && (
                                  <>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      className="text-red-600 focus:text-red-600 focus:bg-red-50"
                                      onClick={() => setProformaADesactivar(proforma)}
                                    >
                                      <Archive className="mr-2 h-4 w-4" />
                                      Desactivar
                                    </DropdownMenuItem>
                                  </>
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </TableCell>
                        </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
              {/* Paginación */}
              {proformasFiltradas.length > elementosPorPagina && (
                <div className="mt-3 flex items-center justify-between">
                  <div className="text-xs text-slate-600 font-medium">
                    Mostrando {indiceInicio + 1} a {Math.min(indiceFin, proformasFiltradas.length)} de {proformasFiltradas.length} proformas
                  </div>
                  
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPaginaActual(p => Math.max(1, p - 1))}
                      disabled={paginaActual === 1}
                      className="h-8 px-3 text-xs border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Anterior
                    </Button>
                    
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((pagina) => {
                        // Mostrar solo 5 páginas a la vez
                        if (
                          pagina === 1 ||
                          pagina === totalPaginas ||
                          (pagina >= paginaActual - 1 && pagina <= paginaActual + 1)
                        ) {
                          return (
                            <Button
                              key={pagina}
                              variant={paginaActual === pagina ? "default" : "outline"}
                              size="sm"
                              onClick={() => setPaginaActual(pagina)}
                              className={`h-8 w-8 text-xs ${
                                paginaActual === pagina
                                  ? "bg-[#1246a4] hover:bg-[#0f3a85] text-white"
                                  : "border border-slate-200 hover:bg-slate-50"
                              }`}
                            >
                              {pagina}
                            </Button>
                          )
                        } else if (
                          pagina === paginaActual - 2 ||
                          pagina === paginaActual + 2
                        ) {
                          return <span key={pagina} className="px-1 text-slate-400 text-xs">...</span>
                        }
                        return null
                      })}
                    </div>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPaginaActual(p => Math.min(totalPaginas, p + 1))}
                      disabled={paginaActual === totalPaginas}
                      className="h-8 px-3 text-xs border border-slate-200 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Siguiente
                    </Button>
                  </div>
                </div>              )}
            </TabsContent>
            {/* Vista de tarjetas con diseño mejorado */}
            <TabsContent value="tarjetas" className="m-0 p-6">
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {proformasFiltradas.map((proforma) => {
                  const clienteId = String((proforma as any).cliente_id || '')
                  const vehiculoId = String((proforma as any).vehiculo_id || '')
                  const cliente = clientes[clienteId]
                  const vehiculo = vehiculos[vehiculoId]
                  const StatusIcon = getStatusIcon(proforma.estado)
                  
                  return (
                    <div 
                      key={proforma.id} 
                      className="bg-white border-2 border-[#1246a4]/20 rounded-2xl p-6 hover:shadow-2xl hover:border-[#1246a4]/40 transition-all duration-200 cursor-pointer transform hover:scale-105"
                      onClick={() => window.location.href = `/proformas/${proforma.id}`}
                    >
                      <div className="flex items-start justify-between mb-5">
                        <div>
                          <h3 className="text-xl font-mono font-bold text-[#1246a4]">
                            {proforma.numero}
                          </h3>
                          <div className="flex items-center gap-2 mt-2 text-[#1246a4]/70 text-base font-medium">
                            <Calendar className="h-4 w-4" />
                            {formatDate(proforma.fecha)}
                          </div>
                        </div>
                        <Badge 
                          variant="outline" 
                          className={`${getStatusColor(proforma.estado)} flex items-center gap-2 border-2 px-3 py-1.5 text-sm rounded-lg`}
                        >
                          <StatusIcon className="h-4 w-4" />
                          {proforma.estado.charAt(0).toUpperCase() + proforma.estado.slice(1)}
                        </Badge>
                      </div>
                        <div className="space-y-4 mb-5">
                        <div className="flex items-center gap-3 text-base">
                          <div className="p-2 bg-[#1246a4]/10 rounded-lg">
                            <User className="h-5 w-5 text-[#1246a4]" />
                          </div>
                          <span className="text-slate-800 font-normal">{cliente?.nombre || 'Sin cliente'}</span>
                        </div>
                        <div className="flex items-center gap-3 text-base">
                          <div className="p-2 bg-[#1246a4]/10 rounded-lg">
                            <Car className="h-5 w-5 text-[#1246a4]" />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-slate-800 font-normal">
                              {vehiculo ? `${vehiculo.marca} ${vehiculo.modelo}` : 'Sin vehículo'}
                            </span>
                            {vehiculo?.placa && (
                              <span className="text-sm text-[#1246a4] font-bold font-mono bg-[#1246a4]/10 px-2 py-0.5 rounded-md inline-block w-fit mt-1">
                                {vehiculo.placa}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      
                      <div className="pt-5 border-t-2 border-[#1246a4]/10">
                        <div className="text-3xl font-bold text-[#1246a4]">
                          {formatCurrency(proforma.total)}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
              
              {proformasFiltradas.length === 0 && (
                <div className="text-center py-20">
                  <div className="flex flex-col items-center gap-4">
                    <div className="p-6 bg-[#1246a4]/5 rounded-full">
                      <FileText className="h-20 w-20 text-[#1246a4]/40" />
                    </div>
                    <div className="space-y-2">
                      <p className="text-2xl font-bold text-[#1246a4]">No se encontraron proformas</p>
                      <p className="text-[#1246a4]/70 text-base font-medium">
                        {busqueda || filtroEstado !== 'todos' 
                          ? 'Intenta ajustar los filtros de búsqueda'
                          : 'Crea tu primera proforma para comenzar'
                        }
                      </p>
                    </div>
                    {canCreate && !busqueda && filtroEstado === 'todos' && (
                      <Link href="/proformas/nueva">
                        <Button className="mt-4 bg-[#1246a4] hover:bg-[#0f3a85] text-white rounded-xl h-12 px-8 text-base font-semibold shadow-lg">
                          <Plus className="h-5 w-5 mr-2" />
                          Nueva Proforma
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
      </div>

      {/* Diálogo de confirmación para desactivar proforma */}
      <AlertDialog open={!!proformaADesactivar} onOpenChange={(open) => !open && setProformaADesactivar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desactivar esta proforma?</AlertDialogTitle>
            <AlertDialogDescription>
              La proforma <strong>{proformaADesactivar?.numero}</strong> será desactivada y dejará de aparecer en el listado.
              Los datos se conservarán en la base de datos para auditoría. Esta acción se puede revertir desde la base de datos.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={desactivando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => proformaADesactivar && desactivarProforma(proformaADesactivar)}
              className="bg-red-600 hover:bg-red-700 text-white"
              disabled={desactivando}
            >
              {desactivando ? 'Desactivando...' : 'Desactivar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
