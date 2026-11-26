"use client"

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { Loader2 } from 'lucide-react'

interface AuthGuardProps {
  children: React.ReactNode
  requiredRole?: 'admin' | 'vendedor' | 'consulta'
  fallbackPath?: string
}

export function AuthGuard({ 
  children, 
  requiredRole, 
  fallbackPath = '/login' 
}: AuthGuardProps) {
  const { isAuthenticated, loading, user } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!loading) {
      if (!isAuthenticated) {
        router.push(fallbackPath)
        return
      }

      // Verificar rol si es requerido
      if (requiredRole && user?.rol !== requiredRole) {
        // Si no tiene el rol requerido, redirigir a página de acceso denegado o inicio
        router.push('/')
        return
      }
    }
  }, [isAuthenticated, loading, user, requiredRole, router, fallbackPath])

  // Mostrar loading mientras se verifica la autenticación
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-100">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
          <p className="text-slate-600">Verificando autenticación...</p>
        </div>
      </div>
    )
  }

  // Si no está autenticado o no tiene el rol requerido, no mostrar el contenido
  if (!isAuthenticated || (requiredRole && user?.rol !== requiredRole)) {
    return null
  }

  return <>{children}</>
}

// Hook para verificar permisos
export function usePermissions() {
  const { user } = useAuth()

  const hasRole = (role: 'admin' | 'vendedor' | 'consulta') => {
    return user?.rol === role
  }

  const canAccessAdmin = () => {
    return user?.rol === 'admin'
  }

  const canCreateProformas = () => {
    return user?.rol === 'admin' || user?.rol === 'vendedor'
  }

  const canEditProformas = () => {
    return user?.rol === 'admin' || user?.rol === 'vendedor'
  }

  const canViewReports = () => {
    return user?.rol === 'admin'
  }

  const canManageUsers = () => {
    return user?.rol === 'admin'
  }

  const canManageProducts = () => {
    return user?.rol === 'admin' || user?.rol === 'vendedor'
  }

  return {
    user,
    hasRole,
    canAccessAdmin,
    canCreateProformas,
    canEditProformas,
    canViewReports,
    canManageUsers,
    canManageProducts
  }
}