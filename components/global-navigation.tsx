"use client"

import { useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  FileText,
  Users,
  Package,
  Truck,
  BarChart3,
  Building2,
  Menu,
  Home,
  Plus,
  Search,
  Settings,
  Bell,
  CheckCircle,
  XCircle,
  Wrench,
  LogIn,
  LogOut,
  User,
  Shield,
  Warehouse
} from "lucide-react"
import { cn } from "@/lib/utils"
import { useAuth } from "@/lib/auth-context"
import { puede, NOMBRE_ROL } from "@/lib/permisos"
import { BotonMensajes } from "@/components/mensajes-chat"

const navigationItems = [
  {
    title: "Inicio",
    href: "/",
    icon: Home
  },
  {
    title: "Proformas",
    href: "/proformas",
    icon: FileText
  },
  {
    title: "OT",
    href: "/ordenes-trabajo",
    icon: Wrench
  },
  {
    title: "Clientes",
    href: "/clientes",
    icon: Users
  },
  {
    title: "Repuestos",
    href: "/repuestos",
    icon: Package
  },
  {
    title: "Inventario",
    href: "/inventario",
    icon: Warehouse
  },
  {
    title: "Vehículos",
    href: "/vehiculos",
    icon: Truck
  },
  {
    title: "Reportes",
    href: "/reportes",
    icon: BarChart3
  },
  {
    title: "Entidades",
    href: "/entidades",
    icon: Building2,
    description: "Configuración de empresa"
  },
  {
    title: "Usuarios",
    href: "/usuarios",
    icon: Shield
  }
]

