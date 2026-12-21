// Geluid voor de rusttimer, zonder je muziek te onderbreken.
// iOS: de audiosessie staat op "ambient" → het piepje mengt met Spotify/Apple Music in plaats van
// ze te stoppen. (Nadeel: met de stille modus aan hoor je het piepje niet; het grote scherm "Rust voorbij"
// blijft altijd verschijnen.)

let ctx: AudioContext | null = null
let unlocked = false

type AudioSessionNav = Navigator & { audioSession?: { type: string } }

function mixWithMusic() {
  try {
    const nav = navigator as AudioSessionNav
    // "ambient" = mixen met andere audio; nooit "playback", dat stopt je muziek
    if (nav.audioSession && nav.audioSession.type !== 'ambient') nav.audioSession.type = 'ambient'
  } catch {
    /* niet ondersteund */
  }
}

/** Geluid vrijgeven (iOS vereist een tik). Eén keer is genoeg; daarna niets meer aan de audiosessie doen. */
export function unlockAudio() {
  mixWithMusic()
  if (unlocked && ctx) {
    if (ctx.state === 'suspended') void ctx.resume()
    return
  }
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx = ctx ?? new AC()
    void ctx.resume()
    // Een stil geluidje speelt het kanaal vrij op iOS (alleen de eerste keer)
    const buf = ctx.createBuffer(1, 1, 22050)
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(ctx.destination)
    src.start(0)
    unlocked = true
    // Meteen weer pauzeren: een draaiende audiocontext houdt anders de audiosessie bezet
    window.setTimeout(() => void ctx?.suspend(), 300)
  } catch {
    /* geen geluid mogelijk */
  }
}

/** Drie korte piepjes, gemengd met je muziek. */
export function beep() {
  if (!ctx) return
  mixWithMusic()
  const c = ctx
  void c.resume().then(() => {
    try {
      const t0 = c.currentTime + 0.05
      for (let i = 0; i < 3; i++) {
        const t = t0 + i * 0.28
        const osc = c.createOscillator()
        const gain = c.createGain()
        osc.type = 'square'
        osc.frequency.value = i === 2 ? 1320 : 880
        gain.gain.setValueAtTime(0.0001, t)
        gain.gain.exponentialRampToValueAtTime(0.35, t + 0.01)
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2)
        osc.connect(gain).connect(c.destination)
        osc.start(t)
        osc.stop(t + 0.22)
      }
      // Na het piepen de audio weer vrijgeven, zodat je muziek-app ongestoord blijft
      window.setTimeout(() => void c.suspend(), 1400)
    } catch {
      /* negeren */
    }
  })
}

/** Eén zacht toontje (einde van een stretch). */
export function chime(high = false) {
  if (!ctx) return
  mixWithMusic()
  const c = ctx
  void c.resume().then(() => {
    try {
      const t = c.currentTime + 0.03
      const osc = c.createOscillator()
      const gain = c.createGain()
      osc.type = 'sine'
      osc.frequency.value = high ? 1046 : 784
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.4, t + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45)
      osc.connect(gain).connect(c.destination)
      osc.start(t)
      osc.stop(t + 0.5)
      window.setTimeout(() => void c.suspend(), 900)
    } catch {
      /* negeren */
    }
  })
}
