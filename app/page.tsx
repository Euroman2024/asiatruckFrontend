"use client"

import React from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { CalendarDays, FileText, Package, Users, TrendingUp, BarChart3, Truck, Building2, Sparkles, ChevronRight, ArrowUpRight, Activity, Shield, User, Search } from "lucide-react"
import Link from "next/link"
import { DashboardStats } from "@/components/dashboard-stats"
import { DashboardStatsVisual } from "@/components/dashboard-stats-visual"
import { RecentProformas } from "@/components/recent-proformas"
import { useEffect, useState } from "react"
import { apiProformas, apiClientes, apiRepuestos } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { trabajaDocumentos } from "@/lib/permisos"

export default function Home() {
  const { user, isAuthenticated } = useAuth()
  const [stats, setStats] = useState({
    totalProformas: 0,
    proformasPendientes: 0,
    clientes: 0,
    repuestos: 0,
    repuestosBajoStock: 0,
  })
  const [loading, setLoading] = useState(true)

  const getRoleInfo = () => {
    if (!user) return { icon: User, label: 'Usuario', color: 'text-neutral-500', bgColor: 'bg-neutral-100' }
    
    switch (user.rol) {
      case 'superadmin':
        return {
          icon: Shield,
          label: 'Superadministrador',
          color: 'text-neutral-900',
          bgColor: 'bg-neutral-100',
          description: 'Acceso total'
        }
      case 'admin':
        return { 
          icon: Shield, 
          label: 'Administrador', 
          color: 'text-neutral-900', 
          bgColor: 'bg-neutral-100',
          description: 'Acceso completo'
        }
      case 'vendedor':
        return { 
          icon: User, 
          label: 'Vendedor', 
          color: 'text-neutral-900', 
          bgColor: 'bg-neutral-100',
          description: 'Gestión de proformas'
        }
      case 'consulta':
        return { 
          icon: Search, 
          label: 'Consulta', 
          color: 'text-neutral-900', 
          bgColor: 'bg-neutral-100',
          description: 'Solo lectura'
        }
      default:
        return { 
          icon: User, 
          label: 'Usuario', 
          color: 'text-neutral-500', 
          bgColor: 'bg-neutral-100',
          description: 'Usuario del sistema'
        }
    }
  }

  useEffect(() => {
    const fetchStats = async () => {
      setLoading(true)
      try {
        const [proformas, clientes, repuestos] = await Promise.all([
          apiProformas.list(),
          apiClientes.list(),
          apiRepuestos.list(),
        ])
        setStats({
          totalProformas: Array.isArray(proformas) ? proformas.length : 0,
          proformasPendientes: Array.isArray(proformas) ? proformas.filter((p: any) => p.estado === "pendiente").length : 0,
          clientes: Array.isArray(clientes) ? clientes.length : 0,
          repuestos: Array.isArray(repuestos) ? repuestos.length : 0,
          repuestosBajoStock: Array.isArray(repuestos) ? repuestos.filter((r: any) => Number(r.stock) <= Number(r.stockMinimo)).length : 0,
        })
      } catch {
        setStats({ totalProformas: 0, proformasPendientes: 0, clientes: 0, repuestos: 0, repuestosBajoStock: 0 })
      } finally {
        setLoading(false)
      }
    }
    fetchStats()
  }, [])

  const navigationCards = [
    {
      title: "Gestión de Proformas",
      description: "Crea, edita y gestiona todas tus proformas de manera eficiente",
      icon: FileText,
      href: "/proformas",
      gradient: "from-blue-500 to-cyan-500",
      bgColor: "bg-gradient-to-br from-blue-50 to-cyan-50",
      iconColor: "text-blue-600",
      stats: `${stats.totalProformas} registradas`
    },
    {
      title: "Base de Clientes",
      description: "Administra la información completa de tus clientes",
      icon: Users,
      href: "/clientes",
      gradient: "from-emerald-500 to-teal-500",
      bgColor: "bg-gradient-to-br from-emerald-50 to-teal-50",
      iconColor: "text-emerald-600",
      stats: `${stats.clientes} clientes`
    },
    {
      title: "Inventario de Repuestos",
      description: "Controla tu stock y gestiona el inventario de repuestos",
      icon: Package,
      href: "/repuestos",
      gradient: "from-orange-500 to-red-500",
      bgColor: "bg-gradient-to-br from-orange-50 to-red-50",
      iconColor: "text-orange-600",
      stats: `${stats.repuestos} productos`
    },
    {
      title: "Gestión de Vehículos",
      description: "Administra la información de vehículos y especificaciones",
      icon: Truck,
      href: "/vehiculos",
      gradient: "from-purple-500 to-pink-500",
      bgColor: "bg-gradient-to-br from-purple-50 to-pink-50",
      iconColor: "text-purple-600",
      stats: "Catálogo completo"
    },
    {
      title: "Reportes y Analytics",
      description: "Visualiza estadísticas y genera reportes detallados",
      icon: BarChart3,
      href: "/reportes",
      gradient: "from-indigo-500 to-blue-500",
      bgColor: "bg-gradient-to-br from-indigo-50 to-blue-50",
      iconColor: "text-indigo-600",
      stats: "Datos en tiempo real"
    },
    {
      title: "Gestión de Entidades",
      description: "Configura sucursales y datos empresariales",
      icon: Building2,
      href: "/entidades",
      gradient: "from-slate-500 to-gray-600",
      bgColor: "bg-gradient-to-br from-slate-50 to-gray-50",
      iconColor: "text-slate-600",
      stats: "Configuración"
    }
  ]

  return (
    <div className="min-h-screen bg-white">
      {/* Header Simple */}
      <div className="border-b border-neutral-100">
        <div className="container mx-auto px-6 py-16">
          <div className="max-w-4xl">
            <div className="mb-8">
              <h1 className="text-5xl font-light text-neutral-900 mb-4 tracking-tight">
                Sistema de Proformas
              </h1>
              <p className="text-lg text-neutral-500">
                Gestión empresarial{user?.empresa_nombre ? ` · ${user.empresa_nombre}` : ""}
              </p>
            </div>
            
            {/* Botones según rol */}
            <div className="flex gap-3">
              {isAuthenticated && user && trabajaDocumentos(user) && (
                <>
                  <Link href="/proformas/nueva">
                    <Button className="bg-neutral-900 hover:bg-neutral-800 text-white rounded-lg h-12 px-8 font-medium transition-colors">
                      Nueva Proforma
                    </Button>
                  </Link>
                  <Link href="/proformas">
                    <Button variant="outline" className="border-neutral-200 hover:bg-neutral-50 text-neutral-900 rounded-lg h-12 px-8 font-medium transition-colors">
                      Ver Listado
                    </Button>
                  </Link>
                </>
              )}
              
              {!isAuthenticated && (
                <Link href="/login">
                  <Button className="bg-neutral-900 hover:bg-neutral-800 text-white rounded-lg h-12 px-8 font-medium transition-colors">
                    Iniciar Sesión
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      {isAuthenticated && (
        <div className="container mx-auto px-6 py-4">
          {/* Recent Proformas */}
          <div className="mb-16">
            <div className="mb-8">
              <h2 className="text-2xl font-light text-neutral-900 mb-1">
                Actividad Reciente
              </h2>
              <p className="text-sm text-neutral-500">
                Últimas proformas generadas
              </p>
            </div>
            <RecentProformas />
          </div>

          {/* Stats Cards */}
          <div className="grid gap-6 md:grid-cols-4">
            <Card className="border-neutral-200 hover:border-neutral-300 transition-colors">
              <CardContent className="p-8">
                <div className="flex items-start justify-between mb-4">
                  <FileText className="h-5 w-5 text-neutral-400" />
                </div>
                <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-3">
                  Total Proformas
                </p>
                <p className="text-4xl font-light text-neutral-900 mb-1">
                  {loading ? "-" : stats.totalProformas}
                </p>
                <p className="text-xs text-neutral-400">
                  Registradas
                </p>
              </CardContent>
            </Card>

            <Card className="border-neutral-200 hover:border-neutral-300 transition-colors">
              <CardContent className="p-8">
                <div className="flex items-start justify-between mb-4">
                  <Activity className="h-5 w-5 text-neutral-400" />
                </div>
                <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-3">
                  Pendientes
                </p>
                <p className="text-4xl font-light text-neutral-900 mb-1">
                  {loading ? "-" : stats.proformasPendientes}
                </p>
                <p className="text-xs text-neutral-400">
                  En proceso
                </p>
              </CardContent>
            </Card>

            <Card className="border-neutral-200 hover:border-neutral-300 transition-colors">
              <CardContent className="p-8">
                <div className="flex items-start justify-between mb-4">
                  <Users className="h-5 w-5 text-neutral-400" />
                </div>
                <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-3">
                  Clientes
                </p>
                <p className="text-4xl font-light text-neutral-900 mb-1">
                  {loading ? "-" : stats.clientes}
                </p>
                <p className="text-xs text-neutral-400">
                  Registrados
                </p>
              </CardContent>
            </Card>

            <Card className="border-neutral-200 hover:border-neutral-300 transition-colors">
              <CardContent className="p-8">
                <div className="flex items-start justify-between mb-4">
                  <Package className="h-5 w-5 text-neutral-400" />
                </div>
                <p className="text-xs font-medium text-neutral-500 uppercase tracking-wider mb-3">
                  Repuestos
                </p>
                <p className="text-4xl font-light text-neutral-900 mb-1">
                  {loading ? "-" : stats.repuestos}
                </p>
                {stats.repuestosBajoStock > 0 ? (
                  <p className="text-xs text-red-600 font-medium">
                    {stats.repuestosBajoStock} stock bajo
                  </p>
                ) : (
                  <p className="text-xs text-neutral-400">
                    En inventario
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}