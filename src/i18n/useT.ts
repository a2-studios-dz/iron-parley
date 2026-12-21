import { useProfileStore } from '../store/profileStore'
import { translate } from './index'

/** Reactive translator: re-renders when the language setting changes. */
export function useT(): (key: string, vars?: Record<string, string | number>) => string {
  const language = useProfileStore((s) => s.language)
  return (key, vars) => translate(language, key, vars)
}
