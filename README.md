# Collaborative Canvas

Collaborative Canvas is a simple real-time drawing board that allows multiple users to draw together on the same canvas over the web. It demonstrates WebSocket-based collaboration, smooth brush rendering, and undo/redo support in a minimal setup.

This project uses **Node.js**, **Express**, and **Socket.IO** on the backend to maintain shared state across users, and a lightweight HTML/JS frontend for the drawing interface.
All synchronization happens over WebSockets to keep the experience smooth and responsive.

---

## Project Structure

collaborative-canvas/
├── client/
│   ├── index.html
│   ├── style.css
│   ├── canvas.js           # Core drawing logic
│   ├── websocket.js        # Socket.IO client wrapper
│   └── main.js             # App initialization
├── server/
│   ├── server.js           # Express + Socket.IO server
│   ├── rooms.js            # Manages users and drawing state per room
│   └── drawing-state.js    # Handles history, undo/redo, and snapshotting
├── package.json
├── README.md
└── ARCHITECTURE.md

## Getting Started

### Prerequisites

* Node.js (v16 or above)
* npm (comes with Node)

### Installation and Running Locally

1. Clone or download this repository:

   ```bash
   git clone https://github.com/prisha90/Canvas-app
   cd Canvas-app
   ```
2. Install dependencies:

   ```bash
   npm install
   ```
3. Start the server:

   ```bash
   npm start
   ```
4. Open the app in a browser:

   ```
   http://localhost:3000
   ```

## Testing with Multiple Users

To experience real-time collaboration:

1. Open `http://localhost:3000` in two different browser windows or devices.
2. Draw on one window; you should see the same strokes appear on the other instantly.
3. Each user is automatically assigned a random name and color when they connect.

If you are testing across devices, ensure they are connected to the same Wi-Fi network.
Find your machine’s IP using `ipconfig` or `ifconfig`, then open the app on other devices as:

```
http://<your-ip>:3000
```

## Known Limitations

* The undo and redo actions apply globally for all users, not individually.
* There is no persistent storage; once the server restarts, all drawings are lost.
* Drawing performance may degrade if a room accumulates thousands of points.
* No authentication or room security is implemented.
* Works best on desktop browsers; mobile support is basic.


## Future Improvements

* Implement per-user undo/redo.
* Add persistent storage (e.g., Redis or MongoDB) to keep drawings across sessions.
* Optimize incremental redraws instead of full-canvas repaints.
* Enhance mobile usability and add a color palette.

## 8. Time Spent

The complete project—including architecture design, implementation, and testing—was built over approximately **10–12 hours**.
