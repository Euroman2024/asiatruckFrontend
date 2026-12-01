// Utilidades para consumir los endpoints del backend PHP
export const BASE_URL = process.env.NEXT_PUBLIC_BACKEND_URL?.replace(/\/$/, "") || "http://localhost/proformas/asiatruckBackend";

// Helper para requests genéricos
export async function apiRequest(path: string, options: { method?: string; body?: any; } = {}) {
  let headers: Record<string, string> = { 
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'any'
  };
  let body = options.body;
  if (body instanceof URLSearchParams) {
    headers = { 
      'Content-Type': 'application/x-www-form-urlencoded',
      'ngrok-skip-browser-warning': 'any'
    };
  }
  
  const fullUrl = `${BASE_URL}/${path}`;
  
  const res = await fetch(fullUrl, {
    headers,
    ...options,
    body,
  });
  
  const responseText = await res.text();
  
  if (!res.ok) {
    throw new Error(`API Error (${res.status}): ${responseText}`);
  }
  
  // Intentar parsear como JSON
  try {
    return JSON.parse(responseText);
  } catch (e) {
    throw new Error(`Invalid JSON response from server: ${responseText.substring(0, 200)}`);
  }
}

// CRUD Clientes
export const apiClientes = {
  list: () => apiRequest('repuestos/api_clientes.php'),
  get: (id: number|string) => apiRequest(`repuestos/api_clientes.php?id=${id}`),
  create: (data: any) => apiRequest('repuestos/api_clientes.php', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number|string, data: any) => {
    const params = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, value as string)
    });
    return apiRequest(`repuestos/api_clientes.php?id=${id}`, { method: 'PUT', body: params });
  },
  delete: (id: number|string) => apiRequest(`repuestos/api_clientes.php?id=${id}`, { method: 'DELETE' }),
};

// CRUD Entidades
export const apiEntidades = {
  list: () => apiRequest('repuestos/api_entidades.php'),
  get: (id: number|string) => apiRequest(`repuestos/api_entidades.php?id=${id}`),
  create: (data: any) => {
    const params = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, value as string)
    });
    return apiRequest('repuestos/api_entidades.php', { method: 'POST', body: params });
  },
  update: (id: number|string, data: any) => {
    const params = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, value as string)
    });
    return apiRequest(`repuestos/api_entidades.php?id=${id}`, { method: 'PUT', body: params });
  },
  delete: (id: number|string) => apiRequest(`repuestos/api_entidades.php?id=${id}`, { method: 'DELETE' }),
};

// CRUD Vehículos
export const apiVehiculos = {
  list: () => apiRequest('repuestos/api_vehiculos.php'),
  get: (id: number|string) => apiRequest(`repuestos/api_vehiculos.php?id=${id}`),
  create: (data: any) => apiRequest('repuestos/api_vehiculos.php', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number|string, data: any) => {
    const params = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, String(value));
    });
    return apiRequest(`repuestos/api_vehiculos.php?id=${id}`, { method: 'PUT', body: params });
  },
  delete: (id: number|string) => apiRequest(`repuestos/api_vehiculos.php?id=${id}`, { method: 'DELETE' }),
};

// CRUD Proformas
export const apiProformas = {
  list: () => apiRequest('repuestos/api_proformas.php'),
  listAll: () => apiRequest('repuestos/api_proformas.php?all=1'),
  get: (id: number|string) => apiRequest(`repuestos/api_proformas.php?id=${id}`),
  create: (data: any) => {
    const params = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, value as string)
    });
    return apiRequest('repuestos/api_proformas.php', { method: 'POST', body: params });
  },
  update: (id: number|string, data: any) => {
    const params = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, value as string)
    });
    return apiRequest(`repuestos/api_proformas.php?id=${id}`, { method: 'PUT', body: params });
  },
  delete: (id: number|string) => apiRequest(`repuestos/api_proformas.php?id=${id}`, { method: 'DELETE' }),
};

