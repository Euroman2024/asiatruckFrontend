import { config } from './config'

/**
 * Agrega el token de sesión a TODAS las peticiones que van al backend PHP,
 * sin importar desde qué página o helper se hagan (fetch directo, apiRequest, apiClient...).
 * Si el backend responde 401 (sesión inválida o vencida), limpia la sesión y lleva al login.
 */

const CLAVES_SESION = [config.auth.tokenKey, 'user_data', 'login_time', 'last_verified']

function urlDe(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.href
  return input.url
}

export function instalarFetchConSesion() {
  if (typeof window === 'undefined') return
  const w = window as typeof window & { __fetchConSesion?: boolean }
  if (w.__fetchConSesion) return
  w.__fetchConSesion = true

  const fetchOriginal = window.fetch.bind(window)

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = urlDe(input)
    if (!url.startsWith(config.backendUrl)) {
      return fetchOriginal(input, init)
    }

    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
    const token = localStorage.getItem(config.auth.tokenKey)
    if (token && !headers.has('Authorization')) {
      headers.set('Authorization', `Bearer ${token}`)
    }

    const respuesta = await fetchOriginal(input, { ...init, headers })

    // api_auth.php maneja sus propios errores (credenciales incorrectas, verificación de token)
    if (respuesta.status === 401 && !url.includes('api_auth.php')) {
      CLAVES_SESION.forEach((clave) => localStorage.removeItem(clave))
      if (window.location.pathname !== '/login') {
        window.location.href = '/login'
      }
    }

    return respuesta
  }
}
