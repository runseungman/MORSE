// translator.js - Morse code translation engine

class MorseTranslator {
  constructor(useShortNumbers = false) {
    this.useShortNumbers = useShortNumbers;
  }

  // Decompose a Korean syllable into its jamo components
  decomposeKorean(char) {
    const code = char.charCodeAt(0);
    if (code < 0xAC00 || code > 0xD7A3) return null;

    const base = code - 0xAC00;
    const choIndex = Math.floor(base / 588);
    const jungIndex = Math.floor((base % 588) / 28);
    const jongIndex = base % 28;

    return {
      cho: CHO_LIST[choIndex],
      jung: JUNG_LIST[jungIndex],
      jong: jongIndex > 0 ? JONG_LIST[jongIndex] : null
    };
  }

  // Expand a single jamo to its morse-compatible parts
  expandJamo(jamo, type) {
    // Check double initial consonants (쌍자음)
    if (type === 'cho' && DOUBLE_CHO[jamo]) {
      return DOUBLE_CHO[jamo];
    }

    // Check compound vowels
    if (type === 'jung' && COMPOUND_VOWELS[jamo]) {
      return COMPOUND_VOWELS[jamo];
    }

    // Check double final consonants (겹받침)
    if (type === 'jong' && DOUBLE_JONG[jamo]) {
      return DOUBLE_JONG[jamo];
    }

    // Check if it's a double consonant used as jongseong
    if (type === 'jong' && DOUBLE_CHO[jamo]) {
      return DOUBLE_CHO[jamo];
    }

    return [jamo];
  }

  // Get morse code for a single jamo
  jamoToMorse(jamo) {
    if (MORSE_DATA.korean.consonants[jamo]) {
      return MORSE_DATA.korean.consonants[jamo];
    }
    if (MORSE_DATA.korean.vowels[jamo]) {
      return MORSE_DATA.korean.vowels[jamo];
    }
    return null;
  }

  // Convert a single Korean character to morse code parts
  koreanCharToMorse(char) {
    // Check if it's already a standalone jamo
    if (MORSE_DATA.korean.consonants[char]) {
      return [MORSE_DATA.korean.consonants[char]];
    }
    if (MORSE_DATA.korean.vowels[char]) {
      return [MORSE_DATA.korean.vowels[char]];
    }

    const decomposed = this.decomposeKorean(char);
    if (!decomposed) return null;

    const morseParts = [];

    // Process cho (initial consonant)
    const choExpanded = this.expandJamo(decomposed.cho, 'cho');
    for (const j of choExpanded) {
      const m = this.jamoToMorse(j);
      if (m) morseParts.push(m);
    }

    // Process jung (vowel)
    const jungExpanded = this.expandJamo(decomposed.jung, 'jung');
    for (const j of jungExpanded) {
      const m = this.jamoToMorse(j);
      if (m) morseParts.push(m);
    }

    // Process jong (final consonant) if present
    if (decomposed.jong) {
      const jongExpanded = this.expandJamo(decomposed.jong, 'jong');
      for (const j of jongExpanded) {
        const m = this.jamoToMorse(j);
        if (m) morseParts.push(m);
      }
    }

    return morseParts;
  }

  // Convert text to morse code string
  textToMorse(text) {
    const result = [];
    const upperText = text.toUpperCase();

    for (let i = 0; i < upperText.length; i++) {
      const char = upperText[i];

      if (char === ' ') {
        result.push('/');
        continue;
      }

      // English letters
      if (MORSE_DATA.english[char]) {
        result.push(MORSE_DATA.english[char]);
        continue;
      }

      // Numbers
      if (MORSE_DATA.numbers[char]) {
        if (this.useShortNumbers && MORSE_DATA.shortNumbers[char]) {
          result.push(MORSE_DATA.shortNumbers[char]);
        } else {
          result.push(MORSE_DATA.numbers[char]);
        }
        continue;
      }

      // Symbols
      if (MORSE_DATA.symbols[char]) {
        result.push(MORSE_DATA.symbols[char]);
        continue;
      }

      // Korean - check original (non-uppercased) character
      const origChar = text[i];
      const koreanMorse = this.koreanCharToMorse(origChar);
      if (koreanMorse) {
        result.push(koreanMorse.join(' '));
        continue;
      }

      // Unsupported character - skip with marker
      result.push('?');
    }

    return result.join(' ');
  }

