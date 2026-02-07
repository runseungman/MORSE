// learning.js - Learning modes: flashcards, quiz, dictation, Q-codes, abbreviations

class LearningManager {
  constructor() {
    this.currentMode = null;
    this.currentDeck = [];
    this.currentIndex = 0;
    this.correctStreak = {};
    this.stats = this.loadStats();
    this.qcodes = [];
    this.abbreviations = [];
    this.audioEngine = null;
    this.selectedCategory = 'english';
    this.quizDifficulty = 'easy';
    this._onAnswer = null;
  }

  loadStats() {
    const saved = localStorage.getItem('morse-learning-stats');
    return saved ? JSON.parse(saved) : {
      korean: { learned: [], mastered: [], attempts: 0, correct: 0 },
      english: { learned: [], mastered: [], attempts: 0, correct: 0 },
      numbers: { learned: [], mastered: [], attempts: 0, correct: 0 },
      qcodes: { learned: [], mastered: [], attempts: 0, correct: 0 },
      abbreviations: { learned: [], mastered: [], attempts: 0, correct: 0 },
      totalTime: 0,
      sessionsCompleted: 0
    };
  }

  saveStats() {
    localStorage.setItem('morse-learning-stats', JSON.stringify(this.stats));
  }

  setAudioEngine(engine) {
    this.audioEngine = engine;
  }

  async loadData() {
    try {
      const [qRes, abRes] = await Promise.all([
        fetch('data/qcodes.json'),
        fetch('data/abbreviations.json')
      ]);
      this.qcodes = await qRes.json();
      this.abbreviations = await abRes.json();
    } catch (e) {
      console.warn('Failed to load learning data, using embedded data');
    }
  }

  // Build a deck of flashcards for a given category
  buildDeck(category) {
    const deck = [];

    if (category === 'korean_consonants') {
      Object.entries(MORSE_DATA.korean.consonants).forEach(([char, morse]) => {
        deck.push({ front: char, back: morse, category: 'korean', id: 'k_' + char });
      });
    } else if (category === 'korean_vowels') {
      Object.entries(MORSE_DATA.korean.vowels).forEach(([char, morse]) => {
        deck.push({ front: char, back: morse, category: 'korean', id: 'kv_' + char });
      });
    } else if (category === 'english') {
      Object.entries(MORSE_DATA.english).forEach(([char, morse]) => {
        deck.push({ front: char, back: morse, category: 'english', id: 'e_' + char });
      });
    } else if (category === 'numbers') {
      Object.entries(MORSE_DATA.numbers).forEach(([char, morse]) => {
        deck.push({ front: char, back: morse, category: 'numbers', id: 'n_' + char });
      });
    } else if (category === 'qcodes') {
      this.qcodes.forEach(qc => {
        deck.push({
          front: qc.code,
          back: qc.question + '\n' + qc.statement,
          category: 'qcodes',
          id: 'q_' + qc.code,
          extra: qc
        });
      });
    } else if (category === 'abbreviations') {
      this.abbreviations.forEach(ab => {
        deck.push({
          front: ab.abbr,
          back: ab.full + ' (' + ab.ko + ')',
          category: 'abbreviations',
          id: 'a_' + ab.abbr,
          extra: ab
        });
      });
    }

    return this.shuffleArray(deck);
  }

