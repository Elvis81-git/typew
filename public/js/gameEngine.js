const GameEngine = (() => {
  let mainCanvas = null;
  let mainCtx = null;
  let mainPlayerId = null;
  let opponentCanvases = new Map(); // socketId -> { canvas, ctx }
  let currentGameState = null;
  let currentTypedText = "";
  const maxPlatformHeight = 15;

  function init(canvasElement) {
    mainCanvas = canvasElement;
    mainCtx = mainCanvas.getContext('2d');
  }

  function setMainPlayerId(id) {
    mainPlayerId = id;
  }

  function updateTypedText(text) {
    currentTypedText = text;
  }

  function renderState(state) {
    currentGameState = state;
    if (!state || !state.players) return;

    const mainPlayerData = state.players.find(p => p.id === mainPlayerId);
    if (mainPlayerData) {
      renderMainBoard(mainPlayerData);
    }

    // Render opponent boards
    const opponents = state.players.filter(p => p.id !== mainPlayerId);
    renderOpponents(opponents);
  }

  function renderMainBoard(player) {
    if (!mainCtx) return;
    const w = mainCanvas.width;
    const h = mainCanvas.height;

    // 1. Clear & Background Grid
    mainCtx.fillStyle = '#06080d';
    mainCtx.fillRect(0, 0, w, h);

    drawGrid(mainCtx, w, h);

    // 2. Draw Platform (Garbage Height) at Bottom
    const platformPercent = player.platformHeight / maxPlatformHeight;
    const platformH = platformPercent * (h * 0.90); // Takes up to 90% of total height
    const groundY = h - platformH;

    if (platformH > 0) {
      // Platform fill with diagonal hazard lines
      mainCtx.save();
      mainCtx.fillStyle = 'rgba(255, 0, 85, 0.25)';
      mainCtx.fillRect(0, groundY, w, platformH);

      // Warning stripes
      mainCtx.strokeStyle = 'rgba(255, 0, 85, 0.4)';
      mainCtx.lineWidth = 3;
      for (let x = -h; x < w + h; x += 16) {
        mainCtx.beginPath();
        mainCtx.moveTo(x, groundY + platformH);
        mainCtx.lineTo(x + 16, groundY);
        mainCtx.stroke();
      }

      // Top glowing edge line
      mainCtx.strokeStyle = '#ff0055';
      mainCtx.shadowColor = '#ff0055';
      mainCtx.shadowBlur = 12;
      mainCtx.lineWidth = 4;
      mainCtx.beginPath();
      mainCtx.moveTo(0, groundY);
      mainCtx.lineTo(w, groundY);
      mainCtx.stroke();
      mainCtx.restore();
    }

    // 3. Draw Ground Warning Line
    mainCtx.save();
    mainCtx.strokeStyle = 'rgba(0, 243, 255, 0.3)';
    mainCtx.setLineDash([6, 6]);
    mainCtx.beginPath();
    mainCtx.moveTo(0, groundY);
    mainCtx.lineTo(w, groundY);
    mainCtx.stroke();
    mainCtx.restore();

    // 4. Draw Falling Words
    if (player.words && player.alive) {
      // Find lowest word for target highlight
      let lowestIdx = -1;
      let maxY = -1;
      player.words.forEach((word, idx) => {
        if (word.y > maxY) {
          maxY = word.y;
          lowestIdx = idx;
        }
      });

      player.words.forEach((word, idx) => {
        const isTarget = idx === lowestIdx;
        const posX = (word.x / 100) * w;
        const posY = (word.y / 100) * groundY; // Calculate Y relative to current ground line
        const showZhuyin = currentGameState && currentGameState.showZhuyin !== false;

        drawWordCapsule(mainCtx, word, posX, posY, isTarget, currentTypedText, showZhuyin);
      });
    }

    // 5. Draw Combo & Score Overlay
    mainCtx.save();
    mainCtx.font = 'bold 18px "Segoe UI", sans-serif';
    mainCtx.fillStyle = '#00f3ff';
    mainCtx.fillText(`SCORE: ${player.score}`, 16, 30);

    if (player.combo > 1) {
      mainCtx.fillStyle = '#ffcc00';
      mainCtx.font = 'bold 20px "Segoe UI", sans-serif';
      mainCtx.shadowColor = '#ffcc00';
      mainCtx.shadowBlur = 8;
      mainCtx.fillText(`🔥 ${player.combo} COMBO!`, w - 150, 30);
    }
    mainCtx.restore();
  }

  function drawWordCapsule(ctx, wordObj, x, y, isTarget, currentInput, showZhuyin) {
    const text = typeof wordObj === 'string' ? wordObj : wordObj.text;
    const zhuyin = (typeof wordObj === 'object' && wordObj.zhuyin) ? wordObj.zhuyin : '';
    ctx.save();
    ctx.font = 'bold 22px "Segoe UI", "Microsoft JhengHei", monospace';
    const textWidth = ctx.measureText(text).width;
    const paddingX = 18;
    const boxW = Math.max(textWidth + paddingX * 2, (showZhuyin && zhuyin) ? 100 : 0);
    const boxH = 38;

    const startX = Math.max(12, Math.min(x - boxW / 2, ctx.canvas.width - boxW - 12));
    const startY = y;

    // 新手注音提示繪製在膠囊正上方
    if (showZhuyin && zhuyin) {
      ctx.save();
      ctx.font = 'bold 12px "Microsoft JhengHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isTarget ? '#fde047' : '#cbd5e1';
      ctx.shadowColor = 'rgba(0,0,0,0.9)';
      ctx.shadowBlur = 4;
      ctx.fillText(zhuyin, startX + boxW / 2, Math.max(14, startY - 5));
      ctx.restore();
    }

    // Background pill
    ctx.beginPath();
    ctx.roundRect(startX, startY, boxW, boxH, 19);
    
    if (isTarget) {
      ctx.fillStyle = 'rgba(19, 27, 42, 0.96)';
      ctx.strokeStyle = '#00f3ff';
      ctx.shadowColor = '#00f3ff';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 2.5;
    } else {
      ctx.fillStyle = 'rgba(15, 22, 34, 0.92)';
      ctx.strokeStyle = 'rgba(0, 243, 255, 0.35)';
      ctx.lineWidth = 1.5;
    }
    ctx.fill();
    ctx.stroke();

    // Text rendering with prefix matching highlight
    const textX = startX + (boxW - textWidth) / 2;
    const textY = startY + 26;

    const trimmedInput = currentInput.trim();
    const prefixMatched = isTarget && trimmedInput &&
      (text.startsWith(trimmedInput) || text.toLowerCase().startsWith(trimmedInput.toLowerCase()));
    if (prefixMatched) {
      const matchLength = trimmedInput.length;
      const matchedPart = text.substring(0, matchLength);
      const remainingPart = text.substring(matchLength);

      ctx.fillStyle = '#00ff88';
      ctx.shadowColor = '#00ff88';
      ctx.shadowBlur = 6;
      ctx.fillText(matchedPart, textX, textY);

      const matchedW = ctx.measureText(matchedPart).width;
      ctx.fillStyle = '#ffffff';
      ctx.shadowBlur = 0;
      ctx.fillText(remainingPart, textX + matchedW, textY);
    } else {
      ctx.fillStyle = isTarget ? '#ffffff' : '#e2e8f0';
      ctx.shadowBlur = 0;
      ctx.fillText(text, textX, textY);
    }

    ctx.restore();
  }

  function drawGrid(ctx, w, h) {
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 243, 255, 0.04)';
    ctx.lineWidth = 1;

    for (let x = 0; x < w; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function renderOpponents(opponents) {
    const gridContainer = document.getElementById('opponents-grid');
    if (!gridContainer) return;

    // Track active opponent IDs
    const currentOpponentIds = new Set(opponents.map(o => o.id));

    // Remove obsolete canvas cards
    for (const [id, item] of opponentCanvases) {
      if (!currentOpponentIds.has(id)) {
        if (item.cardElement) item.cardElement.remove();
        opponentCanvases.delete(id);
      }
    }

    // Create or update opponent canvas cards
    opponents.forEach(opponent => {
      let item = opponentCanvases.get(opponent.id);
      if (!item) {
        // Create new DOM card
        const card = document.createElement('div');
        card.className = `opponent-card ${opponent.alive ? '' : 'ko'}`;

        const header = document.createElement('div');
        header.className = 'opponent-header';
        header.textContent = opponent.name;

        const wrapper = document.createElement('div');
        wrapper.className = 'opponent-canvas-wrapper';

        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 200;
        canvas.className = 'game-canvas';

        const koOverlay = document.createElement('div');
        koOverlay.className = 'ko-banner';
        koOverlay.style.fontSize = '1.2rem';
        koOverlay.style.display = opponent.alive ? 'none' : 'block';
        koOverlay.textContent = 'KO';

        wrapper.appendChild(canvas);
        wrapper.appendChild(koOverlay);
        card.appendChild(header);
        card.appendChild(wrapper);
        gridContainer.appendChild(card);

        item = {
          cardElement: card,
          canvas: canvas,
          ctx: canvas.getContext('2d'),
          koOverlay: koOverlay
        };
        opponentCanvases.set(opponent.id, item);
      }

      // Update KO status (Fixed: hide KO banner when alive, show when KO'd)
      item.cardElement.className = `opponent-card ${opponent.alive ? '' : 'ko'}`;
      item.koOverlay.style.display = opponent.alive ? 'none' : 'block';

      // Draw opponent thumbnail
      renderOpponentMiniBoard(item.ctx, opponent, item.canvas.width, item.canvas.height);
    });

    const countElem = document.getElementById('opponent-count');
    if (countElem) countElem.textContent = opponents.length;
  }

  function renderOpponentMiniBoard(ctx, player, w, h) {
    // 1. Clear background
    ctx.fillStyle = '#030407';
    ctx.fillRect(0, 0, w, h);

    drawGrid(ctx, w, h);

    // 2. Platform height
    const platformPercent = player.platformHeight / maxPlatformHeight;
    const platformH = platformPercent * (h * 0.90);
    const groundY = h - platformH;

    if (platformH > 0) {
      ctx.fillStyle = 'rgba(255, 0, 85, 0.4)';
      ctx.fillRect(0, groundY, w, platformH);
      ctx.strokeStyle = '#ff0055';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, groundY, w, platformH);
    }

    // 3. Falling words thumbnail
    if (player.words && player.alive) {
      ctx.fillStyle = '#00f3ff';
      ctx.font = 'bold 11px monospace';

      player.words.forEach(word => {
        const posX = (word.x / 100) * (w - 40) + 10;
        const posY = (word.y / 100) * groundY;
        ctx.fillText(word.text, posX, posY + 10);
      });
    }

    // 4. Platform height indicator text
    ctx.fillStyle = '#8a99ad';
    ctx.font = '10px sans-serif';
    ctx.fillText(`LVL: ${player.platformHeight}/${maxPlatformHeight}`, 6, h - 6);
  }

  return {
    init,
    setMainPlayerId,
    updateTypedText,
    renderState
  };
})();
