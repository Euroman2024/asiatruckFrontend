"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Eye, MoreHorizontal, Plus, Search, Edit, Trash2, Package, AlertTriangle, Upload, Tags } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import Link from "next/link"
import { apiRepuestos, mensajeDeError } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { puede } from "@/lib/permisos"
import * as XLSX from "xlsx";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/use-toast"

// Tipado para los repuestos
interface Repuesto {
  id: number;
  codigo: string;
  descripcion: string;
  categoria: string;
  precio: number | string;
  precioIva: number | string;
  stock: number;
  stockMinimo: number;
  proveedor: string;
  ubicacion: string;
  estado: string;
  Cod_Clientes?: string;
  /** Solo empresas con el módulo de marcas */
  marcas?: { id: number; nombre: string }[];
}

function getStockStatus(stock: number, stockMinimo: number) {
  if (stock === 0) {
    return {
      color: "bg-red-100 text-red-800 hover:bg-red-100",
      text: "Sin stock",
      icon: <AlertTriangle className="h-3 w-3" />,
    }
  } else if (stock <= stockMinimo) {
    return {
      color: "bg-yellow-100 text-yellow-800 hover:bg-yellow-100",
      text: "Stock bajo",
      icon: <AlertTriangle className="h-3 w-3" />,
    }
  } else {
    return { color: "bg-green-100 text-green-800 hover:bg-green-100", text: "En stock", icon: null }
  }
}

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/$/, "") + "/repuestos/api_repuestos.php"

