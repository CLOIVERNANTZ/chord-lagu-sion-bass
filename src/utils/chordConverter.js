export const KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']

export const TIME_SIGNATURES = ['4/4', '3/4', '6/8', '2/4', '2/2', '9/8', '12/8']

// Exact diatonic & chromatic spellings for all 12 major keys (practical worship/Lagu Sion spellings)
const KEY_SCALES = {
  C: {
    '1': 'C', '#1': 'C#', 'b2': 'Db',
    '2': 'D', '#2': 'D#', 'b3': 'Eb',
    '3': 'E', 'b4': 'E', '#3': 'F',
    '4': 'F', '#4': 'F#', 'b5': 'Gb',
    '5': 'G', '#5': 'G#', 'b6': 'Ab',
    '6': 'A', '#6': 'A#', 'b7': 'Bb',
    '7': 'B', '#7': 'C', 'b1': 'B',
  },
  Db: {
    '1': 'Db', '#1': 'D', 'b2': 'D',
    '2': 'Eb', '#2': 'E', 'b3': 'E',
    '3': 'F', 'b4': 'F', '#3': 'Gb',
    '4': 'Gb', '#4': 'G', 'b5': 'G',
    '5': 'Ab', '#5': 'A', 'b6': 'A',
    '6': 'Bb', '#6': 'B', 'b7': 'B',
    '7': 'C', '#7': 'Db', 'b1': 'C',
  },
  D: {
    '1': 'D', '#1': 'D#', 'b2': 'Eb',
    '2': 'E', '#2': 'F', 'b3': 'F',
    '3': 'F#', 'b4': 'F#', '#3': 'G',
    '4': 'G', '#4': 'G#', 'b5': 'Ab',
    '5': 'A', '#5': 'A#', 'b6': 'Bb',
    '6': 'B', '#6': 'C', 'b7': 'C',
    '7': 'C#', '#7': 'D', 'b1': 'C#',
  },
  Eb: {
    '1': 'Eb', '#1': 'E', 'b2': 'E',
    '2': 'F', '#2': 'F#', 'b3': 'Gb',
    '3': 'G', 'b4': 'G', '#3': 'Ab',
    '4': 'Ab', '#4': 'A', 'b5': 'A',
    '5': 'Bb', '#5': 'B', 'b6': 'B',
    '6': 'C', '#6': 'C#', 'b7': 'Db',
    '7': 'D', '#7': 'Eb', 'b1': 'D',
  },
  E: {
    '1': 'E', '#1': 'F', 'b2': 'F',
    '2': 'F#', '#2': 'G', 'b3': 'G',
    '3': 'G#', 'b4': 'G#', '#3': 'A',
    '4': 'A', '#4': 'A#', 'b5': 'Bb',
    '5': 'B', '#5': 'C', 'b6': 'C',
    '6': 'C#', '#6': 'D', 'b7': 'D',
    '7': 'D#', '#7': 'E', 'b1': 'D#',
  },
  F: {
    '1': 'F', '#1': 'F#', 'b2': 'Gb',
    '2': 'G', '#2': 'G#', 'b3': 'Ab',
    '3': 'A', 'b4': 'A', '#3': 'Bb',
    '4': 'Bb', '#4': 'B', 'b5': 'B',
    '5': 'C', '#5': 'C#', 'b6': 'Db',
    '6': 'D', '#6': 'D#', 'b7': 'Eb',
    '7': 'E', '#7': 'F', 'b1': 'E',
  },
  Gb: {
    '1': 'Gb', '#1': 'G', 'b2': 'G',
    '2': 'Ab', '#2': 'A', 'b3': 'A',
    '3': 'Bb', 'b4': 'Bb', '#3': 'B',
    '4': 'B', '#4': 'C', 'b5': 'C',
    '5': 'Db', '#5': 'D', 'b6': 'D',
    '6': 'Eb', '#6': 'E', 'b7': 'E',
    '7': 'F', '#7': 'Gb', 'b1': 'F',
  },
  G: {
    '1': 'G', '#1': 'G#', 'b2': 'Ab',
    '2': 'A', '#2': 'A#', 'b3': 'Bb',
    '3': 'B', 'b4': 'B', '#3': 'C',
    '4': 'C', '#4': 'C#', 'b5': 'Db',
    '5': 'D', '#5': 'D#', 'b6': 'Eb',
    '6': 'E', '#6': 'F', 'b7': 'F',
    '7': 'F#', '#7': 'G', 'b1': 'F#',
  },
  Ab: {
    '1': 'Ab', '#1': 'A', 'b2': 'A',
    '2': 'Bb', '#2': 'B', 'b3': 'B',
    '3': 'C', 'b4': 'C', '#3': 'Db',
    '4': 'Db', '#4': 'D', 'b5': 'D',
    '5': 'Eb', '#5': 'E', 'b6': 'E',
    '6': 'F', '#6': 'F#', 'b7': 'Gb',
    '7': 'G', '#7': 'Ab', 'b1': 'G',
  },
  A: {
    '1': 'A', '#1': 'A#', 'b2': 'Bb',
    '2': 'B', '#2': 'C', 'b3': 'C',
    '3': 'C#', 'b4': 'C#', '#3': 'D',
    '4': 'D', '#4': 'D#', 'b5': 'Eb',
    '5': 'E', '#5': 'F', 'b6': 'F',
    '6': 'F#', '#6': 'G', 'b7': 'G',
    '7': 'G#', '#7': 'A', 'b1': 'G#',
  },
  Bb: {
    '1': 'Bb', '#1': 'B', 'b2': 'B',
    '2': 'C', '#2': 'C#', 'b3': 'Db',
    '3': 'D', 'b4': 'D', '#3': 'Eb',
    '4': 'Eb', '#4': 'E', 'b5': 'E',
    '5': 'F', '#5': 'F#', 'b6': 'Gb',
    '6': 'G', '#6': 'G#', 'b7': 'Ab',
    '7': 'A', '#7': 'Bb', 'b1': 'A',
  },
  B: {
    '1': 'B', '#1': 'C', 'b2': 'C',
    '2': 'C#', '#2': 'D', 'b3': 'D',
    '3': 'D#', 'b4': 'D#', '#3': 'E',
    '4': 'E', '#4': 'F', 'b5': 'F',
    '5': 'F#', '#5': 'G', 'b6': 'G',
    '6': 'G#', '#6': 'A', 'b7': 'A',
    '7': 'A#', '#7': 'B', 'b1': 'A#',
  },
}

