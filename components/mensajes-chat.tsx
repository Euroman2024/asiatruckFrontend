"use client"

// Chat interno de usuario a usuario (empresas con el módulo 'mensajes').
// - BotonMensajes: el ícono 💬 del menú con el contador de no leídos y el panel lateral del chat.
// - abrirChat(): abre el panel desde cualquier pantalla (con un usuario o un documento ya elegido).
// Los mensajes nuevos se consultan cada pocos segundos (no hace falta instalar nada en el servidor).
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react"
import Link from "next/link"
import { ArrowLeft, Check, CheckCheck, Download, File as IconoArchivo, FileSpreadsheet, FileText, Loader2, MessageCircle, Package, Paperclip, PenSquare, Search, Send, Wrench, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet"
import { ToastAction } from "@/components/ui/toast"
import { toast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"
import { useAuth } from "@/lib/auth-context"
import { NOMBRE_ROL } from "@/lib/permisos"
import { dinero } from "@/lib/iva"
import {
  apiMensajes,
  mensajeDeError,
  type ConversacionDetalle,
  type ConversacionResumen,
  type MensajeChat,
  type TipoReferencia,
  type UsuarioChat,
} from "@/lib/api"

const CADA_CONTADOR_MS = 5000 // ícono del menú
const CADA_CHAT_MS = 3000 // conversación abierta
const MAX_TEXTO = 2000
const MAX_ITEMS_TARJETA = 12 // repuestos que se listan en la tarjeta de una proforma
// Archivos adjuntos: lo mismo que acepta el servidor (api_mensajes.php)
const MAX_ADJUNTO = 10 * 1024 * 1024
const EXTENSIONES_ADJUNTO = ["pdf", "jpg", "jpeg", "png", "webp", "xlsx", "xls", "docx", "doc"]
const ACEPTA_ADJUNTO = EXTENSIONES_ADJUNTO.map((e) => `.${e}`).join(",")

function tamanoLegible(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Vista previa del último mensaje en la lista y en los avisos */
function resumenUltimo(u: ConversacionResumen["ultimo"]) {
  const partes = [
    u.referencia_tipo ? `📎 ${NOMBRE_REFERENCIA[u.referencia_tipo]}` : null,
    u.adjunto ? `📄 ${u.adjunto}` : null,
    u.texto || null,
  ].filter(Boolean)
  return partes.join(" · ")
}

// ── Abrir el chat desde otras pantallas ──────────────────────────────────────

const EVENTO_ABRIR = "abrir-chat"

export interface PedidoAbrirChat {
  usuarioId?: number
  referencia?: { tipo: TipoReferencia; id: number; etiqueta: string }
  /** Archivo ya adjunto al abrir (p. ej. el PDF con códigos de una proforma para bodega) */
  archivo?: File
}

/** Abre el panel de mensajes (por ejemplo, desde una proforma para enviarla a alguien) */
export function abrirChat(pedido: PedidoAbrirChat = {}) {
  window.dispatchEvent(new CustomEvent<PedidoAbrirChat>(EVENTO_ABRIR, { detail: pedido }))
}

// ── Utilidades de formato ────────────────────────────────────────────────────

/** "2026-11-19 09:36:31.793" (hora del servidor) → Date local */
function aFecha(valor: string) {
  return new Date(valor.replace(" ", "T"))
}

function mismoDia(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

function hora(valor: string) {
  return aFecha(valor).toLocaleTimeString("es-EC", { hour: "2-digit", minute: "2-digit" })
}

/** Para la lista: la hora si es de hoy, "Ayer" o la fecha */
function cuando(valor: string) {
  const fecha = aFecha(valor)
  const hoy = new Date()
  const ayer = new Date(hoy)
  ayer.setDate(hoy.getDate() - 1)
  if (mismoDia(fecha, hoy)) return hora(valor)
  if (mismoDia(fecha, ayer)) return "Ayer"
  return fecha.toLocaleDateString("es-EC", { day: "2-digit", month: "2-digit", year: "2-digit" })
}

function separadorDia(valor: string) {
  const fecha = aFecha(valor)
  const hoy = new Date()
  const ayer = new Date(hoy)
  ayer.setDate(hoy.getDate() - 1)
  if (mismoDia(fecha, hoy)) return "Hoy"
  if (mismoDia(fecha, ayer)) return "Ayer"
  return fecha.toLocaleDateString("es-EC", { weekday: "long", day: "numeric", month: "long" })
}

function iniciales(nombre: string) {
  return nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?"
}

const NOMBRE_REFERENCIA: Record<TipoReferencia, string> = {
  proforma: "Proforma",
  orden_trabajo: "Orden de trabajo",
  repuesto: "Repuesto",
}

const RUTA_REFERENCIA: Record<TipoReferencia, string> = {
  proforma: "/proformas",
  orden_trabajo: "/ordenes-trabajo",
  repuesto: "/repuestos",
}

function IconoReferencia({ tipo, className }: { tipo: TipoReferencia; className?: string }) {
  const Icono = tipo === "proforma" ? FileText : tipo === "orden_trabajo" ? Wrench : Package
  return <Icono className={className} />
}

function Avatar({ nombre, className }: { nombre: string; className?: string }) {
  return (
    <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-800", className)}>
      {iniciales(nombre)}
    </div>
  )
}

// ── Componente principal ─────────────────────────────────────────────────────

export function BotonMensajes() {
  const { user } = useAuth()
  const activo = !!user?.modulos?.mensajes

  const [abierto, setAbierto] = useState(false)
  const [noLeidos, setNoLeidos] = useState(0)
  const [conversaciones, setConversaciones] = useState<ConversacionResumen[]>([])
  const [cargandoLista, setCargandoLista] = useState(false)
  // Conversación abierta: un chat existente o un usuario nuevo con quien aún no hay mensajes
  const [actual, setActual] = useState<{ conversacionId: number | null; otro: UsuarioChat } | null>(null)
  const [eligiendoUsuario, setEligiendoUsuario] = useState(false)
  const [referenciaPendiente, setReferenciaPendiente] = useState<PedidoAbrirChat["referencia"] | null>(null)
  const [archivoPendiente, setArchivoPendiente] = useState<File | null>(null)

  const ultimoRecibido = useRef<number | null>(null) // para avisar solo de lo nuevo
  const abiertoRef = useRef(abierto)
  const actualRef = useRef(actual)
  abiertoRef.current = abierto
  actualRef.current = actual

  const cargarConversaciones = useCallback(async () => {
    try {
      const lista = await apiMensajes.conversaciones()
      setConversaciones(lista)
      return lista
    } catch {
      return null
    }
  }, [])

  // Contador del ícono (siempre, aunque el panel esté cerrado) y aviso de mensajes nuevos
  const revisarContador = useCallback(async () => {
    try {
      const c = await apiMensajes.contador()
      setNoLeidos(c.no_leidos)
      const anterior = ultimoRecibido.current
      ultimoRecibido.current = Math.max(anterior ?? 0, c.ultimo_recibido_id)
      if (anterior === null || c.ultimo_recibido_id <= anterior || c.no_leidos === 0) return

      const lista = await cargarConversaciones()
      const nueva = lista?.find((x) => x.no_leidos > 0 && !x.ultimo.mio)
      if (!nueva) return
      // Si ya está mirando ese chat, no hace falta avisar
      if (abiertoRef.current && actualRef.current?.conversacionId === nueva.id) return
      toast({
        title: `💬 Mensaje de ${nueva.otro.nombre}`,
        description: resumenUltimo(nueva.ultimo),
        action: (
          <ToastAction altText="Ver mensaje" onClick={() => { setAbierto(true); setEligiendoUsuario(false); setActual({ conversacionId: nueva.id, otro: nueva.otro }) }}>
            Ver
          </ToastAction>
        ),
      })
    } catch {
      // Sin conexión por un momento: se reintenta en la próxima vuelta
    }
  }, [cargarConversaciones])

  useEffect(() => {
    if (!activo) return
    revisarContador()
    const intervalo = window.setInterval(() => {
      if (!document.hidden) revisarContador()
    }, CADA_CONTADOR_MS)
    const alVolver = () => { if (!document.hidden) revisarContador() }
    document.addEventListener("visibilitychange", alVolver)
    return () => {
      window.clearInterval(intervalo)
      document.removeEventListener("visibilitychange", alVolver)
    }
  }, [activo, revisarContador])

  // Con el panel abierto, la lista de chats se mantiene al día
  useEffect(() => {
    if (!activo || !abierto) return
    setCargandoLista(true)
    cargarConversaciones().finally(() => setCargandoLista(false))
    const intervalo = window.setInterval(() => { if (!document.hidden) cargarConversaciones() }, CADA_CONTADOR_MS)
    return () => window.clearInterval(intervalo)
  }, [activo, abierto, cargarConversaciones])

  // Pedidos de abrir el chat desde otras pantallas
  useEffect(() => {
    if (!activo) return
    const alPedir = async (e: Event) => {
      const pedido = (e as CustomEvent<PedidoAbrirChat>).detail ?? {}
      setAbierto(true)
      setReferenciaPendiente(pedido.referencia ?? null)
      setArchivoPendiente(pedido.archivo ?? null)
      if (pedido.usuarioId) {
        const lista = (await cargarConversaciones()) ?? []
        const existente = lista.find((c) => c.otro.id === pedido.usuarioId)
        if (existente) {
          setEligiendoUsuario(false)
          setActual({ conversacionId: existente.id, otro: existente.otro })
          return
        }
      }
      // Con un documento y sin destinatario: primero se elige a quién enviarlo
      setActual(null)
      setEligiendoUsuario(!!pedido.referencia)
    }
    window.addEventListener(EVENTO_ABRIR, alPedir)
    return () => window.removeEventListener(EVENTO_ABRIR, alPedir)
  }, [activo, cargarConversaciones])

  if (!activo) return null

  function abrirConversacion(c: ConversacionResumen) {
    setEligiendoUsuario(false)
    setActual({ conversacionId: c.id, otro: c.otro })
  }

  function elegirUsuario(u: UsuarioChat) {
    setEligiendoUsuario(false)
    const existente = conversaciones.find((c) => c.otro.id === u.id)
    setActual(existente ? { conversacionId: existente.id, otro: existente.otro } : { conversacionId: null, otro: u })
  }

  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="relative"
        onClick={() => setAbierto(true)}
        title={noLeidos > 0 ? `${noLeidos} mensaje(s) sin leer` : "Mensajes"}
        aria-label="Mensajes"
      >
        <MessageCircle className="h-5 w-5" />
        {noLeidos > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
            {noLeidos > 99 ? "99+" : noLeidos}
          </span>
        )}
      </Button>

      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 p-0 sm:max-w-[860px]">
          <div className="flex items-center justify-between border-b px-4 py-3 pr-12">
            <div>
              <SheetTitle className="flex items-center gap-2 text-lg"><MessageCircle className="h-5 w-5" />Mensajes</SheetTitle>
              <SheetDescription className="text-xs">Solo tú y la otra persona ven cada conversación.</SheetDescription>
            </div>
          </div>

          <div className="flex min-h-0 flex-1">
            {/* Lista de conversaciones (en celular se oculta mientras hay un chat abierto) */}
            <aside className={cn("flex w-full flex-col border-r sm:w-72", (actual || eligiendoUsuario) && "hidden sm:flex")}>
              <div className="border-b p-3">
                <Button className="w-full" variant={eligiendoUsuario ? "secondary" : "default"} onClick={() => { setActual(null); setEligiendoUsuario(true) }}>
                  <PenSquare className="mr-2 h-4 w-4" />Nuevo mensaje
                </Button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto">
                {cargandoLista && conversaciones.length === 0 ? (
                  <div className="flex justify-center p-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
                ) : conversaciones.length === 0 ? (
                  <p className="p-6 text-center text-sm text-muted-foreground">Aún no tienes conversaciones. Toca «Nuevo mensaje» para escribirle a alguien.</p>
                ) : (
                  conversaciones.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => abrirConversacion(c)}
                      className={cn(
                        "flex w-full items-start gap-3 border-b px-3 py-3 text-left transition-colors hover:bg-slate-50",
                        actual?.conversacionId === c.id && "bg-blue-50 hover:bg-blue-50",
                      )}
                    >
                      <Avatar nombre={c.otro.nombre} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className={cn("truncate text-sm", c.no_leidos > 0 ? "font-bold" : "font-medium")}>{c.otro.nombre}</span>
                          <span className={cn("shrink-0 text-[11px]", c.no_leidos > 0 ? "font-semibold text-blue-700" : "text-muted-foreground")}>{cuando(c.ultimo.enviado_en)}</span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn("truncate text-xs", c.no_leidos > 0 ? "text-slate-900" : "text-muted-foreground")}>
                            {c.ultimo.mio && "Tú: "}
                            {resumenUltimo(c.ultimo)}
                          </span>
                          {c.no_leidos > 0 && (
                            <span className="flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white">{c.no_leidos}</span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </aside>

            {/* Chat abierto / elegir usuario / vacío */}
            <section className={cn("min-w-0 flex-1 flex-col", actual || eligiendoUsuario ? "flex" : "hidden sm:flex")}>
              {eligiendoUsuario ? (
                <ElegirUsuario
                  referencia={referenciaPendiente}
                  conArchivo={!!archivoPendiente}
                  onElegir={elegirUsuario}
                  onCancelar={() => { setEligiendoUsuario(false); setReferenciaPendiente(null); setArchivoPendiente(null) }}
                />
              ) : actual ? (
                <Conversacion
                  key={actual.conversacionId ?? `nuevo-${actual.otro.id}`}
                  conversacionId={actual.conversacionId}
                  otro={actual.otro}
                  referenciaPendiente={referenciaPendiente}
                  archivoInicial={archivoPendiente}
                  onReferenciaEnviada={() => { setReferenciaPendiente(null); setArchivoPendiente(null) }}
                  onVolver={() => setActual(null)}
                  onCreada={(id) => setActual((a) => (a ? { ...a, conversacionId: id } : a))}
                  onCambio={() => { cargarConversaciones(); revisarContador() }}
                />
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
                  <MessageCircle className="h-10 w-10 opacity-30" />
                  <p className="text-sm">Elige una conversación o escribe un mensaje nuevo.</p>
                </div>
              )}
            </section>
          </div>
        </SheetContent>
      </Sheet>
    </>
  )
}

// ── Elegir con quién chatear ─────────────────────────────────────────────────

function ElegirUsuario({
  referencia,
  conArchivo,
  onElegir,
  onCancelar,
}: {
  referencia: PedidoAbrirChat["referencia"] | null
  conArchivo: boolean
  onElegir: (u: UsuarioChat) => void
  onCancelar: () => void
}) {
  const [usuarios, setUsuarios] = useState<UsuarioChat[] | null>(null)
  const [busqueda, setBusqueda] = useState("")
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    apiMensajes.usuarios().then(setUsuarios).catch((e) => setError(mensajeDeError(e, "No se pudo cargar la lista de usuarios")))
  }, [])

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return (usuarios ?? []).filter((u) => !q || u.nombre.toLowerCase().includes(q))
  }, [usuarios, busqueda])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center gap-2 border-b px-3 py-3">
        <Button variant="ghost" size="icon" onClick={onCancelar} aria-label="Volver"><ArrowLeft className="h-4 w-4" /></Button>
        <div className="font-semibold">
          {referencia ? `Enviar ${referencia.etiqueta}${conArchivo ? " (con su PDF)" : ""} a…` : "Nuevo mensaje"}
        </div>
      </div>
      <div className="border-b p-3">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input autoFocus className="pl-9" placeholder="Buscar usuario" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {error && <p className="p-4 text-sm text-red-600">{error}</p>}
        {!usuarios && !error && <div className="flex justify-center p-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
        {usuarios && filtrados.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No hay usuarios que coincidan.</p>}
        {filtrados.map((u) => (
          <button key={u.id} type="button" onClick={() => onElegir(u)} className="flex w-full items-center gap-3 border-b px-4 py-3 text-left hover:bg-slate-50">
            <Avatar nombre={u.nombre} />
            <div>
              <div className="text-sm font-medium">{u.nombre}</div>
              <div className="text-xs text-muted-foreground">{NOMBRE_ROL[u.rol] ?? u.rol}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── Una conversación ─────────────────────────────────────────────────────────

function Conversacion({
  conversacionId,
  otro,
  referenciaPendiente,
  archivoInicial,
  onReferenciaEnviada,
  onVolver,
  onCreada,
  onCambio,
}: {
  conversacionId: number | null
  otro: UsuarioChat
  referenciaPendiente: PedidoAbrirChat["referencia"] | null
  archivoInicial: File | null
  onReferenciaEnviada: () => void
  onVolver: () => void
  onCreada: (id: number) => void
  onCambio: () => void
}) {
  const [detalle, setDetalle] = useState<ConversacionDetalle | null>(null)
  const [mensajes, setMensajes] = useState<MensajeChat[]>([])
  const [cargando, setCargando] = useState(!!conversacionId)
  const [cargandoAntiguos, setCargandoAntiguos] = useState(false)
  const [texto, setTexto] = useState("")
  const [archivo, setArchivo] = useState<File | null>(archivoInicial)
  // Si llega un archivo preparado (desde una proforma) con el chat ya abierto
  useEffect(() => { if (archivoInicial) setArchivo(archivoInicial) }, [archivoInicial])
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const entradaArchivo = useRef<HTMLInputElement>(null)
  const abajo = useRef<HTMLDivElement>(null)
  const contenedor = useRef<HTMLDivElement>(null)
  const pegadoAbajo = useRef(true) // solo se baja solo si el usuario ya estaba al final

  const ultimoId = mensajes.length ? mensajes[mensajes.length - 1].id : 0
  const ultimoIdRef = useRef(ultimoId)
  ultimoIdRef.current = ultimoId

  const bajar = (suave = false) => abajo.current?.scrollIntoView({ behavior: suave ? "smooth" : "auto", block: "end" })

  // Carga inicial y marcar como leído
  useEffect(() => {
    if (!conversacionId) return
    let vigente = true
    setCargando(true)
    apiMensajes.mensajes(conversacionId)
      .then((d) => {
        if (!vigente) return
        setDetalle(d)
        setMensajes(d.mensajes)
        requestAnimationFrame(() => bajar())
        return apiMensajes.leer(conversacionId).then(onCambio)
      })
      .catch((e) => vigente && setError(mensajeDeError(e, "No se pudo abrir la conversación")))
      .finally(() => vigente && setCargando(false))
    return () => { vigente = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversacionId])

  // Mensajes nuevos mientras el chat está abierto (y el ✓✓ de los míos)
  useEffect(() => {
    if (!conversacionId) return
    const intervalo = window.setInterval(async () => {
      if (document.hidden) return
      try {
        const d = await apiMensajes.mensajes(conversacionId, { despuesDe: ultimoIdRef.current })
        setDetalle((anterior) => (anterior ? { ...anterior, leido_por_otro_hasta: d.leido_por_otro_hasta, otro: d.otro } : d))
        if (d.mensajes.length > 0) {
          setMensajes((ms) => [...ms, ...d.mensajes.filter((m) => !ms.some((x) => x.id === m.id))])
          if (d.mensajes.some((m) => !m.mio)) {
            await apiMensajes.leer(conversacionId)
            onCambio()
          }
          if (pegadoAbajo.current) requestAnimationFrame(() => bajar(true))
        }
      } catch {
        // se reintenta en la próxima vuelta
      }
    }, CADA_CHAT_MS)
    return () => window.clearInterval(intervalo)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversacionId])

  async function cargarAntiguos() {
    if (!conversacionId || !mensajes.length) return
    const el = contenedor.current
    const altoAntes = el?.scrollHeight ?? 0
    setCargandoAntiguos(true)
    try {
      const d = await apiMensajes.mensajes(conversacionId, { antesDe: mensajes[0].id })
      setMensajes((ms) => [...d.mensajes, ...ms])
      setDetalle((anterior) => (anterior ? { ...anterior, hay_mas_antiguos: d.hay_mas_antiguos } : d))
      // Mantener la vista donde estaba (no saltar arriba)
      requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - altoAntes })
    } catch (e) {
      setError(mensajeDeError(e, "No se pudieron cargar los mensajes anteriores"))
    } finally {
      setCargandoAntiguos(false)
    }
  }

  function elegirArchivo(f: File | null) {
    if (entradaArchivo.current) entradaArchivo.current.value = ""
    if (!f) return
    const extension = f.name.split(".").pop()?.toLowerCase() ?? ""
    if (!EXTENSIONES_ADJUNTO.includes(extension)) {
      return setError("Tipo de archivo no permitido: envía PDF, imágenes (JPG, PNG, WEBP), Excel o Word")
    }
    if (f.size > MAX_ADJUNTO) return setError(`El archivo pesa ${tamanoLegible(f.size)}: el máximo es 10 MB`)
    setError(null)
    setArchivo(f)
  }

  async function enviar() {
    const limpio = texto.trim()
    if ((!limpio && !referenciaPendiente && !archivo) || enviando) return
    if (limpio.length > MAX_TEXTO) return setError(`El mensaje tiene más de ${MAX_TEXTO} caracteres`)
    setEnviando(true)
    setError(null)
    try {
      const r = await apiMensajes.enviar({
        ...(conversacionId ? { conversacion_id: conversacionId } : { para_usuario_id: otro.id }),
        texto: limpio,
        ...(referenciaPendiente ? { referencia_tipo: referenciaPendiente.tipo, referencia_id: referenciaPendiente.id } : {}),
        ...(archivo ? { archivo } : {}),
      })
      setTexto("")
      setArchivo(null)
      if (referenciaPendiente || archivoInicial) onReferenciaEnviada()
      pegadoAbajo.current = true
      if (!conversacionId) {
        onCreada(r.conversacion_id) // la conversación se carga completa con su id
      } else {
        const d = await apiMensajes.mensajes(conversacionId, { despuesDe: ultimoIdRef.current })
        setMensajes((ms) => [...ms, ...d.mensajes.filter((m) => !ms.some((x) => x.id === m.id))])
        setDetalle((anterior) => (anterior ? { ...anterior, leido_por_otro_hasta: d.leido_por_otro_hasta } : d))
        requestAnimationFrame(() => bajar(true))
      }
      onCambio()
    } catch (e) {
      setError(mensajeDeError(e, "No se pudo enviar el mensaje"))
    } finally {
      setEnviando(false)
    }
  }

  function alTeclear(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter envía; Shift + Enter hace un salto de línea
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      enviar()
    }
  }

  const otroActual = detalle?.otro ?? otro
  const leidoHasta = detalle?.leido_por_otro_hasta ?? 0
  const puedeEscribir = otroActual.activo !== false

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Cabecera */}
      <div className="flex items-center gap-3 border-b px-3 py-2.5">
        <Button variant="ghost" size="icon" className="sm:hidden" onClick={onVolver} aria-label="Volver"><ArrowLeft className="h-4 w-4" /></Button>
        <Avatar nombre={otroActual.nombre} />
        <div className="min-w-0">
          <div className="truncate font-semibold">{otroActual.nombre}</div>
          <div className="text-xs text-muted-foreground">{NOMBRE_ROL[otroActual.rol] ?? otroActual.rol}{otroActual.activo === false && " · usuario desactivado"}</div>
        </div>
      </div>

      {/* Mensajes */}
      <div
        ref={contenedor}
        onScroll={(e) => {
          const el = e.currentTarget
          pegadoAbajo.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
        }}
        className="min-h-0 flex-1 overflow-y-auto bg-slate-50 px-3 py-3"
      >
        {cargando ? (
          <div className="flex justify-center p-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
        ) : (
          <>
            {detalle?.hay_mas_antiguos && (
              <div className="mb-3 flex justify-center">
                <Button variant="outline" size="sm" onClick={cargarAntiguos} disabled={cargandoAntiguos}>
                  {cargandoAntiguos ? "Cargando..." : "Ver mensajes anteriores"}
                </Button>
              </div>
            )}
            {mensajes.length === 0 && (
              <p className="py-10 text-center text-sm text-muted-foreground">Escríbele el primer mensaje a {otroActual.nombre}.</p>
            )}
            {mensajes.map((m, i) => {
              const nuevoDia = i === 0 || !mismoDia(aFecha(mensajes[i - 1].enviado_en), aFecha(m.enviado_en))
              return (
                <div key={m.id}>
                  {nuevoDia && (
                    <div className="my-3 flex justify-center">
                      <span className="rounded-full bg-white px-3 py-0.5 text-[11px] capitalize text-muted-foreground shadow-sm">{separadorDia(m.enviado_en)}</span>
                    </div>
                  )}
                  <Burbuja mensaje={m} leido={m.mio && m.id <= leidoHasta} />
                </div>
              )
            })}
          </>
        )}
        <div ref={abajo} />
      </div>

      {/* Escribir */}
      <div className="border-t bg-white p-3">
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        {referenciaPendiente && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm">
            <span className="flex min-w-0 items-center gap-2 text-blue-900">
              <IconoReferencia tipo={referenciaPendiente.tipo} className="h-4 w-4 shrink-0" />
              <span className="truncate">Se enviará: {referenciaPendiente.etiqueta}</span>
            </span>
            <button type="button" onClick={onReferenciaEnviada} className="text-blue-900/60 hover:text-blue-900" aria-label="Quitar documento"><X className="h-4 w-4" /></button>
          </div>
        )}
        {archivo && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-md border bg-slate-50 px-3 py-2 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <IconoAdjunto tipo={archivo.type} nombre={archivo.name} className="h-4 w-4 shrink-0 text-slate-600" />
              <span className="truncate">{archivo.name}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{tamanoLegible(archivo.size)}</span>
            </span>
            <button type="button" onClick={() => setArchivo(null)} className="text-slate-500 hover:text-slate-900" aria-label="Quitar archivo"><X className="h-4 w-4" /></button>
          </div>
        )}
        {puedeEscribir ? (
          <div className="flex items-end gap-2">
            <input ref={entradaArchivo} type="file" accept={ACEPTA_ADJUNTO} className="hidden" onChange={(e) => elegirArchivo(e.target.files?.[0] ?? null)} />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => entradaArchivo.current?.click()}
              disabled={enviando}
              title="Adjuntar archivo (PDF, imagen, Excel o Word; máx. 10 MB)"
              aria-label="Adjuntar archivo"
            >
              <Paperclip className="h-4 w-4" />
            </Button>
            <Textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={alTeclear}
              placeholder={referenciaPendiente || archivo ? "Agrega un comentario (opcional)" : "Escribe un mensaje"}
              rows={1}
              maxLength={MAX_TEXTO}
              className="max-h-32 min-h-[40px] resize-none"
            />
            <Button onClick={enviar} disabled={enviando || (!texto.trim() && !referenciaPendiente && !archivo)} aria-label="Enviar">
              {enviando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </Button>
          </div>
        ) : (
          <p className="text-center text-sm text-muted-foreground">Este usuario está desactivado: no puede recibir mensajes.</p>
        )}
        {texto.length > MAX_TEXTO - 200 && (
          <p className="mt-1 text-right text-[11px] text-muted-foreground">{texto.length}/{MAX_TEXTO}</p>
        )}
        <p className="mt-1 text-[11px] text-muted-foreground">Enter para enviar · Shift + Enter para un salto de línea</p>
      </div>
    </div>
  )
}

