import type { User } from "./auth-context"

/**
 * Qué puede hacer cada rol. Es el mismo cuadro que el backend (repuestos/permisos.php):
 * aquí solo sirve para mostrar u ocultar botones; quien realmente bloquea es el backend.
 *
 *   superadmin: todo, incluidos usuarios, datos legales de la empresa, ajustes y anulaciones de inventario.
 *   admin:      operación completa (repuestos, compras, facturar), sin usuarios, ajustes ni anulaciones.
 *   vendedor:   proformas, órdenes de trabajo, clientes y vehículos; ve el stock pero no costos.
 */
const PERMISOS = {
  "repuestos.editar": ["superadmin", "admin"],
  "repuestos.eliminar": ["superadmin"],
  "repuestos.ver_costos": ["superadmin", "admin"],
  "repuestos.carga_masiva": ["superadmin", "admin"],
  "proveedores.crear": ["superadmin", "admin"],
  "marcas.crear": ["superadmin", "admin"],
  "catalogo.editar": ["superadmin", "admin"],
  "clientes.eliminar": ["superadmin", "admin"],
  "vehiculos.eliminar": ["superadmin", "admin"],
  "entidades.editar": ["superadmin"],
  "documentos.facturar": ["superadmin", "admin"],
  "documentos.eliminar": ["superadmin", "admin"],
  "reportes.ver": ["superadmin", "admin"],
  "inventario.ver": ["superadmin", "admin", "vendedor"],
  "inventario.ingresar": ["superadmin", "admin"],
  "inventario.ajustar": ["superadmin"],
  "inventario.anular": ["superadmin"],
  "usuarios.administrar": ["superadmin"],
} as const

export type Accion = keyof typeof PERMISOS

/**
 * Empresas sin 'control_roles' (Euroman) conservan lo que la pantalla permitía antes:
 * solo el administrador edita repuestos y ve reportes y entidades; lo demás, todos.
 */
const ANTES: Partial<Record<Accion, readonly string[]>> = {
  "repuestos.editar": ["superadmin", "admin"],
  "repuestos.eliminar": ["superadmin", "admin"],
  "repuestos.carga_masiva": ["superadmin", "admin"],
  "reportes.ver": ["superadmin", "admin"],
  "entidades.editar": ["superadmin", "admin"],
}

export function puede(user: User | null | undefined, accion: Accion): boolean {
  if (!user) return false
  const modulos = user.modulos ?? {}
  if (accion.startsWith("inventario.") && !modulos.ingresos_egresos) return false
  const moduloNuevo = accion.startsWith("inventario.") || accion.startsWith("usuarios.")
  if (!moduloNuevo && !modulos.control_roles) {
    const roles = ANTES[accion]
    return roles ? roles.includes(user.rol) : true
  }
  return (PERMISOS[accion] as readonly string[]).includes(user.rol)
}

/**
 * Para las pantallas que deciden por rol (las de antes del cuadro de permisos):
 * el superadministrador puede todo lo que puede un administrador.
 */
export function esAdmin(user: User | null | undefined): boolean {
  return user?.rol === "superadmin" || user?.rol === "admin"
}

/** Roles que crean y editan proformas y órdenes de trabajo */
export function trabajaDocumentos(user: User | null | undefined): boolean {
  return esAdmin(user) || user?.rol === "vendedor"
}

export const NOMBRE_ROL: Record<string, string> = {
  superadmin: "Superadministrador",
  admin: "Administrador",
  vendedor: "Vendedor",
  consulta: "Consulta",
}
