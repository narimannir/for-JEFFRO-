export type SoundName = 'click' | 'collect' | 'hit' | 'win' | 'lose' | 'start'

let audioContext: AudioContext | null = null

export function unlockAudio() {
  if (typeof window === 'undefined') return
  if (!audioContext) {
    const AudioContextClass = window.AudioContext
    if (AudioContextClass) audioContext = new AudioContextClass()
  }
  if (audioContext?.state === 'suspended') void audioContext.resume()
}

function tone(
  frequency: number,
  duration: number,
  options: {
    type?: OscillatorType
    volume?: number
    delay?: number
    endFrequency?: number
  } = {},
) {
  if (!audioContext) return

  const { type = 'square', volume = 0.025, delay = 0, endFrequency } = options
  const start = audioContext.currentTime + delay
  const oscillator = audioContext.createOscillator()
  const gain = audioContext.createGain()

  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, start)
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration)

  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  oscillator.connect(gain)
  gain.connect(audioContext.destination)
  oscillator.start(start)
  oscillator.stop(start + duration + 0.02)
}

export function playSfx(name: SoundName, enabled = true) {
  if (!enabled || typeof window === 'undefined') return
  unlockAudio()
  if (!audioContext) return

  switch (name) {
    case 'click':
      tone(520, 0.06, { type: 'square', volume: 0.018, endFrequency: 680 })
      break
    case 'start':
      tone(392, 0.1, { volume: 0.022 })
      tone(523.25, 0.1, { volume: 0.022, delay: 0.09 })
      tone(659.25, 0.16, { volume: 0.024, delay: 0.18 })
      break
    case 'collect':
      tone(783.99, 0.08, { volume: 0.026 })
      tone(1046.5, 0.13, { volume: 0.024, delay: 0.065 })
      break
    case 'hit':
      tone(180, 0.16, { type: 'sawtooth', volume: 0.03, endFrequency: 72 })
      tone(92, 0.18, { type: 'square', volume: 0.018, delay: 0.03, endFrequency: 48 })
      break
    case 'win':
      ;[523.25, 659.25, 783.99, 1046.5].forEach((note, index) => {
        tone(note, index === 3 ? 0.38 : 0.14, { volume: 0.026, delay: index * 0.12 })
      })
      tone(1318.51, 0.42, { type: 'triangle', volume: 0.02, delay: 0.5 })
      break
    case 'lose':
      tone(392, 0.18, { type: 'triangle', volume: 0.024, endFrequency: 330 })
      tone(293.66, 0.2, { type: 'triangle', volume: 0.022, delay: 0.16, endFrequency: 220 })
      tone(196, 0.35, { type: 'triangle', volume: 0.02, delay: 0.34, endFrequency: 130 })
      break
  }
}
