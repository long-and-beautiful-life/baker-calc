import { useSyncExternalStore } from 'react'

/** Брейкпоинты синхронизированы с CSS (@media) в layout.css и recipe.css */
export const BP_TABLET = '(min-width: 700px)'

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query)
      mql.addEventListener('change', onChange)
      return () => mql.removeEventListener('change', onChange)
    },
    () => window.matchMedia(query).matches,
  )
}