  shuffleArray(arr) {
    const shuffled = [...arr];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  // ---- FLASHCARD MODE ----
  startFlashcards(category) {
    this.currentMode = 'flashcards';
    this.selectedCategory = category;
    this.currentDeck = this.buildDeck(category);
    this.currentIndex = 0;
    this.renderFlashcard();
  }

  renderFlashcard() {
    const container = document.getElementById('learning-content');
    if (!container) return;

    if (this.currentIndex >= this.currentDeck.length) {
      this.renderComplete();
      return;
    }

    const card = this.currentDeck[this.currentIndex];
    const statCategory = card.category;
    const isMastered = this.stats[statCategory]?.mastered?.includes(card.id);
    const isLearned = this.stats[statCategory]?.learned?.includes(card.id);

    container.innerHTML = `
      <div class="flashcard-category-select">
        <select id="flashcard-category">
          <option value="english" ${this.selectedCategory === 'english' ? 'selected' : ''}>영문 알파벳</option>
          <option value="korean_consonants" ${this.selectedCategory === 'korean_consonants' ? 'selected' : ''}>한글 자음</option>
          <option value="korean_vowels" ${this.selectedCategory === 'korean_vowels' ? 'selected' : ''}>한글 모음</option>
          <option value="numbers" ${this.selectedCategory === 'numbers' ? 'selected' : ''}>숫자</option>
          <option value="qcodes" ${this.selectedCategory === 'qcodes' ? 'selected' : ''}>Q코드</option>
          <option value="abbreviations" ${this.selectedCategory === 'abbreviations' ? 'selected' : ''}>약어</option>
        </select>
      </div>
      <div class="flashcard" id="flashcard">
        <div class="flashcard-inner">
          <div class="flashcard-front">
            <div class="flashcard-char">${card.front}</div>
            ${isMastered ? '<div class="badge mastered-badge">숙련</div>' : isLearned ? '<div class="badge learned-badge">학습중</div>' : ''}
          </div>
          <div class="flashcard-back">
            <div class="flashcard-morse">${card.back}</div>
            ${card.extra ? '<div class="flashcard-extra">' + (card.extra.usage || '') + '</div>' : ''}
          </div>
        </div>
      </div>
      <div class="flashcard-actions">
        <button class="secondary-btn" id="fc-play-btn">▶ 재생</button>
      </div>
      <div class="flashcard-buttons">
        <button class="danger-btn" id="fc-wrong-btn">모르겠어요</button>
        <button class="success-btn" id="fc-right-btn">알았어요</button>
      </div>
    `;

    this.updateProgress();

    // Bind events
    document.getElementById('flashcard').addEventListener('click', () => {
      document.getElementById('flashcard').classList.toggle('flipped');
    });

    document.getElementById('fc-play-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.audioEngine && card.back && !card.extra) {
        this.audioEngine.playMorseString(card.back);
      } else if (this.audioEngine && card.front && card.extra) {
        this.audioEngine.playText(card.front);
      }
    });

    document.getElementById('fc-right-btn').addEventListener('click', () => {
      this.updateCardProgress(card, true);
      this.currentIndex++;
      this.renderFlashcard();
    });

    document.getElementById('fc-wrong-btn').addEventListener('click', () => {
      this.updateCardProgress(card, false);
      this.currentIndex++;
      this.renderFlashcard();
    });

