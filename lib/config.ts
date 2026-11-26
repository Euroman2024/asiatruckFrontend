const rawBackendUrl = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost/proformas/asiatruckBackend';
const cleanBackendUrl = rawBackendUrl.replace(/\/$/, "");

// Configuración centralizada de variables de entorno
export const config = {
  // URLs del backend
  backendUrl: cleanBackendUrl,
  apiUrl: `${cleanBackendUrl}/repuestos`,
  
  // Configuración de autenticación
  auth: {
    tokenKey: 'auth_token',
    refreshTokenKey: 'refresh_token',
  },
  
  // Configuración de la aplicación
  app: {
    name: 'Sistema de Gestión de Proformas Euroman',
    version: '1.0.0',
    environment: process.env.NODE_ENV || 'development',
  },
  
  // URLs de endpoints específicos
  endpoints: {
    auth: {
      login: 'api_auth.php?action=login',
      verify: 'api_auth.php?action=verify',
      refresh: 'api_auth.php?action=refresh',
      logout: 'api_auth.php?action=logout',
      profile: 'api_auth.php?action=profile',
    },
    api: {
      clientes: 'api_clientes.php',
      proformas: 'api_proformas.php',
      repuestos: 'api_repuestos.php',
      vehiculos: 'api_vehiculos.php',
      entidades: 'api_entidades.php',
      proformaItems: 'api_proforma_items.php',
    }
  }
};

// Validar que las variables de entorno requeridas estén configuradas
export function validateEnvironment() {
  const required = ['NEXT_PUBLIC_BACKEND_URL'];
  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    console.warn('Variables de entorno faltantes:', missing);
    if (config.app.environment === 'production') {
      throw new Error(`Variables de entorno requeridas no configuradas: ${missing.join(', ')}`);
    }
  }
}

// Función helper para construir URLs de API
export function buildApiUrl(endpoint: string): string {
  return `${config.apiUrl}/${endpoint}`;
}

// Función helper para construir URLs del backend
export function buildBackendUrl(path: string): string {
  return `${config.backendUrl}/${path}`;
}

export default config;