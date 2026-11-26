"use client"

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { config, buildApiUrl } from './config'
import { instalarFetchConSesion } from './auth-fetch'

// Antes de que cualquier página haga peticiones: todas llevarán el token de sesión
instalarFetchConSesion()

/** Empresas que usan el sistema; cada una trabaja con su propia base de datos */
export type Empresa = 'euroman' | 'asiatruk'

interface User {
  id: number
  nombre: string
  email: string
  rol: 'superadmin' | 'admin' | 'vendedor' | 'consulta'
  empresa: Empresa
  empresa_nombre: string
  /** Funciones nuevas activas para la empresa (ingresos y egresos, página web...) */
  modulos: Record<string, boolean>
}

interface AuthContextType {
  user: User | null
  token: string | null
  login: (email: string, password: string, empresa: Empresa) => Promise<{ success: boolean; message: string }>
  logout: () => void
  loading: boolean
  isAuthenticated: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const API_BASE_URL = config.apiUrl

  useEffect(() => {
    // Verificar si hay un token guardado al cargar la aplicación
    const savedToken = localStorage.getItem(config.auth.tokenKey)
    const savedUser = localStorage.getItem('user_data')
    
    if (savedToken && savedUser) {
      try {
        // Cargar inmediatamente los datos guardados (sesiones permanentes)
        const userData = JSON.parse(savedUser)
        setUser(userData)
        setToken(savedToken)
        setLoading(false) // Establecer loading false inmediatamente
        
        // Verificar token en segundo plano después de un pequeño delay
        setTimeout(() => {
          verifyToken(savedToken)
        }, 1000)
      } catch (error) {
        console.error('Error parsing saved user data:', error)
        localStorage.removeItem('user_data')
        localStorage.removeItem(config.auth.tokenKey)
        setLoading(false)
      }
    } else if (savedToken) {
      // Solo token, cargar optimista y verificar después
      setToken(savedToken)
      setLoading(false)
      setTimeout(() => {
        verifyToken(savedToken)
      }, 1000)
    } else {
      // No hay datos guardados
      setLoading(false)
    }
  }, [])

  const verifyToken = async (tokenToVerify: string, retryCount = 0) => {
    try {
      const response = await fetch(buildApiUrl(config.endpoints.auth.verify), {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${tokenToVerify}`,
          'Content-Type': 'application/json',
          'ngrok-skip-browser-warning': 'any'
        },
      })

      const data = await response.json()

      if (data.success && data.valid) {
        // Solo actualizar si no están ya cargados (para evitar parpadeos)
        if (!token || !user) {
          setToken(tokenToVerify)
          setUser(data.user)
          setLoading(false)
        }
        localStorage.setItem(config.auth.tokenKey, tokenToVerify)
        localStorage.setItem('user_data', JSON.stringify(data.user))
        localStorage.setItem('last_verified', new Date().toISOString())
      } else {
        // Token inválido, limpiar localStorage
        localStorage.removeItem(config.auth.tokenKey)
        localStorage.removeItem('user_data')
        localStorage.removeItem('login_time')
        localStorage.removeItem('last_verified')
        setToken(null)
        setUser(null)
        setLoading(false)
      }
    } catch (error) {
      console.log('Error verificando token (modo silencioso):', error instanceof Error ? error.message : 'Error desconocido')
      
      // Para sesiones permanentes, mantener la sesión local en caso de problemas de red
      const savedUser = localStorage.getItem('user_data')
      
      if (savedUser && retryCount < 5) {
        try {
          const userData = JSON.parse(savedUser)
          // Solo establecer si no están ya cargados
          if (!user || !token) {
            setUser(userData)
            setToken(tokenToVerify)
            setLoading(false)
          }
          
          // Reintentar verificación en 30 segundos (menos agresivo)
          setTimeout(() => {
            verifyToken(tokenToVerify, retryCount + 1)
          }, 30000)
          
          return
        } catch (parseError) {
          console.error('Error parsing saved user data:', parseError)
        }
      }
      
      // Solo limpiar después de muchos intentos fallidos y solo si no hay usuario cargado
      if (retryCount >= 5 && (!user && !token)) {
        localStorage.removeItem(config.auth.tokenKey)
        localStorage.removeItem('user_data')
        localStorage.removeItem('login_time')
        localStorage.removeItem('last_verified')
        setToken(null)
        setUser(null)
      }
      setLoading(false)
    }
  }

  // Función para verificar si el token está próximo a expirar y renovarlo
  // DESHABILITADO - Las sesiones son permanentes ahora
  const checkTokenExpiration = async () => {
    // No verificar expiración ya que los tokens son permanentes
    return
  }

  // Heartbeat para mantener conexión (opcional ya que las sesiones son permanentes)
  useEffect(() => {
    if (token && user) {
      // Heartbeat opcional cada 10 minutos solo para mantener estadísticas
      const heartbeatInterval = setInterval(async () => {
        try {
          const response = await fetch(buildApiUrl(config.endpoints.auth.verify), {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
              'ngrok-skip-browser-warning': 'any'
            },
          })
          
          if (response.ok) {
            localStorage.setItem('last_verified', new Date().toISOString())
          }
        } catch (error) {
          // Ignorar errores de heartbeat ya que las sesiones no expiran
          console.log('Heartbeat optional ping failed')
        }
      }, 10 * 60 * 1000) // 10 minutos
      
      return () => {
        clearInterval(heartbeatInterval)
      }
    }
  }, [token, user])

  const login = async (email: string, password: string, empresa: Empresa): Promise<{ success: boolean; message: string }> => {
    setLoading(true)
    try {
      const response = await fetch(buildApiUrl(config.endpoints.auth.login), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email,
          password,
          empresa,
        }),
      })

      const data = await response.json()

      if (data.success) {
        setToken(data.token)
        setUser(data.user)
        localStorage.setItem(config.auth.tokenKey, data.token)
        localStorage.setItem('user_data', JSON.stringify(data.user))
        localStorage.setItem('login_time', new Date().toISOString())
        return { success: true, message: data.message }
      } else {
        return { success: false, message: data.message }
      }
    } catch (error) {
      console.error('Error en login:', error)
      return { success: false, message: 'Error de conexión. Verifica tu conexión a internet.' }
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      if (token) {
        await fetch(buildApiUrl(config.endpoints.auth.logout), {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
        })
      }
    } catch (error) {
      console.error('Error en logout:', error)
    } finally {
      // Limpiar estado local siempre
      setToken(null)
      setUser(null)
      localStorage.removeItem(config.auth.tokenKey)
      localStorage.removeItem('user_data')
      localStorage.removeItem('login_time')
    }
  }

  const value: AuthContextType = {
    user,
    token,
    login,
    logout,
    loading,
    isAuthenticated: !!token && !!user,
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}

export type { User, AuthContextType }