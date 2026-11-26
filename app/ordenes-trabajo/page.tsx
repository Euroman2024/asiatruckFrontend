"use client"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { 
  Eye, 
  FileText, 
  MoreHorizontal, 
  Plus, 
  Printer, 
  Search, 
  Edit, 
  Archive,
  User, 
  Car, 
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  Wrench,
  DollarSign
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
import { apiOrdenesTrabajo, apiClientes, apiVehiculos } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { trabajaDocumentos } from "@/lib/permisos"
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

function getStatusColor(status: string) {
  switch (status) {
    case "ingresado":
      return "bg-blue-100 text-blue-800 border-blue-300 font-medium"
    case "en_proceso":
      return "bg-amber-100 text-amber-800 border-amber-300 font-medium"
    case "terminado":
      return "bg-emerald-100 text-emerald-800 border-emerald-300 font-medium"
    case "facturado":
      return "bg-slate-100 text-slate-800 border-slate-300 font-medium"
    default:
      return "bg-slate-100 text-slate-800 border-slate-300 font-medium"
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case "ingresado":
      return Clock
    case "en_proceso":
      return Wrench
    case "terminado":
      return CheckCircle
    case "facturado":
      return FileText
    default:
      return Clock
  }
}

function formatDate(dateString: string) {
  if (!dateString || dateString === '0' || dateString === 'null' || dateString.startsWith('0000-00-00')) return "N/A"
  try {
    // Handle "YYYY-MM-DD" format by appending time to avoid timezone issues
    let d: Date
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateString)) {
      d = new Date(dateString + 'T00:00:00')
    } else {
      d = new Date(dateString)
    }
    if (isNaN(d.getTime())) return "N/A"
    return d.toLocaleDateString('es-EC', { day: '2-digit', month: 'long', year: 'numeric' })
  } catch { return "N/A" }
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('es-EC', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2
  }).format(amount)
}

interface OrdenTrabajo {
  id: number;
  numero: string;
  cliente_id: number;
  vehiculo_id: number;
  cliente_nombre?: string;
  placa?: string;
  marca?: string;
  modelo?: string;
  fecha_ingreso: string;
  total: number;
  estado: string;
}

