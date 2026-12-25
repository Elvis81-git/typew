const SocketHandler = (() => {
  let socket = null;

  function init(callbacks) {
    socket = io();

    socket.on('connect', () => {
      console.log('Connected to server! ID:', socket.id);
      if (callbacks.onConnect) callbacks.onConnect(socket.id);
    });

    socket.on('NICKNAME_UPDATED', (name) => {
      if (callbacks.onNicknameUpdated) callbacks.onNicknameUpdated(name);
    });

    socket.on('LOBBY_LIST_UPDATE', (rooms) => {
      if (callbacks.onLobbyListUpdate) callbacks.onLobbyListUpdate(rooms);
    });

    socket.on('ROOM_JOINED', (roomState) => {
      if (callbacks.onRoomJoined) callbacks.onRoomJoined(roomState);
    });

    socket.on('ROOM_UPDATE', (roomState) => {
      if (callbacks.onRoomUpdate) callbacks.onRoomUpdate(roomState);
    });

    socket.on('LEFT_ROOM', () => {
      if (callbacks.onLeftRoom) callbacks.onLeftRoom();
    });

    socket.on('GAME_STARTED', (roomState) => {
      if (callbacks.onGameStarted) callbacks.onGameStarted(roomState);
    });

    socket.on('GAME_TICK', (data) => {
      if (callbacks.onGameTick) callbacks.onGameTick(data);
    });

    socket.on('GAME_EVENT', (event) => {
      if (callbacks.onGameEvent) callbacks.onGameEvent(event);
    });

    socket.on('GAME_ENDED', (result) => {
      if (callbacks.onGameEnded) callbacks.onGameEnded(result);
    });

    socket.on('ROOM_RESET', (roomState) => {
      if (callbacks.onRoomReset) callbacks.onRoomReset(roomState);
    });

    socket.on('ERROR', (msg) => {
      if (callbacks.onError) callbacks.onError(msg);
    });
  }

  function setNickname(name) {
    if (socket) socket.emit('SET_NICKNAME', name);
  }

  function createRoom(roomName, mode, options = {}) {
    if (socket) socket.emit('CREATE_ROOM', { roomName, mode, ...options });
  }

  function requestLobbyList() {
    if (socket) socket.emit('GET_LOBBY_LIST');
  }

  function joinRoom(roomId) {
    if (socket) socket.emit('JOIN_ROOM', roomId);
  }

  function leaveRoom() {
    if (socket) socket.emit('LEAVE_ROOM');
  }

  function toggleReady() {
    if (socket) socket.emit('TOGGLE_READY');
  }

  function changeMode(mode) {
    if (socket) socket.emit('CHANGE_MODE', mode);
  }

  function updateRoomSettings(settings) {
    if (socket) socket.emit('UPDATE_ROOM_SETTINGS', settings);
  }

  function startGame() {
    if (socket) socket.emit('START_GAME');
  }

  function submitTyping(content) {
    if (socket) socket.emit('SUBMIT_TYPING', content);
  }

  function getSocketId() {
    return socket ? socket.id : null;
  }

  return {
    init,
    setNickname,
    createRoom,
    requestLobbyList,
    joinRoom,
    leaveRoom,
    toggleReady,
    changeMode,
    updateRoomSettings,
    startGame,
    submitTyping,
    getSocketId
  };
})();