export function GlobalNavigation() {
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()
  const { isAuthenticated, user, logout } = useAuth()

  // No mostrar navegación en páginas de autenticación
  if (pathname === '/login' || pathname === '/register' || pathname === '/forgot-password') {
    return null
  }

  const isActiveRoute = (href: string) => {
    if (href === "/") {
      return pathname === "/"
    }
    return pathname.startsWith(href)
  }

  const handleLogout = () => {
    logout()
    setIsOpen(false)
  }

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'superadmin':
        return <Shield className="h-4 w-4 text-purple-600" />
      case 'admin':
        return <Shield className="h-4 w-4 text-red-500" />
      case 'vendedor':
        return <User className="h-4 w-4 text-blue-500" />
      case 'consulta':
        return <Search className="h-4 w-4 text-green-500" />
      default:
        return <User className="h-4 w-4" />
    }
  }

  // Filtrar elementos de navegación según el rol del usuario
  const getFilteredNavigationItems = () => {
    if (!isAuthenticated || !user) return []
    
    return navigationItems.filter(item => {
      // Definir qué roles pueden ver cada sección (ver lib/permisos.ts)
      switch (item.href) {
        case '/reportes':
          return puede(user, 'reportes.ver')
        case '/entidades':
          return puede(user, 'entidades.editar')
        case '/inventario':
          return puede(user, 'inventario.ver')
        case '/usuarios':
          return puede(user, 'usuarios.administrar')
        case '/repuestos':
          return ['superadmin', 'admin', 'vendedor'].includes(user.rol)
        case '/clientes':
          return ['superadmin', 'admin', 'vendedor'].includes(user.rol)
        case '/vehiculos':
          return ['superadmin', 'admin', 'vendedor'].includes(user.rol)
        case '/proformas':
          return true // Todos pueden ver proformas
        case '/ordenes-trabajo':
          return true // Todos pueden ver OT
        case '/':
          return true // Todos pueden ver inicio
        default:
          return true
      }
    })
  }

  const filteredNavigationItems = getFilteredNavigationItems()

  // Si no está autenticado, no mostrar navegación completa
  if (!isAuthenticated) {
    return (
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center space-x-2">
            <div className="p-2 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg">
              <FileText className="h-6 w-6 text-white" />
            </div>
            <span className="hidden font-bold sm:inline-block text-xl">
              Sistema de Proformas
            </span>
          </Link>
          
          <Link href="/login">
            <Button variant="default" size="sm" className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white font-medium shadow-md hover:shadow-lg transition-all duration-300">
              <LogIn className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Iniciar Sesión</span>
            </Button>
          </Link>
        </div>
      </header>
    )
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        {/* Logo */}
        <Link href="/" className="flex shrink-0 items-center space-x-2">
          <div className="p-2 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg">
            <FileText className="h-6 w-6 text-white" />
          </div>
          {/* Con tantos módulos en el menú, el título solo cabe en pantallas muy anchas */}
          <span className="hidden whitespace-nowrap font-bold text-xl 2xl:inline-block">
            Sistema de Proformas
          </span>
          {/* Empresa de la sesión: cada una trabaja con su propia base de datos */}
          {user?.empresa_nombre ? (
            <span className="whitespace-nowrap rounded-full bg-neutral-900 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
              {user.empresa_nombre}
            </span>
          ) : null}
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-1">
          {filteredNavigationItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              title={item.title}
              className={cn(
                "inline-flex items-center whitespace-nowrap px-2 py-2 text-sm font-medium rounded-lg transition-colors hover:bg-accent hover:text-accent-foreground xl:px-3",
                isActiveRoute(item.href) && "bg-accent text-accent-foreground"
              )}
            >
              <item.icon className="h-4 w-4 xl:mr-2" />
              {/* En pantallas medianas solo el ícono (el nombre aparece al pasar el mouse) */}
              <span className="hidden xl:inline">{item.title}</span>
            </Link>
          ))}
        </nav>

        {/* Right side buttons */}
        <div className="flex shrink-0 items-center space-x-2">
          <Button variant="ghost" size="sm" className="hidden 2xl:inline-flex">
            <Bell className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="hidden 2xl:inline-flex">
            <Settings className="h-4 w-4" />
          </Button>
          {/* Chat interno: solo se muestra si la empresa tiene el módulo 'mensajes' */}
          <BotonMensajes />

          {/* User Menu or Login Button */}
          {isAuthenticated && user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="flex items-center space-x-2">
                  {getRoleIcon(user.rol)}
                  <span className="hidden sm:inline font-medium">{user.nombre}</span>
                  <span className="sm:hidden text-xs">{user.rol}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium">{user.nombre}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                    <p className="text-xs text-muted-foreground capitalize">Rol: {NOMBRE_ROL[user.rol] ?? user.rol}</p>
                    <p className="text-xs text-muted-foreground">Empresa: {user.empresa_nombre}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem>
                  <User className="mr-2 h-4 w-4" />
                  <span>Perfil</span>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Configuración</span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-red-600">
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Cerrar sesión</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <Link href="/login">
              <Button variant="default" size="sm" className="bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white font-medium shadow-md hover:shadow-lg transition-all duration-300">
                <LogIn className="h-4 w-4 mr-2" />
                <span className="hidden sm:inline">Iniciar Sesión</span>
                <span className="sm:hidden">Login</span>
              </Button>
            </Link>
          )}
          
          {/* Mobile menu */}
          <Sheet open={isOpen} onOpenChange={setIsOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="sm" className="md:hidden">
                <Menu className="h-5 w-5" />
                <span className="sr-only">Abrir menú</span>
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[300px] sm:w-[400px]">
              <nav className="flex flex-col space-y-4">
                <Link
                  href="/"
                  className="flex items-center space-x-2 text-lg font-semibold"
                  onClick={() => setIsOpen(false)}
                >
                  <div className="p-2 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg">
                    <FileText className="h-5 w-5 text-white" />
                  </div>
                  <span>Sistema de Proformas</span>
                </Link>
                
                <div className="my-4 h-[1px] bg-border" />
                
                {filteredNavigationItems.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex items-center space-x-2 text-sm font-medium rounded-md px-3 py-2 transition-colors hover:bg-accent",
                      isActiveRoute(item.href) && "bg-accent text-accent-foreground"
                    )}
                    onClick={() => setIsOpen(false)}
                  >
                    <item.icon className="h-4 w-4" />
                    <span>{item.title}</span>
                  </Link>
                ))}
                
                {/* User menu or login button for mobile */}
                <div className="pt-4 mt-4 border-t border-border">
                  {isAuthenticated && user ? (
                    <div className="space-y-2">
                      <div className="flex items-center space-x-3 p-3 bg-slate-50 rounded-lg">
                        {getRoleIcon(user.rol)}
                        <div className="flex-1">
                          <p className="text-sm font-medium">{user.nombre}</p>
                          <p className="text-xs text-muted-foreground">{user.email}</p>
                          <p className="text-xs text-muted-foreground capitalize">Rol: {NOMBRE_ROL[user.rol] ?? user.rol}</p>
                          <p className="text-xs text-muted-foreground">Empresa: {user.empresa_nombre}</p>
                        </div>
                      </div>
                      <Button
                        onClick={handleLogout}
                        variant="outline"
                        className="w-full text-red-600 border-red-200 hover:bg-red-50"
                      >
                        <LogOut className="h-4 w-4 mr-2" />
                        Cerrar sesión
                      </Button>
                    </div>
                  ) : (
                    <Link href="/login" onClick={() => setIsOpen(false)}>
                      <Button className="w-full bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white font-medium shadow-md hover:shadow-lg transition-all duration-300">
                        <LogIn className="h-4 w-4 mr-2" />
                        Iniciar Sesión
                      </Button>
                    </Link>
                  )}
                </div>
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}