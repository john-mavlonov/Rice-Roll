// The audio clock runs the entire sequence without JavaScript timers between notes.
export function makeOrderChime(context: AudioContext) {
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, rate, rate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < rate; i++) {
    const t = i / rate
    const note = t < 0.28 ? t : t - 0.28
    if (note > 0.22) continue
    const pitch = t < 0.28 ? 740 : 988
    const envelope = Math.min(1, note / 0.012, (0.22 - note) / 0.035)
    data[i] = 0.32 * envelope * Math.exp(-5 * note) * Math.sin(2 * Math.PI * pitch * note)
  }
  return buffer
}
