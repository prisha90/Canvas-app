// server/drawing-state.js
// Authoritative operation history for one room

class DrawingState {
  constructor() {
    // Ordered list of operations (strokes)
    this.history = [];
    this.redoStack = [];
    // index map id -> index in history (recomputed when needed)
    this.opIndex = new Map();
  }

  _rebuildIndex() {
    this.opIndex.clear();
    for (let i = 0; i < this.history.length; i++) {
      const op = this.history[i];
      if (op && op.id) this.opIndex.set(op.id, i);
    }
  }

  applyOp(op) {
    if (!op || !op.id) throw new Error("Invalid op: must have id");
    // Normalize: ensure points array exists
    const normalized = {
      id: op.id,
      userId: op.userId,
      type: op.type || "stroke",
      color: op.color || "#000",
      width: op.width || 2,
      points: Array.isArray(op.points) ? op.points.slice() : [],
      ts: op.ts || Date.now(),
    };
    this.history.push(normalized);
    this.redoStack = [];
    this._rebuildIndex();
  }

  appendPoints(payload) {
    // payload: { id, userId, points: [...], meta? }
    if (!payload || !payload.id || !Array.isArray(payload.points)) return;
    const idx = this.opIndex.get(payload.id);
    if (typeof idx === "number") {
      const op = this.history[idx];
      op.points = op.points.concat(payload.points);
      op.ts = Date.now();
    } else {
      // create placeholder op for in-progress stroke
      const placeholder = {
        id: payload.id,
        userId: payload.userId || "unknown",
        type: (payload.meta && payload.meta.type) || "stroke",
        color: (payload.meta && payload.meta.color) || "#000",
        width: (payload.meta && payload.meta.width) || 2,
        points: payload.points.slice(),
        ts: Date.now(),
        placeholder: true,
      };
      this.history.push(placeholder);
      this._rebuildIndex();
    }
  }

  undo() {
    if (this.history.length === 0) return null;
    const op = this.history.pop();
    this.redoStack.push(op);
    this._rebuildIndex();
    return op;
  }

  redo() {
    if (this.redoStack.length === 0) return null;
    const op = this.redoStack.pop();
    this.history.push(op);
    this._rebuildIndex();
    return op;
  }

  getHistory() {
    // defensive clone (shallow, but clone points)
    return this.history.map((op) => ({
      id: op.id,
      userId: op.userId,
      type: op.type,
      color: op.color,
      width: op.width,
      points: Array.isArray(op.points) ? op.points.slice() : [],
      ts: op.ts,
      placeholder: !!op.placeholder,
    }));
  }

  clear() {
    this.history = [];
    this.redoStack = [];
    this.opIndex.clear();
  }
}

module.exports = DrawingState;
