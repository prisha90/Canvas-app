
ARCHITECTURE — collaborative-canvas

The system follows a Server-Authoritative model. Clients act as renderers and input sources, while the Node.js server (using Socket.io) manages the single source of truth for the drawing state (`DrawingState` class) and mediates all communication between connected users within a room.

Data Flow Diagram: Drawing Events

The client-side `canvas.js` manages local input and state, coordinating with the server via `websocket.js`.

1.  **Input/Drawing:**
    * **User Action:** Pointer/Mouse events (`pointerdown`, `pointermove`, `pointerup`).
    * **Local State:** Client creates an in-progress stroke object (`currentStroke`).
    * **Drawing Preview:** Client draws a temporary preview of the stroke locally on every move (`drawTempStroke` which calls `redrawAll` for simplicity).

2.  **Real-Time Broadcast (Responsiveness):**
    * **Action:** While dragging, the client batches points (`pendingPoints`) every **50ms** (`scheduleSend`).
    * **Message:** `points` { id, userId, points: [...] }
    * **Server Handling (`server/server.js`):** Server logs the points using `rooms.appendPoints` (which updates the placeholder in `DrawingState`), but **only broadcasts the points back to other clients** (`socket.to(roomId).emit('points', payload)`). **Note:** In the current client implementation (`client/canvas.js`), these *in-progress* `points` broadcasts are **ignored** (`WS.on('points', ...)`), relying instead on the final `op` for simplicity.

3.  **Final Operation (Authoritative):**
    * **Action:** On `pointerup`, the client sends the full stroke.
    * **Message:** `op` { roomId, op: currentStroke }
    * **Server Handling:**
        * Server applies the operation to the room's history (`rooms.applyOp`).
        * Server broadcasts the final `op` to *all* clients in the room (`io.to(roomId).emit('op', op)`).
    * **Client Update:** Clients receive the final `op`, add it to their local history, and render it permanently (`drawOp`).

4.  **Cursor Presence:**
    * **Action:** On `pointermove`, client sends lightweight `cursor` data.
    * **Message:** `cursor` { roomId, cursor: { x, y, color } }
    * **Server Handling:** Server immediately broadcasts to others (`socket.to(roomId).emit('cursor', ...)`).

WebSocket Protocol

| Event | Direction | Payload | Purpose |
| :--- | :--- | :--- | :--- |
| `join` | Client → Server | `{ roomId, user }` | Establish room membership and initial user data. |
| `init-state` | Server → Client | `{ history: [op, ...] }` | Send the entire current drawing history upon joining. |
| `points` | Client → Server | `{ roomId, payload: { id, points, ... } }` | Batched in-progress points for real-time preview (ignored by current client). |
| `op` | Client → Server | `{ roomId, op: stroke }` | Finalized drawing operation (stroke). |
| `op` | Server → Client | `op: stroke` | Broadcast of a finalized stroke from another user. |
| `cursor` | Client ↔ Server | `{ roomId, cursor: { x, y, color } }` | Real-time position broadcast. |
| `undo` / `redo` | Client → Server | `{ roomId }` | Request for global undo/redo. |
| `undo` / `redo` | Server → Client | `{ opId }` / `{ op }` | Broadcast to update client history. |
| `users` | Server → Client | `[user, ...]` | Broadcast updated list of users in the room. |

Undo/Redo Strategy

* **Authoritative Server:** Undo/Redo is managed entirely by the server's `DrawingState`.
* **Global LIFO (Last In, First Out):** The implementation uses a simple, global strategy:
    * The `DrawingState` class maintains two arrays: `history` and `redoStack`.
    * **Undo:** Pops the last operation from `history`, pushes it onto `redoStack`. The server then broadcasts an `undo` event containing only the **ID of the removed operation** (`opId`).
    * **Redo:** Pops the last operation from `redoStack`, pushes it back onto `history`. The server broadcasts a `redo` event containing the **full operation object** (`op`).
* **Client Handling:** Clients are responsible for removing or adding the corresponding operation to their local history and triggering a **full `redrawAll()`** of the canvas, which is simple but inefficient for very large histories.

Performance Decisions (Optimizations)

| Feature | Decision | Rationale |
| :--- | :--- | :--- |
| **Real-time Drawing** | **In-progress Point Batching** (50ms timer) | Reduces the number of WebSocket messages sent during a single stroke, lowering network overhead while maintaining a responsive feel. |
| **Drawing Logic** | **Client-side Quadratic Smoothing** (`strokePath` function) | Reduces the number of stored points required to render a smooth curve compared to simple line segments, saving storage and bandwidth for the final `op`. |
| **Cursor Presence** | **Lightweight Broadcast** | Cursor data is small (`x`, `y`, `color`), is sent frequently, and is broadcast directly to other clients (`socket.to`) without server-side state persistence to minimize load. |

Conflict Resolution

* **Strategy:** **Last-Write-Wins (LWW) with Server Ordering.**
* **Handling:** The server's `DrawingState.applyOp` method simply pushes the final `op` onto its `history` array and broadcasts it. Because WebSocket events from a single client are typically ordered, and the server processes events sequentially, the order of strokes in the authoritative `history` is determined by the **order in which the server receives the final `op` message.**
* **Simultaneous Drawing:** Two users drawing at the same time will have their final strokes merged into the history in the order their corresponding `op` messages reach the server. Since all clients re-render based on this single authoritative history, all canvases will eventually be consistent (Eventual Consistency).

**Note:** For more complex collaborative applications, a **Conflict-Free Replicated Data Type (CRDT)** or **Operational Transformation (OT)** would be used to handle simultaneous edits at the point-level. This minimal implementation avoids that complexity by using server-authoritative history for whole strokes.