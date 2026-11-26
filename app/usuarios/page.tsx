"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Plus, Shield } from "lucide-react"
import { apiUsuarios, mensajeDeError, type UsuarioSistema } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { puede, NOMBRE_ROL } from "@/lib/permisos"

const ROLES = [
  { id: "superadmin", ayuda: "Todo, incluidos usuarios, datos de la empresa, ajustes y anulaciones de inventario." },
  { id: "admin", ayuda: "Repuestos, compras, facturar proformas y órdenes de trabajo, reportes." },
  { id: "vendedor", ayuda: "Proformas, órdenes de trabajo, clientes y vehículos. Ve el stock, no los costos." },
] as const

interface Formulario {
  id: number | null
  nombre: string
  email: string
  rol: string
  password: string
}

const VACIO: Formulario = { id: null, nombre: "", email: "", rol: "vendedor", password: "" }

export default function UsuariosPage() {
  const { user } = useAuth()
  const [usuarios, setUsuarios] = useState<UsuarioSistema[]>([])
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<Formulario | null>(null)
  const [errorForm, setErrorForm] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const cargar = useCallback(() => {
    apiUsuarios.list().then(setUsuarios).catch((e) => setError(mensajeDeError(e, "No se pudieron cargar los usuarios")))
  }, [])

  useEffect(() => { cargar() }, [cargar])

  async function guardar() {
    if (!form) return
    setErrorForm(null)
    setGuardando(true)
    try {
      if (form.id === null) {
        await apiUsuarios.create({ nombre: form.nombre, email: form.email, rol: form.rol, password: form.password })
      } else {
        await apiUsuarios.update(form.id, {
          nombre: form.nombre,
          email: form.email,
          rol: form.rol,
          ...(form.password ? { password: form.password } : {}),
        })
      }
      setForm(null)
      cargar()
    } catch (e) {
      setErrorForm(mensajeDeError(e, "No se pudo guardar"))
    } finally {
      setGuardando(false)
    }
  }

  async function cambiarEstado(u: UsuarioSistema) {
    setError(null)
    try {
      await apiUsuarios.update(u.id, { estado: u.estado === "activo" ? "inactivo" : "activo" })
      cargar()
    } catch (e) {
      setError(mensajeDeError(e, "No se pudo cambiar el estado"))
    }
  }

  if (!puede(user, "usuarios.administrar")) {
    return <div className="container py-10"><Alert><AlertDescription>Solo el superadministrador puede administrar usuarios.</AlertDescription></Alert></div>
  }

  const esNuevo = form?.id === null

  return (
    <div className="container py-10 space-y-6 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Shield className="h-8 w-8" />
          <div>
            <h1 className="text-3xl font-bold">Usuarios</h1>
            <p className="text-muted-foreground">Usuarios de {user?.empresa_nombre}. No se eliminan: se desactivan (su nombre queda en el historial).</p>
          </div>
        </div>
        <Button onClick={() => { setErrorForm(null); setForm({ ...VACIO }) }}><Plus className="mr-2 h-4 w-4" />Nuevo usuario</Button>
      </div>

      {error && <Alert className="border-red-200 bg-red-50"><AlertDescription className="text-red-800">{error}</AlertDescription></Alert>}

      <Card>
        <CardHeader>
          <CardTitle>Roles</CardTitle>
          <CardDescription>
            {ROLES.map((r) => <span key={r.id} className="block"><strong>{NOMBRE_ROL[r.id]}:</strong> {r.ayuda}</span>)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nombre</TableHead>
                <TableHead>Correo</TableHead>
                <TableHead>Rol</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Último acceso</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {usuarios.map((u) => {
                const soyYo = String(u.id) === String(user?.id)
                return (
                  <TableRow key={u.id} className={u.estado === "inactivo" ? "opacity-60" : ""}>
                    <TableCell className="font-medium">{u.nombre}{soyYo && <span className="text-muted-foreground"> (tú)</span>}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>{NOMBRE_ROL[u.rol] ?? u.rol}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={u.estado === "activo" ? "border-emerald-300 text-emerald-700" : "border-slate-300 text-slate-600"}>
                        {u.estado === "activo" ? "Activo" : "Inactivo"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{u.ultimo_acceso ?? "Nunca"}</TableCell>
                    <TableCell className="space-x-2 text-right">
                      <Button variant="ghost" size="sm" onClick={() => { setErrorForm(null); setForm({ id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, password: "" }) }}>Editar</Button>
                      {!soyYo && (
                        <Button variant="ghost" size="sm" onClick={() => cambiarEstado(u)}>{u.estado === "activo" ? "Desactivar" : "Activar"}</Button>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={form !== null} onOpenChange={(abierto) => { if (!abierto) setForm(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{esNuevo ? "Nuevo usuario" : "Editar usuario"}</DialogTitle>
            <DialogDescription>{esNuevo ? "Entrará eligiendo la empresa " + (user?.empresa_nombre ?? "") + " en el inicio de sesión." : "Deja la contraseña vacía para no cambiarla."}</DialogDescription>
          </DialogHeader>
          {form && (
            <div className="space-y-4">
              <div className="space-y-2"><Label>Nombre *</Label><Input value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></div>
              <div className="space-y-2"><Label>Correo *</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div className="space-y-2">
                <Label>Rol *</Label>
                <Select value={form.rol} onValueChange={(v) => setForm({ ...form, rol: v })} disabled={String(form.id) === String(user?.id)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => <SelectItem key={r.id} value={r.id}>{NOMBRE_ROL[r.id]}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{esNuevo ? "Contraseña *" : "Nueva contraseña"}</Label>
                <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Mínimo 8 caracteres" />
              </div>
              {errorForm && <p className="text-sm text-red-600">{errorForm}</p>}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button>
            <Button onClick={guardar} disabled={guardando}>{guardando ? "Guardando..." : "Guardar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
