// app.js - Main application logic

let audioEngine;
let translator;
let learningManager;
let simulationManager;

// ---- INITIALIZATION ----
document.addEventListener('DOMContentLoaded', () => {
  initApp();
  setupEventListeners();
  loadSettings();
  registerServiceWorker();
});

function initApp() {
  audioEngine = new MorseAudioEngine();
  translator = new MorseTranslator();
  learningManager = new LearningManager();
  simulationManager = new SimulationManager();

  learningManager.setAudioEngine(audioEngine);
  simulationManager.setAudioEngine(audioEngine);

  // Load async data
  learningManager.loadData();
  simulationManager.loadScenarios();
}

// ---- EVENT LISTENERS ----
function setupEventListeners() {
  // Tab navigation
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      switchTab(e.target.dataset.tab);
    });
  });

  // Translator tab
  document.getElementById('text-to-morse-btn').addEventListener('click', textToMorse);
  document.getElementById('morse-to-text-btn').addEventListener('click', morseToText);
  document.getElementById('play-text-btn').addEventListener('click', playText);
  document.getElementById('stop-play-btn').addEventListener('click', stopPlay);
  document.getElementById('copy-morse-btn').addEventListener('click', copyMorse);

  // Text input - auto translate on type
  document.getElementById('text-input').addEventListener('input', debounce(textToMorse, 300));

  // Morse direct input
  document.getElementById('morse-input').addEventListener('input', debounce(() => {
    const morse = document.getElementById('morse-input').value;
    if (morse.trim()) {
      const isKorean = document.getElementById('korean-mode-toggle').checked;
      const text = translator.morseToText(morse, isKorean);
      document.getElementById('morse-output-text').textContent = text;
    }
  }, 300));

  // Tap input
  setupTapInput();

  // Learning modes
  document.querySelectorAll('.learning-mode-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const menu = document.querySelector('.learning-menu');
      if (menu) menu.style.display = 'none';
      startLearningMode(e.target.dataset.mode);
    });
  });

  // Simulation scenarios
  document.querySelectorAll('.scenario-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const scenario = e.target.dataset.scenario;
      if (scenario === 'custom') {
        // Custom practice - free input
        showCustomPractice();
      } else {
        simulationManager.loadScenario(scenario);
      }
    });
  });

  // Settings
  document.getElementById('wpm-slider').addEventListener('input', updateWPM);
  document.getElementById('freq-slider').addEventListener('input', updateFrequency);
  document.getElementById('volume-slider').addEventListener('input', updateVolume);
  document.getElementById('short-numbers-toggle').addEventListener('change', toggleShortNumbers);
  document.getElementById('dark-mode-toggle').addEventListener('change', toggleDarkMode);
  document.getElementById('vibration-toggle').addEventListener('change', saveSettings);
  document.getElementById('test-audio-btn').addEventListener('click', testAudio);
  document.getElementById('reset-progress-btn').addEventListener('click', resetProgress);
}

// ---- TAB SWITCHING ----
function switchTab(tabName) {
  document.querySelectorAll('.tab-content').forEach(tab => {
    tab.classList.remove('active');
  });
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.remove('active');
  });

  document.getElementById(`${tabName}-tab`).classList.add('active');
  document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

  // Resume audio context on tab switch (mobile requirement)
  if (audioEngine) audioEngine.ensureContext();
}

// ---- TRANSLATOR FUNCTIONS ----
function textToMorse() {
  const text = document.getElementById('text-input').value;
  if (!text) {
    document.getElementById('morse-output').innerHTML = '<span class="placeholder-text">변환 결과가 여기에 표시됩니다</span>';
    return;
  }

  const morse = translator.textToMorse(text);
  displayMorse(morse);
}

function morseToText() {
  const morseInput = document.getElementById('morse-input').value;
  if (!morseInput) return;

  const isKorean = document.getElementById('korean-mode-toggle').checked;
  const text = translator.morseToText(morseInput, isKorean);

  document.getElementById('morse-output-text').textContent = text;
}

function displayMorse(morseString) {
  const output = document.getElementById('morse-output');
  output.innerHTML = '';

  if (!morseString) return;

  // Split by word separator
  const parts = morseString.split(' ');

  parts.forEach((part, idx) => {
    if (part === '/') {
      const spacer = document.createElement('div');
      spacer.className = 'word-spacer';
      spacer.innerHTML = '&nbsp;/&nbsp;';
      output.appendChild(spacer);
      return;
    }

    if (part === '?') {
      const unknown = document.createElement('span');
      unknown.className = 'morse-unknown';
      unknown.textContent = '?';
      output.appendChild(unknown);
      return;
    }

    const charDiv = document.createElement('span');
    charDiv.className = 'morse-char';

    for (const symbol of part) {
      if (symbol === '.') {
        const dot = document.createElement('span');
        dot.className = 'dit';
        charDiv.appendChild(dot);
      } else if (symbol === '-') {
        const dash = document.createElement('span');
        dash.className = 'dah';
        charDiv.appendChild(dash);
      }
    }

    // Add text label
    const label = document.createElement('span');
    label.className = 'morse-label';
    label.textContent = part;
    charDiv.appendChild(label);

    output.appendChild(charDiv);
  });

  // Store raw morse for copy
  output.dataset.morse = morseString;
}

