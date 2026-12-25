const { WordBank } = require('./WordBank');

const DIFFICULTY_PRESETS = {
  easy: {
    initialSpeed: 1.1,
    speedSlope: 0.012,
    spawnInterval: 3400,
    minSpawnInterval: 1800,
    maxWordsOnScreen: 4
  },
  normal: {
    initialSpeed: 1.9,
    speedSlope: 0.025,
    spawnInterval: 2800,
    minSpawnInterval: 1300,
    maxWordsOnScreen: 5
  },
  hard: {
    initialSpeed: 3.0,
    speedSlope: 0.04,
    spawnInterval: 2500,
    minSpawnInterval: 1000,
    maxWordsOnScreen: 6
  }
};

class GameRoom {
  constructor(id, name, hostId, hostName, mode = 'mixed', options = {}) {
    this.id = id;
    this.name = name;
    this.hostId = hostId;
    this.mode = ['en', 'zh', 'mixed'].includes(mode) ? mode : 'mixed';
    this.difficulty = DIFFICULTY_PRESETS[options.difficulty] ? options.difficulty : 'easy';
    this.ruleMode = ['timed', 'survival'].includes(options.ruleMode) ? options.ruleMode : 'timed';
    this.showZhuyin = options.showZhuyin !== undefined ? Boolean(options.showZhuyin) : true;
    this.timeLimitSec = 90; // 課堂積分賽預設 90 秒

    this.status = 'waiting'; // 'waiting' | 'playing' | 'ended'
    this.maxPlayers = 10;
    this.players = new Map();

    // Game loop references
    this.gameLoopTimer = null;
    this.resetTimer = null;
    this.startTime = 0;
    this.baseSpeed = 0.08; // Y-percent per 100ms
    this.speedMultiplier = DIFFICULTY_PRESETS[this.difficulty].initialSpeed;
    this.spawnInterval = DIFFICULTY_PRESETS[this.difficulty].spawnInterval;
    this.lastSpawnTime = 0;
    this.maxPlatformHeight = 15; // Max level before KO / reset
    this.wordIdCounter = 1;

    // Add host
    this.addPlayer(hostId, hostName);
  }

  addPlayer(socketId, name) {
    if (this.players.size >= this.maxPlayers) {
      return false;
    }
    this.players.set(socketId, {
      id: socketId,
      name: name,
      ready: socketId === this.hostId, // Host is auto ready
      alive: true,
      score: 0,
      combo: 0,
      maxCombo: 0,
      consecutiveClears: 0,
      platformsCleared: 0,
      wordsCleared: 0,
      koTime: null,
      platformHeight: 0, // 0 to maxPlatformHeight
      words: [], // { id, text, lang, zhuyin, x, y }
      targetWordId: null
    });
    return true;
  }

  removePlayer(socketId) {
    this.players.delete(socketId);
    if (socketId === this.hostId && this.players.size > 0) {
      // Transfer host
      const nextHost = this.players.keys().next().value;
      this.hostId = nextHost;
      const hostPlayer = this.players.get(nextHost);
      if (hostPlayer) hostPlayer.ready = true;
    }

    // If game in progress, check remaining alive players
    if (this.status === 'playing' && this.ruleMode === 'survival') {
      this.checkWinner();
    }
  }

  toggleReady(socketId) {
    const player = this.players.get(socketId);
    if (player && socketId !== this.hostId) {
      player.ready = !player.ready;
    }
  }

  setMode(mode) {
    if (this.status === 'waiting' && ['en', 'zh', 'mixed'].includes(mode)) {
      this.mode = mode;
    }
  }

  setSettings({ mode, difficulty, ruleMode, showZhuyin } = {}) {
    if (this.status !== 'waiting') return;
    if (mode && ['en', 'zh', 'mixed'].includes(mode)) {
      this.mode = mode;
    }
    if (difficulty && DIFFICULTY_PRESETS[difficulty]) {
      this.difficulty = difficulty;
    }
    if (ruleMode && ['timed', 'survival'].includes(ruleMode)) {
      this.ruleMode = ruleMode;
    }
    if (showZhuyin !== undefined) {
      this.showZhuyin = Boolean(showZhuyin);
    }
  }

