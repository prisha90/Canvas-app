// server/server.js
const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");
const RoomManager = require("./rooms");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Serve static client files
app.use(express.static(path.join(__dirname, "..", "client")));

const rooms = new RoomManager();

io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);

  // Expect client to emit 'join' after connecting
  socket.on("join", ({ roomId = "default", user }) => {
    console.log(`Socket ${socket.id} joining room ${roomId}`, user?.name);
    socket.join(roomId);
    socket.data.user = user || { id: socket.id, name: "Anonymous" };

    // update room
    rooms.ensure(roomId);
    rooms.addUser(roomId, socket.data.user);

    // send initial state
    const statePayload = rooms.serializeState(roomId);
    socket.emit("init-state", statePayload);

    // broadcast user list
    io.to(roomId).emit("users", rooms.getUsers(roomId));

    // broadcast join log
    io.to(roomId).emit("system", { msg: `${socket.data.user.name} joined` });
  });

  // full finished operation (stroke)
  socket.on("op", ({ roomId = "default", op }) => {
    try {
      rooms.applyOp(roomId, op);
      io.to(roomId).emit("op", op);
    } catch (err) {
      console.error("apply op error", err);
    }
  });

  // batched in-progress points for preview
  socket.on("points", ({ roomId = "default", payload }) => {
    try {
      rooms.appendPoints(roomId, payload);
      // Broadcast to others for live preview
      socket.to(roomId).emit("points", payload);
    } catch (err) {
      console.error("append points error", err);
    }
  });

  // cursor broadcast (lightweight)
  socket.on("cursor", ({ roomId = "default", cursor }) => {
    socket
      .to(roomId)
      .emit("cursor", { userId: socket.data.user?.id, ...cursor });
  });

  // undo / redo (server-authoritative)
  socket.on("undo", ({ roomId = "default" } = {}) => {
    const removed = rooms.undo(roomId);
    if (removed) io.to(roomId).emit("undo", { opId: removed.id });
  });

  socket.on("redo", ({ roomId = "default" } = {}) => {
    const op = rooms.redo(roomId);
    if (op) io.to(roomId).emit("redo", { op });
  });

  socket.on("disconnecting", () => {
    // remove user from all rooms they were in
    for (const roomId of socket.rooms) {
      if (roomId === socket.id) continue; // socket.io auto room
      rooms.removeUser(roomId, socket.data.user || { id: socket.id });
      io.to(roomId).emit("users", rooms.getUsers(roomId));
      io.to(roomId).emit("system", {
        msg: `${socket.data.user?.name || "A user"} left`,
      });
    }
  });

  socket.on("disconnect", () => {
    console.log("Socket disconnected:", socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () =>
  console.log(`Server listening on http://localhost:${PORT}`)
);
