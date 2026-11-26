import type React from "react"
import "@/app/globals.css"
import { ThemeProvider } from "@/components/theme-provider"
import { GlobalNavigation } from "@/components/global-navigation"
import { AuthProvider } from "@/lib/auth-context"
import { ProtectedWrapper } from "@/components/protected-wrapper"
import { validateEnvironment } from "@/lib/config"
import { Toaster } from "@/components/ui/toaster"

// Validar variables de entorno al inicio
validateEnvironment()

export const metadata = {
  title: "Sistema de Gestión de Proformas",
  description: "Sistema para la gestión de proformas de repuestos de vehículos",
    generator: 'v0.dev'
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <AuthProvider>
            <ProtectedWrapper>
              <GlobalNavigation />
              <main className="flex-1">
                {children}
              </main>
            </ProtectedWrapper>
          </AuthProvider>
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  )
}
