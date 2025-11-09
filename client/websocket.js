// client/websocket.js
// Small wrapper around socket.io to keep API consistent with canvas.js expectations.

const WS = (function () {
  let socket = null;

  function connect(roomId, user) {
    socket = io();
    socket.on("connect", () => {
      // join room
      socket.emit("join", { roomId, user });
    });
    return socket;
  }

  function on(ev, cb) {
    if (!socket) throw new Error("Socket not connected");
    socket.on(ev, cb);
  }

  function emit(ev, payload) {
    if (!socket) throw new Error("Socket not connected");
    socket.emit(ev, payload);
  }

  // expose a small API
  return { connect, on, emit };
})();

window.WS = WS;
