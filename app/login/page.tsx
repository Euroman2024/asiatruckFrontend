"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Eye, EyeOff, Loader2, ArrowLeft } from "lucide-react"
import { useAuth, type Empresa } from "@/lib/auth-context"

// Cada empresa trabaja con su propia base de datos y sus propios usuarios.
// Euroman mantiene su forma de siempre: se escribe solo el usuario y se completa con @euroman.com
const TODAS_LAS_EMPRESAS: { id: Empresa; nombre: string; dominio: string | null }[] = [
  { id: "euroman", nombre: "Euroman", dominio: "euroman.com" },
  { id: "asiatruk", nombre: "Asiatruk", dominio: null },
]
// Empresas de ESTA instalación (en .env: NEXT_PUBLIC_EMPRESAS=asiatruk). Sin definir: todas.
// Con una sola, no se muestra el selector. El backend igual rechaza las deshabilitadas (empresas.php).
const HABILITADAS = (process.env.NEXT_PUBLIC_EMPRESAS ?? "").split(",").map((e) => e.trim()).filter(Boolean)
const EMPRESAS = HABILITADAS.length
  ? TODAS_LAS_EMPRESAS.filter((e) => HABILITADAS.includes(e.id))
  : TODAS_LAS_EMPRESAS
const CLAVE_ULTIMA_EMPRESA = "ultima_empresa"

