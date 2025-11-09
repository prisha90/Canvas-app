// client/main.js
document.addEventListener("DOMContentLoaded", () => {
  // create a simple user
  const name =
    prompt("Enter display name") || "User" + Math.floor(Math.random() * 1000);
  const user = { id: "u_" + Math.random().toString(36).slice(2, 8), name };

  // optional room id from URL ?room=xxx
  const params = new URLSearchParams(location.search);
  const roomId = params.get("room") || "default";

  // connect socket & join
  const socket = WS.connect(roomId, user);

  // wire WS methods expected by CollabCanvas (our wrapper uses WS.emit/WS.on)
  // But CollabCanvas uses WS.emit/WS.on directly; ensure wrapper is available globally.
  // The WS wrapper already registers join on connect

  // initialize canvas with wrapper
  CollabCanvas.init(WS, user, roomId);

  // show connection status
  socket.on("connect", () => console.log("Connected to server"));
  socket.on("disconnect", () => console.warn("Disconnected from server"));
});
