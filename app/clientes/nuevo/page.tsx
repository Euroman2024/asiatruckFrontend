"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent } from "@/components/ui/card"
import { ArrowLeft, Save, Users, CheckCircle2, AlertCircle } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { apiClientes } from "@/lib/api"
import { useToast } from "@/components/ui/use-toast"

interface ClienteData {
  nombre: string
  ruc: string
  direccion: string
  telefono: string
  email: string
  estado: string
  notas: string
}

export default function NuevoClientePage() {
  const router = useRouter()
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [showErrorModal, setShowErrorModal] = useState(false)
  const [errorList, setErrorList] = useState<string[]>([])
  const [showSuccessModal, setShowSuccessModal] = useState(false)

  const [formData, setFormData] = useState<ClienteData>({
    nombre: "",
    ruc: "",
    direccion: "",
    telefono: "",
    email: "",
    estado: "activo",
    notas: "",
  })
  const validarFormulario = () => {
    const nuevosErrores: Record<string, string> = {}

    if (!formData.nombre.trim()) {
      nuevosErrores.nombre = "El nombre es requerido"
    }
    if (!formData.ruc.trim()) {
      nuevosErrores.ruc = "El RUC/CI es requerido"
    } else if (formData.ruc.length < 10) {
      nuevosErrores.ruc = "El RUC/CI debe tener al menos 10 dígitos"
    }
    if (!formData.telefono.trim()) {
      nuevosErrores.telefono = "El teléfono es requerido"
    }
    if (!formData.email.trim()) {
      nuevosErrores.email = "El email es requerido"
    } else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      nuevosErrores.email = "El email no es válido"
    }
    if (!formData.direccion.trim()) {
      nuevosErrores.direccion = "La dirección es requerida"
    }    setErrors(nuevosErrores)
    
    // Si hay errores, mostrar modal
    if (Object.keys(nuevosErrores).length > 0) {
      const listaErrores = Object.values(nuevosErrores)
      setErrorList(listaErrores)
      setShowErrorModal(true)
      return false
    }
    
    return true
  }

  const guardarCliente = async () => {
    if (!validarFormulario()) {
      return
    }
    setLoading(true)
    try {
      await apiClientes.create(formData)
      setShowSuccessModal(true)
      setTimeout(() => {
        router.push("/clientes")
      }, 1500)
    } catch (error) {
      console.error("Error al guardar el cliente:", error)
      toast({
        title: "Error",
        description: "No se pudo guardar el cliente. Intente nuevamente.",
        variant: "destructive"
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-[#e8f1fa] py-6">
      <div className="container py-6 max-w-4xl mx-auto">
        {/* Header con botón volver y título */}
        <div className="mb-6 bg-white/80 backdrop-blur-sm rounded-2xl border-2 border-slate-200 p-6 shadow-sm">
          <div className="flex items-center gap-4">
            <Link href="/clientes">
              <Button 
                variant="ghost" 
                className="h-11 w-11 rounded-xl hover:bg-slate-100"
              >
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>
            <div className="flex items-center gap-3">
              <span className="text-4xl">👤</span>
              <div>
                <h1 className="text-2xl font-bold text-slate-800">Nuevo Cliente</h1>
                <p className="text-sm text-slate-600">Complete los datos para agregar un nuevo cliente al sistema</p>
              </div>
            </div>
          </div>
        </div>

        {/* Card Principal */}
        <Card className="border-2 border-slate-200 shadow-lg bg-white/90 backdrop-blur-sm">
          <CardContent className="p-8 space-y-8">
            {/* Información Básica */}
            <div>
              <div className="flex items-center gap-3 mb-6 pb-3 border-b-2 border-slate-100">
                <span className="text-2xl">📋</span>
                <h2 className="text-lg font-bold text-slate-800">Información Básica</h2>
              </div>
              
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="nombre" className="text-sm font-semibold text-slate-700">
                    Nombre completo *
                  </Label>
                  <Input
                    id="nombre"
                    placeholder="Juan Pérez García"
                    value={formData.nombre}
                    onChange={(e) => setFormData((prev) => ({ ...prev, nombre: e.target.value }))}
                    className={`h-11 text-sm border-2 ${errors.nombre ? "border-red-300 bg-red-50" : "border-slate-200 bg-slate-50"} focus:border-blue-400 focus:ring-blue-400 focus:bg-white`}
                  />
                  {errors.nombre && (
                    <p className="text-xs text-red-600 font-medium flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {errors.nombre}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="ruc" className="text-sm font-semibold text-slate-700">
                    RUC/Cédula *
                  </Label>
                  <Input
                    id="ruc"
                    placeholder="1234567890001"
                    value={formData.ruc}
                    onChange={(e) => setFormData((prev) => ({ ...prev, ruc: e.target.value }))}
                    className={`h-11 text-sm border-2 ${errors.ruc ? "border-red-300 bg-red-50" : "border-slate-200 bg-slate-50"} focus:border-blue-400 focus:ring-blue-400 focus:bg-white`}
                    maxLength={13}
                  />
                  {errors.ruc && (
                    <p className="text-xs text-red-600 font-medium flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {errors.ruc}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Información de Contacto */}
            <div>
              <div className="flex items-center gap-3 mb-6 pb-3 border-b-2 border-slate-100">
                <span className="text-2xl">📞</span>
                <h2 className="text-lg font-bold text-slate-800">Información de Contacto</h2>
              </div>
              
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="telefono" className="text-sm font-semibold text-slate-700">
                    Teléfono *
                  </Label>
                  <Input
                    id="telefono"
                    placeholder="+593 99 123-4567"
                    value={formData.telefono}
                    onChange={(e) => setFormData((prev) => ({ ...prev, telefono: e.target.value }))}
                    className={`h-11 text-sm border-2 ${errors.telefono ? "border-red-300 bg-red-50" : "border-slate-200 bg-slate-50"} focus:border-blue-400 focus:ring-blue-400 focus:bg-white`}
                  />
                  {errors.telefono && (
                    <p className="text-xs text-red-600 font-medium flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {errors.telefono}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email" className="text-sm font-semibold text-slate-700">
                    Email *
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="cliente@email.com"
                    value={formData.email}
                    onChange={(e) => setFormData((prev) => ({ ...prev, email: e.target.value }))}
                    className={`h-11 text-sm border-2 ${errors.email ? "border-red-300 bg-red-50" : "border-slate-200 bg-slate-50"} focus:border-blue-400 focus:ring-blue-400 focus:bg-white`}
                  />
                  {errors.email && (
                    <p className="text-xs text-red-600 font-medium flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" />
                      {errors.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2 mt-6">
                <Label htmlFor="direccion" className="text-sm font-semibold text-slate-700">
                  Dirección *
                </Label>
                <Input
                  id="direccion"
                  placeholder="Av. Principal 123, Ciudad"
                  value={formData.direccion}
                  onChange={(e) => setFormData((prev) => ({ ...prev, direccion: e.target.value }))}
                  className={`h-11 text-sm border-2 ${errors.direccion ? "border-red-300 bg-red-50" : "border-slate-200 bg-slate-50"} focus:border-blue-400 focus:ring-blue-400 focus:bg-white`}
                />
                {errors.direccion && (
                  <p className="text-xs text-red-600 font-medium flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" />
                    {errors.direccion}
                  </p>
                )}
              </div>
            </div>

            {/* Información Adicional */}
            <div>
              <div className="flex items-center gap-3 mb-6 pb-3 border-b-2 border-slate-100">
                <span className="text-2xl">📝</span>
                <h2 className="text-lg font-bold text-slate-800">Información Adicional</h2>
              </div>
              
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="estado" className="text-sm font-semibold text-slate-700">
                    Estado
                  </Label>
                  <Select
                    value={formData.estado}
                    onValueChange={(value) => setFormData((prev) => ({ ...prev, estado: value }))}
                  >
                    <SelectTrigger className="h-11 text-sm border-2 border-slate-200 bg-slate-50 focus:border-blue-400 focus:ring-blue-400 focus:bg-white">
                      <SelectValue placeholder="Seleccionar estado" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="activo">✅ Activo</SelectItem>
                      <SelectItem value="inactivo">⛔ Inactivo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="notas" className="text-sm font-semibold text-slate-700">
                    Notas adicionales
                  </Label>
                  <Textarea
                    id="notas"
                    placeholder="Información adicional sobre el cliente..."
                    rows={3}
                    value={formData.notas}
                    onChange={(e) => setFormData((prev) => ({ ...prev, notas: e.target.value }))}
                    className="text-sm border-2 border-slate-200 bg-slate-50 focus:border-blue-400 focus:ring-blue-400 focus:bg-white resize-none"
                  />
                </div>
              </div>
            </div>

            {/* Botones de Acción */}
            <div className="flex gap-4 pt-6 border-t-2 border-slate-100">
              <Link href="/clientes" className="flex-1">
                <Button 
                  variant="outline"
                  className="w-full h-12 text-sm font-semibold border-2 border-slate-200 hover:bg-slate-50"
                >
                  Cancelar
                </Button>
              </Link>
              <Button 
                onClick={guardarCliente} 
                disabled={loading}
                className="flex-1 h-12 text-sm font-semibold bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 shadow-md"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Guardando...
                  </>
                ) : (
                  <>
                    <Save className="mr-2 h-4 w-4" />
                    Guardar Cliente
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Modal de Error */}
      {showErrorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 animate-in fade-in zoom-in duration-200 border-2 border-slate-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="h-12 w-12 rounded-full bg-red-50 flex items-center justify-center border-2 border-red-200">
                <AlertCircle className="h-6 w-6 text-red-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-800">Errores de Validación</h3>
                <p className="text-sm text-slate-600">Por favor corrija los siguientes errores:</p>
              </div>
            </div>
            <div className="space-y-2 mb-6 max-h-60 overflow-y-auto">
              {errorList.map((error, index) => (
                <div key={index} className="flex items-start gap-2 text-sm text-slate-700 bg-red-50 p-3 rounded-lg border border-red-100">
                  <span className="text-red-500 font-bold mt-0.5">•</span>
                  <span>{error}</span>
                </div>
              ))}
            </div>
            <Button 
              onClick={() => setShowErrorModal(false)}
              className="w-full h-11 bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-800 hover:to-slate-900"
            >
              Entendido
            </Button>
          </div>
        </div>
      )}

      {/* Modal de Éxito */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-8 animate-in fade-in zoom-in duration-200 border-2 border-slate-200">
            <div className="text-center">
              <div className="mx-auto h-16 w-16 rounded-full bg-green-50 flex items-center justify-center mb-4 border-2 border-green-200">
                <CheckCircle2 className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="text-2xl font-bold text-slate-800 mb-2">¡Cliente Guardado!</h3>
              <p className="text-slate-600">El cliente ha sido registrado exitosamente.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
