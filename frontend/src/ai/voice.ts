// Only these three coarse categories can enter a request. Never add excerpts,
// identifiers, exact measurements or sample vocabulary to the prompt.
const lengths = ['多用短句', '以中等长度句子为主', '常用较长的复句']
const pauses = ['句中停顿较少', '适度分句', '常用多个分句衔接']
const people = ['有第一人称叙述', '少用第一人称']

export function isVoice(value?: string) {
  const labels = value?.split('，')
  return labels?.length === 3 &&
    lengths.includes(labels[0]) && pauses.includes(labels[1]) && people.includes(labels[2])
}

export function voiceProfile(sample: string): string | undefined {
  const clean = sample.trim().replace(/(\d)\.(?=\d)/gu, '$1·')
  const sentences = clean.split(/[。！？!?]+|\.+(?=\s|$)/u).slice(0, -1)
    .map(s => s.replace(/\s+/gu, '')).filter(s => /[\p{L}\p{N}]/u.test(s))
  const text = sentences.join('')
  if ([...text].length < 30 || sentences.length < 2) return undefined
  const average = text.length / sentences.length
  const pauseRate = (text.match(/[，,；;：:、]/gu)?.length ?? 0) / sentences.length
  const first = /我(?:们|(?![国校方院]))|本人|笔者|\b(?:I|we|my|our)\b/iu.test(sample)
  return [
    lengths[average < 19 ? 0 : average <= 36 ? 1 : 2],
    pauses[pauseRate < 0.7 ? 0 : pauseRate < 2 ? 1 : 2],
    people[first ? 0 : 1],
  ].join('，')
}
