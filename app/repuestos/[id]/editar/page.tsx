"use client"

import { useEffect, useState } from "react"
import { useRouter, useParams } from "next/navigation"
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

export default function EditarRepuestoPage() {
  const router = useRouter()
  const params = useParams()
  const id = params?.id as string
  const { user } = useAuth()
  // Con kárdex el stock solo cambia con ingresos y egresos (Inventario)
  const conKardex = !!user?.modulos?.ingresos_egresos
  const conMarcas = !!user?.modulos?.marcas
  const { categorias, proveedores, marcas, agregarProveedor, agregarMarca, error: errorCatalogos } = useCatalogosRepuesto(conMarcas)
  const [marcaIds, setMarcaIds] = useState<number[]>([])
  // Fotos: se publican en la página web junto con el repuesto
  const conWeb = !!user?.modulos?.pagina_web
  const [fotos, setFotos] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [serverError, setServerError] = useState<string | null>(null)
  const [formData, setFormData] = useState<RepuestoData | null>(null)
  /** Costo promedio sin IVA; null si el rol no puede ver costos */
  const [costo, setCosto] = useState<number | null>(null)
  // Paso 1: confirmar los cambios · Paso 2: aviso de guardado
  const [confirmando, setConfirmando] = useState(false)
  const [guardado, setGuardado] = useState(false)

  const nombreCategoria = categorias.find((c) => String(c.id) === formData?.categoria_id)?.nombre ?? "—"
  const nombreProveedor = proveedores.find((p) => String(p.id) === formData?.proveedor_id)?.nombre ?? "—"
  const nombresMarcas = marcas.filter((m) => marcaIds.includes(m.id)).map((m) => m.nombre)

  useEffect(() => {
    if (!id) return
    apiRepuestos
      .get(id)
      .then((data) => {
        // La API devuelve { success, repuesto }
        const r = data?.repuesto ?? data
        setFormData({
          codigo: r.codigo || "",
          descripcion: r.descripcion || "",
          categoria_id: r.categoria_id ? String(r.categoria_id) : "",
          precio: String(r.precio ?? ""),
          stock: String(r.stock ?? ""),
          stockMinimo: String(r.stock_minimo ?? ""),
          proveedor_id: r.proveedor_id ? String(r.proveedor_id) : "",
          ubicacion: r.ubicacion || "",
          estado: r.estado || "activo",
          notas: r.notas || "",
          Cod_Clientes: r.Cod_Clientes || "",
        })
        setCosto(r.costo !== undefined ? Number(r.costo) : null)
        setMarcaIds(Array.isArray(r.marcas) ? r.marcas.map((m: { id: number }) => Number(m.id)) : [])
        setFotos(Array.isArray(r.imagenes) ? r.imagenes : [])
      })
      .catch(() => setServerError("No se pudo cargar el repuesto."))
  }, [id])

  const validarFormulario = () => {
    const nuevosErrores: Record<string, string> = {}
    if (!formData) return false
    if (!formData.codigo.trim()) nuevosErrores.codigo = "El código es requerido"
    if (!formData.descripcion.trim()) nuevosErrores.descripcion = "La descripción es requerida"
    if (!formData.categoria_id) nuevosErrores.categoria_id = "La categoría es requerida"
    if (!formData.precio.trim()) nuevosErrores.precio = "El precio es requerido"
    else if (isNaN(Number(formData.precio)) || Number(formData.precio) <= 0) nuevosErrores.precio = "El precio debe ser un número válido mayor a 0"
    if (!formData.stock.trim()) nuevosErrores.stock = "El stock es requerido"
    else if (isNaN(Number(formData.stock)) || Number(formData.stock) < 0) nuevosErrores.stock = "El stock debe ser un número válido mayor o igual a 0"
    if (!formData.stockMinimo.trim()) nuevosErrores.stockMinimo = "El stock mínimo es requerido"
    else if (isNaN(Number(formData.stockMinimo)) || Number(formData.stockMinimo) < 0) nuevosErrores.stockMinimo = "El stock mínimo debe ser un número válido mayor o igual a 0"
    if (!formData.proveedor_id) nuevosErrores.proveedor_id = "El proveedor es requerido"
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

  const actualizarRepuesto = async () => {
    if (!formData) return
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
        // Con kárdex el stock no se envía: solo cambia con ingresos y egresos
        ...(conKardex ? {} : { stock: Number(formData.stock) }),
        stock_minimo: Number(formData.stockMinimo),
        ubicacion: formData.ubicacion,
        estado: formData.estado,
        notas: formData.notas,
        Cod_Clientes: formData.Cod_Clientes || null,
        ...(conMarcas ? { marca_ids: marcaIds } : {}),
        ...(conWeb ? { imagenes: fotos } : {}),
      }
      await apiRepuestos.update(id, repuestoData)
      setGuardado(true)
    } catch (error: any) {
      console.error("Error al actualizar el repuesto:", error)
      window.scrollTo({ top: 0, behavior: "smooth" })
      const msg: string = error?.message ?? ""
      if (msg.includes("Duplicate entry") && msg.includes("codigo")) {
        setServerError(`El código "${formData.codigo}" ya existe en el inventario. Use un código diferente.`)
        setErrors((prev) => ({ ...prev, codigo: "Este código ya está registrado" }))
      } else if (msg.includes("Selecciona un")) {
        setServerError("La categoría o el proveedor elegidos ya no existen. Vuelve a seleccionarlos.")
      } else {
        setServerError(mensajeDeError(error, "No se pudieron guardar los cambios. Intente nuevamente."))
      }
    } finally {
      setLoading(false)
    }
  }

  if (!formData) {
    return (
      <div className="container py-10">
        {serverError ? <p className="text-red-600">{serverError}</p> : "Cargando..."}
      </div>
    )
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
              <h1 className="text-3xl font-bold">Editar Repuesto</h1>
              <p className="text-muted-foreground">Modificar los datos del repuesto</p>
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
                Guardar Cambios
              </>
            )}
          </Button>
        </div>
      </div>
      {(serverError || errorCatalogos) && (
        <Alert className="mb-6 border-red-200 bg-red-50">
          <AlertDescription className="text-red-800 font-medium">❌ {serverError ?? errorCatalogos}</AlertDescription>
        </Alert>
      )}
      {Object.keys(errors).length > 0 && !serverError && (
        <Alert className="mb-6 border-red-200 bg-red-50">
          <AlertDescription className="text-red-800">
            Por favor, corrija los errores en el formulario antes de continuar.
          </AlertDescription>
        </Alert>
      )}
      {/* Tres columnas en pantallas anchas: datos, clasificación y precios/inventario */}
      <div>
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
                  onChange={(e) => setFormData((prev) => prev ? { ...prev, codigo: e.target.value.toUpperCase() } : prev)}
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
                  onChange={(e) => setFormData((prev) => prev ? { ...prev, descripcion: e.target.value } : prev)}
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
                  onChange={(e) => setFormData((prev) => prev ? { ...prev, Cod_Clientes: e.target.value } : prev)}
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
                  onChange={(e) => setFormData((prev) => prev ? { ...prev, notas: e.target.value } : prev)}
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
                  onChange={(value) => setFormData((prev) => prev ? { ...prev, categoria_id: value } : prev)}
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
                  onChange={(value) => setFormData((prev) => prev ? { ...prev, proveedor_id: value } : prev)}
                  placeholder="Seleccionar proveedor"
                  invalido={!!errors.proveedor_id}
                />
                {errors.proveedor_id && <p className="text-sm text-red-500">{errors.proveedor_id}</p>}
                {puede(user, "proveedores.crear") && (
                  <NuevoProveedor
                    onCreado={(proveedor) => {
                      agregarProveedor(proveedor)
                      setFormData((prev) => prev ? { ...prev, proveedor_id: String(proveedor.id) } : prev)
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
                  onChange={(e) => setFormData((prev) => prev ? { ...prev, precio: e.target.value } : prev)}
                  className={errors.precio ? "border-red-500" : ""}
                />
                {errors.precio && <p className="text-sm text-red-500">{errors.precio}</p>}
                {formData.precio && !isNaN(Number(formData.precio)) && (
                  <p className="text-sm text-muted-foreground">
                    Precio con IVA ({IVA * 100}%): {dinero(conIva(formData.precio))}
                  </p>
                )}
              </div>
              {conKardex && costo !== null && (
                <div className="rounded-md border border-dashed p-3 text-sm">
                  <p className="text-muted-foreground">Costo promedio (lo calcula el kárdex con cada compra)</p>
                  <p>
                    Sin IVA: <strong>{dinero(costo, 4)}</strong> · Con IVA ({IVA * 100}%): <strong>{dinero(conIva(costo))}</strong>
                  </p>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="stock">Stock actual *</Label>
                  <Input
                    id="stock"
                    type="number"
                    placeholder="25"
                    value={formData.stock}
                    disabled={conKardex}
                    onChange={(e) => setFormData((prev) => prev ? { ...prev, stock: e.target.value } : prev)}
                    className={errors.stock ? "border-red-500" : ""}
                  />
                  {errors.stock && <p className="text-sm text-red-500">{errors.stock}</p>}
                  {conKardex && (
                    <p className="text-xs text-muted-foreground">
                      El stock cambia solo con ingresos y egresos.{" "}
                      <Link href={`/inventario/kardex/${id}`} className="underline">Ver kárdex</Link>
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
                    onChange={(e) => setFormData((prev) => prev ? { ...prev, stockMinimo: e.target.value } : prev)}
                    className={errors.stockMinimo ? "border-red-500" : ""}
                  />
                  {errors.stockMinimo && <p className="text-sm text-red-500">{errors.stockMinimo}</p>}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="ubicacion">Ubicación en bodega</Label>
                <Input
                  id="ubicacion"
                  placeholder="A1-B2"
                  value={formData.ubicacion}
                  onChange={(e) => setFormData((prev) => prev ? { ...prev, ubicacion: e.target.value.toUpperCase() } : prev)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="estado">Estado</Label>
                <Select
                  value={formData.estado}
                  onValueChange={(value) => setFormData((prev) => prev ? { ...prev, estado: value } : prev)}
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
      </div>

      {/* Paso 1: confirmar antes de guardar */}
      <AlertDialog open={confirmando} onOpenChange={setConfirmando}>
        <AlertDialogContent className="max-w-lg">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Guardar los cambios?</AlertDialogTitle>
            <AlertDialogDescription>Así quedará el repuesto:</AlertDialogDescription>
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
            <dt className="text-muted-foreground">Stock mínimo</dt><dd>{formData.stockMinimo}</dd>
            <dt className="text-muted-foreground">Estado</dt><dd className="capitalize">{formData.estado}</dd>
          </dl>
          <AlertDialogFooter>
            <AlertDialogCancel>Revisar</AlertDialogCancel>
            <AlertDialogAction onClick={actualizarRepuesto}>Sí, guardar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Paso 2: guardado */}
      <AlertDialog open={guardado}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>✅ Cambios guardados</AlertDialogTitle>
            <AlertDialogDescription>
              El repuesto <strong className="font-mono">{formData.codigo}</strong> se actualizó correctamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setGuardado(false)}>Seguir editando</AlertDialogCancel>
            <AlertDialogAction onClick={() => router.push("/repuestos")}>Ir a repuestos</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
