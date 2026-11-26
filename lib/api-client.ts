import { config, buildApiUrl } from './config';

// API Helper para manejar requests con JWT
class ApiClient {
  private baseUrl: string;

  constructor(baseUrl?: string) {
    this.baseUrl = baseUrl || config.apiUrl;
  }

  private getAuthHeaders(): HeadersInit {
    const token = localStorage.getItem(config.auth.tokenKey);
    return {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    };
  }

  async get(endpoint: string): Promise<any> {
    try {
      const response = await fetch(`${this.baseUrl}/${endpoint}`, {
        method: 'GET',
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API GET Error:', error);
      throw error;
    }
  }

  async post(endpoint: string, data: any): Promise<any> {
    try {
      const response = await fetch(`${this.baseUrl}/${endpoint}`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API POST Error:', error);
      throw error;
    }
  }

  async put(endpoint: string, data: any): Promise<any> {
    try {
      const response = await fetch(`${this.baseUrl}/${endpoint}`, {
        method: 'PUT',
        headers: this.getAuthHeaders(),
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API PUT Error:', error);
      throw error;
    }
  }

  async delete(endpoint: string): Promise<any> {
    try {
      const response = await fetch(`${this.baseUrl}/${endpoint}`, {
        method: 'DELETE',
        headers: this.getAuthHeaders(),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('API DELETE Error:', error);
      throw error;
    }
  }

  // Métodos específicos para el sistema de proformas
  async getClientes() {
    return this.get(config.endpoints.api.clientes);
  }

  async getProformas() {
    return this.get(config.endpoints.api.proformas);
  }

  async getRepuestos() {
    return this.get(config.endpoints.api.repuestos);
  }

  async getVehiculos() {
    return this.get(config.endpoints.api.vehiculos);
  }

  async getEntidades() {
    return this.get(config.endpoints.api.entidades);
  }

  async createProforma(proforma: any) {
    return this.post(config.endpoints.api.proformas, proforma);
  }

  async updateProforma(id: number, proforma: any) {
    return this.put(`${config.endpoints.api.proformas}?id=${id}`, proforma);
  }

  async deleteProforma(id: number) {
    return this.delete(`${config.endpoints.api.proformas}?id=${id}`);
  }

  // Métodos de autenticación
  async login(email: string, password: string) {
    return this.post(config.endpoints.auth.login, { email, password });
  }

  async verifyToken() {
    return this.get(config.endpoints.auth.verify);
  }

  async refreshToken() {
    return this.post(config.endpoints.auth.refresh, {});
  }

  async logout() {
    return this.post(config.endpoints.auth.logout, {});
  }

  async getProfile() {
    return this.get(config.endpoints.auth.profile);
  }
}

// Instancia global del cliente API
export const apiClient = new ApiClient();

export default ApiClient;