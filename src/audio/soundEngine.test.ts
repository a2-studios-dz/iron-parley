/**
 * Background-lifecycle regression for the audio engine.
 *
 * Runs against a tiny Web Audio mock: when the document goes hidden the
 * AudioContext must suspend, and it may only resume when it comes back if the
 * score was actually playing. If nothing was playing, returning stays silent.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

class MockParam {
  value = 0
  setTargetAtTime() {
    return this
  }
  setValueAtTime() {
    return this
  }
  linearRampToValueAtTime() {
    return this
  }
  exponentialRampToValueAtTime() {
    return this
  }
  cancelScheduledValues() {
    return this
  }
}

class MockNode {
  connect() {
    return this
  }
  disconnect() {}
}

class MockGain extends MockNode {
  gain = new MockParam()
}

class MockOscillator extends MockNode {
  type = 'sine'
  frequency = new MockParam()
  detune = new MockParam()
  start() {}
  stop() {}
}

class MockBufferSource extends MockNode {
  buffer: unknown = null
  loop = false
  playbackRate = new MockParam()
  start() {}
  stop() {}
}

class MockFilter extends MockNode {
  type = 'lowpass'
  frequency = new MockParam()
  Q = new MockParam()
  gain = new MockParam()
}

class MockCompressor extends MockNode {
  threshold = new MockParam()
  knee = new MockParam()
  ratio = new MockParam()
  attack = new MockParam()
  release = new MockParam()
}

class MockAudioContext {
  static instances: MockAudioContext[] = []
  state: 'running' | 'suspended' | 'closed' = 'running'
  currentTime = 0
  sampleRate = 44100
  destination = new MockNode()
  suspendCalls = 0
  resumeCalls = 0

  constructor() {
    MockAudioContext.instances.push(this)
  }
  createGain() {
    return new MockGain()
  }
  createOscillator() {
    return new MockOscillator()
  }
  createBufferSource() {
    return new MockBufferSource()
  }
  createBiquadFilter() {
    return new MockFilter()
  }
  createDynamicsCompressor() {
    return new MockCompressor()
  }
  createBuffer(_channels: number, length: number) {
    return { length, getChannelData: () => new Float32Array(length) }
  }
  decodeAudioData() {
    return Promise.reject(new Error('no decoder in the mock'))
  }
  suspend() {
    this.state = 'suspended'
    this.suspendCalls += 1
    return Promise.resolve()
  }
  resume() {
    this.state = 'running'
    this.resumeCalls += 1
    return Promise.resolve()
  }
}

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => state === 'hidden' })
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('soundEngine background lifecycle', () => {
  beforeEach(() => {
    vi.resetModules()
    MockAudioContext.instances = []
    ;(window as unknown as { AudioContext: unknown }).AudioContext = MockAudioContext
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })))
    setVisibility('visible')
  })

  afterEach(() => {
    delete (window as { AudioContext?: unknown }).AudioContext
    vi.unstubAllGlobals()
    setVisibility('visible')
  })

  it('suspends when hidden and resumes when visible only because music was playing', async () => {
    const { soundEngine } = await import('./soundEngine')
    soundEngine.init()
    soundEngine.unlock()
    soundEngine.setScene('menu')
    await flush()

    const ctx = MockAudioContext.instances[0]
    expect(soundEngine.playback.musicPlaying).toBe(true)
    expect(ctx.state).toBe('running')

    setVisibility('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(soundEngine.playback.backgrounded).toBe(true)
    expect(ctx.state).toBe('suspended')
    expect(ctx.suspendCalls).toBe(1)

    setVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(soundEngine.playback.backgrounded).toBe(false)
    expect(ctx.state).toBe('running')
    expect(ctx.resumeCalls).toBe(1)
  })

  it('stays silent after returning when nothing was playing', async () => {
    const { soundEngine } = await import('./soundEngine')
    soundEngine.init()
    soundEngine.unlock()
    soundEngine.setScene('menu')
    await flush()
    soundEngine.stopMusic()

    const ctx = MockAudioContext.instances[0]
    expect(soundEngine.playback.musicPlaying).toBe(false)

    setVisibility('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(ctx.state).toBe('suspended')

    setVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    // Nothing was playing, so the context is not resumed and no bed restarts.
    expect(ctx.state).toBe('suspended')
    expect(soundEngine.playback.musicPlaying).toBe(false)
  })

  it('does not double-resume when blur and hidden overlap', async () => {
    const { soundEngine } = await import('./soundEngine')
    soundEngine.init()
    soundEngine.unlock()
    soundEngine.setScene('menu')
    await flush()

    const ctx = MockAudioContext.instances[0]

    setVisibility('hidden')
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('blur'))
    expect(ctx.suspendCalls).toBe(1)

    // Visible again, but the window is still blurred: must stay suspended.
    setVisibility('visible')
    document.dispatchEvent(new Event('visibilitychange'))
    expect(ctx.state).toBe('suspended')

    window.dispatchEvent(new Event('focus'))
    expect(ctx.state).toBe('running')
    expect(ctx.resumeCalls).toBe(1)
  })
})
