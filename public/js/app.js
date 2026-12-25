document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const nicknameInput = document.getElementById('nickname-input');
  const btnSaveNickname = document.getElementById('btn-save-nickname');
  
  // Views
  const viewLobby = document.getElementById('view-lobby');
  const viewRoom = document.getElementById('view-room');
  const viewGame = document.getElementById('view-game');

  // Lobby UI
  const roomGrid = document.getElementById('room-grid');
  const btnRefreshLobby = document.getElementById('btn-refresh-lobby');
  const btnCreateRoom = document.getElementById('btn-create-room');
  const createRoomName = document.getElementById('create-room-name');
  const createRoomMode = document.getElementById('create-room-mode');
  const createRoomDifficulty = document.getElementById('create-room-difficulty');
  const createRoomRule = document.getElementById('create-room-rule');
  const createShowZhuyin = document.getElementById('create-show-zhuyin');

  // Room UI
  const roomTitleDisplay = document.getElementById('room-title-display');
  const roomModeBadge = document.getElementById('room-mode-badge');
  const roomRuleBadge = document.getElementById('room-rule-badge');
  const playerGrid = document.getElementById('player-grid');
  const roomModeSelect = document.getElementById('room-mode-select');
  const roomDifficultySelect = document.getElementById('room-difficulty-select');
  const roomRuleSelect = document.getElementById('room-rule-select');
  const roomZhuyinToggle = document.getElementById('room-zhuyin-toggle');
  const hostControls = document.getElementById('host-controls');
  const btnToggleReady = document.getElementById('btn-toggle-ready');
  const btnStartGame = document.getElementById('btn-start-game');
  const btnLeaveRoom = document.getElementById('btn-leave-room');

  // Game UI
  const mainCanvas = document.getElementById('main-canvas');
  const typingInput = document.getElementById('typing-input');
  const imeLangBadge = document.getElementById('ime-lang-badge');
  const inputFeedback = document.getElementById('input-feedback');
  const gameTimerLabel = document.getElementById('game-timer-label');
  const gameTimer = document.getElementById('game-timer');
  const gameSpeed = document.getElementById('game-speed');
  const gameRoomName = document.getElementById('game-room-name');
  const gameModeDisplay = document.getElementById('game-mode-display');
  const gameRuleDisplay = document.getElementById('game-rule-display');
  const mainKoOverlay = document.getElementById('main-ko-overlay');

  let currentRoom = null;
  let isComposing = false; // IME state flag for Chinese input

  // Load saved nickname from localStorage
  const savedName = localStorage.getItem('typew_nickname') || `Player_${Math.floor(Math.random() * 9000 + 1000)}`;
  nicknameInput.value = savedName;

  // Initialize Canvas Game Engine
  GameEngine.init(mainCanvas);

  // Initialize Socket Handler
  SocketHandler.init({
    onConnect: (socketId) => {
      GameEngine.setMainPlayerId(socketId);
      SocketHandler.setNickname(nicknameInput.value);
    },

    onNicknameUpdated: (name) => {
      localStorage.setItem('typew_nickname', name);
    },

    onLobbyListUpdate: (rooms) => {
      renderLobbyRooms(rooms);
    },

    onRoomJoined: (roomState) => {
      currentRoom = roomState;
      updateRoomView(roomState);
      showView('room');
    },

    onRoomUpdate: (roomState) => {
      currentRoom = roomState;
      updateRoomView(roomState);
    },

    onLeftRoom: () => {
      currentRoom = null;
      showView('lobby');
    },

    onGameStarted: (roomState) => {
      currentRoom = roomState;
      setupGameView(roomState);
      showView('game');
      typingInput.focus();
    },

    onGameTick: (data) => {
      if (data.ruleMode === 'timed' && data.remainingTimeSec !== null && data.remainingTimeSec !== undefined) {
        if (gameTimerLabel) gameTimerLabel.textContent = '剩餘';
        gameTimer.textContent = `${data.remainingTimeSec}s`;
      } else if (data.elapsedTimeSec !== undefined) {
        if (gameTimerLabel) gameTimerLabel.textContent = '時間';
        gameTimer.textContent = `${data.elapsedTimeSec}s`;
      }
      if (data.speedMultiplier !== undefined) {
        gameSpeed.textContent = `${data.speedMultiplier.toFixed(1)}x`;
      }
      if (currentRoom) {
        currentRoom.players = data.players;
        if (data.showZhuyin !== undefined) currentRoom.showZhuyin = data.showZhuyin;
        GameEngine.renderState(currentRoom);

        const mainPlayer = data.players.find(p => p.id === SocketHandler.getSocketId());
        if (mainPlayer) {
          mainKoOverlay.style.display = mainPlayer.alive ? 'none' : 'block';
          updateImeLangBadge(mainPlayer);
        }
      }
    },

    onGameEvent: (event) => {
      handleGameEvent(event);
    },

    onGameEnded: (result) => {
      let winnerName = result.winner ? result.winner.name : '無勝者';
      showToast(`🏆 遊戲結束！勝者：${winnerName}`, 'defense');
      inputFeedback.textContent = `🏆 遊戲結束！優勝：${winnerName}`;
      inputFeedback.style.color = '#ffcc00';

      showSettlementModal(result);
    },

    onRoomReset: (roomState) => {
      currentRoom = roomState;
      modalSettlement.style.display = 'none';
      updateRoomView(roomState);
      showView('room');
    },

    onError: (errMsg) => {
      alert(errMsg);
    }
  });

  // Modal Settlement Renderer
  const modalSettlement = document.getElementById('modal-settlement');
  const awardsContainer = document.getElementById('awards-container');
  const btnCloseSettlement = document.getElementById('btn-close-settlement');

  btnCloseSettlement.addEventListener('click', () => {
    modalSettlement.style.display = 'none';
    if (currentRoom) {
      updateRoomView(currentRoom);
      showView('room');
    }
  });

  function showSettlementModal(result) {
    awardsContainer.innerHTML = '';
    const awards = result.awards || [];

    awards.forEach((award) => {
      const card = document.createElement('div');
      
      let cardClass = 'award-card';
      if (award.badge.includes('生存者')) cardClass += ' award-survivor';
      else if (award.badge.includes('消消樂大師')) cardClass += ' award-master';
      else if (award.badge.includes('最速被淘汰者')) cardClass += ' award-fastest';

      card.className = cardClass;

      card.innerHTML = `
        <div class="award-badge">${escapeHtml(award.badge)}</div>
        <div class="award-player">👤 ${escapeHtml(award.playerName)}</div>
        <div class="award-detail">得分: ${award.score || 0} | 消除平台: ${award.platformsCleared || 0}層 | 存活: ${escapeHtml(award.survivalTime || '')}</div>
        <div class="award-desc">"${escapeHtml(award.text)}"</div>
      `;

      awardsContainer.appendChild(card);
    });

    modalSettlement.style.display = 'flex';
  }

  // View Switching Helper
  function showView(viewName) {
    viewLobby.classList.remove('active');
    viewRoom.classList.remove('active');
    viewGame.classList.remove('active');

    if (viewName === 'lobby') viewLobby.classList.add('active');
    if (viewName === 'room') viewRoom.classList.add('active');
    if (viewName === 'game') viewGame.classList.add('active');
  }

  // Lobby List Renderer
  function renderLobbyRooms(rooms) {
    roomGrid.innerHTML = '';

    if (rooms.length === 0) {
      roomGrid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 40px;">目前尚無對戰大廳，快點擊右側建立一個吧！</div>`;
      return;
    }

    rooms.forEach(room => {
      const card = document.createElement('div');
      card.className = 'room-card';

      const modeText = room.mode === 'en' ? '英文' : room.mode === 'zh' ? '中文' : '混合';
      const diffText = room.difficulty === 'easy' ? '🐣新手慢速' : room.difficulty === 'hard' ? '🔥高手極速' : '⚡標準';
      const ruleText = room.ruleMode === 'survival' ? '💀生存淘汰' : '🏫90秒積分';

      card.innerHTML = `
        <div>
          <div class="room-card-header">
            <span class="room-name">${escapeHtml(room.name)}</span>
            <span class="room-badge">${modeText}</span>
          </div>
          <div class="room-info">
            <div>規則: ${diffText}｜${ruleText}</div>
            <div>房主: ${escapeHtml(room.hostName)}</div>
            <div>人數: ${room.playerCount} / ${room.maxPlayers}</div>
            <div>狀態: ${room.status === 'waiting' ? '🟢 等待中' : '🔴 對戰中'}</div>
          </div>
        </div>
        <button class="btn btn-primary btn-join" style="width: 100%;" ${room.status !== 'waiting' || room.playerCount >= room.maxPlayers ? 'disabled' : ''}>
          ${room.status === 'waiting' ? '加入房間' : '對戰進行中'}
        </button>
      `;

      const btnJoin = card.querySelector('.btn-join');
      btnJoin.addEventListener('click', () => {
        SocketHandler.joinRoom(room.id);
      });

      roomGrid.appendChild(card);
    });
  }

  // Room View Updater
  function updateRoomView(room) {
    const isHost = room.hostId === SocketHandler.getSocketId();

    roomTitleDisplay.textContent = room.name;
    const modeMap = { mixed: '🔀 混合模式', en: '🔠 英文模式', zh: '🈴 中文模式' };
    const diffMap = { easy: '🐣 新手慢速', normal: '⚡ 標準中速', hard: '🔥 高手極速' };
    const ruleMap = { timed: '🏫 90秒不淘汰積分', survival: '💀 生存淘汰' };
    roomModeBadge.textContent = modeMap[room.mode] || room.mode;
    if (roomRuleBadge) {
      roomRuleBadge.textContent = `${diffMap[room.difficulty] || '🐣 新手慢速'}・${ruleMap[room.ruleMode] || '🏫 90秒不淘汰積分'}`;
    }

    // Render Players
    playerGrid.innerHTML = '';
    room.players.forEach(p => {
      const pCard = document.createElement('div');
      const pIsHost = p.id === room.hostId;
      pCard.className = `player-card ${pIsHost ? 'is-host' : ''} ${p.ready ? 'is-ready' : ''}`;

      pCard.innerHTML = `
        <div class="player-name">${escapeHtml(p.name)}</div>
        <div class="player-status">${pIsHost ? '👑 房主' : (p.ready ? '✅ 已準備' : '⏳ 準備中')}</div>
      `;
      playerGrid.appendChild(pCard);
    });

    // Controls display
    hostControls.style.display = isHost ? 'flex' : 'none';
    roomModeSelect.value = room.mode;
    if (roomDifficultySelect) roomDifficultySelect.value = room.difficulty || 'easy';
    if (roomRuleSelect) roomRuleSelect.value = room.ruleMode || 'timed';
    if (roomZhuyinToggle) roomZhuyinToggle.checked = room.showZhuyin !== false;
    btnStartGame.style.display = isHost ? 'block' : 'none';

    // Toggle Ready button state
    const myPlayer = room.players.find(p => p.id === SocketHandler.getSocketId());
    if (myPlayer) {
      if (isHost) {
        btnToggleReady.style.display = 'none';
      } else {
        btnToggleReady.style.display = 'block';
        btnToggleReady.textContent = myPlayer.ready ? '❌ 取消準備' : '✅ 準備完畢';
        btnToggleReady.className = myPlayer.ready ? 'btn btn-accent' : 'btn btn-success';
      }
    }
  }

  // Game View Setup
  function setupGameView(room) {
    gameRoomName.textContent = room.name;
    const modeMap = { mixed: '🔀 混合模式', en: '🔠 英文模式', zh: '🈴 中文模式' };
    const diffMap = { easy: '🐣 新手慢速', normal: '⚡ 標準中速', hard: '🔥 高手極速' };
    const ruleMap = { timed: '🏫 90秒積分賽', survival: '💀 生存淘汰賽' };
    gameModeDisplay.textContent = modeMap[room.mode] || room.mode;
    if (gameRuleDisplay) {
      gameRuleDisplay.textContent = `${diffMap[room.difficulty] || '🐣 新手慢速'}・${ruleMap[room.ruleMode] || '🏫 90秒積分賽'}`;
    }
    if (gameTimerLabel) gameTimerLabel.textContent = room.ruleMode === 'timed' ? '剩餘' : '時間';
    gameTimer.textContent = room.ruleMode === 'timed' ? `${room.timeLimitSec || 90}s` : '0s';
    typingInput.value = '';
    inputFeedback.textContent = '';
    mainKoOverlay.style.display = 'none';
    GameEngine.updateTypedText('');
  }

  function updateImeLangBadge(player) {
    if (!imeLangBadge) return;
    if (!player || !player.words || player.words.length === 0) {
      imeLangBadge.className = 'ime-lang-badge';
      imeLangBadge.textContent = '💡 等待下一個目標字詞掉落...';
      return;
    }
    let lowest = player.words[0];
    for (const w of player.words) {
      if (w.y > lowest.y) lowest = w;
    }
    if (lowest.lang === 'zh' || /[\u4e00-\u9fff]/.test(lowest.text)) {
      imeLangBadge.className = 'ime-lang-badge ime-zh';
      const zy = (currentRoom && currentRoom.showZhuyin !== false && lowest.zhuyin) ? `（${lowest.zhuyin}）` : '';
      imeLangBadge.textContent = `🈴 目前目標：中文【${lowest.text}】${zy} — 請確認已切到中文注音輸入法`;
    } else {
      imeLangBadge.className = 'ime-lang-badge ime-en';
      imeLangBadge.textContent = `🔠 目前目標：英文【${lowest.text}】— 請切換為半形英文輸入`;
    }
  }

  // Handle Input typing and ENTER submit
  typingInput.addEventListener('compositionstart', () => {
    isComposing = true;
  });

  typingInput.addEventListener('compositionend', () => {
    isComposing = false;
    GameEngine.updateTypedText(typingInput.value);
  });

  typingInput.addEventListener('input', () => {
    if (!isComposing) {
      GameEngine.updateTypedText(typingInput.value);
    }
  });

  typingInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      // If user is actively typing in Chinese IME candidate popup, don't submit yet
      if (isComposing) return;

      const content = typingInput.value.trim();
      if (content) {
        SocketHandler.submitTyping(content);
        typingInput.value = '';
        GameEngine.updateTypedText('');
      }
    }
  });

  // UI Event Listeners
  btnSaveNickname.addEventListener('click', () => {
    const name = nicknameInput.value.trim();
    if (name) {
      SocketHandler.setNickname(name);
      showToast('暱稱已更新！');
    }
  });

  btnRefreshLobby.addEventListener('click', () => {
    SocketHandler.requestLobbyList();
    showToast('已刷新大廳列表！');
  });

  btnCreateRoom.addEventListener('click', () => {
    const rName = createRoomName.value.trim();
    const mode = createRoomMode.value;
    const difficulty = createRoomDifficulty ? createRoomDifficulty.value : 'easy';
    const ruleMode = createRoomRule ? createRoomRule.value : 'timed';
    const showZhuyin = createShowZhuyin ? createShowZhuyin.checked : true;
    SocketHandler.createRoom(rName, mode, { difficulty, ruleMode, showZhuyin });
  });

  btnLeaveRoom.addEventListener('click', () => {
    SocketHandler.leaveRoom();
  });

  btnToggleReady.addEventListener('click', () => {
    SocketHandler.toggleReady();
  });

  function emitHostSettingsUpdate() {
    SocketHandler.updateRoomSettings({
      mode: roomModeSelect.value,
      difficulty: roomDifficultySelect ? roomDifficultySelect.value : 'easy',
      ruleMode: roomRuleSelect ? roomRuleSelect.value : 'timed',
      showZhuyin: roomZhuyinToggle ? roomZhuyinToggle.checked : true
    });
  }

  roomModeSelect.addEventListener('change', emitHostSettingsUpdate);
  if (roomDifficultySelect) roomDifficultySelect.addEventListener('change', emitHostSettingsUpdate);
  if (roomRuleSelect) roomRuleSelect.addEventListener('change', emitHostSettingsUpdate);
  if (roomZhuyinToggle) roomZhuyinToggle.addEventListener('change', emitHostSettingsUpdate);

  btnStartGame.addEventListener('click', () => {
    SocketHandler.startGame();
  });

  // Toast & Feedback handler
  function handleGameEvent(event) {
    const myId = SocketHandler.getSocketId();

    if (event.type === 'HIT' && event.playerId === myId) {
      inputFeedback.textContent = `🎯 擊破 [${event.text}] (+${event.score}分)`;
      inputFeedback.style.color = '#00ff88';
    }

    if (event.type === 'MISTAKE' && event.playerId === myId) {
      inputFeedback.textContent = `❌ 失誤打錯！平台上升 1 層！`;
      inputFeedback.style.color = '#ff0055';
    }

    if (event.type === 'SOFT_MISTAKE' && event.playerId === myId) {
      inputFeedback.textContent = `💡 差一點點！檢查看看「${event.input}」有沒有打錯字或忘了切輸入法（新手模式不扣血）`;
      inputFeedback.style.color = '#fde047';
    }

    if (event.type === 'PLATFORM_RESET' && event.playerId === myId) {
      showToast(`🔄 平台觸頂重整！已幫你清出空間繼續練完整場（扣 20 分）`, 'normal');
      inputFeedback.textContent = `🔄 已重整平台空間，繼續加油！`;
      inputFeedback.style.color = '#00f3ff';
    }

    if (event.type === 'WORD_MISSED' && event.playerId === myId) {
      inputFeedback.textContent = `⚠️ 文字觸底未消除 [${event.missedText}]！平台升高！`;
      inputFeedback.style.color = '#ffcc00';
    }

    if (event.type === 'ATTACK') {
      if (event.attackerId === myId) {
        showToast(`💥 連消 5 次！你對 ${event.targetName} 發動了攻擊！`, 'attack');
      } else if (event.targetId === myId) {
        showToast(`🚨 收到來自 ${event.attackerName} 的攻擊！平台上升 1 層！`, 'attack');
      }
    }

    if (event.type === 'DEFENSE' && event.playerId === myId) {
      showToast(`🛡️ 連消 3 次成功抵消 1 層平台！`, 'defense');
    }

    if (event.type === 'PLAYER_KO') {
      if (event.playerId === myId) {
        showToast(`💀 你已被淘汰 (KO)！`, 'attack');
      } else {
        showToast(`💀 玩家 ${event.playerName} 已被淘汰！`);
      }
    }
  }

  function showToast(msg, type = 'normal') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = msg;

    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3500);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
});
