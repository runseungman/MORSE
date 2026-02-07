// simulation.js - QSO simulation and practice

class SimulationManager {
  constructor() {
    this.currentScenario = null;
    this.currentStep = 0;
    this.userCallsign = '';
    this.userName = '';
    this.userQTH = '';
    this.conversationLog = [];
    this.hintsUsed = 0;
    this.correctSteps = 0;
    this.totalUserSteps = 0;
    this.startTime = null;
    this.audioEngine = null;
    this.scenarioData = null;
  }

  setAudioEngine(engine) {
    this.audioEngine = engine;
  }

  async loadScenarios() {
    try {
      const res = await fetch('data/scenarios.json');
      this.scenarioData = await res.json();
    } catch (e) {
      console.warn('Failed to load scenarios');
    }
  }

  loadScenario(scenarioName) {
    if (!this.scenarioData || !this.scenarioData[scenarioName]) {
      console.error('Scenario not found:', scenarioName);
      return;
    }

    this.currentScenario = JSON.parse(JSON.stringify(this.scenarioData[scenarioName]));
    this.currentStep = 0;
    this.conversationLog = [];
    this.hintsUsed = 0;
    this.correctSteps = 0;
    this.totalUserSteps = 0;
    this.startTime = Date.now();

    // Show callsign setup if not configured
    if (!this.userCallsign) {
      this.showSetup(scenarioName);
    } else {
      this.startScenario();
    }
  }

  showSetup(scenarioName) {
    const setup = document.getElementById('callsign-setup');
    const screen = document.getElementById('simulation-screen');

    if (setup) setup.classList.remove('hidden');
    if (screen) screen.classList.add('hidden');

    const startBtn = document.getElementById('start-simulation-btn');
    if (startBtn) {
      // Remove old listeners by cloning
      const newBtn = startBtn.cloneNode(true);
      startBtn.parentNode.replaceChild(newBtn, startBtn);

      newBtn.addEventListener('click', () => {
        this.userCallsign = (document.getElementById('user-callsign').value || 'DS2XYZ').toUpperCase();
        this.userName = (document.getElementById('user-name').value || 'JUNHEE').toUpperCase();
        this.userQTH = (document.getElementById('user-qth').value || 'BUSAN').toUpperCase();

        // Save for next time
        localStorage.setItem('morse-user-info', JSON.stringify({
          callsign: this.userCallsign,
          name: this.userName,
          qth: this.userQTH
        }));

        this.startScenario();
      });
    }

    // Load saved user info
    const saved = localStorage.getItem('morse-user-info');
    if (saved) {
      const info = JSON.parse(saved);
      const csInput = document.getElementById('user-callsign');
      const nameInput = document.getElementById('user-name');
      const qthInput = document.getElementById('user-qth');
      if (csInput) csInput.value = info.callsign || '';
      if (nameInput) nameInput.value = info.name || '';
      if (qthInput) qthInput.value = info.qth || '';
    }
  }

  startScenario() {
    const setup = document.getElementById('callsign-setup');
    const screen = document.getElementById('simulation-screen');

    if (setup) setup.classList.add('hidden');
    if (screen) screen.classList.remove('hidden');

    // Clear conversation log display
    const logEl = document.getElementById('conversation-log');
    if (logEl) logEl.innerHTML = '';

    // Show scenario title
    if (this.currentScenario) {
      const titleDiv = document.createElement('div');
      titleDiv.className = 'scenario-title';
      titleDiv.innerHTML = `<h3>${this.currentScenario.title}</h3><p>${this.currentScenario.description}</p>`;
      if (logEl) logEl.appendChild(titleDiv);
    }

    this.processStep();
  }

  processStep() {
    if (!this.currentScenario || this.currentStep >= this.currentScenario.steps.length) {
      this.finishScenario();
      return;
    }

    const step = this.currentScenario.steps[this.currentStep];
    const resolvedText = this.resolveTemplate(step.text);

    this.displayStep(step, resolvedText);
  }

