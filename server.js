const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const cors = require('cors');

const LobbyManager = require('./LobbyManager');

const app = express();
const server = http.createServer(app);

app.use(cors());
app.use(express.static(path.join(__dirname, 'public')));

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

const lobbyManager = new LobbyManager();

io.on('connection', (socket) => {
  console.log(`[Socket] Player connected: ${socket.id}`);
  socket.nickname = `Player_${socket.id.substring(0, 4)}`;

  // Send initial lobby list
  socket.emit('LOBBY_LIST_UPDATE', lobbyManager.getRoomList());

  socket.on('SET_NICKNAME', (name) => {
    if (name && name.trim()) {
      socket.nickname = name.trim().substring(0, 12);
      socket.emit('NICKNAME_UPDATED', socket.nickname);
    }
  });

  socket.on('GET_LOBBY_LIST', () => {
    socket.emit('LOBBY_LIST_UPDATE', lobbyManager.getRoomList());
  });

  socket.on('CREATE_ROOM', ({ roomName, mode, difficulty, ruleMode, showZhuyin } = {}) => {
    // Leave previous room if any
    const oldRoom = lobbyManager.leaveCurrentRoom(socket.id);
    if (oldRoom) {
      socket.leave(oldRoom.id);
      io.to(oldRoom.id).emit('ROOM_UPDATE', oldRoom.getState());
    }

    const room = lobbyManager.createRoom(roomName, socket.id, socket.nickname, mode, {
      difficulty,
      ruleMode,
      showZhuyin
    });
    socket.join(room.id);

    socket.emit('ROOM_JOINED', room.getState());
    io.emit('LOBBY_LIST_UPDATE', lobbyManager.getRoomList());
  });

  socket.on('JOIN_ROOM', (roomId) => {
    const room = lobbyManager.getRoom(roomId);
    if (!room) {
      return socket.emit('ERROR', '房間不存在！');
    }
    if (room.status !== 'waiting') {
      return socket.emit('ERROR', '遊戲已經開始，無法加入！');
    }
    if (room.players.size >= room.maxPlayers) {
      return socket.emit('ERROR', '房間已滿！');
    }

    // Leave previous room if any
    const oldRoom = lobbyManager.leaveCurrentRoom(socket.id);
    if (oldRoom) {
      socket.leave(oldRoom.id);
      io.to(oldRoom.id).emit('ROOM_UPDATE', oldRoom.getState());
    }

    const added = room.addPlayer(socket.id, socket.nickname);
    if (added) {
      socket.join(room.id);
      socket.emit('ROOM_JOINED', room.getState());
      io.to(room.id).emit('ROOM_UPDATE', room.getState());
      io.emit('LOBBY_LIST_UPDATE', lobbyManager.getRoomList());
    }
  });

  socket.on('LEAVE_ROOM', () => {
    const room = lobbyManager.leaveCurrentRoom(socket.id);
    if (room) {
      socket.leave(room.id);
      io.to(room.id).emit('ROOM_UPDATE', room.getState());
      io.emit('LOBBY_LIST_UPDATE', lobbyManager.getRoomList());
    }
    socket.emit('LEFT_ROOM');
  });

  socket.on('TOGGLE_READY', () => {
    const room = lobbyManager.getRoomByPlayer(socket.id);
    if (room && room.status === 'waiting') {
      room.toggleReady(socket.id);
      io.to(room.id).emit('ROOM_UPDATE', room.getState());
    }
  });

  socket.on('CHANGE_MODE', (mode) => {
    const room = lobbyManager.getRoomByPlayer(socket.id);
    if (room && room.hostId === socket.id && room.status === 'waiting') {
      room.setMode(mode);
      io.to(room.id).emit('ROOM_UPDATE', room.getState());
      io.emit('LOBBY_LIST_UPDATE', lobbyManager.getRoomList());
    }
  });

  socket.on('UPDATE_ROOM_SETTINGS', (settings) => {
    const room = lobbyManager.getRoomByPlayer(socket.id);
    if (room && room.hostId === socket.id && room.status === 'waiting') {
      room.setSettings(settings || {});
      io.to(room.id).emit('ROOM_UPDATE', room.getState());
      io.emit('LOBBY_LIST_UPDATE', lobbyManager.getRoomList());
    }
  });

  socket.on('START_GAME', () => {
    const room = lobbyManager.getRoomByPlayer(socket.id);
    if (room && room.hostId === socket.id) {
      if (room.canStart()) {
        room.startGame(io);
        io.emit('LOBBY_LIST_UPDATE', lobbyManager.getRoomList());
      } else {
        socket.emit('ERROR', '所有玩家尚未準備完畢！');
      }
    }
  });

  socket.on('SUBMIT_TYPING', (inputContent) => {
    const room = lobbyManager.getRoomByPlayer(socket.id);
    if (room && room.status === 'playing') {
      room.handleTypingSubmit(socket.id, inputContent, io);
    }
  });

  socket.on('disconnect', () => {
    console.log(`[Socket] Player disconnected: ${socket.id}`);
    const room = lobbyManager.leaveCurrentRoom(socket.id);
    if (room) {
      io.to(room.id).emit('ROOM_UPDATE', room.getState());
      io.emit('LOBBY_LIST_UPDATE', lobbyManager.getRoomList());
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`=================================`);
  console.log(` Typing Battle Server Running!   `);
  console.log(` Port: ${PORT}                  `);
  console.log(` http://localhost:${PORT}        `);
  console.log(`=================================`);
});