  // Detect if morse code contains Korean patterns
  isKoreanMorse(morseArray) {
    // Korean morse codes that don't exist in English
    const uniqueKorean = ['.-..', '----'];
    return morseArray.some(m => uniqueKorean.includes(m));
  }

  // Convert morse code string to text
  morseToText(morse, forceKorean = false) {
    if (!morse || !morse.trim()) return '';

    // Split by ' / ' for word boundaries, then by space for character boundaries
    const words = morse.trim().split(/\s*\/\s*/);
    const resultWords = [];

    for (const word of words) {
      if (!word.trim()) {
        resultWords.push(' ');
        continue;
      }

      const codes = word.trim().split(/\s+/);
      let wordResult = '';

      if (forceKorean) {
        wordResult = this.morseToKorean(codes);
      } else {
        // Default: English/numbers/symbols
        for (const code of codes) {
          if (MORSE_TO_TEXT[code]) {
            wordResult += MORSE_TO_TEXT[code];
          } else if (code === '?') {
            wordResult += '?';
          } else {
            wordResult += '[' + code + ']';
          }
        }
      }

      resultWords.push(wordResult);
    }

    return resultWords.join(' ');
  }

  // Convert morse code array to Korean text
  morseToKorean(codes) {
    // First, convert each morse code to a jamo
    const jamos = [];
    for (const code of codes) {
      if (MORSE_TO_KOREAN_CONSONANT[code]) {
        jamos.push({ char: MORSE_TO_KOREAN_CONSONANT[code], type: 'consonant' });
      } else if (MORSE_TO_KOREAN_VOWEL[code]) {
        jamos.push({ char: MORSE_TO_KOREAN_VOWEL[code], type: 'vowel' });
      } else {
        jamos.push({ char: code, type: 'unknown' });
      }
    }

    // Then try to compose jamos into syllables
    return this.composeKorean(jamos);
  }

  // Compose jamo array into Korean syllables
  composeKorean(jamos) {
    let result = '';
    let i = 0;

    while (i < jamos.length) {
      // Need at least consonant + vowel for a syllable
      if (jamos[i].type === 'consonant' && i + 1 < jamos.length && jamos[i + 1].type === 'vowel') {
        const cho = jamos[i].char;
        const jung = jamos[i + 1].char;
        let jong = null;
        let consumed = 2;

        // Check if next is a consonant (potential jongseong)
        if (i + 2 < jamos.length && jamos[i + 2].type === 'consonant') {
          // Check if after that consonant there's a vowel (meaning it's the next syllable's cho)
          if (i + 3 < jamos.length && jamos[i + 3].type === 'vowel') {
            // The consonant belongs to the next syllable, not jongseong
          } else {
            // The consonant is jongseong
            jong = jamos[i + 2].char;
            consumed = 3;

            // Check for double jongseong
            if (i + 3 < jamos.length && jamos[i + 3].type === 'consonant') {
              if (i + 4 < jamos.length && jamos[i + 4].type === 'vowel') {
                // Next consonant starts new syllable, keep single jong
              } else {
                // Could be double jongseong - check if valid
                const doubleJong = this.findDoubleJong(jong, jamos[i + 3].char);
                if (doubleJong) {
                  jong = doubleJong;
                  consumed = 4;
                }
              }
            }
          }
        }

        result += this.composeSyllable(cho, jung, jong);
        i += consumed;
      } else {
        // Can't form syllable, output raw jamo
        result += jamos[i].char;
        i++;
      }
    }

    return result;
  }

  // Find double jongseong from two single consonants
  findDoubleJong(first, second) {
    for (const [doubleJong, parts] of Object.entries(DOUBLE_JONG)) {
      if (parts[0] === first && parts[1] === second) {
        return doubleJong;
      }
    }
    return null;
  }

  // Compose a Korean syllable from cho, jung, jong
  composeSyllable(cho, jung, jong) {
    const choIdx = CHO_LIST.indexOf(cho);
    const jungIdx = JUNG_LIST.indexOf(jung);
    const jongIdx = jong ? JONG_LIST.indexOf(jong) : 0;

    if (choIdx === -1 || jungIdx === -1 || (jong && jongIdx === -1)) {
      return cho + jung + (jong || '');
    }

    const code = 0xAC00 + (choIdx * 588) + (jungIdx * 28) + jongIdx;
    return String.fromCharCode(code);
  }
}
