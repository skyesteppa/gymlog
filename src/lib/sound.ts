// Geluid voor de rusttimer. iOS laat geluid alleen toe na een tik van de gebruiker,
// daarom "ontgrendelen" we het geluid bij elke tik op een knop.

let ctx: AudioContext | null = null

type AudioSessionNav = Navigator & { audioSession?: { type: string } }

export function unlockAudio() {
  try {
    const nav = navigator as AudioSessionNav
    // Safari 17+: speel ook af als de iPhone op stil staat (indien ondersteund).
    if (nav.audioSession && nav.audioSession.type !== 'playback') nav.audioSession.type = 'playback'
  } catch {
    /* niet ondersteund */
  }
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      ctx = new AC()
    }
    if (ctx.state !== 'running') void ctx.resume()
    // Een stil geluidje speelt het kanaal vrij op iOS
    const buf = ctx.createBuffer(1, 1, 22050)
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(ctx.destination)
    src.start(0)
  } catch {
    /* geen geluid mogelijk */
  }
}

/** Drie korte piepjes. */
export function beep() {
  if (!ctx) return
  try {
    if (ctx.state !== 'running') void ctx.resume()
    const t0 = ctx.currentTime + 0.05
    for (let i = 0; i < 3; i++) {
      const t = t0 + i * 0.28
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'square'
      osc.frequency.value = i === 2 ? 1320 : 880
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.35, t + 0.01)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t)
      osc.stop(t + 0.22)
    }
  } catch {
    /* negeren */
  }
}
