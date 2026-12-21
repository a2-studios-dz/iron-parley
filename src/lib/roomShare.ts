/**
 * Sharing a private-room code.
 * Prefers the native share sheet (mobile), then the clipboard, then the old
 * execCommand copy. The dependency injection keeps it testable in jsdom.
 */

export type ShareOutcome = 'shared' | 'copied' | 'failed'

export const roomShareText = (code: string): string => `Iron Parley duel room: ${code}`

export interface ShareDeps {
  share?: (data: { title: string; text: string }) => Promise<void>
  copy?: (text: string) => Promise<void>
  legacyCopy?: (text: string) => boolean
}

const browserDeps = (): ShareDeps => ({
  share:
    typeof navigator !== 'undefined' && typeof navigator.share === 'function'
      ? (data) => navigator.share(data)
      : undefined,
  copy:
    typeof navigator !== 'undefined' && navigator.clipboard?.writeText
      ? (text) => navigator.clipboard.writeText(text)
      : undefined,
  legacyCopy:
    typeof document !== 'undefined'
      ? (text) => {
          const area = document.createElement('textarea')
          area.value = text
          area.setAttribute('readonly', '')
          area.style.position = 'fixed'
          area.style.opacity = '0'
          document.body.appendChild(area)
          area.select()
          const ok = document.execCommand('copy')
          document.body.removeChild(area)
          return ok
        }
      : undefined,
})

export async function shareRoomCode(
  code: string,
  deps: ShareDeps = browserDeps(),
): Promise<ShareOutcome> {
  const text = roomShareText(code)
  if (deps.share) {
    try {
      await deps.share({ title: 'Iron Parley', text })
      return 'shared'
    } catch (err) {
      // A deliberate cancel is not an error; anything else falls back to copy.
      if ((err as Error)?.name === 'AbortError') return 'failed'
    }
  }
  if (deps.copy) {
    try {
      await deps.copy(code)
      return 'copied'
    } catch {
      // fall through to the legacy path
    }
  }
  if (deps.legacyCopy?.(code)) return 'copied'
  return 'failed'
}