// Matches a number chord token such as 1, 4, #4, 4#, b7, 6m, 2m7, 5/7, 1/3, #4dim, (5/7), and octave-dot notation like 7., 6., 1.
const CHORD_TOKEN_REGEX =
  /^(\(?)((?:[#b]?[1-7])|(?:[1-7]#))([.']?)(maj7|maj9|maj|min7|min|m7b5|m7|m9|m6|m|dim7|dim|aug|sus4|sus2|sus|add9|add2|7|9|11|13|6|°|\+)?(?:\/((?:[#b]?[1-7])|(?:[1-7]#))([.']?))?(\)?)$/

const AUX_CHORD_SYMBOLS = /^(\|\|?|-|\.|,|\/|N\.C\.|x\d+|\(\d+x\))$/i

function normalizeDegree(deg) {
  if (!deg) return ''
  // Normalize trailing sharp like "4#" -> "#4"
  if (deg.length === 2 && deg[1] === '#') {
    return '#' + deg[0]
  }
  return deg
}

export function getScaleReference(key) {
  const safeKey = KEY_SCALES[key] ? key : 'C'
  const scale = KEY_SCALES[safeKey]
  return ['1', '2', '3', '4', '#4', '5', '6', '7'].map((num) => ({
    number: num,
    letter: scale[num],
  }))
}

export function transposeKey(baseKey, semitones) {
  const idx = KEYS.indexOf(baseKey)
  if (idx === -1) return 'C'
  const nextIdx = ((idx + semitones) % 12 + 12) % 12
  return KEYS[nextIdx]
}

export function getSemitoneDiff(fromKey, toKey) {
  const a = KEYS.indexOf(fromKey)
  const b = KEYS.indexOf(toKey)
  if (a === -1 || b === -1) return 0
  let diff = b - a
  if (diff > 6) diff -= 12
  if (diff < -6) diff += 12
  return diff
}

export function convertNumberChordToken(token, key) {
  const scale = KEY_SCALES[key] || KEY_SCALES.C
  const match = token.match(CHORD_TOKEN_REGEX)
  if (!match) return token

  const [, openParen, rawRoot, _rootOctave, quality = '', rawBass, _bassOctave, closeParen] = match
  const rootNorm = normalizeDegree(rawRoot)
  const rootNote = scale[rootNorm] || rawRoot

  let result = `${openParen}${rootNote}${quality}`
  if (rawBass) {
    const bassNorm = normalizeDegree(rawBass)
    const bassNote = scale[bassNorm] || rawBass
    result += `/${bassNote}`
  }
  result += closeParen
  return result
}

/**
 * Converts a full chord line from number notation to letter chords while
 * anchoring each chord to its exact original starting column so syllable
 * alignment stays intact.
 */
export function convertChordLineToLetters(chordLine, key) {
  if (!chordLine) return ''
  let out = ''
  const tokenRegex = /\S+/g
  let match

  while ((match = tokenRegex.exec(chordLine)) !== null) {
    const token = match[0]
    const startCol = match.index
    const converted = convertNumberChordToken(token, key)

    if (out.length === 0) {
      out = ' '.repeat(startCol) + converted
    } else if (startCol > out.length) {
      out += ' '.repeat(startCol - out.length) + converted
    } else {
      // Ensure at least 1 space separator if a converted chord grew wider
      out += ' ' + converted
    }
  }

  return out
}

export function isSectionHeader(line) {
  const trimmed = line.trim()
  if (!trimmed) return false
  if (
    /^(reff|refrein|chorus|bait\s*\d*|verse\s*\d*|bridge|intro|outro|coda|ending|interlude|pre-chorus|tag)\s*:?$/i.test(
      trimmed
    )
  ) {
    return true
  }
  // Short label ending with colon, e.g. "Bait 1:" or "Bagian 2:"
  if (trimmed.length <= 24 && trimmed.endsWith(':') && !trimmed.includes(',')) {
    return true
  }
  return false
}

export function isChordLine(line) {
  const trimmed = line.trim()
  if (!trimmed) return false
  if (isSectionHeader(trimmed)) return false

  const tokens = trimmed.split(/\s+/)
  let hasChordDegree = false

  for (const token of tokens) {
    if (CHORD_TOKEN_REGEX.test(token)) {
      hasChordDegree = true
    } else if (AUX_CHORD_SYMBOLS.test(token)) {
      continue
    } else {
      return false
    }
  }

  return hasChordDegree
}

/**
 * Parses raw chord-over-lyric text into structured blocks for display & visual editing.
 */
export function parseSongContent(content) {
  const lines = (content || '').replace(/\r\n/g, '\n').split('\n')
  const blocks = []
  let idCounter = 1

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      blocks.push({ id: `blk-${idCounter++}`, type: 'spacer' })
      continue
    }

    if (isSectionHeader(line)) {
      blocks.push({
        id: `blk-${idCounter++}`,
        type: 'section',
        text: trimmed.endsWith(':') ? trimmed : `${trimmed}:`,
      })
      continue
    }

    if (isChordLine(line)) {
      const nextLine = i + 1 < lines.length ? lines[i + 1] : null
      if (
        nextLine !== null &&
        nextLine.trim() !== '' &&
        !isSectionHeader(nextLine) &&
        !isChordLine(nextLine)
      ) {
        blocks.push({
          id: `blk-${idCounter++}`,
          type: 'pair',
          chords: line.replace(/\s+$/, ''),
          lyrics: nextLine.replace(/\s+$/, ''),
        })
        i++ // consume paired lyric line
      } else {
        blocks.push({
          id: `blk-${idCounter++}`,
          type: 'chordOnly',
          chords: line.replace(/\s+$/, ''),
        })
      }
      continue
    }

    // Standalone lyric line without chords above it (still editable with chords in Visual Editor)
    blocks.push({
      id: `blk-${idCounter++}`,
      type: 'pair',
      chords: '',
      lyrics: line.replace(/\s+$/, ''),
    })
  }

  return blocks
}

/**
 * Serializes structured blocks back into clean chord-over-lyric plain text.
 */
export function serializeSongBlocks(blocks) {
  const lines = []
  for (const block of blocks) {
    if (block.type === 'spacer') {
      lines.push('')
    } else if (block.type === 'section') {
      lines.push(block.text)
    } else if (block.type === 'chordOnly') {
      lines.push((block.chords || '').replace(/\s+$/, ''))
    } else if (block.type === 'pair') {
      const cleanChords = (block.chords || '').replace(/\s+$/, '')
      const cleanLyrics = (block.lyrics || '').replace(/\s+$/, '')
      if (cleanChords.trim().length > 0) {
        lines.push(cleanChords)
      }
      lines.push(cleanLyrics)
    }
  }
  return lines.join('\n')
}

/**
 * Smart paired line wrapper: wraps a (chords, lyrics) pair at clean word boundaries
 * without breaking any chord token or losing character-to-syllable alignment.
 */
export function wrapPairedLine(rawChords, lyrics, maxCols, notationMode, activeKey) {
  const displayChords =
    notationMode === 'huruf'
      ? convertChordLineToLetters(rawChords || '', activeKey)
      : rawChords || ''

  const safeLyrics = lyrics || ''
  const totalLen = Math.max(displayChords.length, safeLyrics.length)

  if (!maxCols || maxCols < 16 || totalLen <= maxCols) {
    return [{ chords: displayChords, lyrics: safeLyrics }]
  }

  const paddedChords = displayChords.padEnd(totalLen, ' ')
  const paddedLyrics = safeLyrics.padEnd(totalLen, ' ')

  const chunks = []
  let cursor = 0

  while (cursor < totalLen) {
    if (totalLen - cursor <= maxCols) {
      chunks.push({
        chords: paddedChords.slice(cursor).trimEnd(),
        lyrics: paddedLyrics.slice(cursor).trimEnd(),
      })
      break
    }

    const limit = cursor + maxCols
    let splitAt = -1

    // Prefer a split point where lyric has a word boundary AND chord line isn't mid-token
    for (let pos = limit; pos > cursor + Math.floor(maxCols * 0.35); pos--) {
      const lyricBreak = paddedLyrics[pos - 1] === ' ' && paddedLyrics[pos] !== ' '
      const chordSafe = paddedChords[pos - 1] === ' ' || paddedChords[pos] === ' '
      if (lyricBreak && chordSafe) {
        splitAt = pos
        break
      }
    }

    // Fallback: any space in lyric line that doesn't split a chord token
    if (splitAt === -1) {
      for (let pos = limit; pos > cursor + 8; pos--) {
        const lyricSpace = paddedLyrics[pos - 1] === ' '
        const chordSafe = paddedChords[pos - 1] === ' ' || paddedChords[pos] === ' '
        if (lyricSpace && chordSafe) {
          splitAt = pos
          break
        }
      }
    }

    // Last fallback: hard split at chord-safe boundary
    if (splitAt === -1) {
      splitAt = limit
      while (
        splitAt > cursor + 8 &&
        paddedChords[splitAt - 1] !== ' ' &&
        paddedChords[splitAt] !== ' '
      ) {
        splitAt--
      }
    }

    chunks.push({
      chords: paddedChords.slice(cursor, splitAt).trimEnd(),
      lyrics: paddedLyrics.slice(cursor, splitAt).trimEnd(),
    })
    cursor = splitAt
  }

  return chunks
}

/**
 * Extracts individual chord tokens with their exact column positions for visual editing.
 */
export function parseChordTokens(chordLine) {
  const tokens = []
  if (!chordLine) return tokens
  const regex = /\S+/g
  let match
  let idx = 0
  while ((match = regex.exec(chordLine)) !== null) {
    tokens.push({
      uid: `tok-${idx++}-${match.index}`,
      text: match[0],
      col: match.index,
    })
  }
  return tokens
}

/**
 * Rebuilds a monospace chord line string from positioned chord tokens.
 */
export function buildChordLineFromTokens(tokens) {
  if (!tokens || tokens.length === 0) return ''
  const sorted = [...tokens]
    .filter((t) => t.text && t.text.trim().length > 0)
    .sort((a, b) => a.col - b.col)

  let line = ''
  for (const tok of sorted) {
    const targetCol = Math.max(0, tok.col)
    if (line.length === 0) {
      line = ' '.repeat(targetCol) + tok.text.trim()
    } else if (targetCol > line.length) {
      line += ' '.repeat(targetCol - line.length) + tok.text.trim()
    } else {
      line += ' ' + tok.text.trim()
    }
  }
  return line
}

/**
 * Splits stuck bass tokens such as "4.3." -> ["4.", "3."] while keeping slash chords ("5/7") intact.
 */
export function splitChordTokensClean(rawChordLine) {
  if (!rawChordLine || !rawChordLine.trim()) return []
  // Separate adjacent dotted numbers like "4.3." -> "4. 3."
  const spaced = rawChordLine.replace(/([1-7][.'])(?=[#b]?[1-7])/g, '$1 ')
  return spaced.trim().split(/\s+/).filter(Boolean)
}

/**
 * Evenly aligns a list of bass chord tokens across the words/positions of a lyric line
 * so users who type "1 4 5 1" without manual spaces immediately get clean syllable alignment.
 */
export function autoAlignChordsToLyric(rawChordLine, lyricLine) {
  const tokens = splitChordTokensClean(rawChordLine)
  if (tokens.length === 0) return ''
  const lyric = (lyricLine || '').trimEnd()
  if (!lyric) return tokens.join('   ')

  // If the user already put wide manual spacing (3+ consecutive spaces), only fix stuck tokens
  if (/\s{3,}/.test(rawChordLine)) {
    return rawChordLine.replace(/([1-7][.'])(?=[#b]?[1-7])/g, '$1 ').replace(/\s+$/, '')
  }

  // Find word start positions in the lyric line
  const wordStarts = []
  const wordRe = /\S+/g
  let m
  while ((m = wordRe.exec(lyric)) !== null) {
    wordStarts.push(m.index)
  }

  const placed = []
  const totalLen = Math.max(lyric.length, tokens.length * 3)

  if (tokens.length === 1) {
    placed.push({ text: tokens[0], col: 0 })
  } else if (wordStarts.length >= tokens.length) {
    // Map each chord proportionally onto word starts
    for (let i = 0; i < tokens.length; i++) {
      const wIdx =
        i === tokens.length - 1
          ? wordStarts.length - 1
          : Math.round((i * (wordStarts.length - 1)) / (tokens.length - 1))
      placed.push({ text: tokens[i], col: wordStarts[wIdx] })
    }
  } else {
    // Spread chords smoothly across the full lyric width
    const lastPos = Math.max(0, lyric.length - 2)
    for (let i = 0; i < tokens.length; i++) {
      const col = Math.round((i * lastPos) / Math.max(1, tokens.length - 1))
      placed.push({ text: tokens[i], col })
    }
  }

  return buildChordLineFromTokens(placed)
}

/**
 * Smart Quick-Paste parser for WhatsApp / Notes song messages, e.g.:
 *   LS NO 517
 *   DO=D
 *   1 7. 1. 4.3. 2. 5. 1
 *   Dengar ya Tuhan kami berdo. a
 */
export function parseQuickPasteSong(rawText) {
  const rawLines = (rawText || '').replace(/\r\n/g, '\n').split('\n')
  let number = ''
  let title = ''
  let key = ''
  let timeSignature = ''
  const bodyLines = []

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i]
    const trimmed = line.trim()

    // Detect "LS NO 517" or "No: 517 | Judul: ... | Do = D"
    if (bodyLines.length === 0 && trimmed) {
      const pipeMatch = trimmed.match(/no\.?\s*:?\s*(\d+[a-z]?)/i)
      if (!number && /^(ls|lagu\s*sion|no\.?)/i.test(trimmed) && pipeMatch) {
        number = pipeMatch[1]
        const titleInPipe = trimmed.match(/judul\s*:?\s*([^|]+)/i)
        if (titleInPipe) title = titleInPipe[1].trim()
        const keyInPipe = trimmed.match(/do\s*=\s*([A-G][b#]?)/i)
        if (keyInPipe) key = normalizeKeyName(keyInPipe[1])
        const tsInPipe = trimmed.match(/birama\s*:?\s*(\d+\/\d+)/i)
        if (tsInPipe) timeSignature = tsInPipe[1]
        // Also check leftover title after number e.g. "LS 517 Dengar Ya Tuhan"
        if (!title && !trimmed.includes('|')) {
          const rest = trimmed.replace(/^(?:ls|lagu\s*sion)?\s*(?:no\.?\s*:?\s*)?\d+[a-z]?\s*[-–|:.]?\s*/i, '').trim()
          if (rest && !/^do\s*=/i.test(rest)) title = rest
        }
        continue
      }

      const keyOnly = trimmed.match(/^do\s*=\s*([A-G][b#]?)(?:\s*[|,·]\s*(?:birama\s*:?\s*)?(\d+\/\d+))?$/i)
      if (!key && keyOnly) {
        key = normalizeKeyName(keyOnly[1])
        if (keyOnly[2]) timeSignature = keyOnly[2]
        continue
      }

      const tsOnly = trimmed.match(/^birama\s*:?\s*(\d+\/\d+)$/i)
      if (!timeSignature && tsOnly) {
        timeSignature = tsOnly[1]
        continue
      }
    }

    bodyLines.push(line)
  }

  // Clean leading empty lines
  while (bodyLines.length > 0 && !bodyLines[0].trim()) bodyLines.shift()

  // Split stuck tokens on candidate chord lines and auto-align paired lines
  const normalizedLines = bodyLines.map((ln) => {
    const spaced = ln.replace(/([1-7][.'])(?=[#b]?[1-7])/g, '$1 ')
    return isChordLine(spaced) ? spaced : ln
  })

  const blocks = parseSongContent(normalizedLines.join('\n'))
  const alignedBlocks = blocks.map((b) => {
    if (b.type === 'pair' && b.chords && b.lyrics) {
      return {
        ...b,
        chords: autoAlignChordsToLyric(b.chords, b.lyrics),
      }
    }
    return b
  })

  // Fallback title from first lyric line if user didn't provide one
  if (!title) {
    const firstPair = alignedBlocks.find((b) => b.type === 'pair' && b.lyrics.trim())
    if (firstPair) {
      const words = firstPair.lyrics.replace(/[.,!?]+/g, ' ').trim().split(/\s+/).slice(0, 4)
      title = words.join(' ')
    }
  }

  return {
    number,
    title,
    key: KEYS.includes(key) ? key : '',
    timeSignature: TIME_SIGNATURES.includes(timeSignature) ? timeSignature : '',
    content: serializeSongBlocks(alignedBlocks),
  }
}

function normalizeKeyName(raw) {
  if (!raw) return ''
  const upper = raw[0].toUpperCase() + (raw.slice(1) || '').toLowerCase()
  const sharpToFlat = { 'C#': 'Db', 'D#': 'Eb', 'F#': 'Gb', 'G#': 'Ab', 'A#': 'Bb' }
  return sharpToFlat[upper] || upper
}

