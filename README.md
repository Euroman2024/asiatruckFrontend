# Asiatruk — Frontend del sistema de proformas

Aplicación Next.js del sistema de proformas, órdenes de trabajo, inventario (kárdex) y mensajes internos de Asiatruk.
El backend PHP está en el repositorio `asiatruckBackend`.

## Desarrollo

```bash
cp .env.example .env      # y ajusta la dirección del backend
pnpm install
pnpm dev                  # http://localhost:3002
```

## Variables de entorno

| Variable | Ejemplo | Uso |
|---|---|---|
| `NEXT_PUBLIC_BACKEND_URL` | `https://tu-dominio/proformas/asiatruk` | Dirección del backend PHP |
| `NEXT_PUBLIC_EMPRESAS` | `asiatruk` | Empresas que se pueden elegir al iniciar sesión (con una sola, no se muestra el selector) |

En Vercel se configuran en **Settings → Environment Variables**. El archivo `.env` nunca se sube a git.

## Despliegue

```bash
pnpm build
pnpm start
```

La dirección pública del frontend debe estar en `origenes_permitidos` del backend (`repuestos/configuracion.php`).