export default function LoginPage() {
  const [empresa, setEmpresa] = useState<Empresa>(EMPRESAS[0].id)
  const [showPassword, setShowPassword] = useState(false)
  const [formData, setFormData] = useState({
    email: "",
    password: "",
    rememberMe: false
  })
  const [error, setError] = useState("")
  
  const { login, loading, isAuthenticated } = useAuth()
  const router = useRouter()

  // Redirigir si ya está autenticado
  useEffect(() => {
    if (isAuthenticated) {
      router.push('/')
    }
  }, [isAuthenticated, router])

  // Recordar la última empresa elegida en este equipo
  useEffect(() => {
    const ultima = localStorage.getItem(CLAVE_ULTIMA_EMPRESA)
    if (EMPRESAS.some((e) => e.id === ultima)) setEmpresa(ultima as Empresa)
  }, [])

  const empresaElegida = EMPRESAS.find((e) => e.id === empresa)!

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    try {
      // Euroman: se completa el usuario con su dominio. Asiatruk: se usa el correo completo
      const fullEmail = empresaElegida.dominio
        ? `${formData.email}@${empresaElegida.dominio}`
        : formData.email.trim()
      const result = await login(fullEmail, formData.password, empresa)

      if (result.success) {
        localStorage.setItem(CLAVE_ULTIMA_EMPRESA, empresa)
        // Login exitoso - redirigir al dashboard
        router.push('/')
      } else {
        setError(result.message)
      }
    } catch (err) {
      setError("Error de conexión. Intenta nuevamente.")
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
  }

  return (
    <div className="min-h-screen bg-white flex">
      {/* Left Side - Login Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          {/* Back Button */}
          <Link 
            href="/" 
            className="inline-flex items-center gap-2 text-sm text-neutral-400 hover:text-neutral-900 mb-12 transition-colors group"
          >
            <ArrowLeft className="h-4 w-4 group-hover:-translate-x-0.5 transition-transform" />
            Volver
          </Link>

          {/* Header */}
          <div className="mb-10">
            <h1 className="text-3xl font-light text-neutral-900 mb-2">
              Bienvenido
            </h1>
            <p className="text-neutral-500 text-sm">
              Ingresa tus credenciales para continuar
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive" className="border-red-200 bg-red-50">
                <AlertDescription className="text-sm">{error}</AlertDescription>
              </Alert>
            )}

            {/* Empresa (solo si esta instalación atiende a más de una) */}
            {EMPRESAS.length > 1 && (
            <div className="space-y-2">
              <span className="text-xs font-medium text-neutral-700 uppercase tracking-wider">
                Empresa
              </span>
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-neutral-100 p-1">
                {EMPRESAS.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => {
                      setEmpresa(e.id)
                      setError("")
                    }}
                    aria-pressed={empresa === e.id}
                    className={`h-10 rounded-md text-sm font-medium transition-colors ${
                      empresa === e.id
                        ? "bg-white text-neutral-900 shadow-sm"
                        : "text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    {e.nombre}
                  </button>
                ))}
              </div>
            </div>
            )}

            {/* Email Field */}
            <div className="space-y-2">
              <label htmlFor="email" className="text-xs font-medium text-neutral-700 uppercase tracking-wider">
                {empresaElegida.dominio ? "Usuario" : "Correo electrónico"}
              </label>
              <div className="flex items-stretch border border-neutral-200 rounded-lg overflow-hidden focus-within:border-neutral-900 transition-colors">
                <Input
                  id="email"
                  name="email"
                  type={empresaElegida.dominio ? "text" : "email"}
                  placeholder={empresaElegida.dominio ? "usuario" : "correo@ejemplo.com"}
                  value={formData.email}
                  onChange={handleInputChange}
                  className="flex-1 border-0 h-12 px-4 focus-visible:ring-0 focus-visible:ring-offset-0 text-neutral-900 placeholder:text-neutral-400"
                  required
                />
                {empresaElegida.dominio ? (
                  <div className="px-4 bg-neutral-50 flex items-center text-sm text-neutral-500 border-l border-neutral-200">
                    @{empresaElegida.dominio}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <label htmlFor="password" className="text-xs font-medium text-neutral-700 uppercase tracking-wider">
                Contraseña
              </label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={handleInputChange}
                  className="h-12 px-4 pr-12 border-neutral-200 rounded-lg focus-visible:border-neutral-900 focus-visible:ring-0 text-neutral-900 placeholder:text-neutral-400"
                  required
                />
                <button
                  type="button"
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 transition-colors"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {/* Remember & Forgot */}
            <div className="flex items-center justify-between text-sm pt-2">
              <label className="flex items-center gap-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={formData.rememberMe}
                  onChange={(e) =>
                    setFormData(prev => ({ ...prev, rememberMe: e.target.checked }))
                  }
                  className="w-4 h-4 border-neutral-300 rounded text-neutral-900 focus:ring-neutral-900 focus:ring-offset-0"
                />
                <span className="text-neutral-600 group-hover:text-neutral-900 transition-colors">
                  Recordarme
                </span>
              </label>
              <Link
                href="/forgot-password"
                className="text-neutral-600 hover:text-neutral-900 transition-colors"
              >
                ¿Olvidaste tu contraseña?
              </Link>
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              className="w-full h-12 bg-neutral-900 hover:bg-neutral-800 text-white rounded-lg font-medium transition-colors mt-8"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Iniciando sesión...
                </>
              ) : (
                "Iniciar Sesión"
              )}
            </Button>
          </form>

         
        </div>
      </div>

      {/* Right Side - Brand Section */}
      <div className="hidden lg:flex flex-1 bg-neutral-900 items-center justify-center p-12">
        <div className="max-w-md text-center">
          <div className="mb-8">
            <div className="w-20 h-20 mx-auto bg-white rounded-2xl flex items-center justify-center mb-6">
              <svg className="w-10 h-10 text-neutral-900" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <h2 className="text-3xl font-light text-white mb-4">
              Sistema de Proformas
            </h2>
            <p className="text-neutral-400 leading-relaxed">
              Gestiona tus proformas de manera eficiente y profesional con {empresaElegida.nombre}
            </p>
          </div>
          <div className="pt-8 border-t border-neutral-800">
            <p className="text-neutral-500 text-xs">
              © {new Date().getFullYear()} {empresaElegida.nombre}. Todos los derechos reservados
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}