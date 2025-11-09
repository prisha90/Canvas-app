// client/canvas.js
// Canvas drawing logic: smoothing, batching, undo/redo glue.

(function () {
  const canvas = document.getElementById("drawing");
  const ctx = canvas.getContext("2d");

  // double pixel ratio handling
  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.floor(w * ratio);
    canvas.height = Math.floor(h * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    redrawAll();
  }
  window.addEventListener("resize", resize);

  // state
  const state = { history: [], redo: [] };
  let drawing = false;
  let currentStroke = null;
  const cursors = new Map();

  // batching send
  let pendingPoints = [];
  let sendTimer = null;

  function init(ws, myUser, roomId = "default") {
    window.myUser = myUser;
    window.roomId = roomId;
    WS.socket = ws; // optional
    resize();
    attachUI();

    WS.on("init-state", (payload) => {
      state.history = payload.history || [];
      redrawAll();
    });

    WS.on("op", (op) => {
      state.history.push(op);
      drawOp(op);
    });

    WS.on("points", (payload) => {
      // for other users' in-progress strokes we can draw a preview, but to keep things simple
      // we just ignore or optionally draw them. We'll ignore here (client redraws on final op)
    });

    WS.on("cursor", ({ userId, x, y, color }) => {
      cursors.set(userId, { x, y, color, last: Date.now() });
      renderCursors();
    });

    WS.on("undo", ({ opId }) => {
      state.history = state.history.filter((o) => o.id !== opId);
      state.redo.push(opId);
      redrawAll();
    });

    WS.on("redo", ({ op }) => {
      state.history.push(op);
      drawOp(op);
    });

    WS.on("users", (list) => {
      renderUserList(list);
    });

    // events
    canvas.addEventListener("pointerdown", start);
    canvas.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);

    // clean cursors periodically
    setInterval(() => {
      const now = Date.now();
      for (const [k, v] of cursors) if (now - v.last > 5000) cursors.delete(k);
      renderCursors();
    }, 3000);

    // initial resize
    setTimeout(resize, 0);
  }

  function attachUI() {
    const color = document.getElementById("color");
    const widthEl = document.getElementById("width");
    const eraser = document.getElementById("eraser");
    const undo = document.getElementById("undo");
    const redo = document.getElementById("redo");

    if (eraser)
      eraser.addEventListener("click", () => {
        color.value = "#ffffff";
      });
    if (undo)
      undo.addEventListener("click", () => {
        WS.emit("undo", { roomId: window.roomId });
      });
    if (redo)
      redo.addEventListener("click", () => {
        WS.emit("redo", { roomId: window.roomId });
      });
  }

  function start(e) {
    drawing = true;
    const color = document.getElementById("color").value;
    const width = +document.getElementById("width").value;
    currentStroke = {
      id: genId(),
      userId: window.myUser.id,
      type: "stroke",
      color,
      width,
      points: [{ x: e.offsetX, y: e.offsetY }],
      ts: Date.now(),
    };
    pendingPoints = [currentStroke.points[0]];
    scheduleSend();
  }

  function move(e) {
    // broadcast cursor
    WS.emit("cursor", {
      roomId: window.roomId,
      cursor: {
        x: e.offsetX,
        y: e.offsetY,
        color: document.getElementById("color").value,
      },
    });
    if (!drawing) return;
    const p = { x: e.offsetX, y: e.offsetY };
    currentStroke.points.push(p);
    pendingPoints.push(p);
    drawTempStroke(currentStroke);
    scheduleSend();
  }

  function end(e) {
    if (!drawing) return;
    drawing = false;
    // finalize stroke
    state.history.push(currentStroke);
    WS.emit("op", { roomId: window.roomId, op: currentStroke });
    currentStroke = null;
    pendingPoints = [];
    if (sendTimer) {
      clearTimeout(sendTimer);
      sendTimer = null;
    }
  }

  function scheduleSend() {
    if (sendTimer) return;
    sendTimer = setTimeout(() => {
      if (pendingPoints.length && currentStroke) {
        WS.emit("points", {
          roomId: window.roomId,
          payload: {
            id: currentStroke.id,
            userId: window.myUser.id,
            points: pendingPoints,
            meta: { color: currentStroke.color, width: currentStroke.width },
          },
        });
        pendingPoints = [];
      }
      sendTimer = null;
    }, 50);
  }

  function drawTempStroke(stroke) {
    // simple approach: redraw all then draw current
    redrawAll();
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = stroke.width;
    strokePath(ctx, stroke.points);
    ctx.restore();
  }

  function drawOp(op) {
    if (op.type === "stroke") {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = op.color;
      ctx.lineWidth = op.width;
      strokePath(ctx, op.points);
      ctx.restore();
    }
  }

  function redrawAll() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const op of state.history) {
      drawOp(op);
    }
  }

  function strokePath(ctx, pts) {
    if (!pts || pts.length === 0) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const midx = (pts[i - 1].x + pts[i].x) / 2;
      const midy = (pts[i - 1].y + pts[i].y) / 2;
      ctx.quadraticCurveTo(pts[i - 1].x, pts[i - 1].y, midx, midy);
    }
    ctx.stroke();
  }

  function renderUserList(list) {
    const el = document.getElementById("user-list");
    if (!el) return;
    el.textContent = (list || []).map((u) => u.name || u.id).join(", ");
  }

  function renderCursors() {
    // overlay cursors by redrawing cursors after main content
    redrawAll();
    for (const [id, c] of cursors) {
      ctx.beginPath();
      ctx.arc(c.x, c.y, 6, 0, Math.PI * 2);
      ctx.fillStyle = c.color || "red";
      ctx.fill();
    }
  }

  function genId() {
    return Math.random().toString(36).slice(2, 11);
  }

  // expose API
  window.CollabCanvas = { init, state };
})();
