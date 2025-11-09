# Collaborative Canvas – Architecture Documentation

The Collaborative Canvas is a real-time, multi-user drawing application built to demonstrate efficient canvas manipulation, state synchronization, and collaborative event streaming using WebSockets.
This document describes the system architecture, data flow, communication protocol, undo/redo strategy, performance considerations, and conflict resolution mechanisms.

## High-Level Architecture

The system follows a **client-server model** using **WebSockets (Socket.IO)** for bidirectional communication.

### Components

1. **Frontend (Client)**

   * HTML5 Canvas for drawing.
   * Vanilla JavaScript for UI, event handling, and drawing logic.
   * WebSocket client to send/receive drawing events.

2. **Backend (Server)**

   * Node.js + Express for static file serving.
   * Socket.IO for real-time WebSocket communication.
   * In-memory room and drawing state management.

##  Data Flow Diagram

     ┌──────────────────────────────┐
     │          User A              │
     │   (draws on canvas)          │
     └──────────────┬───────────────┘
                    │  (1) Send stroke data
                    ▼
            ┌─────────────────────┐
            │    WebSocket Server  │
            │ (Socket.IO backend)  │
            └─────────────────────┘
                    │  (2) Broadcast events
                    ▼
     ┌──────────────────────────────┐
     │          User B              │
     │  (receives & renders stroke) │
     └──────────────────────────────┘

**Flow Description:**

1. The client captures drawing input as a series of points.
2. Each point or batch of points is serialized and sent via WebSocket to the server.
3. The server broadcasts the stroke updates to all connected clients in the same room.
4. Clients render new strokes immediately, maintaining visual consistency across users.

## WebSocket Protocol

The communication between clients and the server uses structured JSON messages over WebSockets.

| Event Name   | Direction       | Description                                                       |
| ------------ | --------------- | ----------------------------------------------------------------- |
| `init-state` | Server → Client | Sends full canvas history when a user joins.                      |
| `op`         | Client ↔ Server | Broadcasts a completed stroke operation.                          |
| `points`     | Client ↔ Server | Streams in-progress stroke points for smoother real-time drawing. |
| `cursor`     | Client ↔ Server | Updates user cursor position across clients.                      |
| `undo`       | Client ↔ Server | Requests or broadcasts a global undo action.                      |
| `redo`       | Client ↔ Server | Requests or broadcasts a global redo action.                      |
| `users`      | Server → Client | Updates the list of connected users.                              |

All messages follow this structure:

```json
{
  "type": "op",
  "userId": "abc123",
  "room": "default",
  "payload": { ... }
}
```

## Undo/Redo Strategy

Undo and redo operations are handled **globally** rather than per-user.

### Key Principles

* Every drawing action (stroke) is treated as an *operation* with a unique ID.
* Operations are stored sequentially in a shared history stack.
* When a user triggers **undo**, the most recent operation is removed from history and pushed to a redo stack.
* A **redo** restores the last undone operation.

### Example

| Action | History Stack | Redo Stack |
| ------ | ------------- | ---------- |
| Draw A | [A]           | []         |
| Draw B | [A, B]        | []         |
| Undo   | [A]           | [B]        |
| Redo   | [A, B]        | []         |

Undo/Redo operations are broadcast to all users to maintain a consistent shared canvas state.

## Performance Decisions

### 1. **Batched Event Sending**

* Drawing points are buffered and sent every ~50ms instead of on every mouse movement.
* Reduces WebSocket traffic while maintaining smoothness.

### 2. **Canvas Redraw Strategy**

* On each update, the canvas is cleared and redrawn from operation history.
* Although not incremental, it ensures a consistent, deterministic state.
* For larger-scale apps, we could add a layer-based incremental renderer.

### 3. **Client-Side Prediction**

* Drawings are rendered immediately on the client before confirmation from the server to prevent perceived lag.

### 4. **In-Memory State**

* For simplicity and low latency, all history and room data are stored in-memory.
* Can be replaced by Redis or an in-memory database for persistence and scalability.

## Conflict Resolution

When multiple users draw in overlapping areas:

1. **No locking** — all users can draw freely; the most recent stroke visually overlaps older ones.
2. **Timestamp ordering** ensures consistent replay across clients.
3. **Canvas replay model** guarantees deterministic final output since all operations are applied in the same order on all clients.

Potential extensions:

* Layer-per-user rendering (to avoid overlap conflicts).
* Real-time merging algorithms using vector paths.

## Scalability and Future Work

* **Persistence:** Use a database or Redis to store canvas history for replay after restarts.
* **Room Sharding:** Support multiple drawing rooms and load balancing across servers.
* **Authentication:** Assign unique user identities with secure tokens.
* **Optimized Rendering:** Switch to incremental region invalidation for performance on large drawings.



This architecture emphasizes simplicity, synchronization accuracy, and maintainability.
The system trades off fine-grained conflict resolution for predictability and ease of use, making it ideal for small collaborative teams or classroom demos.