// CRUD Proforma Items
export const apiProformaItems = {
  list: (proforma_id?: number|string) => proforma_id
    ? apiRequest(`repuestos/api_proforma_items.php?proforma_id=${proforma_id}`)
    : apiRequest('repuestos/api_proforma_items.php'),
  get: (id: number|string) => apiRequest(`repuestos/api_proforma_items.php?id=${id}`),
  create: (data: any) => apiRequest('repuestos/api_proforma_items.php', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number|string, data: any) => apiRequest(`repuestos/api_proforma_items.php?id=${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number|string) => apiRequest(`repuestos/api_proforma_items.php?id=${id}`, { method: 'DELETE' }),
};

// CRUD Repuestos
export const apiRepuestos = {
  list: () => apiRequest('repuestos/api_repuestos.php'),
  get: (id: number|string) => apiRequest(`repuestos/api_repuestos.php?id=${id}`),
  create: (data: any) => apiRequest('repuestos/api_repuestos.php', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number|string, data: any) => apiRequest(`repuestos/api_repuestos.php?id=${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number|string) => apiRequest(`repuestos/api_repuestos.php?id=${id}`, { method: 'DELETE' }),
};

// Listas para los formularios de repuestos (de la empresa de la sesión)
export interface OpcionCatalogo {
  id: number
  nombre: string
}

export const apiCatalogos = {
  categorias: (): Promise<OpcionCatalogo[]> => apiRequest('repuestos/api_catalogos.php?tipo=categorias'),
  proveedores: (): Promise<OpcionCatalogo[]> => apiRequest('repuestos/api_catalogos.php?tipo=proveedores'),
  /** Si ya existe un proveedor con ese nombre, devuelve el existente en vez de duplicarlo */
  crearProveedor: (nombre: string): Promise<OpcionCatalogo & { existente: boolean }> =>
    apiRequest('repuestos/api_catalogos.php?tipo=proveedores', { method: 'POST', body: JSON.stringify({ nombre }) }),
  /** Marcas de camión (solo empresas con el módulo de marcas) */
  marcas: (): Promise<OpcionCatalogo[]> => apiRequest('repuestos/api_catalogos.php?tipo=marcas'),
  /** Si ya existe una marca con ese nombre, devuelve la existente en vez de duplicarla */
  crearMarca: (nombre: string): Promise<OpcionCatalogo & { existente: boolean }> =>
    apiRequest('repuestos/api_catalogos.php?tipo=marcas', { method: 'POST', body: JSON.stringify({ nombre }) }),

  // Administración de categorías y marcas (se sincroniza con la página web)
  /** Todas, también las inactivas, con el número de repuestos activos que las usan */
  listarTodas: (tipo: TipoCatalogo): Promise<ItemCatalogo[]> =>
    apiRequest(`repuestos/api_catalogos.php?tipo=${tipo}&incluir_inactivos=1`),
  /** Si ya existe con ese nombre (aunque esté inactiva) la reutiliza y la reactiva */
  crear: (tipo: TipoCatalogo, nombre: string): Promise<OpcionCatalogo & { existente: boolean } & ConSincronizacionWeb> =>
    apiRequest(`repuestos/api_catalogos.php?tipo=${tipo}`, { method: 'POST', body: JSON.stringify({ nombre }) }),
  /** Renombrar y/o activar-desactivar */
  actualizar: (
    tipo: TipoCatalogo,
    id: number,
    cambios: { nombre?: string; estado?: 'activo' | 'inactivo' },
  ): Promise<ItemCatalogo & ConSincronizacionWeb> =>
    apiRequest(`repuestos/api_catalogos.php?tipo=${tipo}&id=${id}`, { method: 'PUT', body: JSON.stringify(cambios) }),
};

export type TipoCatalogo = 'categorias' | 'marcas'

export interface ItemCatalogo {
  id: number
  nombre: string
  estado: 'activo' | 'inactivo'
  /** Repuestos activos que la usan */
  repuestos: number
}

/** Resultado del envío a la página web (null si la empresa no tiene página web) */
export interface ConSincronizacionWeb {
  sincronizacion_web?: { ok: boolean; error: string | null; sin_conexion: boolean } | null
}

/** Mensaje legible de un error de apiRequest ("API Error (409): {"error":"..."}") */
export function mensajeDeError(error: unknown, porDefecto: string): string {
  const texto = error instanceof Error ? error.message : String(error ?? "")
  const json = texto.slice(texto.indexOf("{"))
  try {
    const cuerpo = JSON.parse(json)
    return cuerpo.error || cuerpo.message || porDefecto
  } catch {
    return porDefecto
  }
}

// Inventario (kárdex) — solo empresas con el módulo de ingresos y egresos
export type TipoDocumento =
  | 'saldo_inicial' | 'compra' | 'devolucion_cliente' | 'ajuste_positivo'
  | 'devolucion_proveedor' | 'ajuste_negativo' | 'venta' | 'orden_trabajo' | 'anulacion'

export interface LineaRegistro {
  repuesto_id: number
  cantidad: number
  /** Sin IVA. Obligatorio en ingresos */
  costo_unitario?: number
}

function consulta(params: Record<string, string | number | undefined>) {
  const q = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== '') q.append(k, String(v)) })
  return q.toString()
}

