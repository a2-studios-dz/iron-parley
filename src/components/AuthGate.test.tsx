import { afterEach, describe, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { AuthGate } from './AuthGate'
import { AuthDialog } from './AuthEntry'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const panel = () => document.querySelector<HTMLElement>('[data-auth-gate-panel]')!
const overlay = () => document.querySelector<HTMLElement>('[data-auth-gate]')!

describe('AuthGate', () => {
  test('sign in / sign up comes first and guest is a smaller secondary choice', () => {
    render(<AuthGate onGuest={() => {}} />)
    expect(screen.getByRole('button', { name: 'Sign up' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy()
    const guest = document.querySelector<HTMLElement>('[data-auth-guest-continue]')!
    expect(guest.textContent).toMatch(/continue as guest/i)
    // Secondary: small type, no primary gradient.
    expect(guest.className).toContain('text-[11px]')
    expect(guest.className).not.toContain('bg-gradient-to-b')
    // Primary tabs are large.
    expect(screen.getByRole('button', { name: 'Sign up' }).className).toContain('text-[16px]')
  })

  test('the guest link is the only way past the gate', () => {
    const onGuest = vi.fn()
    render(<AuthGate onGuest={onGuest} />)
    fireEvent.click(document.querySelector('[data-auth-guest-continue]')!)
    expect(onGuest).toHaveBeenCalledTimes(1)
  })

  test('the panel is portalled out of any scaled ancestor', () => {
    render(
      <div style={{ transform: 'scale(0.35)' }}>
        <AuthGate onGuest={() => {}} />
      </div>,
    )
    // A CSS transform on an ancestor would make position:fixed (and all type)
    // scale with it. The portal puts the gate directly under <body> instead.
    expect(overlay().parentElement).toBe(document.body)
    expect(overlay().closest('[style*="scale"]')).toBeNull()
  })

  test('a keyboard-open viewport keeps the panel size and scrolls the overlay', () => {
    render(<AuthGate onGuest={() => {}} />)
    const before = {
      widthClass: panel().className,
      maxHeight: panel().style.maxHeight,
    }
    // Simulate the on-screen keyboard: the viewport height collapses.
    const original = window.innerHeight
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 200 })
    fireEvent(window, new Event('resize'))

    expect(panel().className).toBe(before.widthClass)
    expect(panel().style.maxHeight).toBe(before.maxHeight)
    // The overlay, not the panel, absorbs the reduced height.
    expect(overlay().className).toContain('overflow-y-auto')
    expect(panel().className).toContain('w-[620px]')
    // Type and fields are fixed pixels, never vh-derived.
    expect(document.querySelector('#auth-username')!.className).toContain('text-[20px]')

    Object.defineProperty(window, 'innerHeight', { configurable: true, value: original })
    fireEvent(window, new Event('resize'))
  })

  test('the in-menu dialog uses the same portal and fixed panel', () => {
    render(<AuthDialog hint={null} onClose={() => {}} />)
    const dialog = document.querySelector<HTMLElement>('[data-auth-dialog]')!
    expect(dialog.parentElement?.parentElement?.parentElement).toBe(document.body)
    expect(dialog.className).toContain('w-[600px]')
    expect(dialog.className).not.toMatch(/\d+vh/)
    expect(dialog.style.maxHeight).toBe('calc(100dvh - 16px)')
  })
})
