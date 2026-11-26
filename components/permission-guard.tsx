"use client"

import { useAuth } from '@/lib/auth-context'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Shield, ArrowLeft, AlertTriangle } from 'lucide-react'
import Link from 'next/link'

interface PermissionGuardProps {
  children: React.ReactNode
  requiredRole?: 'admin' | 'vendedor' | 'consulta'
  requiredPermission?: 'create' | 'edit' | 'delete' | 'view'
  fallbackPath?: string
  showMessage?: boolean
}

export function PermissionGuard({ 
  children, 
  requiredRole = 'admin',
  requiredPermission = 'edit',
  fallbackPath = '/repuestos',
  showMessage = true
}: PermissionGuardProps) {
  const { user, isAuthenticated, loading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading && isAuthenticated) {
      // Verificar si tiene el rol requerido
      if (requiredRole && user?.rol !== requiredRole) {
        if (!showMessage) {
          router.push(fallbackPath)
        }
      }
    }
  }, [user, isAuthenticated, loading, requiredRole, router, fallbackPath, showMessage])

  // Si está cargando, mostrar loading
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p>Verificando permisos...</p>
        </div>
      </div>
    )
  }

  // Si no está autenticado, redirigir al login
  if (!isAuthenticated) {
    router.push('/login')
    return null
  }

  // Si no tiene permisos y debe mostrar mensaje
  if (user?.rol !== requiredRole && showMessage) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 flex items-center justify-center p-4">
        <Card className="w-full max-w-md shadow-xl border-0 bg-white/90 backdrop-blur-sm">
          <CardHeader className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="p-4 bg-gradient-to-r from-orange-500 to-red-500 rounded-xl shadow-lg">
                <AlertTriangle className="h-10 w-10 text-white" />
              </div>
            </div>
            
            <div className="space-y-2">
              <CardTitle className="text-2xl font-bold text-slate-900">
                Permisos Insuficientes
              </CardTitle>
              <CardDescription className="text-slate-600">
                No tienes los permisos necesarios para acceder a esta función
              </CardDescription>
            </div>
          </CardHeader>

          <CardContent className="space-y-6">
            <div className="text-center space-y-4">
              <div className="p-4 bg-red-50 rounded-lg border border-red-200">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Shield className="h-5 w-5 text-red-600" />
                  <p className="text-sm font-medium text-red-800">
                    Se requiere rol: {requiredRole === 'admin' ? 'Administrador' : requiredRole}
                  </p>
                </div>
                <p className="text-xs text-red-600">
                  Tu rol actual: {user?.rol === 'admin' ? 'Administrador' : 
                                   user?.rol === 'vendedor' ? 'Vendedor' : 
                                   user?.rol === 'consulta' ? 'Consulta' : 'Desconocido'}
                </p>
              </div>

              <div className="text-sm text-slate-600 bg-slate-50 p-3 rounded-lg">
                <p className="font-medium mb-1">¿Necesitas acceso?</p>
                <p className="text-xs">
                  Contacta al administrador del sistema para solicitar los permisos necesarios.
                </p>
              </div>

              <div className="space-y-3">
                <Link href={fallbackPath}>
                  <Button className="w-full">
                    <ArrowLeft className="mr-2 h-4 w-4" />
                    Volver a {fallbackPath === '/repuestos' ? 'Inventario' : 'Inicio'}
                  </Button>
                </Link>

                <Link href="/">
                  <Button variant="outline" className="w-full">
                    Ir al Dashboard Principal
                  </Button>
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Si no tiene permisos y no debe mostrar mensaje, redirigir
  if (user?.rol !== requiredRole && !showMessage) {
    return null
  }

  // Si tiene permisos, mostrar el contenido
  return <>{children}</>
}