function playText() {
  const text = document.getElementById('text-input').value;
  if (!text) return;

  // Ensure audio context
  audioEngine.ensureContext();

  const playBtn = document.getElementById('play-text-btn');
  const stopBtn = document.getElementById('stop-play-btn');
  playBtn.classList.add('hidden');
  stopBtn.classList.remove('hidden');

  audioEngine.playText(text).then(() => {
    playBtn.classList.remove('hidden');
    stopBtn.classList.add('hidden');
  });
}

function stopPlay() {
  audioEngine.stop();
  const playBtn = document.getElementById('play-text-btn');
  const stopBtn = document.getElementById('stop-play-btn');
  playBtn.classList.remove('hidden');
  stopBtn.classList.add('hidden');
}

function copyMorse() {
  const output = document.getElementById('morse-output');
  const morseText = output.dataset.morse || output.textContent;

  navigator.clipboard.writeText(morseText).then(() => {
    const btn = document.getElementById('copy-morse-btn');
    const origText = btn.textContent;
    btn.textContent = '복사됨!';
    setTimeout(() => { btn.textContent = origText; }, 1500);
  }).catch(() => {
    // Fallback for older browsers
    const textarea = document.createElement('textarea');
    textarea.value = morseText;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    document.body.removeChild(textarea);
  });
}

// ---- TAP INPUT ----
function setupTapInput() {
  const tapBtn = document.getElementById('tap-btn');
  const morseInput = document.getElementById('morse-input');
  const clearBtn = document.getElementById('clear-tap-btn');
  let tapStartTime = 0;
  let isPressed = false;
  let lastTapEnd = 0;
  let spaceTimeout = null;

  function startTap(e) {
    e.preventDefault();
    tapStartTime = Date.now();
    isPressed = true;

    // Clear space timeout
    if (spaceTimeout) clearTimeout(spaceTimeout);

    // Check for character/word gap
    if (lastTapEnd > 0) {
      const gap = Date.now() - lastTapEnd;
      const charGap = audioEngine.baseUnit * 3;
      const wordGap = audioEngine.baseUnit * 7;

      if (gap > wordGap) {
        morseInput.value += ' / ';
      } else if (gap > charGap) {
        morseInput.value += ' ';
      }
    }

    audioEngine.ensureContext();
    audioEngine.startTone();
    tapBtn.classList.add('tapping');

    // Vibrate
    vibrate([30]);
  }

  function endTap(e) {
    e.preventDefault();
    if (!isPressed) return;
    isPressed = false;

    const duration = Date.now() - tapStartTime;
    const threshold = audioEngine.baseUnit * 2;

    const symbol = duration < threshold ? '.' : '-';
    morseInput.value += symbol;

    audioEngine.stopTone();
    tapBtn.classList.remove('tapping');

    lastTapEnd = Date.now();

    // Auto-decode after a pause
    spaceTimeout = setTimeout(() => {
      const isKorean = document.getElementById('korean-mode-toggle').checked;
      const text = translator.morseToText(morseInput.value, isKorean);
      document.getElementById('morse-output-text').textContent = text;
    }, audioEngine.baseUnit * 5);
  }

  tapBtn.addEventListener('mousedown', startTap);
  tapBtn.addEventListener('mouseup', endTap);
  tapBtn.addEventListener('mouseleave', (e) => { if (isPressed) endTap(e); });

  tapBtn.addEventListener('touchstart', startTap, { passive: false });
  tapBtn.addEventListener('touchend', endTap, { passive: false });
  tapBtn.addEventListener('touchcancel', endTap, { passive: false });

  clearBtn.addEventListener('click', () => {
    morseInput.value = '';
    document.getElementById('morse-output-text').textContent = '';
    lastTapEnd = 0;
  });
}

// ---- LEARNING MODE ----
function startLearningMode(mode) {
  switch (mode) {
    case 'flashcards':
      learningManager.startFlashcards('english');
      break;
    case 'quiz':
      learningManager.startListeningQuiz('english', 'easy');
      break;
    case 'typing':
      learningManager.startDictation('easy');
      break;
    case 'qcodes':
      learningManager.startQCodeLearning();
      break;
    case 'abbreviations':
      learningManager.startAbbreviationLearning();
      break;
  }
}