function Burbuja({ mensaje, leido }: { mensaje: MensajeChat; leido: boolean }) {
  return (
    <div className={cn("mb-1.5 flex", mensaje.mio ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-3 py-2 text-sm shadow-sm",
          mensaje.mio ? "rounded-br-sm bg-blue-600 text-white" : "rounded-bl-sm bg-white text-slate-900",
        )}
      >
        {mensaje.referencia && <TarjetaReferencia referencia={mensaje.referencia} mio={mensaje.mio} />}
        {mensaje.adjunto && <ArchivoAdjunto mensajeId={mensaje.id} adjunto={mensaje.adjunto} mio={mensaje.mio} />}
        {mensaje.texto && <p className="whitespace-pre-wrap break-words">{mensaje.texto}</p>}
        <div className={cn("mt-0.5 flex items-center justify-end gap-1 text-[10px]", mensaje.mio ? "text-blue-100" : "text-muted-foreground")}>
          {hora(mensaje.enviado_en)}
          {mensaje.mio && (leido
            ? <CheckCheck className="h-3.5 w-3.5 text-sky-200" aria-label="Leído" />
            : <Check className="h-3.5 w-3.5" aria-label="Enviado" />)}
        </div>
      </div>
    </div>
  )
}

function IconoAdjunto({ tipo, nombre, className }: { tipo: string; nombre: string; className?: string }) {
  const ext = nombre.split(".").pop()?.toLowerCase() ?? ""
  if (tipo === "application/pdf" || ext === "pdf") return <FileText className={className} />
  if (["xlsx", "xls"].includes(ext)) return <FileSpreadsheet className={className} />
  return <IconoArchivo className={className} />
}