export const apiInventario = {
  stock: (busqueda?: string) => apiRequest(`repuestos/api_inventario.php?${consulta({ vista: 'stock', busqueda })}`),
  documentos: (filtros: { tipo?: string; naturaleza?: string; desde?: string; hasta?: string } = {}) =>
    apiRequest(`repuestos/api_inventario.php?${consulta({ vista: 'documentos', ...filtros })}`),
  documento: (id: number | string) => apiRequest(`repuestos/api_inventario.php?${consulta({ vista: 'documento', id })}`),
  kardex: (repuestoId: number | string, desde?: string, hasta?: string) =>
    apiRequest(`repuestos/api_inventario.php?${consulta({ vista: 'kardex', repuesto_id: repuestoId, desde, hasta })}`),
  registrar: (datos: {
    tipo: TipoDocumento
    fecha?: string
    proveedor_id?: number | null
    documento_respaldo?: string
    observacion?: string
    lineas: LineaRegistro[]
  }) => apiRequest('repuestos/api_inventario.php?accion=registrar', { method: 'POST', body: JSON.stringify(datos) }),
  /** Reenvía a la página web un repuesto (o todos si no se indica): carga inicial o reintento */
  sincronizarWeb: (repuestoId?: number): Promise<{ success: boolean; enviados: number; errores: number; detalle_errores: string[] }> =>
    apiRequest('repuestos/api_inventario.php?accion=sincronizar_web', { method: 'POST', body: JSON.stringify(repuestoId ? { repuesto_id: repuestoId } : {}) }),
  anular: (documentoId: number, motivo: string) =>
    apiRequest('repuestos/api_inventario.php?accion=anular', { method: 'POST', body: JSON.stringify({ documento_id: documentoId, motivo }) }),
  /** Carga masiva desde Excel. Con simular = true solo revisa el archivo y no guarda nada */
  cargaMasiva: (datos: {
    simular: boolean
    fecha: string
    documento_respaldo?: string
    observacion?: string
    filas: FilaCargaMasiva[]
  }): Promise<ResultadoCargaMasiva> =>
    apiRequest('repuestos/api_carga_masiva_kardex.php', { method: 'POST', body: JSON.stringify(datos) }),
};

export interface FilaCargaMasiva {
  /** Número de fila en el Excel, para ubicar los errores */
  fila: number
  codigo: string
  descripcion: string
  categoria: string
  marcas: string
  proveedor: string
  /** Precio unitario sin IVA (también es el costo del saldo inicial) */
  precio: number | string | null
  stock: number | string | null
  stock_minimo: number | string | null
  ubicacion: string
  notas: string
  /** Código alterno o de referencia (el "Código cliente" de la ficha del repuesto) */
  cod_cliente: string
  imagenes?: string[]
}

export interface ResultadoCargaMasiva {
  success: boolean
  simulado: boolean
  puede_cargar: boolean
  resumen: {
    filas: number
    crear: number
    actualizar: number
    con_errores: number
    con_avisos: number
    unidades: number
    valor_sin_iva: number
    valor_con_iva: number
    categorias_nuevas: string[]
    marcas_nuevas: string[]
    proveedores_nuevos: string[]
  }
  errores_generales: string[]
  filas: { fila: number; codigo: string | null; accion: 'crear' | 'actualizar'; errores: string[]; avisos: string[] }[]
  /** Solo al cargar de verdad */
  creados?: number
  actualizados?: number
  documento?: { id: number; numero: string; total_costo: number } | null
}

// Usuarios del sistema — solo superadministrador
export interface UsuarioSistema {
  id: number
  nombre: string
  email: string
  rol: 'superadmin' | 'admin' | 'vendedor' | 'consulta'
  estado: 'activo' | 'inactivo'
  ultimo_acceso: string | null
  fecha_registro: string
}

export const apiUsuarios = {
  list: (): Promise<UsuarioSistema[]> => apiRequest('repuestos/api_usuarios.php'),
  create: (datos: { nombre: string; email: string; password: string; rol: string }) =>
    apiRequest('repuestos/api_usuarios.php', { method: 'POST', body: JSON.stringify(datos) }),
  update: (id: number, datos: Partial<{ nombre: string; email: string; rol: string; estado: string; password: string }>) =>
    apiRequest(`repuestos/api_usuarios.php?id=${id}`, { method: 'PUT', body: JSON.stringify(datos) }),
};

// Mensajes internos de usuario a usuario — solo empresas con el módulo 'mensajes'
export type TipoReferencia = 'proforma' | 'orden_trabajo' | 'repuesto'

export interface UsuarioChat {
  id: number
  nombre: string
  rol: string
  activo?: boolean
}

export interface ConversacionResumen {
  id: number
  otro: UsuarioChat
  /** adjunto: nombre del archivo del último mensaje, si tiene */
  ultimo: { texto: string; mio: boolean; referencia_tipo: TipoReferencia | null; adjunto: string | null; enviado_en: string }
  no_leidos: number
}

export interface MensajeChat {
  id: number
  mio: boolean
  texto: string
  enviado_en: string
  /** Archivo adjunto (PDF, imagen, Excel, Word); se descarga con apiMensajes.adjunto */
  adjunto: { nombre: string; tipo: string; tamano: number } | null
  /** Documento vinculado; `datos` es null si el documento ya no existe */
  referencia: { tipo: TipoReferencia; id: number; datos: Record<string, any> | null } | null
}