  canStart() {
    if (this.status !== 'waiting' || this.players.size < 1) return false;
    for (const [_, player] of this.players) {
      if (!player.ready) return false;
    }
    return true;
  }

  startGame(io) {
    if (this.status !== 'waiting') return false;
    if (this.resetTimer) {
      clearTimeout(this.resetTimer);
      this.resetTimer = null;
    }

    const preset = DIFFICULTY_PRESETS[this.difficulty] || DIFFICULTY_PRESETS.easy;
    this.status = 'playing';
    this.startTime = Date.now();
    this.lastSpawnTime = 0;
    this.speedMultiplier = preset.initialSpeed;
    this.spawnInterval = preset.spawnInterval;
    this.wordIdCounter = 1;

    // Reset player game states
    for (const [_, player] of this.players) {
      player.alive = true;
      player.score = 0;
      player.combo = 0;
      player.maxCombo = 0;
      player.consecutiveClears = 0;
      player.platformsCleared = 0;
      player.wordsCleared = 0;
      player.koTime = null;
      player.platformHeight = 0;
      player.words = [];
    }

    // Spawn first word immediately so players don't wait 3 seconds on an empty screen
    this.spawnWordForAlivePlayers();
    this.lastSpawnTime = Date.now();

    // Start server tick loop (100ms interval)
    this.gameLoopTimer = setInterval(() => {
      this.tick(io);
    }, 100);

    io.to(this.id).emit('GAME_STARTED', this.getState());
    return true;
  }

  tick(io) {
    if (this.status !== 'playing') return;

    const preset = DIFFICULTY_PRESETS[this.difficulty] || DIFFICULTY_PRESETS.easy;
    const now = Date.now();
    const elapsedTimeSec = (now - this.startTime) / 1000;

    // Classroom timed mode check
    if (this.ruleMode === 'timed' && elapsedTimeSec >= this.timeLimitSec) {
      const sorted = Array.from(this.players.values()).sort((a, b) => b.score - a.score);
      this.endGame(io, sorted[0] || null);
      return;
    }

    // Speed grows smoothly according to difficulty preset
    this.speedMultiplier = preset.initialSpeed + elapsedTimeSec * preset.speedSlope;

    const currentSpawnInterval = Math.max(
      preset.minSpawnInterval,
      preset.spawnInterval - elapsedTimeSec * 12
    );
    if (now - this.lastSpawnTime > currentSpawnInterval) {
      this.lastSpawnTime = now;
      this.spawnWordForAlivePlayers();
    }

    for (const [_, player] of this.players) {
      if (!player.alive) continue;

      const groundLimit = 100 - (player.platformHeight / this.maxPlatformHeight) * 90;

      for (let i = player.words.length - 1; i >= 0; i--) {
        const word = player.words[i];
        word.y += this.baseSpeed * this.speedMultiplier;

        if (word.y >= groundLimit) {
          player.words.splice(i, 1);
          player.combo = 0;
          player.consecutiveClears = 0;
          player.platformHeight = Math.min(this.maxPlatformHeight, player.platformHeight + 1);

          io.to(this.id).emit('GAME_EVENT', {
            type: 'WORD_MISSED',
            playerId: player.id,
            playerName: player.name,
            missedText: word.text,
            platformHeight: player.platformHeight
          });

          this.handleMaxPlatformReached(player, elapsedTimeSec, io);
        }
      }
    }

    const remainingTimeSec = this.ruleMode === 'timed'
      ? Math.max(0, Math.ceil(this.timeLimitSec - elapsedTimeSec))
      : null;

    io.to(this.id).emit('GAME_TICK', {
      players: Array.from(this.players.values()),
      speedMultiplier: this.speedMultiplier,
      elapsedTimeSec: Math.floor(elapsedTimeSec),
      remainingTimeSec,
      ruleMode: this.ruleMode,
      showZhuyin: this.showZhuyin
    });
  }