/**
 * Archivo de un mensaje. Las imágenes se ven en el chat; los PDF se abren en otra pestaña;
 * Excel y Word se descargan. Se piden con la sesión (no son enlaces públicos).
 */
function ArchivoAdjunto({ mensajeId, adjunto, mio }: { mensajeId: number; adjunto: NonNullable<MensajeChat["adjunto"]>; mio: boolean }) {
  const esImagen = adjunto.tipo.startsWith("image/")
  const esPdf = adjunto.tipo === "application/pdf"
  const [vista, setVista] = useState<string | null>(null) // objectURL de la imagen
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!esImagen) return
    let url: string | null = null
    let vigente = true
    apiMensajes.adjunto(mensajeId)
      .then((b) => {
        url = URL.createObjectURL(b)
        if (vigente) setVista(url)
      })
      .catch(() => vigente && setError(true))
    return () => {
      vigente = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [esImagen, mensajeId])

  async function abrir() {
    // La pestaña se abre en el mismo clic (si no, el navegador la bloquea) y luego recibe el archivo
    const pestana = esPdf || esImagen ? window.open("", "_blank") : null
    setTrabajando(true)
    setError(false)
    try {
      const b = await apiMensajes.adjunto(mensajeId)
      const url = URL.createObjectURL(b)
      if (pestana) {
        pestana.location.href = url
      } else {
        const a = document.createElement("a")
        a.href = url
        a.download = adjunto.nombre
        document.body.appendChild(a)
        a.click()
        a.remove()
      }
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch {
      pestana?.close()
      setError(true)
    } finally {
      setTrabajando(false)
    }
  }

  if (esImagen && vista) {
    return (
      <button type="button" onClick={abrir} className="mb-1.5 block overflow-hidden rounded-lg" title={`${adjunto.nombre} · clic para verla en grande`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={vista} alt={adjunto.nombre} className="max-h-56 max-w-full object-contain" />
      </button>
    )
  }

  return (
    <div className={cn("mb-1.5 flex items-center gap-2.5 rounded-lg border px-2.5 py-2", mio ? "border-white/30 bg-white/10" : "border-slate-200 bg-slate-50")}>
      <IconoAdjunto tipo={adjunto.tipo} nombre={adjunto.nombre} className="h-7 w-7 shrink-0 opacity-90" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-xs font-semibold" title={adjunto.nombre}>{adjunto.nombre}</div>
        <div className="text-[10px] opacity-75">{error ? "No se pudo abrir el archivo" : tamanoLegible(adjunto.tamano)}</div>
      </div>
      <button
        type="button"
        onClick={abrir}
        disabled={trabajando}
        className={cn("flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold", mio ? "bg-white/20 hover:bg-white/30" : "bg-white hover:bg-slate-100 border")}
      >
        {trabajando ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
        {esPdf || esImagen ? "Abrir" : "Descargar"}
      </button>
    </div>
  )
}

function TarjetaReferencia({ referencia, mio }: { referencia: NonNullable<MensajeChat["referencia"]>; mio: boolean }) {
  const d = referencia.datos
  const titulo = `${NOMBRE_REFERENCIA[referencia.tipo]}${d?.numero ? ` ${d.numero}` : ""}`
  const caja = cn("mb-1.5 flex items-start gap-2 rounded-lg border px-2.5 py-2 text-left", mio ? "border-white/30 bg-white/10" : "border-slate-200 bg-slate-50")

  if (!d) {
    return (
      <div className={caja}>
        <IconoReferencia tipo={referencia.tipo} className="mt-0.5 h-4 w-4 shrink-0 opacity-70" />
        <span className="text-xs opacity-80">{NOMBRE_REFERENCIA[referencia.tipo]} que ya no existe</span>
      </div>
    )
  }
  return (
    <Link href={`${RUTA_REFERENCIA[referencia.tipo]}/${referencia.id}`} className={cn(caja, "transition-opacity hover:opacity-90")}>
      <IconoReferencia tipo={referencia.tipo} className="mt-0.5 h-4 w-4 shrink-0" />
      <span className="min-w-0">
        <span className="block text-xs font-semibold">{titulo}</span>
        {referencia.tipo === "repuesto" ? (
          <span className="block truncate text-xs opacity-90">{d.descripcion} · {dinero(d.precio)} · stock {d.stock}</span>
        ) : (
          <span className="block truncate text-xs opacity-90">{d.cliente ?? "Sin cliente"} · {dinero(d.total)}{d.estado ? ` · ${d.estado}` : ""}</span>
        )}
        {/* Proforma: lo que bodega tiene que sacar */}
        {referencia.tipo === "proforma" && Array.isArray(d.items) && d.items.length > 0 && (
          <span className={cn("mt-1.5 block border-t pt-1.5", mio ? "border-white/30" : "border-slate-200")}>
            <span className="mb-0.5 block text-[10px] font-semibold uppercase tracking-wide opacity-80">Para despachar</span>
            {d.items.slice(0, MAX_ITEMS_TARJETA).map((it: { codigo: string | null; descripcion: string | null; cantidad: number; ubicacion: string | null }, i: number) => (
              <span key={i} className="block text-xs leading-snug">
                <b>{it.cantidad}×</b> {it.descripcion || it.codigo}
                {it.codigo && <span className="opacity-75"> ({it.codigo})</span>}
                {it.ubicacion && <span className="opacity-75"> · 📍 {it.ubicacion}</span>}
              </span>
            ))}
            {d.items.length > MAX_ITEMS_TARJETA && (
              <span className="block text-[11px] opacity-75">y {d.items.length - MAX_ITEMS_TARJETA} más…</span>
            )}
          </span>
        )}
        <span className={cn("mt-0.5 block text-[10px] underline", mio ? "text-blue-100" : "text-blue-700")}>Abrir</span>
      </span>
    </Link>
  )
}