export default function OrdenesTrabajoPage() {
  const { user } = useAuth()
  const [ordenes, setOrdenes] = useState<OrdenTrabajo[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [filtroEstado, setFiltroEstado] = useState("todos")
  const [loading, setLoading] = useState(true)
  const [ordenADesactivar, setOrdenADesactivar] = useState<OrdenTrabajo | null>(null)
  const [desactivando, setDesactivando] = useState(false)

  const canCreate = trabajaDocumentos(user) || user?.rol === 'mecanico'

  useEffect(() => {
    fetchOrdenes()
  }, [])

  const fetchOrdenes = async () => {
    setLoading(true)
    try {
      const data = await apiOrdenesTrabajo.list()
      setOrdenes(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error("Error fetching OTs:", error)
      setOrdenes([])
    } finally {
      setLoading(false)
    }
  }

  const desactivarOrden = async (orden: OrdenTrabajo) => {
    setDesactivando(true)
    try {
      await apiOrdenesTrabajo.delete(orden.id)
      setOrdenes((prev) => prev.filter((o) => o.id !== orden.id))
      setOrdenADesactivar(null)
    } catch (error) {
      console.error('Error al desactivar la orden:', error)
    } finally {
      setDesactivando(false)
    }
  }

  const ordenesFiltradas = ordenes.filter((orden) => {
    const busquedaLower = busqueda.toLowerCase()
    const coincideBusqueda = 
      orden.numero?.toLowerCase().includes(busquedaLower) ||
      orden.cliente_nombre?.toLowerCase().includes(busquedaLower) ||
      orden.placa?.toLowerCase().includes(busquedaLower) ||
      orden.marca?.toLowerCase().includes(busquedaLower) ||
      orden.modelo?.toLowerCase().includes(busquedaLower)
    
    const coincideEstado = filtroEstado === "todos" || orden.estado === filtroEstado
    return coincideBusqueda && coincideEstado
  })

  if (loading) {
    return (
      <div className="container mx-auto py-10">
        <div className="flex items-center justify-center min-h-[500px]">
          <div className="text-center space-y-4">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1246a4] mx-auto"></div>
            <p className="text-muted-foreground text-lg">Cargando órdenes de trabajo...</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-[#e8f1fa]">
      {/* Header */}
      <div className="border-b border-[#1246a4]/20 bg-white shadow-sm">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-[#1246a4] tracking-tight flex items-center gap-2">
                <Wrench className="h-6 w-6" />
                Órdenes de Trabajo
              </h1>
              <p className="text-slate-500 text-sm">Gestión de reparaciones y mantenimiento</p>
            </div>
            
            {canCreate && (
              <Link href="/ordenes-trabajo/nueva">
                <Button className="bg-[#1246a4] hover:bg-[#0f3a85] text-white rounded-lg shadow-md transition-all">
                  <Plus className="h-4 w-4 mr-2" />
                  Nueva Orden
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="container mx-auto px-6 py-6">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-4 mb-6">
          <div className="flex flex-col md:row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Ej: OT-001, Juan Pérez, ABC-1234 o Toyota Hilux..."
                className="pl-10 border-slate-200"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <select 
                className="bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#1246a4]/20"
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
              >
                <option value="todos">Todos los estados</option>
                <option value="ingresado">🔵 Ingresado</option>
                <option value="en_proceso">🟠 En Proceso</option>
                <option value="terminado">🟢 Terminado</option>
                <option value="facturado">⚪ Facturado</option>
              </select>
            </div>
          </div>
        </div>

        {/* Tabla */}
        <div className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead className="font-bold">Número</TableHead>
                <TableHead className="font-bold">Cliente</TableHead>
                <TableHead className="font-bold">Vehículo</TableHead>
                <TableHead className="font-bold">Fecha Ingreso</TableHead>
                <TableHead className="text-right font-bold">Total</TableHead>
                <TableHead className="font-bold">Estado</TableHead>
                <TableHead className="text-center font-bold">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordenesFiltradas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-20 text-slate-500">
                    No se encontraron órdenes de trabajo
                  </TableCell>
                </TableRow>
              ) : (
                ordenesFiltradas.map((orden) => {
                  const StatusIcon = getStatusIcon(orden.estado)
                  return (
                    <TableRow key={orden.id} className="hover:bg-slate-50/50 cursor-pointer" onClick={() => window.location.href = `/ordenes-trabajo/${orden.id}`}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#1246a4]">{orden.numero}</span>
                          {orden.version > 1 && (
                            <Badge variant="secondary" className="bg-blue-50 text-blue-700 border-blue-200 text-[10px] px-1.5 py-0">
                              v{orden.version - 1}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-slate-400" />
                          <span>{orden.cliente_nombre}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <Car className="h-4 w-4 text-slate-400" />
                            <span>{orden.marca} {orden.modelo}</span>
                          </div>
                          <span className="text-xs font-mono font-bold bg-slate-100 px-1.5 py-0.5 rounded w-fit mt-1">{orden.placa}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-slate-400" />
                          <span>{formatDate(orden.fecha_ingreso)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-bold text-lg">
                        <div className="flex items-center justify-end gap-1">
                          <DollarSign className="h-4 w-4 text-slate-400" />
                          {formatCurrency(orden.total)}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className={`${getStatusColor(orden.estado)} flex items-center gap-1.5 py-1 px-3 rounded-lg`}>
                          <StatusIcon className="h-3.5 w-3.5" />
                          {orden.estado.replace('_', ' ').toUpperCase()}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => window.location.href = `/ordenes-trabajo/${orden.id}`}>
                              <Eye className="mr-2 h-4 w-4" /> Ver Detalle
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => window.location.href = `/ordenes-trabajo/${orden.id}/editar`}>
                              <Edit className="mr-2 h-4 w-4" /> Editar
                            </DropdownMenuItem>

                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-600" onClick={() => setOrdenADesactivar(orden)}>
                              <Archive className="mr-2 h-4 w-4" /> Desactivar
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <AlertDialog open={!!ordenADesactivar} onOpenChange={(open) => !open && setOrdenADesactivar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Desactivar esta orden de trabajo?</AlertDialogTitle>
            <AlertDialogDescription>
              La orden <strong>{ordenADesactivar?.numero}</strong> será ocultada del listado principal.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={desactivando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => ordenADesactivar && desactivarOrden(ordenADesactivar)}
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
