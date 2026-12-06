import type { Product } from '../domain/types'

/**
 * v1 → v2: у продукта появилось «цена не указана» (null).
 * В v1 продукт, созданный прямо из рецепта, получал цену 0 — и молча удешевлял изделие.
 * Ноль оставляем только воде; если что-то ещё и правда бесплатное, приложение
 * попросит указать цену — достаточно вписать 0. Ошибиться в эту сторону безопасно.
 */
export function migrateProductV1(p: Product): Product {
  if (p.packPrice === 0 && !/вод/i.test(p.name)) return { ...p, packPrice: null }
  return p
}