// ---- CUSTOM PRACTICE ----
function showCustomPractice() {
  const content = document.getElementById('simulation-content');
  content.innerHTML = `
    <div class="custom-practice">
      <h3>자유 연습</h3>
      <p>원하는 텍스트를 입력하고 모스 부호로 연습하세요</p>
      <textarea id="custom-text" placeholder="연습할 텍스트를 입력하세요..." rows="3"></textarea>
      <div class="custom-actions">
        <button class="primary-btn" id="custom-play-btn">▶ 재생</button>
        <button class="secondary-btn" id="custom-stop-btn">■ 정지</button>
      </div>
      <div class="custom-morse" id="custom-morse-display"></div>
    </div>
  `;

  document.getElementById('custom-play-btn').addEventListener('click', () => {
    const text = document.getElementById('custom-text').value;
    if (text) {
      audioEngine.ensureContext();
      const morse = translator.textToMorse(text);
      document.getElementById('custom-morse-display').textContent = morse;
      audioEngine.playText(text);
    }
  });

  document.getElementById('custom-stop-btn').addEventListener('click', () => {
    audioEngine.stop();
  });
}

// ---- SETTINGS ----
function updateWPM(e) {
  const val = parseInt(e.target.value);
  audioEngine.wpm = val;
  document.getElementById('wpm-value').textContent = val;
  saveSettings();
}

function updateFrequency(e) {
  const val = parseInt(e.target.value);
  audioEngine.frequency = val;
  document.getElementById('freq-value').textContent = val;
  saveSettings();
}

function updateVolume(e) {
  const val = parseInt(e.target.value);
  audioEngine.volume = val / 100;
  document.getElementById('volume-value').textContent = val;
  saveSettings();
}

function toggleShortNumbers(e) {
  translator.useShortNumbers = e.target.checked;
  saveSettings();
  // Re-translate if there's text
  const text = document.getElementById('text-input').value;
  if (text) textToMorse();
}

function toggleDarkMode(e) {
  if (e.target.checked) {
    document.body.classList.add('dark-mode');
    document.body.classList.remove('light-mode');
  } else {
    document.body.classList.remove('dark-mode');
    document.body.classList.add('light-mode');
  }
  saveSettings();
}

function testAudio() {
  audioEngine.ensureContext();
  audioEngine.playText('SOS');
}

function resetProgress() {
  if (confirm('학습 진행도를 모두 초기화하시겠습니까?')) {
    learningManager.resetProgress();
    localStorage.removeItem('morse-sim-stats');
    alert('초기화 완료');
  }
}

function loadSettings() {
  const settings = localStorage.getItem('morse-settings');
  if (settings) {
    const parsed = JSON.parse(settings);
    audioEngine.wpm = parsed.wpm || 15;
    audioEngine.frequency = parsed.frequency || 700;
    audioEngine.volume = parsed.volume !== undefined ? parsed.volume : 0.3;
    translator.useShortNumbers = parsed.useShortNumbers || false;

    // Update UI
    document.getElementById('wpm-slider').value = audioEngine.wpm;
    document.getElementById('wpm-value').textContent = audioEngine.wpm;
    document.getElementById('freq-slider').value = audioEngine.frequency;
    document.getElementById('freq-value').textContent = audioEngine.frequency;
    document.getElementById('volume-slider').value = Math.round(audioEngine.volume * 100);
    document.getElementById('volume-value').textContent = Math.round(audioEngine.volume * 100);
    document.getElementById('short-numbers-toggle').checked = translator.useShortNumbers;

    if (parsed.vibration !== undefined) {
      document.getElementById('vibration-toggle').checked = parsed.vibration;
    }

    // Dark mode
    const darkMode = parsed.darkMode !== undefined ? parsed.darkMode : true;
    document.getElementById('dark-mode-toggle').checked = darkMode;
    if (darkMode) {
      document.body.classList.add('dark-mode');
    } else {
      document.body.classList.add('light-mode');
    }
  } else {
    // Default dark mode
    document.body.classList.add('dark-mode');
  }
}

function saveSettings() {
  const settings = {
    wpm: audioEngine.wpm,
    frequency: audioEngine.frequency,
    volume: audioEngine.volume,
    useShortNumbers: translator.useShortNumbers,
    darkMode: document.getElementById('dark-mode-toggle').checked,
    vibration: document.getElementById('vibration-toggle').checked
  };
  localStorage.setItem('morse-settings', JSON.stringify(settings));
}

// ---- UTILITIES ----
function vibrate(pattern) {
  const vibToggle = document.getElementById('vibration-toggle');
  if (navigator.vibrate && vibToggle && vibToggle.checked) {
    navigator.vibrate(pattern);
  }
}

function debounce(func, wait) {
  let timeout;
  return function (...args) {
    clearTimeout(timeout);
    timeout = setTimeout(() => func.apply(this, args), wait);
  };
}

// ---- SERVICE WORKER ----
function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
      .then(reg => {
        console.log('Service Worker registered');
      })
      .catch(err => {
        console.warn('Service Worker registration failed:', err);
      });
  }
}
