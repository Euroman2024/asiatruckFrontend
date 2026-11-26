"use client"

import { useAuth } from '@/lib/auth-context'
import { usePathname } from 'next/navigation'
import { Loader2, FileText, ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

interface ProtectedWrapperProps {
  children: React.ReactNode
}

// Rutas públicas que no requieren autenticación
const PUBLIC_ROUTES = ['/login', '/register', '/forgot-password']

export function ProtectedWrapper({ children }: ProtectedWrapperProps) {
  const { isAuthenticated, loading, user } = useAuth()
  const pathname = usePathname()

  // Si está cargando, mostrar spinner minimalista
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center space-y-4">
          <Loader2 className="h-8 w-8 animate-spin text-neutral-900" />
          <p className="text-neutral-500 text-sm">Cargando...</p>
        </div>
      </div>
    )
  }

  // Si la ruta es pública, mostrar el contenido sin restricciones
  if (PUBLIC_ROUTES.includes(pathname)) {
    return <>{children}</>
  }

  // Si no está autenticado y no es ruta pública, mostrar página de acceso restringido
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-8">
        <div className="max-w-md w-full text-center space-y-8">
          {/* Logo */}
          <div>
            <div className="w-20 h-20 mx-auto bg-neutral-900 rounded-2xl flex items-center justify-center mb-6">
              <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h1 className="text-2xl font-light text-neutral-900 mb-2">
              Acceso Restringido
            </h1>
            <p className="text-neutral-500 text-sm">
              Inicia sesión para continuar
            </p>
          </div>

          {/* Login Button */}
          <Link href="/login" className="block">
            <Button 
              size="lg" 
              className="w-full h-12 bg-neutral-900 hover:bg-neutral-800 text-white rounded-lg font-medium transition-colors inline-flex items-center justify-center gap-2"
            >
              Iniciar Sesión
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>

          {/* Footer Info */}
          <div className="pt-8 border-t border-neutral-100">
            <p className="text-neutral-400 text-xs">
              Sistema de Gestión de Proformas
            </p>
          </div>
        </div>
      </div>
    )
  }

  // Si está autenticado, mostrar el contenido normal
  return <>{children}</>
}