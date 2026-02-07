// morse-data.js - Morse code data mappings
// Based on document 3 (별표1) standards

const MORSE_DATA = {
  korean: {
    consonants: {
      'ㄱ': '.-..', 'ㄴ': '..-', 'ㄷ': '-...',
      'ㄹ': '...-', 'ㅁ': '--', 'ㅂ': '.--',
      'ㅅ': '--.', 'ㅇ': '-.-', 'ㅈ': '.--.',
      'ㅊ': '-.-.', 'ㅋ': '-..-', 'ㅌ': '--..',
      'ㅍ': '---', 'ㅎ': '----'
    },
    vowels: {
      'ㅏ': '.', 'ㅑ': '..', 'ㅓ': '-',
      'ㅕ': '...', 'ㅗ': '.-', 'ㅛ': '-.',
      'ㅜ': '....', 'ㅠ': '.-.', 'ㅡ': '-..',
      'ㅣ': '..-', 'ㅐ': '--.--', 'ㅔ': '-.--'
    }
  },
  english: {
    'A': '.-', 'B': '-...', 'C': '-.-.',
    'D': '-..', 'E': '.', 'F': '..-.',
    'G': '--.', 'H': '....', 'I': '..',
    'J': '.---', 'K': '-.-', 'L': '.-..',
    'M': '--', 'N': '-.', 'O': '---',
    'P': '.--.', 'Q': '--.-', 'R': '.-.',
    'S': '...', 'T': '-', 'U': '..-',
    'V': '...-', 'W': '.--', 'X': '-..-',
    'Y': '-.--', 'Z': '--..'
  },
  numbers: {
    '1': '.----', '2': '..---', '3': '...--',
    '4': '....-', '5': '.....', '6': '-....',
    '7': '--...', '8': '---..', '9': '----.',
    '0': '-----'
  },
  shortNumbers: {
    '1': '.-', '2': '..-', '3': '...-',
    '4': '....-', '5': '.....', '6': '-....',
    '7': '-...', '8': '-..', '9': '-.', '0': '-'
  },
  symbols: {
    '.': '.-.-.-',
    ',': '--..--',
    ':': '---...',
    '?': '..--..',
    "'": '.----.',
    '-': '-....-',
    '/': '-..-.',
    '(': '-.--.',
    ')': '-.--.-',
    '"': '.-..-.',
    '=': '-...-',
    '+': '.-.-.'
  }
};

// Reverse mappings: morse code -> text
const MORSE_TO_ENGLISH = {};
Object.entries(MORSE_DATA.english).forEach(([char, morse]) => {
  MORSE_TO_ENGLISH[morse] = char;
});

const MORSE_TO_NUMBER = {};
Object.entries(MORSE_DATA.numbers).forEach(([char, morse]) => {
  MORSE_TO_NUMBER[morse] = char;
});

const MORSE_TO_SHORT_NUMBER = {};
Object.entries(MORSE_DATA.shortNumbers).forEach(([char, morse]) => {
  MORSE_TO_SHORT_NUMBER[morse] = char;
});

const MORSE_TO_SYMBOL = {};
Object.entries(MORSE_DATA.symbols).forEach(([char, morse]) => {
  MORSE_TO_SYMBOL[morse] = char;
});

const MORSE_TO_KOREAN_CONSONANT = {};
Object.entries(MORSE_DATA.korean.consonants).forEach(([char, morse]) => {
  MORSE_TO_KOREAN_CONSONANT[morse] = char;
});

const MORSE_TO_KOREAN_VOWEL = {};
Object.entries(MORSE_DATA.korean.vowels).forEach(([char, morse]) => {
  MORSE_TO_KOREAN_VOWEL[morse] = char;
});

// Combined reverse mapping (English + Numbers + Symbols)
const MORSE_TO_TEXT = {};
Object.assign(MORSE_TO_TEXT, MORSE_TO_ENGLISH);
Object.assign(MORSE_TO_TEXT, MORSE_TO_NUMBER);
Object.assign(MORSE_TO_TEXT, MORSE_TO_SYMBOL);

// Korean combined reverse mapping
const MORSE_TO_KOREAN = {};
Object.assign(MORSE_TO_KOREAN, MORSE_TO_KOREAN_CONSONANT);
Object.assign(MORSE_TO_KOREAN, MORSE_TO_KOREAN_VOWEL);

// Korean Jamo constants for decomposition
const CHO_LIST = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const JUNG_LIST = ['ㅏ','ㅐ','ㅑ','ㅒ','ㅓ','ㅔ','ㅕ','ㅖ','ㅗ','ㅘ','ㅙ','ㅚ','ㅛ','ㅜ','ㅝ','ㅞ','ㅟ','ㅠ','ㅡ','ㅢ','ㅣ'];
const JONG_LIST = ['','ㄱ','ㄲ','ㄳ','ㄴ','ㄵ','ㄶ','ㄷ','ㄹ','ㄺ','ㄻ','ㄼ','ㄽ','ㄾ','ㄿ','ㅀ','ㅁ','ㅂ','ㅄ','ㅅ','ㅆ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];

// Double consonant (겹받침) decomposition
const DOUBLE_JONG = {
  'ㄳ': ['ㄱ', 'ㅅ'],
  'ㄵ': ['ㄴ', 'ㅈ'],
  'ㄶ': ['ㄴ', 'ㅎ'],
  'ㄺ': ['ㄹ', 'ㄱ'],
  'ㄻ': ['ㄹ', 'ㅁ'],
  'ㄼ': ['ㄹ', 'ㅂ'],
  'ㄽ': ['ㄹ', 'ㅅ'],
  'ㄾ': ['ㄹ', 'ㅌ'],
  'ㄿ': ['ㄹ', 'ㅍ'],
  'ㅀ': ['ㄹ', 'ㅎ'],
  'ㅄ': ['ㅂ', 'ㅅ']
};

// Double consonant (쌍자음) mapping to base consonant
const DOUBLE_CHO = {
  'ㄲ': ['ㄱ', 'ㄱ'],
  'ㄸ': ['ㄷ', 'ㄷ'],
  'ㅃ': ['ㅂ', 'ㅂ'],
  'ㅆ': ['ㅅ', 'ㅅ'],
  'ㅉ': ['ㅈ', 'ㅈ']
};

// Compound vowel decomposition
const COMPOUND_VOWELS = {
  'ㅘ': ['ㅗ', 'ㅏ'],
  'ㅙ': ['ㅗ', 'ㅐ'],
  'ㅚ': ['ㅗ', 'ㅣ'],
  'ㅝ': ['ㅜ', 'ㅓ'],
  'ㅞ': ['ㅜ', 'ㅔ'],
  'ㅟ': ['ㅜ', 'ㅣ'],
  'ㅢ': ['ㅡ', 'ㅣ'],
  'ㅒ': ['ㅑ', 'ㅣ'],
  'ㅖ': ['ㅕ', 'ㅣ']
};