export interface ConversacionDetalle {
  conversacion_id: number
  otro: UsuarioChat
  /** Mis mensajes con id menor o igual a este ya los leyó el otro (✓✓) */
  leido_por_otro_hasta: number
  hay_mas_antiguos: boolean
  mensajes: MensajeChat[]
}

export const apiMensajes = {
  contador: (): Promise<{ no_leidos: number; ultimo_recibido_id: number }> =>
    apiRequest('repuestos/api_mensajes.php?vista=contador'),
  usuarios: (): Promise<UsuarioChat[]> => apiRequest('repuestos/api_mensajes.php?vista=usuarios'),
  conversaciones: (): Promise<ConversacionResumen[]> => apiRequest('repuestos/api_mensajes.php?vista=conversaciones'),
  mensajes: (conversacionId: number, opciones: { antesDe?: number; despuesDe?: number } = {}): Promise<ConversacionDetalle> =>
    apiRequest(`repuestos/api_mensajes.php?${consulta({
      vista: 'mensajes', conversacion_id: conversacionId, antes_de: opciones.antesDe, despues_de: opciones.despuesDe,
    })}`),
  /** A una conversación existente o, la primera vez, a un usuario. Con `archivo` se envía como formulario */
  enviar: async (datos: {
    conversacion_id?: number
    para_usuario_id?: number
    texto: string
    referencia_tipo?: TipoReferencia
    referencia_id?: number
    archivo?: File
  }): Promise<{ success: boolean; conversacion_id: number; mensaje_id: number; enviado_en: string }> => {
    const { archivo, ...campos } = datos
    if (!archivo) {
      return apiRequest('repuestos/api_mensajes.php?accion=enviar', { method: 'POST', body: JSON.stringify(campos) })
    }
    const formulario = new FormData()
    Object.entries(campos).forEach(([k, v]) => { if (v !== undefined && v !== null) formulario.append(k, String(v)) })
    formulario.append('archivo', archivo)
    // Sin Content-Type: el navegador lo pone con el separador del formulario
    const res = await fetch(`${BASE_URL}/repuestos/api_mensajes.php?accion=enviar`, {
      method: 'POST',
      headers: { 'ngrok-skip-browser-warning': 'any' },
      body: formulario,
    })
    const texto = await res.text()
    if (!res.ok) throw new Error(`API Error (${res.status}): ${texto}`)
    return JSON.parse(texto)
  },
  /** Descarga el archivo de un mensaje (solo si participas en la conversación) */
  adjunto: async (mensajeId: number): Promise<Blob> => {
    const res = await fetch(`${BASE_URL}/repuestos/api_mensajes.php?vista=adjunto&mensaje_id=${mensajeId}`, {
      headers: { 'ngrok-skip-browser-warning': 'any' },
    })
    if (!res.ok) throw new Error(`API Error (${res.status}): ${await res.text()}`)
    return res.blob()
  },
  leer: (conversacionId: number) =>
    apiRequest('repuestos/api_mensajes.php?accion=leer', { method: 'POST', body: JSON.stringify({ conversacion_id: conversacionId }) }),
};

// CRUD Órdenes de Trabajo
export const apiOrdenesTrabajo = {
  list: () => apiRequest('repuestos/api_ordenes_trabajo.php'),
  get: (id: number|string) => apiRequest(`repuestos/api_ordenes_trabajo.php?id=${id}`),
  create: (data: any) => apiRequest('repuestos/api_ordenes_trabajo.php', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number|string, data: any) => {
    const params = new URLSearchParams();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.append(key, String(value));
    });
    return apiRequest(`repuestos/api_ordenes_trabajo.php?id=${id}`, { method: 'PUT', body: params });
  },
  delete: (id: number|string) => apiRequest(`repuestos/api_ordenes_trabajo.php?id=${id}`, { method: 'DELETE' }),
};

// CRUD Items de Órdenes de Trabajo
export const apiOrdenTrabajoItems = {
  list: (orden_id?: number|string) => orden_id
    ? apiRequest(`repuestos/api_orden_trabajo_items.php?orden_id=${orden_id}`)
    : apiRequest('repuestos/api_orden_trabajo_items.php'),
  get: (id: number|string) => apiRequest(`repuestos/api_orden_trabajo_items.php?id=${id}`),
  create: (data: any) => apiRequest('repuestos/api_orden_trabajo_items.php', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: number|string, data: any) => apiRequest(`repuestos/api_orden_trabajo_items.php?id=${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: number|string) => apiRequest(`repuestos/api_orden_trabajo_items.php?id=${id}`, { method: 'DELETE' }),
};

