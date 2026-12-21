import { describe, expect, test, vi } from 'vitest'
import { roomShareText, shareRoomCode } from './roomShare'

describe('private room code sharing', () => {
  test('the share text names the game and the code', () => {
    expect(roomShareText('ABCDE')).toBe('Iron Parley duel room: ABCDE')
  })

  test('the native share sheet wins when available', async () => {
    const share = vi.fn().mockResolvedValue(undefined)
    const copy = vi.fn().mockResolvedValue(undefined)
    await expect(shareRoomCode('ABCDE', { share, copy })).resolves.toBe('shared')
    expect(share).toHaveBeenCalledWith({ title: 'Iron Parley', text: 'Iron Parley duel room: ABCDE' })
    expect(copy).not.toHaveBeenCalled()
  })

  test('the clipboard is the fallback when sharing is unavailable', async () => {
    const copy = vi.fn().mockResolvedValue(undefined)
    await expect(shareRoomCode('ABCDE', { copy })).resolves.toBe('copied')
    expect(copy).toHaveBeenCalledWith('ABCDE')
  })

  test('a failing share falls back to the clipboard', async () => {
    const share = vi.fn().mockRejectedValue(new Error('not supported'))
    const copy = vi.fn().mockResolvedValue(undefined)
    await expect(shareRoomCode('ABCDE', { share, copy })).resolves.toBe('copied')
  })

  test('a cancelled share is not silently copied', async () => {
    const share = vi.fn().mockRejectedValue(Object.assign(new Error('cancel'), { name: 'AbortError' }))
    const copy = vi.fn().mockResolvedValue(undefined)
    await expect(shareRoomCode('ABCDE', { share, copy })).resolves.toBe('failed')
    expect(copy).not.toHaveBeenCalled()
  })

  test('the legacy copy path is the last resort', async () => {
    const copy = vi.fn().mockRejectedValue(new Error('denied'))
    const legacyCopy = vi.fn().mockReturnValue(true)
    await expect(shareRoomCode('ABCDE', { copy, legacyCopy })).resolves.toBe('copied')
    expect(legacyCopy).toHaveBeenCalledWith('ABCDE')
  })

  test('everything failing reports failure', async () => {
    await expect(shareRoomCode('ABCDE', {})).resolves.toBe('failed')
  })
})
