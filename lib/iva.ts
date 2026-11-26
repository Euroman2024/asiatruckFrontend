/** IVA vigente en Ecuador. Es el mismo valor que usa el backend (inventario_lib.php). */
export const IVA = 0.15

/** Valor con el 15 % de IVA aplicado, redondeado a centavos */
export function conIva(valor: number | string | null | undefined): number {
  const n = Number(valor)
  if (!Number.isFinite(n)) return 0
  return Math.round(n * (1 + IVA) * 100) / 100
}

/** Formato de moneda: $1.234,56 */
export function dinero(valor: number | string | null | undefined, decimales = 2): string {
  const n = Number(valor)
  return `$${(Number.isFinite(n) ? n : 0).toLocaleString("es-EC", { minimumFractionDigits: decimales, maximumFractionDigits: decimales })}`
}
