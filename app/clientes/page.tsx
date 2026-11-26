"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Eye, MoreHorizontal, Plus, Search, Edit, Trash2, Users, Phone, Mail, MapPin, User, CheckCircle, XCircle } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import Link from "next/link"
import { apiClientes } from "@/lib/api"

interface Cliente {
  id: number;
  nombre: string;
  ruc: string;
  direccion: string;
  telefono: string;
  email: string;
  estado: string;
  fechaRegistro?: string;
  vehiculos?: number;
}

// Función para obtener el color de la badge según el estado (colores Euroman)
function getStatusColor(status: string) {
  switch (status) {
    case "activo":
      return "bg-emerald-100 text-emerald-800 border-emerald-300 font-medium"
    case "inactivo":
      return "bg-red-100 text-red-800 border-red-300 font-medium"
    default:
      return "bg-slate-100 text-slate-800 border-slate-300 font-medium"
  }
}

// Función para obtener el icono según el estado
function getStatusIcon(status: string) {
  switch (status) {
    case "activo":
      return CheckCircle
    case "inactivo":
      return XCircle
    default:
      return User
  }
}

export default function ClientesPage() {
  const [clientes, setClientes] = useState<Cliente[]>([])
  const [busqueda, setBusqueda] = useState("")
  const [filtroEstado, setFiltroEstado] = useState("todos")
  const [ordenamiento, setOrdenamiento] = useState("nombre")
  const [loading, setLoading] = useState(true)
  const [paginaActual, setPaginaActual] = useState(1)
  const elementosPorPagina = 6

  useEffect(() => {
    const fetchClientes = async () => {
      setLoading(true)
      try {
        const data = await apiClientes.list()
        setClientes(Array.isArray(data) ? data : [])
      } catch {
        setClientes([])
      } finally {
        setLoading(false)
      }
    }
    fetchClientes()
  }, [])

  const eliminarCliente = async (id: number) => {
    if (!window.confirm("¿Seguro que deseas eliminar este cliente?")) return
    await apiClientes.delete(id)
    setClientes(clientes.filter((c) => c.id !== id))
  }
  // Filtrar y ordenar clientes
  const clientesFiltrados = clientes
    .filter((cliente) => {
      const coincideBusqueda =
        (cliente.nombre?.toLowerCase() || "").includes(busqueda.toLowerCase()) ||
        (cliente.ruc || "").includes(busqueda) ||
        (cliente.email?.toLowerCase() || "").includes(busqueda.toLowerCase()) ||
        (cliente.telefono || "").includes(busqueda)

            const coincideEstado = filtroEstado === "todos" || cliente.estado === filtroEstado

      return coincideBusqueda && coincideEstado
    })
    .sort((a, b) => {
      switch (ordenamiento) {
        case "nombre":
          return a.nombre.localeCompare(b.nombre)
        default:
          return 0
      }
    })

  // Calcular paginación
  const totalPaginas = Math.ceil(clientesFiltrados.length / elementosPorPagina)
  const indiceInicio = (paginaActual - 1) * elementosPorPagina
  const indiceFin = indiceInicio + elementosPorPagina
  const clientesPaginados = clientesFiltrados.slice(indiceInicio, indiceFin)

  // Resetear a página 1 cuando cambian los filtros
  useEffect(() => {
    setPaginaActual(1)
  }, [busqueda, filtroEstado])
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-[#e8f1fa]">
      {/* Header con diseño Euroman - ULTRA COMPACTO */}
      <div className="border-b border-[#1246a4]/20 bg-white shadow-sm">
        <div className="container mx-auto px-6 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-[#1246a4] tracking-tight">
                Clientes
              </h1>
            </div>
            
            <Link href="/clientes/nuevo">
              <Button className="bg-[#1246a4] hover:bg-[#0f3a85] text-white rounded-lg h-9 px-4 text-sm font-semibold shadow-md hover:shadow-lg transition-all duration-200">
                <Plus className="h-4 w-4 mr-1.5" />
                Nuevo Cliente
              </Button>
            </Link>
          </div>        </div>
      </div>
      {/* Filtros y búsqueda */}
      <div className="border-b border-[#1246a4]/10 bg-white/80 backdrop-blur-sm">
        <div className="container mx-auto px-6 py-3">
          <div className="flex flex-col lg:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-[#1246a4]/60" />              <Input
                type="search"
                placeholder="Ej: Juan Pérez, 1712345678001, juan@correo.com o 0991234..."
                className="pl-10 h-10 border-2 border-[#1246a4]/20 rounded-xl text-sm focus:border-[#1246a4] focus:ring-[#1246a4] bg-white"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Select value={filtroEstado} onValueChange={setFiltroEstado}>
                <SelectTrigger className="w-[180px] h-10 border-2 border-[#1246a4]/20 rounded-xl text-sm font-medium bg-white hover:border-[#1246a4]/40 transition-colors">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos" className="text-sm">Todos los Estados</SelectItem>
                  <SelectItem value="activo" className="text-sm">✅ Activos</SelectItem>
                  <SelectItem value="inactivo" className="text-sm">❌ Inactivos</SelectItem>
                </SelectContent>
              </Select>

              <Select value={ordenamiento} onValueChange={setOrdenamiento}>                <SelectTrigger className="w-[180px] h-10 border-2 border-[#1246a4]/20 rounded-xl text-sm font-medium bg-white hover:border-[#1246a4]/40 transition-colors">
                  <SelectValue placeholder="Ordenar" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nombre" className="text-sm">📋 Nombre A-Z</SelectItem>
                  <SelectItem value="fecha" className="text-sm">📅 Más Recientes</SelectItem>
                  <SelectItem value="vehiculos" className="text-sm">🚗 Más Vehículos</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </div>

      {/* Lista de clientes con diseño mejorado */}
      <div className="container mx-auto px-6 py-3">
        <div className="rounded-2xl border-2 border-slate-200 overflow-hidden bg-white shadow-xl">
          <Table>
            <TableHeader>
              <TableRow className="bg-gradient-to-r from-slate-100 to-slate-50 border-b-2 border-slate-200 hover:from-slate-100 hover:to-slate-50">
                <TableHead className="font-bold text-slate-800 text-sm py-3">Cliente</TableHead>
                <TableHead className="font-bold text-slate-800 text-sm py-3">RUC/CI</TableHead>
                <TableHead className="font-bold text-slate-800 text-sm py-3">Contacto</TableHead>
                <TableHead className="font-bold text-slate-800 text-sm py-3">Dirección</TableHead>
                <TableHead className="font-bold text-slate-800 text-sm py-3">Estado</TableHead>
                <TableHead className="text-right font-bold text-slate-800 text-sm py-3">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-20">
                    <div className="flex flex-col items-center gap-4">
                      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-slate-800 mx-auto"></div>
                      <p className="text-slate-600 text-lg font-medium">Cargando Clientes...</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : clientesFiltrados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-20">
                    <div className="flex flex-col items-center gap-4">
                      <div className="p-6 bg-slate-100 rounded-full">
                        <Users className="h-16 w-16 text-slate-400" />
                      </div>
                      <div className="space-y-2">
                        <p className="text-xl font-bold text-slate-800">No se encontraron clientes</p>                        <p className="text-slate-600 text-base font-medium">
                          {busqueda || filtroEstado !== 'todos' 
                            ? 'Intenta ajustar los filtros de búsqueda'
                            : 'Crea tu primer cliente para comenzar'
                          }
                        </p>
                      </div>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                clientesPaginados.map((cliente) => {
                  const StatusIcon = getStatusIcon(cliente.estado)
                  
                  return (
                    <TableRow
                      key={cliente.id} 
                      className="border-b border-slate-200 hover:bg-slate-50 transition-all duration-200 cursor-pointer group"
                      onClick={() => window.location.href = `/clientes/${cliente.id}`}
                    >
                      <TableCell className="py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-9 w-9 rounded-full bg-slate-800 flex items-center justify-center text-white font-bold text-sm group-hover:bg-slate-900 transition-colors">
                            {cliente.nombre.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-slate-900 font-semibold text-sm">{cliente.nombre}</span>
                        </div>
                      </TableCell>
                      <TableCell className="font-mono font-bold text-slate-700 text-sm py-3">
                        {cliente.ruc}
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="space-y-1 text-sm">
                          <div className="flex items-center gap-1.5 text-slate-800 font-medium">
                            <Phone className="h-3.5 w-3.5 text-slate-500" />
                            {cliente.telefono}
                          </div>                          <div className="flex items-center gap-1.5 text-slate-600 truncate max-w-[250px]">
                            <Mail className="h-3.5 w-3.5 text-slate-500" />
                            {cliente.email}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex items-center gap-1.5 text-sm text-slate-700 max-w-[300px] truncate">
                          <MapPin className="h-3.5 w-3.5 text-slate-500 flex-shrink-0" />
                          <span>{cliente.direccion}</span>
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <Badge
                          variant="outline" 
                          className={`${getStatusColor(cliente.estado)} flex items-center gap-1.5 w-fit border px-2.5 py-1 text-xs rounded-lg`}
                        >
                          <StatusIcon className="h-3.5 w-3.5" />
                          {cliente.estado.charAt(0).toUpperCase() + cliente.estado.slice(1)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right py-3" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 hover:bg-slate-100">
                              <MoreHorizontal className="h-4 w-4 text-slate-700" />
                              <span className="sr-only">Abrir menú</span>
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuLabel className="text-slate-800 font-bold">Acciones</DropdownMenuLabel>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem asChild>
                              <Link href={`/clientes/${cliente.id}`} className="cursor-pointer">
                                <Eye className="mr-2 h-4 w-4" />
                                Ver detalles
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuItem asChild>
                              <Link href={`/clientes/${cliente.id}/editar`} className="cursor-pointer">
                                <Edit className="mr-2 h-4 w-4" />
                                Editar
                              </Link>
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <DropdownMenuItem
                                  className="text-red-600 focus:text-red-600 cursor-pointer"
                                  onSelect={(e) => e.preventDefault()}
                                >
                                  <Trash2 className="mr-2 h-4 w-4" />
                                  Eliminar
                                </DropdownMenuItem>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Esta acción no se puede deshacer. Se eliminará permanentemente el cliente{" "}
                                    <strong>{cliente.nombre}</strong> y todos sus datos asociados.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => eliminarCliente(cliente.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    Eliminar
                                  </AlertDialogAction>                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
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
        {/* Paginación */}
        {clientesFiltrados.length > elementosPorPagina && (
          <div className="mt-3 flex items-center justify-between">
            <div className="text-xs text-slate-600 font-medium">
              Mostrando {indiceInicio + 1} a {Math.min(indiceFin, clientesFiltrados.length)} de {clientesFiltrados.length} clientes
            </div>
            
            <div className="flex items-center gap-1.5">
              <Button                variant="outline"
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
                    pagina === paginaActual + 2                  ) {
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
          </div>
        )}
      </div>
    </div>
  )
}
