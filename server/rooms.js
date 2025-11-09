// server/rooms.js
const DrawingState = require("./drawing-state");

class RoomManager {
  constructor() {
    // Map<roomId, { users: Array, state: DrawingState, createdAt: number }>
    this.rooms = new Map();
  }

  ensure(roomId) {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, {
        users: [],
        state: new DrawingState(),
        createdAt: Date.now(),
      });
    }
  }

  addUser(roomId, user) {
    this.ensure(roomId);
    const room = this.rooms.get(roomId);
    const exists = room.users.find((u) => u.id === user.id);
    if (!exists) room.users.push(user);
    else {
      // update user info
      room.users = room.users.map((u) =>
        u.id === user.id ? { ...u, ...user } : u
      );
    }
  }

  removeUser(roomId, user) {
    if (!this.rooms.has(roomId)) return;
    const room = this.rooms.get(roomId);
    room.users = room.users.filter((u) => u.id !== user.id);
    // if room empty and you want to GC, you could delete here
    // if (room.users.length === 0) this.rooms.delete(roomId);
  }

  getUsers(roomId) {
    return this.rooms.get(roomId)?.users || [];
  }

  getState(roomId) {
    this.ensure(roomId);
    return this.rooms.get(roomId).state;
  }

  applyOp(roomId, op) {
    this.ensure(roomId);
    this.rooms.get(roomId).state.applyOp(op);
  }

  appendPoints(roomId, payload) {
    this.ensure(roomId);
    this.rooms.get(roomId).state.appendPoints(payload);
  }

  undo(roomId) {
    if (!this.rooms.has(roomId)) return null;
    const op = this.rooms.get(roomId).state.undo();
    return op;
  }

  redo(roomId) {
    if (!this.rooms.has(roomId)) return null;
    const op = this.rooms.get(roomId).state.redo();
    return op;
  }

  serializeState(roomId) {
    if (!this.rooms.has(roomId)) return { history: [] };
    const state = this.rooms.get(roomId).state;
    return { history: state.getHistory() };
  }

  // debug
  clearRoom(roomId) {
    if (this.rooms.has(roomId)) this.rooms.delete(roomId);
  }
}

module.exports = RoomManager;