  handleMaxPlatformReached(player, elapsedTimeSec, io) {
    if (player.platformHeight < this.maxPlatformHeight) return;

    if (this.ruleMode === 'timed') {
      // 課堂積分模式：不淘汰！重整平台高度、扣少許分數，讓新手繼續練完整場
      player.platformHeight = 5;
      player.score = Math.max(0, player.score - 20);
      player.words = [];
      io.to(this.id).emit('GAME_EVENT', {
        type: 'PLATFORM_RESET',
        playerId: player.id,
        playerName: player.name,
        score: player.score
      });
    } else {
      player.alive = false;
      player.koTime = elapsedTimeSec;
      io.to(this.id).emit('GAME_EVENT', {
        type: 'PLAYER_KO',
        playerId: player.id,
        playerName: player.name
      });
      this.checkWinner(io);
    }
  }

  spawnWordForAlivePlayers() {
    const preset = DIFFICULTY_PRESETS[this.difficulty] || DIFFICULTY_PRESETS.easy;
    const LANES = [22, 50, 78];
    const MIN_Y_CLEARANCE = 22;

    for (const [_, player] of this.players) {
      if (!player.alive) continue;
      if (player.words.length >= preset.maxWordsOnScreen) continue;

      const shuffledLanes = [...LANES].sort(() => Math.random() - 0.5);
      let chosenX = null;

      for (const laneX of shuffledLanes) {
        const hasCollision = player.words.some(w => {
          const xDistance = Math.abs(w.x - laneX);
          const yDistance = w.y;
          return xDistance < 25 && yDistance < MIN_Y_CLEARANCE;
        });

        if (!hasCollision) {
          chosenX = laneX;
          break;
        }
      }

      if (chosenX === null) continue;

      const entry = WordBank.getRandomWordEntry(this.mode, this.difficulty);
      const wordObj = {
        id: this.wordIdCounter++,
        text: entry.text,
        lang: entry.lang,
        zhuyin: entry.zhuyin || '',
        x: chosenX,
        y: 0
      };
      player.words.push(wordObj);
    }
  }

