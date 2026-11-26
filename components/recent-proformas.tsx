"use client"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Eye, FileText, MoreHorizontal, Printer } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import Link from "next/link"
import { useEffect, useState } from "react"
import { apiProformas, apiClientes, apiVehiculos } from "@/lib/api"

// Función para obtener el color de la badge según el estado
function getStatusColor(status: string) {
  switch (status) {
    case "pendiente":
      return "bg-amber-50 text-amber-700 border-amber-200"
    case "aprobada":
      return "bg-emerald-50 text-emerald-700 border-emerald-200"
    case "rechazada":
      return "bg-red-50 text-red-700 border-red-200"
    case "facturada":
      return "bg-blue-50 text-blue-700 border-blue-200"
    default:
      return "bg-neutral-50 text-neutral-700 border-neutral-200"
  }
}

export function RecentProformas() {
  const [proformas, setProformas] = useState<any[]>([])
  const [clientes, setClientes] = useState<any>({})
  const [vehiculos, setVehiculos] = useState<any>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        const data = await apiProformas.list()
        setProformas(Array.isArray(data) ? data.slice(0, 5) : [])
        // Obtener clientes y vehículos únicos
        const clienteIds = [...new Set(data.map((p: any) => String(p.cliente_id)).filter(Boolean))] as string[];
        const vehiculoIds = [...new Set(data.map((p: any) => String(p.vehiculo_id)).filter(Boolean))] as string[];
        const clientesObj: Record<string, any> = {}
        const vehiculosObj: Record<string, any> = {}
        await Promise.all([
          ...clienteIds.map(async (id) => {
            try {
              const response = await apiClientes.get(id)
              clientesObj[id] = response.cliente || response // Manejar ambos formatos
            } catch {}
          }),
          ...vehiculoIds.map(async (id) => {
            try {
              const response = await apiVehiculos.get(id)
              vehiculosObj[id] = response.vehiculo || response // Manejar ambos formatos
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
    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-white border border-neutral-200 rounded-lg p-6 animate-pulse">
            <div className="flex items-center justify-between">
              <div className="space-y-2 flex-1">
                <div className="h-4 bg-neutral-200 rounded w-1/4"></div>
                <div className="h-3 bg-neutral-100 rounded w-1/3"></div>
              </div>
              <div className="h-8 bg-neutral-200 rounded w-24"></div>
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (proformas.length === 0) {
    return (
      <div className="bg-white border border-neutral-200 rounded-lg p-12 text-center">
        <FileText className="h-12 w-12 text-neutral-300 mx-auto mb-4" />
        <p className="text-sm text-neutral-500">No hay proformas recientes</p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {proformas.map((proforma) => {
        const cliente = clientes[proforma.cliente_id]?.nombre || "-"
        const vehiculo = vehiculos[proforma.vehiculo_id]?.marca 
          ? `${vehiculos[proforma.vehiculo_id]?.marca} ${vehiculos[proforma.vehiculo_id]?.modelo}` 
          : "-"
        
        return (
          <Link key={proforma.id} href={`/proformas/${proforma.id}`}>
            <div className="group bg-white border border-neutral-200 rounded-lg p-6 hover:border-neutral-300 hover:shadow-sm transition-all cursor-pointer">
              <div className="flex items-center justify-between gap-6 mb-3">
                <span className="text-sm font-medium text-neutral-900">
                  {proforma.numero}
                </span>
                <Badge className={getStatusColor(proforma.estado)} variant="outline">
                  {proforma.estado.charAt(0).toUpperCase() + proforma.estado.slice(1)}
                </Badge>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-xs text-neutral-500 mb-1">Cliente</p>
                  <p className="text-neutral-900 truncate">{cliente}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 mb-1">Vehículo</p>
                  <p className="text-neutral-900 truncate">{vehiculo}</p>
                </div>
                <div>
                  <p className="text-xs text-neutral-500 mb-1">Fecha</p>
                  <p className="text-neutral-900">{new Date(proforma.fecha).toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-neutral-500 mb-1">Total</p>
                  <p className="text-lg font-medium text-neutral-900">
                    ${Number(proforma.total).toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          </Link>
        )
      })}
    </div>
  )
}