  resolveTemplate(text) {
    if (!text) return '';
    return text
      .replace(/\[YOUR_CALL\]/g, this.userCallsign)
      .replace(/\[YOUR_NAME\]/g, this.userName)
      .replace(/\[QTH\]/g, this.userQTH)
      .replace(/\[CALLER\]/g, this.getCallerCallsign())
      .replace(/\[NAME\]/g, this.getCallerName());
  }

  getCallerCallsign() {
    if (!this.currentScenario) return 'HL1ABC';
    const callerStep = this.currentScenario.steps.find(s => s.role === 'caller');
    return callerStep ? callerStep.callsign : 'HL1ABC';
  }

  getCallerName() {
    // Extract name from scenario text
    const step3 = this.currentScenario.steps.find(s => s.step === 3);
    if (step3 && step3.text) {
      const match = step3.text.match(/NAME\s+(\w+)/);
      if (match) return match[1];
    }
    return 'MINHO';
  }

  displayStep(step, resolvedText) {
    const currentStepEl = document.getElementById('current-step');
    const instructionEl = document.getElementById('instruction');
    const expectedEl = document.getElementById('expected-text');
    const inputArea = document.getElementById('user-input-area');
    const nextBtn = document.getElementById('next-step-btn');

    if (!currentStepEl) return;

    // Show instruction
    if (instructionEl) {
      instructionEl.innerHTML = `<div class="step-number">단계 ${step.step}</div><p>${step.instruction}</p>`;
    }

    if (step.userInput) {
      // User needs to respond
      this.totalUserSteps++;

      if (inputArea) inputArea.classList.remove('hidden');
      if (nextBtn) nextBtn.classList.add('hidden');
      if (expectedEl) expectedEl.innerHTML = '';

      const simInput = document.getElementById('simulation-input');
      if (simInput) {
        simInput.value = '';
        simInput.focus();
      }

      // Set up submit handler
      this.setupInputHandlers(step, resolvedText);

      // Play the previous step's audio (the message the user needs to respond to)
      if (this.currentStep > 0 && this.audioEngine) {
        const prevStep = this.currentScenario.steps[this.currentStep - 1];
        if (prevStep && !prevStep.userInput) {
          const prevText = this.resolveTemplate(prevStep.text);
          // Small delay before auto-playing
          setTimeout(() => {
            this.audioEngine.playText(prevText);
          }, 500);
        }
      }
    } else {
      // Auto step - show the message and play audio
      if (inputArea) inputArea.classList.add('hidden');
      if (nextBtn) nextBtn.classList.remove('hidden');
      if (expectedEl) {
        expectedEl.innerHTML = `<div class="expected-morse">${resolvedText}</div>`;
      }

      // Add to conversation log
      this.addToLog(step.callsign || '?', resolvedText, false);

      // Play audio
      if (this.audioEngine) {
        setTimeout(() => {
          this.audioEngine.playText(resolvedText);
        }, 300);
      }

      // Set up next button
      const newNextBtn = nextBtn.cloneNode(true);
      nextBtn.parentNode.replaceChild(newNextBtn, nextBtn);
      newNextBtn.addEventListener('click', () => {
        this.currentStep++;
        this.processStep();
      });
    }
  }