export default function RepuestosPage() {
  const { user } = useAuth()
  const [backendError, setBackendError] = useState<string | null>(null);

  const [repuestos, setRepuestos] = useState<Repuesto[]>([])
  const [total, setTotal] = useState(0)
  const [busqueda, setBusqueda] = useState("")
  const [filtroCategoria, setFiltroCategoria] = useState("todas")
  const [filtroStock, setFiltroStock] = useState("todos")
  const [ordenamiento, setOrdenamiento] = useState("codigo")
  const [loading, setLoading] = useState(true)
  const [pagina, setPagina] = useState(1)
  const [limite, setLimite] = useState(20)

  const [showImportModal, setShowImportModal] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{inserted: number, skipped: number, errors: number}>({inserted: 0, skipped: 0, errors: 0});
  const { toast } = useToast();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Permisos por rol (lib/permisos.ts)
  const canEdit = puede(user, 'repuestos.editar')
  const canDelete = puede(user, 'repuestos.eliminar')
  // Con kárdex la carga masiva tiene su propia página (revisa el archivo y registra el saldo inicial)
  const conKardex = !!user?.modulos?.ingresos_egresos
  const canImport = puede(user, 'repuestos.carga_masiva') && !conKardex
  const canImportKardex = puede(user, 'repuestos.carga_masiva') && conKardex

  // Mover fetchRepuestos fuera del useEffect para poder llamarlo manualmente
  const fetchRepuestos = async () => {
    setLoading(true)
    setBackendError(null)
    const params = new URLSearchParams()
    if (busqueda) params.append("busqueda", busqueda)
    if (filtroCategoria && filtroCategoria !== "todas") params.append("categoria", filtroCategoria)
    if (filtroStock && filtroStock !== "todos") params.append("stock", filtroStock)
    if (ordenamiento) params.append("orden", ordenamiento)
    params.append("limit", String(limite))
    params.append("offset", String((pagina - 1) * limite))
    const url = `${BACKEND_URL}?${params.toString()}`
    try {
      const res = await fetch(url, {
        headers: {
          'ngrok-skip-browser-warning': 'any'
        }
      })
      const data = await res.json()
      if ((data && data.code === 403) || data.error) {
        setBackendError(data.error || 'Error desconocido del backend');
        setRepuestos([])
        setTotal(0)
      } else if (data && Array.isArray(data.data)) {        setRepuestos(
          data.data.map((r: any) => ({
            ...r,
            id: Number(r.id),
            stock: Number(r.stock),
            stockMinimo: Number(r.stock_minimo ?? r.stockMinimo),
            precio: Number(r.precio),
            precioIva: Number(r.precio_iva ?? r.precioIva),
            Cod_Clientes: r.Cod_Clientes ?? r.cod_clientes ?? undefined,
          }))
        );
        setTotal(Number(data.total || 0));
      } else {
        setRepuestos([])
        setTotal(0)
      }
    } catch (e) {
      setBackendError('Error de red o formato de respuesta inválido');
      setRepuestos([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }

  // Obtener repuestos desde el backend
  useEffect(() => {
    fetchRepuestos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busqueda, filtroCategoria, filtroStock, ordenamiento, pagina, limite])

  // Obtener categorías únicas (de los repuestos actuales)
  const categorias = Array.from(new Set(repuestos.map((r) => r.categoria)))

  // Ya no filtramos ni ordenamos en frontend, lo hace el backend
  const repuestosFiltrados = repuestos

  const eliminarRepuesto = async (id: number) => {
    try {
      await apiRepuestos.delete(id)
      setRepuestos((prev) => prev.filter((repuesto) => repuesto.id !== id))
    } catch (error) {
      alert(mensajeDeError(error, "Error al eliminar el repuesto"))
    }
  }
  // Handler para archivo Excel
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setSelectedFile(file || null);
  };

  // ─── Funciones de limpieza de formato Excel español ───────────────────────
  const limpiarNumero = (valor: any): number => {
    if (valor === null || valor === undefined || valor === "") return 0;
    if (typeof valor === 'number') return valor;
    
    // Convierte "0,357" → 0.357  |  "1.234,56" → 1234.56
    let str = String(valor).trim();
    const tieneComaDecimal = /^\d{1,3}(\.\d{3})*(,\d+)?$/.test(str); // formato europeo
    if (tieneComaDecimal) {
      str = str.replace(/\./g, "").replace(",", ".");
    } else {
      str = str.replace(/,/g, ".");
    }
    return parseFloat(str) || 0;
  };

  const limpiarCodigo = (valor: any): string => {
    if (valor === null || valor === undefined) return "";
    // "1111,1" → "1111.1"
    return String(valor).trim().replace(/,/g, ".");
  };
  // ──────────────────────────────────────────────────────────────────────────

  const handleImportSubmit = async () => {
    if (!selectedFile) return;
    setImporting(true);
    try {
      const data = await selectedFile.arrayBuffer();
      const workbook = XLSX.read(data);
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

      const repuestosParaEnviar = rows.map((row: any) => ({
        // Columnas exactas del Excel (igual que la BD)
        codigo:       limpiarCodigo(row["codigo"] ?? row["CBARRAS"] ?? ""),
        descripcion:  String(row["descripcion"] ?? row["PRODUCTO"] ?? "").trim(),
        categoria_id: parseInt(String(row["categoria_id"] ?? 1)) || 1,
        proveedor_id: parseInt(String(row["proveedor_id"] ?? 1)) || 1,
        precio:       limpiarNumero(row["precio"] ?? row["PRECIO VENTA SIN IVA"] ?? row["PRECIO VENTA"] ?? 0),
        precio_iva:   limpiarNumero(row["precio_iva"] ?? row["PRECIO VENTA IVA"] ?? 0),
        stock:        Math.round(limpiarNumero(row["stock"] ?? row["ALMACEN"] ?? row["CANTIDAD"] ?? 0)),
        stock_minimo: Math.round(limpiarNumero(row["stock_minimo"] ?? 0)),
        ubicacion:    String(row["ubicacion"] ?? row["AUXILIAR"] ?? "").trim(),
        estado:       String(row["estado"] ?? "activo").trim() || "activo",
        notas:        String(row["notas"] ?? "").trim(),
        Cod_Clientes: row[Object.keys(row).find(k => k.replace(/[\s_óÓ]/g, '').toUpperCase() === 'CODIGOCLIENTE' || k.replace(/[\s_óÓ]/g, '').toUpperCase() === 'CODCLIENTES') || "Cod_Clientes"] ?? null,
        fecha_registro:      row["fecha_registro"] ?? null,
        fecha_actualizacion: row["fecha_actualizacion"] ?? null,
      })).filter((r: any) => r.codigo !== "" || r.descripcion !== "");

      if (repuestosParaEnviar.length === 0) {
        toast({ title: "Archivo vacío o sin columnas requeridas", variant: "destructive" });
        setImporting(false);
        return;
      }

      const backendUrl =
        process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/$/, "") +
        "/repuestos/api_carga_masiva_repuestos.php";

      const res = await fetch(backendUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repuestos: repuestosParaEnviar }),
      });

      const text = await res.text();
      let result: any = {};
      try { result = JSON.parse(text); } catch { result = { raw: text }; }

      setImportResult({
        inserted: result.inserted ?? 0,
        skipped:  result.skipped  ?? 0,
        errors:   result.errors?.length ?? 0,
      });

      if (!res.ok || result.error) {
        toast({ title: "Error del backend", description: result.error ?? text, variant: "destructive" });
      } else {
        toast({
          title: `✅ Carga completada`,
          description: `Insertados: ${result.inserted}, Omitidos: ${result.skipped}, Errores: ${result.errors?.length ?? 0}`,
        });
        if (result.errors?.length > 0) {
          console.error("Errores de importación:", result.errors);
        }
        fetchRepuestos();
        setShowImportModal(false);
      }
    } catch (err: any) {
      toast({ title: "Error al importar", description: err.message, variant: "destructive" });
      console.error("Error en importación:", err);
    } finally {
      setImporting(false);
      setSelectedFile(null);
    }
  };

  return (
    <div className="container py-10">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <Package className="h-8 w-8" />
          <div>
            <h1 className="text-3xl font-bold">Inventario de Repuestos</h1>
            <p className="text-muted-foreground">Gestiona tu inventario de repuestos y servicios</p>
          </div>
        </div>
        <div className="flex gap-2">
          {user?.modulos?.control_roles && (
            <Link href="/repuestos/catalogo">
              <Button variant="outline">
                <Tags className="mr-2 h-4 w-4" />
                Categorías y marcas
              </Button>
            </Link>
          )}
          {canImportKardex && (
            <Link href="/inventario/carga-masiva">
              <Button variant="outline">
                <Upload className="mr-2 h-4 w-4" />
                Carga masiva (Excel)
              </Button>
            </Link>
          )}
          {canEdit && (
            <Link href="/repuestos/nuevo">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Nuevo Repuesto
              </Button>
            </Link>
          )}
        </div>
      </div>

      <div className="mb-4">
        <Link href="/">
          <Button variant="outline">Regresar</Button>
        </Link>
      </div>

      {canImport && (
        <Button onClick={() => setShowImportModal(true)} className="mb-4 bg-blue-700 hover:bg-blue-800">
          Actualizar Inventario
        </Button>
      )}

      <Dialog open={showImportModal} onOpenChange={setShowImportModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Actualizar Inventario desde Excel</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <input type="file" accept=".xlsx,.xls" onChange={handleFileChange} disabled={importing} />            <div className="text-xs text-slate-500">
              El archivo Excel debe tener estas columnas en la primera fila (puedes añadir CODIGO CLIENTE al final):<br/>
              <b>codigo, descripcion, categoria_id, proveedor_id, precio, precio_iva, stock, stock_minimo, ubicacion, estado, notas, CODIGO CLIENTE</b><br/>
              Si un código ya existe en la BD, se actualizará su información.
            </div>
            {selectedFile && (
              <Button onClick={handleImportSubmit} disabled={importing} className="bg-blue-700 hover:bg-blue-800 w-full">
                {importing ? "Importando..." : "Subir archivo y actualizar inventario"}
              </Button>
            )}
            {importResult.inserted > 0 || importResult.skipped > 0 ? (
              <div className="text-green-700 text-sm">
                Insertados: {importResult.inserted}, Omitidos: {importResult.skipped}, Errores: {importResult.errors}
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button onClick={() => setShowImportModal(false)} variant="outline">Cerrar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Indicador de permisos para vendedores */}
      {user?.rol === 'vendedor' && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-center gap-2">
            <Eye className="h-5 w-5 text-blue-600" />
            <div>
              <p className="text-sm font-medium text-blue-800">
                Modo Solo Lectura
              </p>
              <p className="text-xs text-blue-600">
                Como vendedor, puedes consultar el inventario pero no realizar modificaciones. Contacta al administrador para cambios.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Alertas de stock */}
      {repuestos.filter((r) => r.stock <= r.stockMinimo).length > 0 && (
        <div className="mb-6 p-4 bg-yellow-50 border border-yellow-200 rounded-md">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-yellow-600" />
            <span className="font-medium text-yellow-800">
              {repuestos.filter((r) => r.stock === 0).length} repuestos agotados,{" "}
              {repuestos.filter((r) => r.stock <= r.stockMinimo && r.stock > 0).length} con stock bajo
            </span>
          </div>
        </div>
      )}

      {/* Filtros y búsqueda */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Ej: BUJ-001, Filtro de aceite, Bosch o Cód. Cliente..."
            className="pl-8"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <Select value={filtroCategoria} onValueChange={setFiltroCategoria}>
          <SelectTrigger className="w-full md:w-[180px]">
            <SelectValue placeholder="Categoría" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas las categorías</SelectItem>
            {categorias.map((categoria, idx) => (
              <SelectItem key={categoria || idx} value={categoria}>
                {categoria}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={filtroStock} onValueChange={setFiltroStock}>
          <SelectTrigger className="w-full md:w-[180px]">
            <SelectValue placeholder="Stock" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="disponible">Disponible</SelectItem>
            <SelectItem value="bajo">Stock bajo</SelectItem>
            <SelectItem value="agotado">Agotado</SelectItem>
          </SelectContent>
        </Select>
        <Select value={ordenamiento} onValueChange={setOrdenamiento}>
          <SelectTrigger className="w-full md:w-[180px]">
            <SelectValue placeholder="Ordenar por" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="codigo">Código</SelectItem>
            <SelectItem value="descripcion">Descripción</SelectItem>
            <SelectItem value="precio">Precio</SelectItem>
            <SelectItem value="stock">Stock</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Error del backend */}
      {backendError && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md text-red-800">
          <strong>Error:</strong> {backendError}
        </div>
      )}
      {/* Tabla de repuestos */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Descripción</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Cód. Cliente</TableHead>
              <TableHead className="text-right">Precio</TableHead>
              <TableHead className="text-center">Stock</TableHead>
              <TableHead>Estado Stock</TableHead>
              <TableHead>Proveedor</TableHead>
              <TableHead className="text-right">Acciones</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {repuestosFiltrados.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="text-center py-8 text-muted-foreground">
                  No se encontraron repuestos
                </TableCell>
              </TableRow>
            ) : (
              repuestosFiltrados.map((repuesto, idx) => {
                const stockStatus = getStockStatus(repuesto.stock, repuesto.stockMinimo)
                return (
                  <TableRow key={repuesto.id || repuesto.codigo || idx}>
                    <TableCell className="font-mono font-medium">{repuesto.codigo}</TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{repuesto.descripcion}</div>
                        <div className="text-sm text-muted-foreground">Ubicación: {repuesto.ubicacion}</div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{repuesto.categoria}</Badge>
                      {repuesto.marcas && repuesto.marcas.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {repuesto.marcas.map((m) => (
                            <span key={m.id} className="rounded bg-blue-50 px-1.5 py-0.5 text-xs text-blue-800">{m.nombre}</span>
                          ))}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="font-mono text-sm">
                      {repuesto.Cod_Clientes ?? <span className="text-muted-foreground">—</span>}
                    </TableCell>
                    <TableCell className="text-right">
                      <div>
                        <div className="font-medium">
                          ${Number(repuesto.precio).toFixed(2)}
                        </div>
                        <div className="text-sm text-muted-foreground">
                          +IVA: ${Number(repuesto.precioIva).toFixed(2)}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="font-medium">{repuesto.stock}</div>
                      <div className="text-sm text-muted-foreground">Min: {repuesto.stockMinimo}</div>
                    </TableCell>
                    <TableCell>
                      <Badge className={stockStatus.color} variant="outline">
                        <div className="flex items-center gap-1">
                          {stockStatus.icon}
                          {stockStatus.text}
                        </div>
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">{repuesto.proveedor}</TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Abrir menú</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Acciones</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem asChild>
                            <Link href={`/repuestos/${repuesto.id}`}>
                              <Eye className="mr-2 h-4 w-4" />
                              Ver detalles
                            </Link>
                          </DropdownMenuItem>
                          {canEdit && (
                            <>
                              <DropdownMenuItem asChild>
                                <Link href={`/repuestos/${repuesto.id}/editar`}>
                                  <Edit className="mr-2 h-4 w-4" />
                                  Editar
                                </Link>
                              </DropdownMenuItem>
                              {user?.modulos?.ingresos_egresos && (
                                <DropdownMenuItem asChild>
                                  <Link href={`/inventario/kardex/${repuesto.id}`}>
                                    <Package className="mr-2 h-4 w-4" />
                                    Ver kárdex
                                  </Link>
                                </DropdownMenuItem>
                              )}
                              {canDelete && (<>
                              <DropdownMenuSeparator />
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <DropdownMenuItem
                                    className="text-red-600 focus:text-red-600"
                                    onSelect={(e) => e.preventDefault()}
                                  >
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Eliminar
                                  </DropdownMenuItem>
                                </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Esta acción no se puede deshacer. Se eliminará permanentemente el repuesto{" "}
                                  <strong>{repuesto.codigo}</strong> del inventario.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => eliminarRepuesto(repuesto.id)}
                                  className="bg-red-600 hover:bg-red-700"
                                >
                                  Eliminar
                                </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                              </>)}
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                )
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* Paginación */}
      <div className="flex items-center justify-between mt-4">
        <div className="text-sm text-muted-foreground">
          Mostrando <strong>{(pagina - 1) * limite + 1}</strong> - <strong>{(pagina - 1) * limite + repuestosFiltrados.length}</strong> de <strong>{total}</strong> repuestos
        </div>
        <div className="flex items-center space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPagina((p) => Math.max(1, p - 1))}
            disabled={pagina === 1 || loading}
          >
            Anterior
          </Button>
          <span className="text-xs">Página {pagina} de {Math.max(1, Math.ceil(total / limite))}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPagina((p) => p + 1)}
            disabled={pagina >= Math.ceil(total / limite) || loading}
          >
            Siguiente
          </Button>
        </div>
      </div>
    </div>
  )
}