  handleTypingSubmit(socketId, inputContent, io) {
    if (this.status !== 'playing') return;
    const player = this.players.get(socketId);
    if (!player || !player.alive) return;

    const trimmedInput = String(inputContent || '').trim();
    if (!trimmedInput) return;

    let matchedIndex = -1;
    let maxY = -1;

    for (let i = 0; i < player.words.length; i++) {
      const word = player.words[i];
      const isMatch = (word.text === trimmedInput) ||
        (this.difficulty === 'easy' && word.lang === 'en' && word.text.toLowerCase() === trimmedInput.toLowerCase());
      if (isMatch && word.y > maxY) {
        maxY = word.y;
        matchedIndex = i;
      }
    }

    if (matchedIndex !== -1) {
      const clearedWord = player.words.splice(matchedIndex, 1)[0];
      const comboBonus = Math.min(30, player.combo * 2);
      player.score += clearedWord.text.length * 10 + comboBonus;
      player.combo += 1;
      player.maxCombo = Math.max(player.maxCombo, player.combo);
      player.consecutiveClears += 1;
      player.wordsCleared += 1;

      io.to(this.id).emit('GAME_EVENT', {
        type: 'HIT',
        playerId: player.id,
        playerName: player.name,
        text: clearedWord.text,
        combo: player.combo,
        consecutiveClears: player.consecutiveClears,
        score: player.score
      });

      // Every 5 consecutive clears -> attack an opponent (disabled in easy classroom solo/friendly if no opponents)
      if (player.consecutiveClears % 5 === 0 && player.consecutiveClears > 0) {
        this.triggerAttack(player, io);
      }

      // Every 3 consecutive clears -> reduce own platform height by 1
      if (player.consecutiveClears % 3 === 0 && player.consecutiveClears > 0) {
        if (player.platformHeight > 0) {
          player.platformHeight = Math.max(0, player.platformHeight - 1);
          player.platformsCleared += 1;
          io.to(this.id).emit('GAME_EVENT', {
            type: 'DEFENSE',
            playerId: player.id,
            playerName: player.name,
            platformHeight: player.platformHeight
          });
        }
      }
    } else {
      // 新手模式：寬容失誤，不升高平台且不刪詞，提示重新輸入
      if (this.difficulty === 'easy') {
        player.combo = 0;
        io.to(this.id).emit('GAME_EVENT', {
          type: 'SOFT_MISTAKE',
          playerId: player.id,
          playerName: player.name,
          input: trimmedInput
        });
        return;
      }

      // 標準與高手模式：維持原版懲罰（消除最低詞 + 升高一層平台）
      player.combo = 0;
      player.consecutiveClears = 0;
      player.platformHeight = Math.min(this.maxPlatformHeight, player.platformHeight + 1);

      let destroyedWordText = '';
      if (player.words.length > 0) {
        let lowestIdx = 0;
        for (let i = 1; i < player.words.length; i++) {
          if (player.words[i].y > player.words[lowestIdx].y) {
            lowestIdx = i;
          }
        }
        destroyedWordText = player.words.splice(lowestIdx, 1)[0].text;
      }

      io.to(this.id).emit('GAME_EVENT', {
        type: 'MISTAKE',
        playerId: player.id,
        playerName: player.name,
        destroyedWord: destroyedWordText,
        platformHeight: player.platformHeight
      });

      this.handleMaxPlatformReached(player, (Date.now() - this.startTime) / 1000, io);
    }
  }

  triggerAttack(attacker, io) {
    const opponents = Array.from(this.players.values()).filter(p => p.id !== attacker.id && p.alive);
    if (opponents.length === 0) return;

    const target = opponents[Math.floor(Math.random() * opponents.length)];
    target.platformHeight = Math.min(this.maxPlatformHeight, target.platformHeight + 1);

    io.to(this.id).emit('GAME_EVENT', {
      type: 'ATTACK',
      attackerId: attacker.id,
      attackerName: attacker.name,
      targetId: target.id,
      targetName: target.name,
      targetPlatformHeight: target.platformHeight
    });

    this.handleMaxPlatformReached(target, (Date.now() - this.startTime) / 1000, io);
  }

  checkWinner(io) {
    if (this.status !== 'playing' || this.ruleMode !== 'survival') return;

    const totalPlayers = this.players.size;
    const alivePlayers = Array.from(this.players.values()).filter(p => p.alive);

    if ((totalPlayers > 1 && alivePlayers.length <= 1) || (totalPlayers === 1 && alivePlayers.length === 0)) {
      this.endGame(io, alivePlayers[0] || null);
    }
  }