  setupInputHandlers(step, resolvedText) {
    const submitBtn = document.getElementById('submit-step-btn');
    const hintBtn = document.getElementById('hint-btn');
    const playExpBtn = document.getElementById('play-expected-btn');
    const simInput = document.getElementById('simulation-input');

    // Clone to remove old listeners
    const newSubmit = submitBtn.cloneNode(true);
    const newHint = hintBtn.cloneNode(true);
    const newPlay = playExpBtn.cloneNode(true);

    submitBtn.parentNode.replaceChild(newSubmit, submitBtn);
    hintBtn.parentNode.replaceChild(newHint, hintBtn);
    playExpBtn.parentNode.replaceChild(newPlay, playExpBtn);

    newSubmit.addEventListener('click', () => {
      this.handleUserSubmit(step, resolvedText);
    });

    simInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.handleUserSubmit(step, resolvedText);
      }
    });

    newHint.addEventListener('click', () => {
      this.giveHint(step, resolvedText);
    });

    newPlay.addEventListener('click', () => {
      if (this.audioEngine) {
        const expectedText = step.template
          ? this.resolveTemplate(step.template)
          : resolvedText;
        this.audioEngine.playText(expectedText);
      }
    });
  }

  handleUserSubmit(step, resolvedText) {
    const simInput = document.getElementById('simulation-input');
    const userInput = (simInput.value || '').trim().toUpperCase();

    if (!userInput) return;

    const isCorrect = this.checkUserInput(userInput, step, resolvedText);
    const inputArea = document.getElementById('user-input-area');
    const nextBtn = document.getElementById('next-step-btn');
    const expectedEl = document.getElementById('expected-text');

    // Add user input to log
    this.addToLog(this.userCallsign, userInput, true);

    if (isCorrect) {
      this.correctSteps++;
      if (expectedEl) {
        expectedEl.innerHTML = '<div class="step-result correct">정확합니다!</div>';
      }
    } else {
      const expected = step.template
        ? this.resolveTemplate(step.template)
        : resolvedText;
      if (expectedEl) {
        expectedEl.innerHTML = `<div class="step-result wrong">예상 답변:<br>${expected}</div>`;
      }
    }

    if (inputArea) inputArea.classList.add('hidden');
    if (nextBtn) {
      nextBtn.classList.remove('hidden');
      const newNext = nextBtn.cloneNode(true);
      nextBtn.parentNode.replaceChild(newNext, nextBtn);
      newNext.addEventListener('click', () => {
        this.currentStep++;
        this.processStep();
      });
    }
  }

  checkUserInput(userInput, step, resolvedText) {
    const normalizedInput = userInput.replace(/\s+/g, ' ').trim().toUpperCase();

    if (step.template) {
      return this.validateTemplate(normalizedInput, step);
    }

    // Exact match (normalized)
    const normalizedExpected = resolvedText.replace(/\s+/g, ' ').trim().toUpperCase();
    if (normalizedInput === normalizedExpected) return true;

    // Fuzzy match - allow some tolerance
    const similarity = this.calculateSimilarity(normalizedInput, normalizedExpected);
    return similarity >= 0.8;
  }

  validateTemplate(userInput, step) {
    const template = this.resolveTemplate(step.template || step.text);
    const normalizedTemplate = template.replace(/\s+/g, ' ').trim().toUpperCase();
    const normalizedInput = userInput.replace(/\s+/g, ' ').trim().toUpperCase();

    // Check exact match first
    if (normalizedInput === normalizedTemplate) return true;

    // Check key elements are present
    let valid = true;

    // Must contain DE
    if (normalizedTemplate.includes('DE') && !normalizedInput.includes('DE')) {
      valid = false;
    }

    // Must contain user callsign
    if (this.userCallsign && !normalizedInput.includes(this.userCallsign)) {
      valid = false;
    }

    // Must contain caller callsign if template has it
    const callerCS = this.getCallerCallsign();
    if (normalizedTemplate.includes(callerCS) && !normalizedInput.includes(callerCS)) {
      valid = false;
    }

    // Check RST format if required
    if (step.blanks && step.blanks.includes('RST')) {
      if (!/\d{3}/.test(normalizedInput)) {
        valid = false;
      }
    }

    // Check ending (K, SK, etc.)
    if (normalizedTemplate.endsWith(' K') && !normalizedInput.endsWith(' K')) {
      valid = false;
    }
    if (normalizedTemplate.endsWith(' SK') && !normalizedInput.endsWith(' SK')) {
      valid = false;
    }

    return valid;
  }

  giveHint(step, resolvedText) {
    this.hintsUsed++;
    const hintsEl = document.getElementById('hints');
    if (!hintsEl) return;

    if (step.template) {
      const resolved = this.resolveTemplate(step.template);
      hintsEl.innerHTML = `<div class="hint-text">템플릿: ${resolved}</div>`;
    } else {
      const words = resolvedText.split(' ');
      const hintWords = words.slice(0, Math.min(3, words.length));
      hintsEl.innerHTML = `<div class="hint-text">시작: ${hintWords.join(' ')}...</div>`;
    }
  }

  addToLog(callsign, text, isUser) {
    this.conversationLog.push({ callsign, text, isUser });
    this.renderConversationLog();
  }

  renderConversationLog() {
    const logContainer = document.getElementById('conversation-log');
    if (!logContainer) return;

    // Keep the title if present
    const titleEl = logContainer.querySelector('.scenario-title');

    logContainer.innerHTML = '';
    if (titleEl) logContainer.appendChild(titleEl);

    this.conversationLog.forEach(entry => {
      const div = document.createElement('div');
      div.className = entry.isUser ? 'log-entry user' : 'log-entry other';
      div.innerHTML = `
        <span class="callsign">${entry.callsign}:</span>
        <span class="text">${entry.text}</span>
      `;
      logContainer.appendChild(div);
    });

    logContainer.scrollTop = logContainer.scrollHeight;
  }

  finishScenario() {
    const elapsed = this.startTime ? Math.round((Date.now() - this.startTime) / 1000) : 0;
    const minutes = Math.floor(elapsed / 60);
    const seconds = elapsed % 60;
    const accuracy = this.totalUserSteps > 0
      ? Math.round((this.correctSteps / this.totalUserSteps) * 100)
      : 100;

    const currentStepEl = document.getElementById('current-step');
    if (!currentStepEl) return;

    currentStepEl.innerHTML = `
      <div class="simulation-complete">
        <div class="completion-icon">📻</div>
        <h2>교신 완료!</h2>
        <div class="sim-stats">
          <div class="stat-item">
            <span class="stat-label">소요 시간</span>
            <span class="stat-value">${minutes}분 ${seconds}초</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">정확도</span>
            <span class="stat-value">${accuracy}%</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">힌트 사용</span>
            <span class="stat-value">${this.hintsUsed}회</span>
          </div>
        </div>
        <div class="sim-complete-actions">
          <button class="primary-btn" id="sim-retry-btn">다시 하기</button>
          <button class="secondary-btn" id="sim-menu-btn">다른 시나리오</button>
        </div>
      </div>
    `;

    document.getElementById('sim-retry-btn').addEventListener('click', () => {
      this.currentStep = 0;
      this.conversationLog = [];
      this.hintsUsed = 0;
      this.correctSteps = 0;
      this.totalUserSteps = 0;
      this.startTime = Date.now();
      this.startScenario();
    });

    document.getElementById('sim-menu-btn').addEventListener('click', () => {
      this.showMenu();
    });

    // Save session stats
    const simStats = JSON.parse(localStorage.getItem('morse-sim-stats') || '{}');
    if (!simStats.sessions) simStats.sessions = [];
    simStats.sessions.push({
      scenario: this.currentScenario.title,
      accuracy,
      time: elapsed,
      hints: this.hintsUsed,
      date: new Date().toISOString()
    });
    localStorage.setItem('morse-sim-stats', JSON.stringify(simStats));
  }

  showMenu() {
    const setup = document.getElementById('callsign-setup');
    const screen = document.getElementById('simulation-screen');
    if (setup) setup.classList.remove('hidden');
    if (screen) screen.classList.add('hidden');

    // Show scenario buttons
    const menu = document.querySelector('.simulation-menu');
    if (menu) menu.style.display = '';
  }

  calculateSimilarity(a, b) {
    const wordsA = a.split(/\s+/);
    const wordsB = b.split(/\s+/);
    let matches = 0;

    for (const word of wordsA) {
      if (wordsB.includes(word)) matches++;
    }

    return wordsB.length > 0 ? matches / wordsB.length : 0;
  }
}