    document.getElementById('flashcard-category').addEventListener('change', (e) => {
      this.startFlashcards(e.target.value);
    });
  }

  // ---- LISTENING QUIZ MODE ----
  startListeningQuiz(category, difficulty) {
    this.currentMode = 'quiz';
    this.selectedCategory = category || 'english';
    this.quizDifficulty = difficulty || 'easy';
    this.currentDeck = this.buildQuizDeck();
    this.currentIndex = 0;
    this.renderQuiz();
  }

  buildQuizDeck() {
    if (this.quizDifficulty === 'easy') {
      return this.buildDeck(this.selectedCategory);
    } else if (this.quizDifficulty === 'medium') {
      // Build word-level quiz from common words
      const words = ['SOS', 'CQ', 'OK', 'HI', 'DE', 'TNX', 'RST', 'QTH', 'FB', 'GL'];
      return words.map(w => ({
        front: w,
        back: new MorseTranslator().textToMorse(w),
        category: 'english',
        id: 'w_' + w
      }));
    } else {
      // Hard: full phrases
      const phrases = [
        'CQ DE HL1ABC K',
        'TNX FER CALL',
        'UR RST 579',
        'QTH SEOUL',
        'GL ES 73'
      ];
      return phrases.map(p => ({
        front: p,
        back: new MorseTranslator().textToMorse(p),
        category: 'english',
        id: 'p_' + p.replace(/\s/g, '_')
      }));
    }
  }

  renderQuiz() {
    const container = document.getElementById('learning-content');
    if (!container) return;

    if (this.currentIndex >= this.currentDeck.length) {
      this.renderComplete();
      return;
    }

    const card = this.currentDeck[this.currentIndex];

    container.innerHTML = `
      <div class="quiz-controls">
        <select id="quiz-category">
          <option value="english" ${this.selectedCategory === 'english' ? 'selected' : ''}>영문</option>
          <option value="korean_consonants" ${this.selectedCategory === 'korean_consonants' ? 'selected' : ''}>한글 자음</option>
          <option value="korean_vowels" ${this.selectedCategory === 'korean_vowels' ? 'selected' : ''}>한글 모음</option>
          <option value="numbers" ${this.selectedCategory === 'numbers' ? 'selected' : ''}>숫자</option>
        </select>
        <select id="quiz-difficulty">
          <option value="easy" ${this.quizDifficulty === 'easy' ? 'selected' : ''}>쉬움 (문자)</option>
          <option value="medium" ${this.quizDifficulty === 'medium' ? 'selected' : ''}>보통 (단어)</option>
          <option value="hard" ${this.quizDifficulty === 'hard' ? 'selected' : ''}>어려움 (문장)</option>
        </select>
      </div>
      <div class="quiz-area">
        <div class="quiz-prompt">
          <p>모스 부호를 듣고 맞춰보세요</p>
          <button class="primary-btn play-quiz-btn" id="play-quiz-btn">▶ 재생</button>
          <button class="secondary-btn" id="replay-quiz-btn">↻ 다시 듣기</button>
        </div>
        <div class="quiz-input-area">
          <input type="text" id="quiz-answer" placeholder="답을 입력하세요..." autocomplete="off" autocapitalize="characters">
          <button class="primary-btn" id="quiz-submit-btn">확인</button>
        </div>
        <div class="quiz-feedback" id="quiz-feedback"></div>
      </div>
    `;

    this.updateProgress();

    const playBtn = document.getElementById('play-quiz-btn');
    const replayBtn = document.getElementById('replay-quiz-btn');
    const submitBtn = document.getElementById('quiz-submit-btn');
    const answerInput = document.getElementById('quiz-answer');

    const playAudio = () => {
      if (this.audioEngine) {
        this.audioEngine.stop();
        setTimeout(() => this.audioEngine.playMorseString(card.back), 100);
      }
    };

    playBtn.addEventListener('click', playAudio);
    replayBtn.addEventListener('click', playAudio);

    const checkAnswer = () => {
      const answer = answerInput.value.trim().toUpperCase();
      const expected = card.front.toUpperCase();
      const feedback = document.getElementById('quiz-feedback');

      if (answer === expected) {
        feedback.innerHTML = '<div class="feedback-correct">정답! ✓</div>';
        feedback.className = 'quiz-feedback correct';
        this.updateCardProgress(card, true);
        setTimeout(() => {
          this.currentIndex++;
          this.renderQuiz();
        }, 1500);
      } else {
        feedback.innerHTML = `<div class="feedback-wrong">오답! 정답: ${expected}</div>`;
        feedback.className = 'quiz-feedback wrong';
        this.updateCardProgress(card, false);
        setTimeout(() => {
          this.currentIndex++;
          this.renderQuiz();
        }, 2500);
      }
    };

    submitBtn.addEventListener('click', checkAnswer);
    answerInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') checkAnswer();
    });

    document.getElementById('quiz-category').addEventListener('change', (e) => {
      this.selectedCategory = e.target.value;
      this.startListeningQuiz(this.selectedCategory, this.quizDifficulty);
    });

    document.getElementById('quiz-difficulty').addEventListener('change', (e) => {
      this.quizDifficulty = e.target.value;
      this.startListeningQuiz(this.selectedCategory, this.quizDifficulty);
    });

    // Auto-play
    setTimeout(playAudio, 500);
  }

  // ---- DICTATION MODE ----
  startDictation(difficulty) {
    this.currentMode = 'typing';
    this.quizDifficulty = difficulty || 'easy';
    this.currentDeck = this.buildDictationDeck();
    this.currentIndex = 0;
    this.renderDictation();
  }

  buildDictationDeck() {
    const sentences = {
      easy: [
        'CQ DE HL1ABC K',
        'SOS SOS SOS',
        'TNX FER CALL',
        'QTH SEOUL',
        'RST 579'
      ],
      medium: [
        'TNX FER CALL UR RST 579',
        'QTH SEOUL NAME MINHO',
        'GL ES 73 CU AGN',
        'FB QSO HPE CU',
        'CQ CQ CQ DE HL1ABC K'
      ],
      hard: [
        'GE OM TNX FER CALL UR RST 579 QTH SEOUL NAME MINHO',
        'R R FB JUNHEE ALL SOLID HR WX WARM TODAY',
        'CQ CQ CQ DE HL1ABC HL1ABC K',
        'R R TNX MINHO FB QSO GL ES 73 SK',
        'DS2XYZ DE HL1ABC GA OM TNX FER CALL'
      ]
    };

    const selected = sentences[this.quizDifficulty] || sentences.easy;
    return this.shuffleArray(selected.map(s => ({
      front: s,
      back: new MorseTranslator().textToMorse(s),
      category: 'english',
      id: 'd_' + s.replace(/\s/g, '_')
    })));
  }

  renderDictation() {
    const container = document.getElementById('learning-content');
    if (!container) return;

    if (this.currentIndex >= this.currentDeck.length) {
      this.renderComplete();
      return;
    }

    const card = this.currentDeck[this.currentIndex];

    container.innerHTML = `
      <div class="dictation-controls">
        <select id="dictation-difficulty">
          <option value="easy" ${this.quizDifficulty === 'easy' ? 'selected' : ''}>쉬움</option>
          <option value="medium" ${this.quizDifficulty === 'medium' ? 'selected' : ''}>보통</option>
          <option value="hard" ${this.quizDifficulty === 'hard' ? 'selected' : ''}>어려움</option>
        </select>
      </div>
      <div class="dictation-area">
        <p class="dictation-instruction">모스 부호를 듣고 받아쓰세요</p>
        <div class="dictation-play">
          <button class="primary-btn" id="dictation-play-btn">▶ 재생</button>
          <button class="secondary-btn" id="dictation-replay-btn">↻ 다시 듣기</button>
          <button class="secondary-btn" id="dictation-slow-btn">🐢 느리게</button>
        </div>
        <textarea id="dictation-answer" placeholder="들은 내용을 입력하세요..." rows="3"></textarea>
        <div class="dictation-actions">
          <button class="primary-btn" id="dictation-submit-btn">확인</button>
          <button class="secondary-btn" id="dictation-hint-btn">힌트</button>
        </div>
        <div class="dictation-feedback" id="dictation-feedback"></div>
      </div>
    `;

    this.updateProgress();

    const playAudio = (slow) => {
      if (this.audioEngine) {
        this.audioEngine.stop();
        const origWpm = this.audioEngine.wpm;
        if (slow) this.audioEngine.wpm = Math.max(5, origWpm - 5);
        setTimeout(() => {
          this.audioEngine.playMorseString(card.back);
          if (slow) {
            setTimeout(() => { this.audioEngine.wpm = origWpm; }, card.back.length * 200);
          }
        }, 100);
      }
    };

    document.getElementById('dictation-play-btn').addEventListener('click', () => playAudio(false));
    document.getElementById('dictation-replay-btn').addEventListener('click', () => playAudio(false));
    document.getElementById('dictation-slow-btn').addEventListener('click', () => playAudio(true));

    document.getElementById('dictation-hint-btn').addEventListener('click', () => {
      const words = card.front.split(' ');
      const hint = words.slice(0, Math.ceil(words.length / 3)).join(' ') + '...';
      document.getElementById('dictation-feedback').innerHTML = `<div class="feedback-hint">힌트: ${hint}</div>`;
    });

    document.getElementById('dictation-submit-btn').addEventListener('click', () => {
      const answer = document.getElementById('dictation-answer').value.trim().toUpperCase();
      const expected = card.front.toUpperCase();
      const feedback = document.getElementById('dictation-feedback');

      // Calculate similarity
      const similarity = this.calculateSimilarity(answer, expected);

      if (similarity >= 0.9) {
        feedback.innerHTML = `<div class="feedback-correct">정답! (${Math.round(similarity * 100)}% 일치)</div>`;
        this.updateCardProgress(card, true);
      } else if (similarity >= 0.6) {
        feedback.innerHTML = `<div class="feedback-partial">거의 맞았어요! (${Math.round(similarity * 100)}% 일치)<br>정답: ${expected}</div>`;
        this.updateCardProgress(card, false);
      } else {
        feedback.innerHTML = `<div class="feedback-wrong">오답 (${Math.round(similarity * 100)}% 일치)<br>정답: ${expected}</div>`;
        this.updateCardProgress(card, false);
      }

      setTimeout(() => {
        this.currentIndex++;
        this.renderDictation();
      }, 2500);
    });

    document.getElementById('dictation-difficulty').addEventListener('change', (e) => {
      this.startDictation(e.target.value);
    });

    // Auto-play
    setTimeout(() => playAudio(false), 500);
  }

  // ---- Q-CODE LEARNING ----
  startQCodeLearning() {
    this.currentMode = 'qcodes';
    this.startFlashcards('qcodes');
  }

  // ---- ABBREVIATION LEARNING ----
  startAbbreviationLearning() {
    this.currentMode = 'abbreviations';
    this.startFlashcards('abbreviations');
  }

  // ---- COMPLETION SCREEN ----
  renderComplete() {
    const container = document.getElementById('learning-content');
    if (!container) return;

    const catStats = this.stats[this.getCategoryKey()] || { attempts: 0, correct: 0 };
    const accuracy = catStats.attempts > 0 ? Math.round((catStats.correct / catStats.attempts) * 100) : 0;

    this.stats.sessionsCompleted++;
    this.saveStats();

    container.innerHTML = `
      <div class="completion-screen">
        <div class="completion-icon">🎉</div>
        <h2>학습 완료!</h2>
        <div class="completion-stats">
          <div class="stat-item">
            <span class="stat-label">카드 수</span>
            <span class="stat-value">${this.currentDeck.length}</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">정확도</span>
            <span class="stat-value">${accuracy}%</span>
          </div>
          <div class="stat-item">
            <span class="stat-label">누적 세션</span>
            <span class="stat-value">${this.stats.sessionsCompleted}</span>
          </div>
        </div>
        <div class="completion-actions">
          <button class="primary-btn" id="restart-learning-btn">다시 학습</button>
          <button class="secondary-btn" id="back-to-menu-btn">메뉴로 돌아가기</button>
        </div>
      </div>
    `;

    document.getElementById('restart-learning-btn').addEventListener('click', () => {
      this.currentIndex = 0;
      this.currentDeck = this.shuffleArray(this.currentDeck);
      if (this.currentMode === 'flashcards' || this.currentMode === 'qcodes' || this.currentMode === 'abbreviations') {
        this.renderFlashcard();
      } else if (this.currentMode === 'quiz') {
        this.renderQuiz();
      } else if (this.currentMode === 'typing') {
        this.renderDictation();
      }
    });

    document.getElementById('back-to-menu-btn').addEventListener('click', () => {
      this.showMenu();
    });
  }

  showMenu() {
    const container = document.getElementById('learning-content');
    if (container) container.innerHTML = '';
    this.currentMode = null;
    // Show the learning menu buttons again
    const menu = document.querySelector('.learning-menu');
    if (menu) menu.style.display = '';
  }

  // ---- PROGRESS TRACKING ----
  getCategoryKey() {
    if (this.selectedCategory === 'korean_consonants' || this.selectedCategory === 'korean_vowels') return 'korean';
    if (this.selectedCategory === 'qcodes') return 'qcodes';
    if (this.selectedCategory === 'abbreviations') return 'abbreviations';
    if (this.selectedCategory === 'numbers') return 'numbers';
    return 'english';
  }

  updateCardProgress(card, correct) {
    const catKey = card.category || this.getCategoryKey();
    if (!this.stats[catKey]) {
      this.stats[catKey] = { learned: [], mastered: [], attempts: 0, correct: 0 };
    }

    this.stats[catKey].attempts++;
    if (correct) this.stats[catKey].correct++;

    // Track streak
    if (!this.correctStreak[card.id]) this.correctStreak[card.id] = 0;

    if (correct) {
      this.correctStreak[card.id]++;

      if (this.correctStreak[card.id] >= 10) {
        if (!this.stats[catKey].mastered.includes(card.id)) {
          this.stats[catKey].mastered.push(card.id);
        }
      } else if (this.correctStreak[card.id] >= 3) {
        if (!this.stats[catKey].learned.includes(card.id)) {
          this.stats[catKey].learned.push(card.id);
        }
      }
    } else {
      this.correctStreak[card.id] = 0;
      // Remove from learned if incorrect
      const learnedIdx = this.stats[catKey].learned.indexOf(card.id);
      if (learnedIdx > -1) {
        this.stats[catKey].learned.splice(learnedIdx, 1);
      }
    }

    this.saveStats();
  }

  updateProgress() {
    const fill = document.querySelector('.progress-fill');
    const text = document.querySelector('.progress-text');
    if (fill && text) {
      const pct = this.currentDeck.length > 0 ? ((this.currentIndex) / this.currentDeck.length) * 100 : 0;
      fill.style.width = pct + '%';
      text.textContent = `${this.currentIndex} / ${this.currentDeck.length}`;
    }
  }

  // ---- UTILITY ----
  calculateSimilarity(a, b) {
    const wordsA = a.split(/\s+/);
    const wordsB = b.split(/\s+/);
    let matches = 0;

    for (const word of wordsA) {
      if (wordsB.includes(word)) matches++;
    }

    return wordsB.length > 0 ? matches / wordsB.length : 0;
  }

  resetProgress() {
    this.stats = {
      korean: { learned: [], mastered: [], attempts: 0, correct: 0 },
      english: { learned: [], mastered: [], attempts: 0, correct: 0 },
      numbers: { learned: [], mastered: [], attempts: 0, correct: 0 },
      qcodes: { learned: [], mastered: [], attempts: 0, correct: 0 },
      abbreviations: { learned: [], mastered: [], attempts: 0, correct: 0 },
      totalTime: 0,
      sessionsCompleted: 0
    };
    this.correctStreak = {};
    this.saveStats();
  }
}
