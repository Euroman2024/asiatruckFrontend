"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ArrowLeft, Save, Package } from "lucide-react"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { apiRepuestos, mensajeDeError } from "@/lib/api"
import { useCatalogosRepuesto, CatalogoSelect, NuevoProveedor, MarcasSelector, NuevaMarca } from "@/components/repuesto-catalogos"
import { FotosRepuesto } from "@/components/fotos-repuesto"
import { useAuth } from "@/lib/auth-context"
import { puede } from "@/lib/permisos"
import { IVA, conIva, dinero } from "@/lib/iva"

interface RepuestoData {
  codigo: string
  descripcion: string
  /** id de la categoría (como texto, para el selector) */
  categoria_id: string
  precio: string
  stock: string
  stockMinimo: string
  /** id del proveedor (como texto, para el selector) */
  proveedor_id: string
  ubicacion: string
  estado: string
  notas: string
  Cod_Clientes: string
}

export default function NuevoRepuestoPage() {
  const router = useRouter()
  const { user } = useAuth()
  const conMarcas = !!user?.modulos?.marcas
  const { categorias, proveedores, marcas, agregarProveedor, agregarMarca, error: errorCatalogos } = useCatalogosRepuesto(conMarcas)
  const [marcaIds, setMarcaIds] = useState<number[]>([])
  // Fotos: se publican en la página web junto con el repuesto
  const conWeb = !!user?.modulos?.pagina_web
  const [fotos, setFotos] = useState<string[]>([])
  // Con kárdex el stock inicial entra como documento "Saldo inicial" (solo superadmin) con su costo
  const conKardex = !!user?.modulos?.ingresos_egresos
  const puedeStockInicial = !conKardex || puede(user, "inventario.ajustar")
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  // Paso 1: confirmar lo que se va a guardar · Paso 2: aviso de guardado con qué hacer después
  const [confirmando, setConfirmando] = useState(false)
  const [guardado, setGuardado] = useState<string | null>(null)
  const formularioVacio: RepuestoData = {
    codigo: "",
    descripcion: "",
    categoria_id: "",
    precio: "",
    stock: puedeStockInicial ? "" : "0",
    stockMinimo: "",
    proveedor_id: "",
    ubicacion: "",
    estado: "activo",
    notas: "",
    Cod_Clientes: "",
  }
  const [formData, setFormData] = useState<RepuestoData>(formularioVacio)

  const nombreCategoria = categorias.find((c) => String(c.id) === formData.categoria_id)?.nombre ?? "—"
  const nombreProveedor = proveedores.find((p) => String(p.id) === formData.proveedor_id)?.nombre ?? "—"
  const nombresMarcas = marcas.filter((m) => marcaIds.includes(m.id)).map((m) => m.nombre)
  const conSaldoInicial = conKardex && Number(formData.stock) > 0

  const validarFormulario = () => {
    const nuevosErrores: Record<string, string> = {}

    if (!formData.codigo.trim()) {
      nuevosErrores.codigo = "El código es requerido"
    }
    if (!formData.descripcion.trim()) {
      nuevosErrores.descripcion = "La descripción es requerida"
    }
    if (!formData.categoria_id) {
      nuevosErrores.categoria_id = "La categoría es requerida"
    }
    if (!formData.precio.trim()) {
      nuevosErrores.precio = "El precio es requerido"
    } else if (isNaN(Number(formData.precio)) || Number(formData.precio) <= 0) {
      nuevosErrores.precio = "El precio debe ser un número válido mayor a 0"
    }
    if (!formData.stock.trim()) {
      nuevosErrores.stock = "El stock es requerido"
    } else if (isNaN(Number(formData.stock)) || Number(formData.stock) < 0) {
      nuevosErrores.stock = "El stock debe ser un número válido mayor o igual a 0"
    }
    if (!formData.stockMinimo.trim()) {
      nuevosErrores.stockMinimo = "El stock mínimo es requerido"
    } else if (isNaN(Number(formData.stockMinimo)) || Number(formData.stockMinimo) < 0) {
      nuevosErrores.stockMinimo = "El stock mínimo debe ser un número válido mayor o igual a 0"
    }
    if (!formData.proveedor_id) {
      nuevosErrores.proveedor_id = "El proveedor es requerido"
    }

    setErrors(nuevosErrores)
    return Object.keys(nuevosErrores).length === 0
  }

  /** Botón Guardar: valida y muestra el resumen para confirmar */
  const pedirConfirmacion = () => {
    setServerError(null)
    if (validarFormulario()) {
      setConfirmando(true)
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }

  const guardarRepuesto = async () => {
    setConfirmando(false)
    setLoading(true)
    setServerError(null)
    try {
      // Mismos nombres de campo que espera api_repuestos.php
      const repuestoData = {
        codigo: formData.codigo,
        descripcion: formData.descripcion,
        categoria_id: Number(formData.categoria_id),
        proveedor_id: Number(formData.proveedor_id),
        precio: Number(formData.precio),
        // Con kárdex el saldo inicial se valora al precio unitario sin IVA (lo hace el backend)
        stock: Number(formData.stock),
        stock_minimo: Number(formData.stockMinimo),
        ubicacion: formData.ubicacion,
        estado: formData.estado,
        notas: formData.notas,
        Cod_Clientes: formData.Cod_Clientes || null,
        ...(conMarcas ? { marca_ids: marcaIds } : {}),
        ...(conWeb ? { imagenes: fotos } : {}),
      }
      await apiRepuestos.create(repuestoData)
      setGuardado(formData.codigo)
    } catch (error: any) {
      window.scrollTo({ top: 0, behavior: "smooth" })
      console.error("Error al guardar el repuesto:", error)
      const msg: string = error?.message ?? ""
      // Detectar error de código duplicado
      if (msg.includes("Duplicate entry") && msg.includes("codigo")) {
        setServerError(`El código "${formData.codigo}" ya existe en el inventario. Use un código diferente.`)
        setErrors((prev) => ({ ...prev, codigo: "Este código ya está registrado" }))
      } else if (msg.includes("Selecciona un")) {
        setServerError("La categoría o el proveedor elegidos ya no existen. Vuelve a seleccionarlos.")
      } else {
        setServerError(mensajeDeError(error, "Error al guardar el repuesto. Intente nuevamente."))
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="container py-10">
      {/* Encabezado con las acciones a la vista */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center">
          <Link href="/repuestos" className="mr-4">
            <Button variant="outline" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="flex items-center gap-2">
            <Package className="h-8 w-8" />
            <div>
              <h1 className="text-3xl font-bold">Nuevo Repuesto</h1>
              <p className="text-muted-foreground">Agregar un nuevo repuesto al inventario</p>
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          <Link href="/repuestos">
            <Button variant="outline" className="min-w-32">Cancelar</Button>
          </Link>
          <Button onClick={pedirConfirmacion} disabled={loading} className="min-w-44">
            {loading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                Guardando...
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" />
                Guardar Repuesto
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Alerta de error del servidor (ej: código duplicado) */}
      {serverError && (
        <Alert className="mb-6 border-red-200 bg-red-50">
          <AlertDescription className="text-red-800 font-medium">
            ❌ {serverError}
          </AlertDescription>
        </Alert>
      )}

      {errorCatalogos && (
        <Alert className="mb-6 border-red-200 bg-red-50">
          <AlertDescription className="text-red-800">{errorCatalogos}</AlertDescription>
        </Alert>
      )}

      {/* Alertas de error de validación */}
      {Object.keys(errors).length > 0 && !serverError && (
        <Alert className="mb-6 border-red-200 bg-red-50">
          <AlertDescription className="text-red-800">
            Por favor, corrija los errores en el formulario antes de continuar.
          </AlertDescription>
        </Alert>
      )}

      {/* Tres columnas en pantallas anchas: datos, clasificación y precios/inventario */}
      <div className="grid items-start gap-6 lg:grid-cols-2 xl:grid-cols-3">
        {/* Información básica */}
        <Card>
          <CardHeader>
            <CardTitle>Información Básica</CardTitle>
            <CardDescription>Datos principales del repuesto</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="codigo">Código *</Label>
              <Input
                id="codigo"
                placeholder="REP001"
                value={formData.codigo}
                onChange={(e) => setFormData((prev) => ({ ...prev, codigo: e.target.value.toUpperCase() }))}
                className={errors.codigo ? "border-red-500" : ""}
              />
              {errors.codigo && <p className="text-sm text-red-500">{errors.codigo}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="descripcion">Descripción *</Label>
              <Textarea
                id="descripcion"
                placeholder="Filtro de aceite Toyota Original"
                rows={3}
                value={formData.descripcion}
                onChange={(e) => setFormData((prev) => ({ ...prev, descripcion: e.target.value }))}
                className={errors.descripcion ? "border-red-500" : ""}
              />
              {errors.descripcion && <p className="text-sm text-red-500">{errors.descripcion}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="Cod_Clientes">Código Cliente (referencia)</Label>
              <Input
                id="Cod_Clientes"
                placeholder="Ej: CLI-0012 (opcional)"
                value={formData.Cod_Clientes}
                onChange={(e) => setFormData((prev) => ({ ...prev, Cod_Clientes: e.target.value }))}
              />
              <p className="text-xs text-muted-foreground">Código de referencia del cliente para este repuesto</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notas">Notas</Label>
              <Textarea
                id="notas"
                placeholder="Información adicional, compatibilidades, observaciones..."
                rows={3}
                value={formData.notas}
                onChange={(e) => setFormData((prev) => ({ ...prev, notas: e.target.value }))}
              />
            </div>
          </CardContent>
        </Card>

        {/* Clasificación: categoría, proveedor y marcas */}
        <Card>
          <CardHeader>
            <CardTitle>Clasificación</CardTitle>
            <CardDescription>Categoría, proveedor{conMarcas ? " y marcas" : ""}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Categoría *</Label>
              <CatalogoSelect
                opciones={categorias}
                value={formData.categoria_id}
                onChange={(id) => setFormData((prev) => ({ ...prev, categoria_id: id }))}
                placeholder="Seleccionar categoría"
                invalido={!!errors.categoria_id}
              />
              {errors.categoria_id && <p className="text-sm text-red-500">{errors.categoria_id}</p>}
            </div>

            <div className="space-y-2">
              <Label>Proveedor *</Label>
              <CatalogoSelect
                opciones={proveedores}
                value={formData.proveedor_id}
                onChange={(id) => setFormData((prev) => ({ ...prev, proveedor_id: id }))}
                placeholder="Seleccionar proveedor"
                invalido={!!errors.proveedor_id}
              />
              {errors.proveedor_id && <p className="text-sm text-red-500">{errors.proveedor_id}</p>}
              {puede(user, "proveedores.crear") && (
                <NuevoProveedor
                  onCreado={(proveedor) => {
                    agregarProveedor(proveedor)
                    setFormData((prev) => ({ ...prev, proveedor_id: String(proveedor.id) }))
                  }}
                />
              )}
            </div>

            {conMarcas && (
              <div className="space-y-2">
                <Label>Marcas</Label>
                <p className="text-xs text-muted-foreground">Marcas de camión a las que sirve este repuesto (puedes elegir varias).</p>
                <MarcasSelector marcas={marcas} seleccionadas={marcaIds} onChange={setMarcaIds} />
                {puede(user, "marcas.crear") && (
                  <NuevaMarca
                    onCreado={(marca) => {
                      agregarMarca(marca)
                      setMarcaIds((ids) => (ids.includes(marca.id) ? ids : [...ids, marca.id]))
                    }}
                  />
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Tercera columna: precios e inventario, y debajo las fotos */}
        <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Precios e Inventario</CardTitle>
            <CardDescription>Información de precios y stock</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="precio">Precio (sin IVA) *</Label>
              <Input
                id="precio"
                type="number"
                step="0.01"
                placeholder="12.50"
                value={formData.precio}
                onChange={(e) => setFormData((prev) => ({ ...prev, precio: e.target.value }))}
                className={errors.precio ? "border-red-500" : ""}
              />
              {errors.precio && <p className="text-sm text-red-500">{errors.precio}</p>}
              {formData.precio && !isNaN(Number(formData.precio)) && (
                <p className="text-sm text-muted-foreground">
                  Precio con IVA ({IVA * 100}%): {dinero(conIva(formData.precio))}
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="stock">{conKardex ? "Stock inicial *" : "Stock actual *"}</Label>
                <Input
                  id="stock"
                  type="number"
                  min="0"
                  placeholder="25"
                  value={formData.stock}
                  disabled={!puedeStockInicial}
                  onChange={(e) => setFormData((prev) => ({ ...prev, stock: e.target.value }))}
                  className={errors.stock ? "border-red-500" : ""}
                />
                {errors.stock && <p className="text-sm text-red-500">{errors.stock}</p>}
                {!puedeStockInicial && (
                  <p className="text-xs text-muted-foreground">
                    El stock se registra después con una compra en Inventario.
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="stockMinimo">Stock mínimo *</Label>
                <Input
                  id="stockMinimo"
                  type="number"
                  placeholder="10"
                  value={formData.stockMinimo}
                  onChange={(e) => setFormData((prev) => ({ ...prev, stockMinimo: e.target.value }))}
                  className={errors.stockMinimo ? "border-red-500" : ""}
                />
                {errors.stockMinimo && <p className="text-sm text-red-500">{errors.stockMinimo}</p>}
              </div>
            </div>

            {conSaldoInicial && (
              <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
                El stock inicial se registra en el kárdex como <strong>saldo inicial</strong> al precio unitario sin IVA.
              </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="ubicacion">Ubicación en bodega</Label>
                <Input
                  id="ubicacion"
                  placeholder="A1-B2"
                  value={formData.ubicacion}
                  onChange={(e) => setFormData((prev) => ({ ...prev, ubicacion: e.target.value.toUpperCase() }))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="estado">Estado</Label>
                <Select
                  value={formData.estado}
                  onValueChange={(value) => setFormData((prev) => ({ ...prev, estado: value }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="activo">Activo</SelectItem>
                    <SelectItem value="inactivo">Inactivo</SelectItem>
                    <SelectItem value="descontinuado">Descontinuado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {conWeb && (
          <Card>
            <CardHeader>
              <CardTitle>Fotos</CardTitle>
              <CardDescription>Se muestran en la página web junto con el repuesto</CardDescription>
            </CardHeader>
            <CardContent>
              <FotosRepuesto fotos={fotos} onChange={setFotos} />
            </CardContent>
          </Card>
        )}
        </div>
      </div>

      {/* Paso 1: confirmar antes de guardar */}
      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Guardar este repuesto?</AlertDialogTitle>
            <AlertDialogDescription>Revisa los datos antes de confirmar.</AlertDialogDescription>
          </AlertDialogHeader>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-muted-foreground">Código</dt><dd className="font-mono font-medium">{formData.codigo}</dd>
            <dt className="text-muted-foreground">Descripción</dt><dd>{formData.descripcion}</dd>
            <dt className="text-muted-foreground">Categoría</dt><dd>{nombreCategoria}</dd>
            <dt className="text-muted-foreground">Proveedor</dt><dd>{nombreProveedor}</dd>
            {conMarcas && (<><dt className="text-muted-foreground">Marcas</dt><dd>{nombresMarcas.length ? nombresMarcas.join(", ") : "Ninguna"}</dd></>)}
            {conWeb && (<><dt className="text-muted-foreground">Fotos</dt><dd>{fotos.length || "Sin fotos"}</dd></>)}
            <dt className="text-muted-foreground">Precio</dt>
            <dd>{dinero(formData.precio)} <span className="text-muted-foreground">· con IVA {dinero(conIva(formData.precio))}</span></dd>
            <dt className="text-muted-foreground">{conKardex ? "Stock inicial" : "Stock"}</dt><dd>{formData.stock} (mínimo {formData.stockMinimo})</dd>
          </dl>
          {conSaldoInicial && (
            <p className="rounded-md bg-blue-50 p-3 text-sm text-blue-900">
              Se registrará en el kárdex un <strong>saldo inicial</strong> de {formData.stock} unidades a {dinero(formData.precio)} c/u
              sin IVA ({dinero(conIva(formData.precio))} con IVA). Ese movimiento no se podrá editar, solo anular.
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Revisar</AlertDialogCancel>
            <AlertDialogAction onClick={guardarRepuesto}>Sí, guardar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Paso 2: guardado */}
      <AlertDialog open={guardado !== null}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>✅ Repuesto guardado</AlertDialogTitle>
            <AlertDialogDescription>
              El repuesto <strong className="font-mono">{guardado}</strong> se registró correctamente
              {conSaldoInicial ? " junto con su saldo inicial en el kárdex" : ""}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel
              onClick={() => {
                setGuardado(null)
                setFormData(formularioVacio)
                setMarcaIds([])
                setFotos([])
                setErrors({})
                window.scrollTo({ top: 0 })
              }}
            >
              Registrar otro
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => router.push("/repuestos")}>Ir a repuestos</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
