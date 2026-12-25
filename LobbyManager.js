const GameRoom = require('./GameRoom');

class LobbyManager {
  constructor() {
    this.rooms = new Map();
    this.roomIdCounter = 1001;
  }

  createRoom(roomName, hostId, hostName, mode = 'mixed', options = {}) {
    const roomId = `room-${this.roomIdCounter++}`;
    const room = new GameRoom(roomId, roomName || `${hostName} 的遊戲房`, hostId, hostName, mode, options);
    this.rooms.set(roomId, room);
    return room;
  }

  getRoom(roomId) {
    return this.rooms.get(roomId);
  }

  getRoomByPlayer(socketId) {
    for (const [_, room] of this.rooms) {
      if (room.players.has(socketId)) {
        return room;
      }
    }
    return null;
  }

  leaveCurrentRoom(socketId) {
    const room = this.getRoomByPlayer(socketId);
    if (room) {
      room.removePlayer(socketId);
      if (room.players.size === 0) {
        // Destroy empty room
        if (room.gameLoopTimer) {
          clearInterval(room.gameLoopTimer);
        }
        this.rooms.delete(room.id);
      }
      return room;
    }
    return null;
  }

  getRoomList() {
    const list = [];
    for (const [_, room] of this.rooms) {
      list.push({
        id: room.id,
        name: room.name,
        hostName: room.players.get(room.hostId)?.name || 'Unknown',
        playerCount: room.players.size,
        maxPlayers: room.maxPlayers,
        mode: room.mode,
        difficulty: room.difficulty,
        ruleMode: room.ruleMode,
        showZhuyin: room.showZhuyin,
        status: room.status
      });
    }
    return list;
  }
}

module.exports = LobbyManager;
