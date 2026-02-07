// audio-engine.js - Morse code audio playback engine using Web Audio API

class MorseAudioEngine {
  constructor() {
    this.audioContext = null;
    this.frequency = 700;
    this.wpm = 15;
    this.volume = 0.3;
    this.isPlaying = false;
    this._currentOscillator = null;
    this._currentGain = null;
  }

  // Lazy-init AudioContext (must be triggered by user gesture on mobile)
  ensureContext() {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
    return this.audioContext;
  }

  get baseUnit() {
    return 1200 / this.wpm; // milliseconds
  }

  // Play a tone for a given duration using AudioContext scheduling for accuracy
  playTone(duration) {
    const ctx = this.ensureContext();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(this.frequency, ctx.currentTime);

    // Smooth ramp to avoid clicks
    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(this.volume, ctx.currentTime + 0.005);
    gainNode.gain.setValueAtTime(this.volume, ctx.currentTime + (duration / 1000) - 0.005);
    gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + (duration / 1000));

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);

    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + duration / 1000);

    return new Promise(resolve => {
      setTimeout(resolve, duration);
    });
  }

  // Start a continuous tone (for tap input)
  startTone() {
    const ctx = this.ensureContext();
    const oscillator = ctx.createOscillator();
    const gainNode = ctx.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(this.frequency, ctx.currentTime);
    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(this.volume, ctx.currentTime + 0.005);

    oscillator.connect(gainNode);
    gainNode.connect(ctx.destination);
    oscillator.start();

    this._currentOscillator = oscillator;
    this._currentGain = gainNode;
  }

  // Stop the continuous tone
  stopTone() {
    if (this._currentOscillator) {
      const ctx = this.audioContext;
      if (this._currentGain) {
        this._currentGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.005);
      }
      setTimeout(() => {
        try {
          this._currentOscillator.stop();
        } catch (e) { /* already stopped */ }
        this._currentOscillator = null;
        this._currentGain = null;
      }, 10);
    }
  }

  // Play a dit (1 unit)
  async playDit() {
    await this.playTone(this.baseUnit);
  }

  // Play a dah (3 units)
  async playDah() {
    await this.playTone(this.baseUnit * 3);
  }

  // Silence for given units
  async playSilence(units) {
    return new Promise(resolve => {
      setTimeout(resolve, this.baseUnit * units);
    });
  }

  // Play a single morse code string (e.g., '.-')
  async playMorseCode(morseString) {
    for (let i = 0; i < morseString.length; i++) {
      if (!this.isPlaying) break;

      const symbol = morseString[i];
      if (symbol === '.') {
        await this.playDit();
      } else if (symbol === '-') {
        await this.playDah();
      }

      // Intra-character gap (1 unit) - except after last symbol
      if (i < morseString.length - 1) {
        await this.playSilence(1);
      }
    }
  }

  // Play a full morse string with proper spacing
  // Input format: ".- -... / -.-." (space = char gap, / = word gap)
  async playMorseString(morseStr) {
    this.isPlaying = true;
    const parts = morseStr.split(' ');

    for (let i = 0; i < parts.length; i++) {
      if (!this.isPlaying) break;

      const part = parts[i];

      if (part === '/') {
        // Word gap: 7 units total. We already waited 3 units from char gap, so add 4
        await this.playSilence(4);
        continue;
      }

      if (part === '?') continue;

      // Play the morse code for this character
      await this.playMorseCode(part);

      // Inter-character gap (3 units) - except after last character or before '/'
      if (i < parts.length - 1 && parts[i + 1] !== '/') {
        await this.playSilence(3);
      } else if (i < parts.length - 1 && parts[i + 1] === '/') {
        await this.playSilence(3);
      }
    }

    this.isPlaying = false;
  }

  // Play text by converting to morse first
  async playText(text) {
    const translator = new MorseTranslator();
    const morse = translator.textToMorse(text);
    await this.playMorseString(morse);
  }

  // Stop playback
  stop() {
    this.isPlaying = false;
    this.stopTone();
  }
}
