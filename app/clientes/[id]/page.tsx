"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Edit, Users, Car, FileText, AlertTriangle, Phone, Mail, MapPin, Calendar, User } from "lucide-react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { esAdmin } from "@/lib/permisos"
import { config } from "@/lib/config"

interface Vehiculo {
  id: number
  marca: string
  modelo: string
  anio: string
  placa: string
  color: string
}

interface Proforma {
  id: number
  numero: string
  fecha: string
  total: number
  estado: string
}

interface Cliente {
  id: number
  nombre: string
  ruc: string
  direccion: string
  telefono: string
  email: string
  estado: string
  fecha_registro?: string
  notas?: string
  vehiculos: Vehiculo[]
  proformas: Proforma[]
}

function getStatusColor(status: string) {
  switch (status) {
    case "activo":
      return "bg-green-100 text-green-800 hover:bg-green-100"
    case "inactivo":
      return "bg-red-100 text-red-800 hover:bg-red-100"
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

export default function ClienteDetailPage() {
  const { user } = useAuth()
  const params = useParams()
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const canEdit = esAdmin(user)
  const clienteId = params.id as string

  useEffect(() => {
    const fetchCliente = async () => {
      if (!clienteId) return

      setLoading(true)
      setError(null)

      try {
        const response = await fetch(
          `${config.apiUrl}/api_clientes.php?id=${clienteId}`,
          {
            headers: {
              'ngrok-skip-browser-warning': 'any'
            }
          }
        )

        const data = await response.json()
        
        if (data.success && data.cliente) {
          setCliente(data.cliente)
        } else {
          setError(data.message || 'Cliente no encontrado')
        }
      } catch (err) {
        setError('Error al cargar el cliente')
        console.error('Error:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchCliente()
  }, [clienteId])

  if (loading) {
    return (
      <div className="container py-10">
        <div className="flex items-center justify-center min-h-[400px]">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
            <p className="text-muted-foreground">Cargando información del cliente...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error || !cliente) {
    return (
      <div className="container py-10">
        <div className="text-center">
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg max-w-md mx-auto">
            <AlertTriangle className="h-8 w-8 text-red-600 mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-red-800 mb-2">Error</h2>
            <p className="text-red-600 mb-4">{error}</p>
            <Link href="/clientes">
              <Button variant="outline">
                <ArrowLeft className="mr-2 h-4 w-4" />
                Volver a clientes
              </Button>
            </Link>
          </div>
        </div>
      </div>
    )
  }
  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header Sticky Consistente */}
      <div className="sticky top-0 z-40 bg-white border-b-2 border-slate-200 shadow-sm">
        <div className="max-w-[1800px] mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link href="/clientes">
                <Button 
                  variant="outline" 
                  size="lg"
                  className="h-12 px-6 border border-slate-300 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-5 w-5 mr-2" />
                  <span className="text-base font-semibold">Volver</span>
                </Button>
              </Link>
              <div className="border-l-2 border-slate-300 pl-4">
                <h1 className="text-2xl font-bold text-slate-700 flex items-center gap-2">
                  <Users className="h-6 w-6 text-slate-600" />
                  {cliente.nombre}
                </h1>
                <p className="text-sm text-slate-500 mt-1">
                  RUC: {cliente.ruc}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge 
                variant="outline" 
                className={`h-10 px-4 text-sm border ${
                  cliente.estado === 'activo' 
                    ? 'border-green-300 bg-green-50 text-green-700' 
                    : 'border-red-300 bg-red-50 text-red-700'
                }`}
              >
                {cliente.estado.charAt(0).toUpperCase() + cliente.estado.slice(1)}
              </Badge>
              {canEdit && (
                <Link href={`/clientes/${cliente.id}/editar`}>
                  <Button size="lg" className="h-12 px-6 bg-slate-700 hover:bg-slate-800">
                    <Edit className="mr-2 h-5 w-5" />
                    Editar Cliente
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
      
      <div className="max-w-[1800px] mx-auto px-6 py-6">
        <div className="grid gap-6 xl:grid-cols-[1fr_350px]">
          {/* Columna principal */}
          <div className="space-y-6">
            {/* Información Personal */}
            <Card className="border-2 border-slate-200 shadow-sm">
              <CardHeader className="bg-slate-50 border-b border-slate-200">
                <CardTitle className="flex items-center gap-3 text-lg text-slate-700">
                  <User className="h-5 w-5 text-slate-600" />
                  Información Personal
                </CardTitle>
                <CardDescription className="text-sm text-slate-500 mt-1">
                  Datos del cliente registrado en el sistema
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="grid gap-4">
                  <div className="grid grid-cols-[140px_1fr] gap-4 py-2">
                    <span className="text-sm font-semibold text-slate-600 flex items-center gap-2">
                      <User className="h-4 w-4" />
                      Nombre:
                    </span>
                    <span className="text-sm text-slate-900">{cliente.nombre}</span>
                  </div>
                  <Separator />
                  <div className="grid grid-cols-[140px_1fr] gap-4 py-2">
                    <span className="text-sm font-semibold text-slate-600">RUC/CI:</span>
                    <span className="text-sm text-slate-900 font-mono">{cliente.ruc}</span>
                  </div>
                  <Separator />
                  <div className="grid grid-cols-[140px_1fr] gap-4 py-2">
                    <span className="text-sm font-semibold text-slate-600 flex items-center gap-2">
                      <Phone className="h-4 w-4" />
                      Teléfono:
                    </span>
                    <span className="text-sm text-slate-900">{cliente.telefono}</span>
                  </div>
                  <Separator />
                  <div className="grid grid-cols-[140px_1fr] gap-4 py-2">
                    <span className="text-sm font-semibold text-slate-600 flex items-center gap-2">
                      <Mail className="h-4 w-4" />
                      Email:
                    </span>
                    <span className="text-sm text-slate-900">{cliente.email}</span>
                  </div>
                  <Separator />
                  <div className="grid grid-cols-[140px_1fr] gap-4 py-2">
                    <span className="text-sm font-semibold text-slate-600 flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      Dirección:
                    </span>
                    <span className="text-sm text-slate-900">{cliente.direccion}</span>
                  </div>
                  {cliente.fecha_registro && (
                    <>
                      <Separator />
                      <div className="grid grid-cols-[140px_1fr] gap-4 py-2">
                        <span className="text-sm font-semibold text-slate-600 flex items-center gap-2">
                          <Calendar className="h-4 w-4" />
                          Fecha registro:
                        </span>
                        <span className="text-sm text-slate-900">{new Date(cliente.fecha_registro).toLocaleDateString()}</span>
                      </div>
                    </>
                  )}
                  {cliente.notas && (
                    <>
                      <Separator />
                      <div className="grid grid-cols-[140px_1fr] gap-4 py-2">
                        <span className="text-sm font-semibold text-slate-600">Notas:</span>
                        <span className="text-sm text-slate-700 whitespace-pre-wrap">{cliente.notas}</span>
                      </div>
                    </>                  )}
                </div>
              </CardContent>
            </Card>

            {/* Vehículos */}
            <Card className="border-2 border-slate-200 shadow-sm">
              <CardHeader className="bg-slate-50 border-b border-slate-200">
                <CardTitle className="flex items-center gap-3 text-lg text-slate-700">
                  <Car className="h-5 w-5 text-slate-600" />
                  Vehículos ({cliente.vehiculos.length})
                </CardTitle>
                <CardDescription className="text-sm text-slate-500 mt-1">
                  Vehículos registrados del cliente
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                {cliente.vehiculos.length > 0 ? (
                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50">
                          <TableHead className="text-xs font-semibold text-slate-600">Marca</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-600">Modelo</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-600">Año</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-600">Placa</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-600">Color</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {cliente.vehiculos.map((vehiculo: Vehiculo) => (
                          <TableRow key={vehiculo.id} className="hover:bg-slate-50">
                            <TableCell className="text-sm font-medium text-slate-900">{vehiculo.marca}</TableCell>
                            <TableCell className="text-sm text-slate-700">{vehiculo.modelo}</TableCell>
                            <TableCell className="text-sm text-slate-700">{vehiculo.anio}</TableCell>
                            <TableCell className="text-sm text-slate-900 font-mono">{vehiculo.placa}</TableCell>
                            <TableCell className="text-sm text-slate-700">{vehiculo.color}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="text-center py-8 text-slate-500 text-sm">
                    No hay vehículos registrados para este cliente
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Historial de proformas */}
            <Card className="border-2 border-slate-200 shadow-sm">
              <CardHeader className="bg-slate-50 border-b border-slate-200">
                <CardTitle className="flex items-center gap-3 text-lg text-slate-700">
                  <FileText className="h-5 w-5 text-slate-600" />
                  Historial de Proformas ({cliente.proformas.length})
                </CardTitle>
                <CardDescription className="text-sm text-slate-500 mt-1">
                  Proformas generadas para este cliente
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                {cliente.proformas.length > 0 ? (
                  <div className="rounded-lg border border-slate-200 overflow-hidden">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50">
                          <TableHead className="text-xs font-semibold text-slate-600">Número</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-600">Fecha</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-600 text-right">Total</TableHead>
                          <TableHead className="text-xs font-semibold text-slate-600">Estado</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {cliente.proformas.map((proforma: Proforma) => (
                          <TableRow key={proforma.id} className="hover:bg-slate-50">
                            <TableCell className="text-sm text-slate-900 font-mono">{proforma.numero}</TableCell>
                            <TableCell className="text-sm text-slate-700">{new Date(proforma.fecha).toLocaleDateString()}</TableCell>
                            <TableCell className="text-sm text-right font-medium text-slate-900">${proforma.total.toFixed(2)}</TableCell>
                            <TableCell>
                              <Badge 
                                variant="outline" 
                                className={`text-xs ${getStatusColor(proforma.estado)}`}
                              >
                                {proforma.estado.charAt(0).toUpperCase() + proforma.estado.slice(1)}
                              </Badge>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="text-center py-8 text-slate-500 text-sm">
                    No hay proformas registradas para este cliente
                  </div>
                )}              </CardContent>
            </Card>
          </div>

          {/* Panel lateral - Estadísticas */}
          <div className="space-y-6">
            <Card className="border-2 border-slate-200 shadow-sm">
              <CardHeader className="bg-slate-50 border-b border-slate-200">
                <CardTitle className="text-lg text-slate-700">Estadísticas</CardTitle>
                <CardDescription className="text-sm text-slate-500 mt-1">
                  Resumen de la actividad del cliente
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="space-y-4">
                  <div className="flex justify-between items-center py-2">
                    <span className="text-sm font-medium text-slate-600">Vehículos:</span>
                    <span className="text-sm font-bold text-slate-900">{cliente.vehiculos.length}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between items-center py-2">
                    <span className="text-sm font-medium text-slate-600">Proformas:</span>
                    <span className="text-sm font-bold text-slate-900">{cliente.proformas.length}</span>
                  </div>
                  <Separator />
                  <div className="flex justify-between items-center py-2">
                    <span className="text-sm font-medium text-slate-600">Total facturado:</span>
                    <span className="text-sm font-bold text-green-700">
                      $
                      {cliente.proformas
                        .filter((p: Proforma) => p.estado === "facturada")
                        .reduce((sum: number, p: Proforma) => sum + p.total, 0)
                        .toFixed(2)}
                    </span>
                  </div>
                  <Separator />
                  <div className="flex justify-between items-center py-2">
                    <span className="text-sm font-medium text-slate-600">Pendiente:</span>
                    <span className="text-sm font-bold text-amber-700">
                      $
                      {cliente.proformas
                        .filter((p: Proforma) => p.estado === "pendiente" || p.estado === "aprobada")
                        .reduce((sum: number, p: Proforma) => sum + p.total, 0)
                        .toFixed(2)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-2 border-slate-200 shadow-sm">
              <CardHeader className="bg-slate-50 border-b border-slate-200">
                <CardTitle className="text-lg text-slate-700">Acciones Rápidas</CardTitle>
                <CardDescription className="text-sm text-slate-500 mt-1">
                  Operaciones disponibles
                </CardDescription>
              </CardHeader>
              <CardContent className="pt-6">
                <div className="space-y-3">
                  {canEdit && (
                    <>
                      <Link href={`/proformas/nueva?cliente=${cliente.id}`} className="block">
                        <Button 
                          variant="outline" 
                          className="w-full justify-start h-11 border-slate-300 hover:bg-slate-50 hover:border-slate-400"
                        >
                          <FileText className="mr-2 h-4 w-4" />
                          Nueva Proforma
                        </Button>
                      </Link>
                      <Link href={`/clientes/${cliente.id}/editar`} className="block">
                        <Button 
                          variant="outline" 
                          className="w-full justify-start h-11 border-slate-300 hover:bg-slate-50 hover:border-slate-400"
                        >
                          <Edit className="mr-2 h-4 w-4" />
                          Editar Cliente
                        </Button>
                      </Link>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
