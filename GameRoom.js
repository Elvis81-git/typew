const { WordBank } = require('./WordBank');

class GameRoom {
  constructor(id, name, hostId, hostName, mode = 'mixed') {
    this.id = id;
    this.name = name;
    this.hostId = hostId;
    this.mode = mode; // 'en' | 'zh' | 'mixed'
    this.status = 'waiting'; // 'waiting' | 'playing' | 'ended'
    this.maxPlayers = 10;
    this.players = new Map();
    
    // Game loop references
    this.gameLoopTimer = null;
    this.startTime = 0;
    this.baseSpeed = 0.08; // Y-percent per 100ms
    this.speedMultiplier = 3.0;
    this.spawnInterval = 2500; // ms
    this.lastSpawnTime = 0;
    this.maxPlatformHeight = 15; // Max level before KO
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
      consecutiveClears: 0,
      platformsCleared: 0,
      koTime: null,
      platformHeight: 0, // 0 to maxPlatformHeight
      words: [], // { id, text, x: percent(10..90), y: percent(0..100), speed }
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
    if (this.status === 'playing') {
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

  canStart() {
    if (this.status !== 'waiting' || this.players.size < 1) return false;
    // Check all non-host players ready
    for (const [id, player] of this.players) {
      if (!player.ready) return false;
    }
    return true;
  }

  startGame(io) {
    if (this.status !== 'waiting') return false;
    this.status = 'playing';
    this.startTime = Date.now();
    this.lastSpawnTime = 0;
    this.speedMultiplier = 3.0;
    this.wordIdCounter = 1;

    // Reset player game states
    for (const [_, player] of this.players) {
      player.alive = true;
      player.score = 0;
      player.combo = 0;
      player.consecutiveClears = 0;
      player.platformsCleared = 0;
      player.koTime = null;
      player.platformHeight = 0;
      player.words = [];
    }

    // Start server tick loop (100ms interval)
    this.gameLoopTimer = setInterval(() => {
      this.tick(io);
    }, 100);

    io.to(this.id).emit('GAME_STARTED', this.getState());
    return true;
  }

  tick(io) {
    if (this.status !== 'playing') return;

    const now = Date.now();
    const elapsedTimeSec = (now - this.startTime) / 1000;

    // Speed starts at 3.0x and increases over time: 3.0 + 0.04 * elapsed seconds
    this.speedMultiplier = 3.0 + elapsedTimeSec * 0.04;

    // Spawn new word if spawn interval reached (spawn interval shrinks slightly over time down to 1000ms)
    const currentSpawnInterval = Math.max(1000, this.spawnInterval - elapsedTimeSec * 15);
    if (now - this.lastSpawnTime > currentSpawnInterval) {
      this.lastSpawnTime = now;
      this.spawnWordForAlivePlayers();
    }

    // Update position of falling words for all alive players
    let stateChanged = false;

    for (const [socketId, player] of this.players) {
      if (!player.alive) continue;

      // Platform occupies up to 90% of board height before KO
      const groundLimit = 100 - (player.platformHeight / this.maxPlatformHeight) * 90;

      for (let i = player.words.length - 1; i >= 0; i--) {
        const word = player.words[i];
        word.y += this.baseSpeed * this.speedMultiplier;

        // Check if word touches the ground/platform
        if (word.y >= groundLimit) {
          // Missed word!
          player.words.splice(i, 1);
          player.combo = 0;
          player.consecutiveClears = 0;
          
          // Missed word punishes player: platform rises by 1
          player.platformHeight = Math.min(this.maxPlatformHeight, player.platformHeight + 1);

          io.to(this.id).emit('GAME_EVENT', {
            type: 'WORD_MISSED',
            playerId: player.id,
            playerName: player.name,
            missedText: word.text,
            platformHeight: player.platformHeight
          });

          // Check KO
          if (player.platformHeight >= this.maxPlatformHeight) {
            player.alive = false;
            player.koTime = elapsedTimeSec;
            io.to(this.id).emit('GAME_EVENT', {
              type: 'PLAYER_KO',
              playerId: player.id,
              playerName: player.name
            });
            this.checkWinner(io);
          }

          stateChanged = true;
        }
      }
    }

    // Broadcast position update
    io.to(this.id).emit('GAME_TICK', {
      players: Array.from(this.players.values()),
      speedMultiplier: this.speedMultiplier,
      elapsedTimeSec: Math.floor(elapsedTimeSec)
    });
  }

  spawnWordForAlivePlayers() {
    // 3 Discrete Lanes for clean horizontal separation across board (22%, 50%, 78%)
    const LANES = [22, 50, 78];
    const MIN_Y_CLEARANCE = 20; // Minimum 20% vertical spacing near top to avoid any overlap

    for (const [_, player] of this.players) {
      if (!player.alive) continue;
      
      // Keep max 6 words on screen simultaneously per player
      if (player.words.length >= 6) continue;

      // Shuffle lanes randomly so words drop naturally across different columns
      const shuffledLanes = [...LANES].sort(() => Math.random() - 0.5);
      let chosenX = null;

      for (const laneX of shuffledLanes) {
        // Check if any word in player.words has x near laneX AND y < MIN_Y_CLEARANCE
        const hasCollision = player.words.some(w => {
          const xDistance = Math.abs(w.x - laneX);
          const yDistance = w.y; // Distance from top (y=0)
          return xDistance < 25 && yDistance < MIN_Y_CLEARANCE;
        });

        if (!hasCollision) {
          chosenX = laneX;
          break;
        }
      }

      // If all top lanes are occupied, skip spawning until space opens up
      if (chosenX === null) continue;

      const wordText = WordBank.getRandomWord(this.mode);
      const wordObj = {
        id: this.wordIdCounter++,
        text: wordText,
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

    const trimmedInput = inputContent.trim();
    if (!trimmedInput) return;

    // Search for matching word on player's screen (prefer lowest word)
    let matchedIndex = -1;
    let maxY = -1;

    for (let i = 0; i < player.words.length; i++) {
      const word = player.words[i];
      if (word.text === trimmedInput) {
        if (word.y > maxY) {
          maxY = word.y;
          matchedIndex = i;
        }
      }
    }

    if (matchedIndex !== -1) {
      // HIT!
      const clearedWord = player.words.splice(matchedIndex, 1)[0];
      player.score += clearedWord.text.length * 10;
      player.combo += 1;
      player.consecutiveClears += 1;

      // Event notification
      io.to(this.id).emit('GAME_EVENT', {
        type: 'HIT',
        playerId: player.id,
        playerName: player.name,
        text: clearedWord.text,
        combo: player.combo,
        consecutiveClears: player.consecutiveClears,
        score: player.score
      });

      // Check Attack Trigger: Every 5 consecutive clears without mistake
      if (player.consecutiveClears % 5 === 0 && player.consecutiveClears > 0) {
        this.triggerAttack(player, io);
      }

      // Check Defense Trigger: 3 consecutive clears can reduce own platform height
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
      // MISTAKE / WRONG WORD!
      // Requirement 3: 打錯字送出時，該文字會消失並生成一個平台
      // Destroy the lowest word on screen (if any) and generate 1 platform level
      player.combo = 0;
      player.consecutiveClears = 0;
      player.platformHeight = Math.min(this.maxPlatformHeight, player.platformHeight + 1);

      let destroyedWordText = '';
      if (player.words.length > 0) {
        // Find lowest word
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

      // Check KO
      if (player.platformHeight >= this.maxPlatformHeight) {
        player.alive = false;
        player.koTime = (Date.now() - this.startTime) / 1000;
        io.to(this.id).emit('GAME_EVENT', {
          type: 'PLAYER_KO',
          playerId: player.id,
          playerName: player.name
        });
        this.checkWinner(io);
      }
    }
  }

  triggerAttack(attacker, io) {
    // Get list of alive opponents
    const opponents = Array.from(this.players.values()).filter(p => p.id !== attacker.id && p.alive);
    if (opponents.length === 0) return;

    // Pick random target opponent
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

    // Check KO for target
    if (target.platformHeight >= this.maxPlatformHeight) {
      target.alive = false;
      target.koTime = (Date.now() - this.startTime) / 1000;
      io.to(this.id).emit('GAME_EVENT', {
        type: 'PLAYER_KO',
        playerId: target.id,
        playerName: target.name
      });
      this.checkWinner(io);
    }
  }

  checkWinner(io) {
    if (this.status !== 'playing') return;

    const totalPlayers = this.players.size;
    const alivePlayers = Array.from(this.players.values()).filter(p => p.alive);

    // If only 1 player remaining (in multiplayer), or 0 remaining (singleplayer/all KO), end game!
    if ((totalPlayers > 1 && alivePlayers.length <= 1) || (totalPlayers === 1 && alivePlayers.length === 0)) {
      this.endGame(io, alivePlayers[0] || null);
    }
  }

  generateAwards(winner) {
    const playersList = Array.from(this.players.values());
    if (playersList.length === 0) return [];

    // Sort players to determine rank:
    // Survived players (alive === true) come first (sorted by score desc)
    // KO'd players come next (sorted by koTime desc -> survived longer is higher rank)
    const sortedPlayers = [...playersList].sort((a, b) => {
      if (a.alive && !b.alive) return -1;
      if (!a.alive && b.alive) return 1;
      if (a.alive && b.alive) return b.score - a.score;
      const aTime = a.koTime || 0;
      const bTime = b.koTime || 0;
      return bTime - aTime;
    });

    // Find special award winners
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

    // Random Description Libraries
    const survivorTexts = [
      "恭喜您成功活到最後！",
      "壓倒性的打字實力！您是這場對戰的唯一生存者！",
      "手速與警覺度兼具！在槍林彈雨中笑到了最後！"
    ];

    const platformMasterTexts = [
      "恭喜您消滅了最多平台！",
      "化險為夷的神手！再高的平台也難不倒您！",
      "連消專家！敵人越打您越能把平台清光光！"
    ];

    const fastestKOTexts = [
      "或許您已經知道了這個世界的真相... 下次再接再厲！",
      "地面上升的速度跟不上您的手速... 沒關係，下局重新再來！",
      "閃電般地結束了這局對戰，真不愧是效率型玩家！"
    ];

    const runnerUpTexts = [
      "離勝利只差一步！您的表現非常出色！",
      "戰鬥到最後關頭！下局一定能成功登頂！",
      "展現了強大的打字耐力，下次再接再厲！",
      "手速飛快！離第一名只剩一步之遙！"
    ];

    const getRandomText = (arr) => arr[Math.floor(Math.random() * arr.length)];

    // Generate award card for EVERY player in the room
    return sortedPlayers.map((player, index) => {
      const rank = index + 1;
      let badge = `第 ${rank} 名`;
      let text = "";

      if (rank === 1 || (winner && player.id === winner.id)) {
        badge = "👑 生存者";
        text = getRandomText(survivorTexts);
      } else if (player.id === platformMasterId) {
        badge = "🧹 消消樂大師";
        text = getRandomText(platformMasterTexts);
      } else if (player.id === fastestKoId) {
        badge = "⚡ 最速被淘汰者";
        text = getRandomText(fastestKOTexts);
      } else if (rank === 2) {
        badge = "🥈 亞軍強者";
        text = getRandomText(runnerUpTexts);
      } else if (rank === 3) {
        badge = "🥉 季軍好手";
        text = getRandomText(runnerUpTexts);
      } else {
        badge = `🏅 第 ${rank} 名 奮戰者`;
        text = getRandomText(runnerUpTexts);
      }

      return {
        id: player.id,
        rank: rank,
        playerName: player.name,
        badge: badge,
        score: player.score,
        platformsCleared: player.platformsCleared,
        survivalTime: player.koTime ? `${player.koTime.toFixed(1)}s` : "全程存活",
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
        awards: awards
      });
    }

    // Reset room status back to waiting after delay (give time for settlement screen)
    setTimeout(() => {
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