  generateAwards(winner) {
    const playersList = Array.from(this.players.values());
    if (playersList.length === 0) return [];

    const sortedPlayers = [...playersList].sort((a, b) => {
      if (this.ruleMode === 'timed') {
        return b.score - a.score;
      }
      if (a.alive && !b.alive) return -1;
      if (!a.alive && b.alive) return 1;
      if (a.alive && b.alive) return b.score - a.score;
      return (b.koTime || 0) - (a.koTime || 0);
    });

    let maxCleared = 0;
    let platformMasterId = null;
    playersList.forEach(p => {
      if (p.platformsCleared > maxCleared) {
        maxCleared = p.platformsCleared;
        platformMasterId = p.id;
      }
    });

    let minKoTime = Infinity;
    let fastestKoId = null;
    playersList.forEach(p => {
      if (p.koTime !== null && p.koTime < minKoTime) {
        minKoTime = p.koTime;
        fastestKoId = p.id;
      }
    });

    const survivorTexts = [
      "恭喜您拿下本場冠軍！打字速度與準確度都非常出色！",
      "壓倒性的打字實力！全場焦點就是您！",
      "手速與穩定度兼具，表現非常精彩！"
    ];
    const platformMasterTexts = [
      "恭喜您消滅了最多平台！危機處理超強！",
      "化險為夷的神手！連消抵消能力滿分！"
    ];
    const fastestKOTexts = [
      "下次切換新手慢速或課堂積分模式再試試，一定會更順手！",
      "越練越快，剛開始熟悉鍵盤位置最棒了！"
    ];
    const runnerUpTexts = [
      "表現很棒！離第一名只差一點點，下局繼續加油！",
      "全程專注完賽，你的打字手感越來越穩囉！",
      "很棒的練習節奏，下一輪一定能再破自己紀錄！"
    ];

    const getRandomText = (arr) => arr[Math.floor(Math.random() * arr.length)];

    return sortedPlayers.map((player, index) => {
      const rank = index + 1;
      let badge = `🏅 第 ${rank} 名`;
      let text = getRandomText(runnerUpTexts);

      if (rank === 1 || (winner && player.id === winner.id)) {
        badge = this.ruleMode === 'timed' ? "🏆 積分冠軍" : "👑 生存者";
        text = getRandomText(survivorTexts);
      } else if (player.id === platformMasterId) {
        badge = "🧹 消消樂大師";
        text = getRandomText(platformMasterTexts);
      } else if (this.ruleMode === 'survival' && player.id === fastestKoId) {
        badge = "⚡ 最速被淘汰者";
        text = getRandomText(fastestKOTexts);
      } else if (rank === 2) {
        badge = "🥈 亞軍強者";
      } else if (rank === 3) {
        badge = "🥉 季軍好手";
      }

      return {
        id: player.id,
        rank: rank,
        playerName: player.name,
        badge: badge,
        score: player.score,
        wordsCleared: player.wordsCleared,
        maxCombo: player.maxCombo,
        platformsCleared: player.platformsCleared,
        survivalTime: this.ruleMode === 'timed'
          ? `完賽 (${player.wordsCleared}詞)`
          : (player.koTime ? `${player.koTime.toFixed(1)}s` : "全程存活"),
        alive: player.alive,
        text: text
      };
    });
  }

  endGame(io, winner) {
    this.status = 'ended';
    if (this.gameLoopTimer) {
      clearInterval(this.gameLoopTimer);
      this.gameLoopTimer = null;
    }

    const awards = this.generateAwards(winner);

    if (io) {
      io.to(this.id).emit('GAME_ENDED', {
        winner: winner ? { id: winner.id, name: winner.name, score: winner.score } : null,
        players: Array.from(this.players.values()),
        awards: awards,
        ruleMode: this.ruleMode
      });
    }

    this.resetTimer = setTimeout(() => {
      this.status = 'waiting';
      if (io) {
        io.to(this.id).emit('ROOM_RESET', this.getState());
      }
    }, 10000);
  }

  getState() {
    return {
      id: this.id,
      name: this.name,
      hostId: this.hostId,
      mode: this.mode,
      difficulty: this.difficulty,
      ruleMode: this.ruleMode,
      showZhuyin: this.showZhuyin,
      timeLimitSec: this.timeLimitSec,
      status: this.status,
      maxPlayers: this.maxPlayers,
      players: Array.from(this.players.values()).map(p => ({
        id: p.id,
        name: p.name,
        ready: p.ready,
        alive: p.alive,
        score: p.score,
        combo: p.combo,
        consecutiveClears: p.consecutiveClears,
        platformHeight: p.platformHeight
      }))
    };
  }
}

module.exports = GameRoom;
