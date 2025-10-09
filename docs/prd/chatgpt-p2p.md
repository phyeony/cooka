# 

# 🧩 **PRD: CookieRun Braverse Online TCG — P2P MVP v1**

**Goal:**

Implement an online 1v1 TCG prototype using **peer-to-peer connections (WebRTC)** for gameplay synchronization.

Focus on:

- Correct turn logic
- Deterministic state replication
- Private room connection via signaling server

Exclude: deck builder, ranked play, replay.

---

## 1. System Overview

| Component | Tech | Role |
| --- | --- | --- |
| **Frontend** | Solid.js + TypeScript | Game UI, P2P game logic, WebRTC peer |
| **Backend** | NestJS + TypeScript | Auth (Supabase), signaling server (WebSocket) |
| **Auth** | Supabase | User login + JWT verification |
| **DB** | MongoDB | Card data + preset decks only (no match state stored) |

---

## 2. Architecture Overview

```
┌───────────────┐        ┌────────────────┐        ┌───────────────┐
│ Player A      │◄──────►│  WebRTC P2P    │◄──────►│ Player B      │
│ Solid.js app  │        │  Data Channel  │        │ Solid.js app  │
└──────┬────────┘        └──────┬─────────┘        └──────┬────────┘
       │                         │                         │
       │         Signaling via WebSocket                   │
       ▼                         ▼                         ▼
                [ NestJS Signaling Server ]
                   + Supabase Auth Check

```

- **NestJS** only handles:
    - Room creation
    - Signaling exchange (offer/answer/ICE)
    - Player identity validation (JWT)
- **WebRTC DataChannel** handles:
    - Game state sync
    - Player actions
    - Turn progression

---

## 3. Feature Summary

| Feature | Description |
| --- | --- |
| User Auth | Supabase login; backend verifies JWT |
| Matchmaking | Private room (host + join via code) |
| Decks | Predefined decks only |
| Game Core | Official turn/phase flow (client deterministic) |
| P2P Sync | WebRTC DataChannel messages (host authoritative) |
| Game End | Local check + P2P consensus |
| Server Role | Only for signaling + auth, not game simulation |

---

## 4. Backend Specification (NestJS)

### 4.1 Modules

| Module | Purpose |
| --- | --- |
| **AuthModule** | Verify Supabase JWT |
| **CardsModule** | Serve static card metadata |
| **PresetDeckModule** | Serve hardcoded deck lists |
| **SignalModule** | Handle WebSocket signaling (offer/answer/ICE, room join/create) |

---

### 4.2 REST Endpoints

| Method | Route | Auth | Description |
| --- | --- | --- | --- |
| `GET /cards` | Public | Get all cards |  |
| `GET /decks/presets` | Public | Get list of preset decks |  |
| `POST /rooms` | Auth | Create a private room → returns `{ roomCode }` |  |

---

### 4.3 WebSocket Events (Signaling Server)

**Namespace:** `/signal`

| Event | Direction | Payload | Description |
| --- | --- | --- | --- |
| `signal:create` | client → server | `{ deckId }` | Host creates room |
| `signal:join` | client → server | `{ roomCode, deckId }` | Join room |
| `signal:offer` | client → server | `{ sdp }` | Host sends offer |
| `signal:answer` | client → server | `{ sdp }` | Guest sends answer |
| `signal:ice` | both directions | `{ candidate }` | Exchange ICE candidates |
| `signal:ready` | server → both | `{}` | Notify peers that connection established |

---

## 5. P2P Game Logic Specification

### 5.1 Authority Model

- **Host (room creator)** is *authoritative peer*.
    
    The host:
    
    - Runs the main game state
    - Validates player actions
    - Broadcasts confirmed state to guest
- **Guest** runs a mirror state updated by host packets.

### 5.2 Deterministic State (Shared Schema)

```tsx
type ZoneState = {
  deck: string[];
  hand: string[];
  trash: string[];
  battleArea: { cardId: string; hp: number; state: string }[];
  supportArea: string[];
  stageArea: string[];
  breakArea: string[];
};

type PlayerState = {
  userId: string;
  username: string;
  deckId: string;
  lifePoints: number;
  isTurn: boolean;
  zones: ZoneState;
};

type MatchState = {
  roomCode: string;
  turnCount: number;
  phase: "ACTIVE" | "DRAW" | "SUPPORT" | "MAIN" | "END";
  players: [PlayerState, PlayerState];
  log: { turn: number; action: string }[];
  winner?: string;
};

```

### 5.3 P2P Messages

All sent over WebRTC DataChannel as JSON.

| Type | Direction | Payload | Description |
| --- | --- | --- | --- |
| `sync:init` | host → guest | `{ matchState }` | Send full initial state |
| `action:play` | guest → host | `{ cardId, targetZone }` | Request to play a card |
| `action:endTurn` | guest → host | `{}` | End turn |
| `state:update` | host → guest | `{ matchState }` | Sync updated state |
| `match:end` | host → guest | `{ winnerId }` | Notify end of match |

---

## 6. Frontend Specification (Solid.js)

### 6.1 Pages

| Route | Description |
| --- | --- |
| `/login` | Supabase login |
| `/rooms/create` | Create + share room code |
| `/rooms/join` | Join via room code |
| `/match/:roomCode` | Game board with P2P connection |

---

### 6.2 Components

| Component | Role |
| --- | --- |
| `GameBoard` | Render zones + players |
| `Card` | Display card |
| `HandArea` | Show player hand |
| `ActionPanel` | Controls: Summon / Attack / End turn |
| `LogPanel` | Game log display |
| `DeckSelectModal` | Choose preset deck before room start |
| `ConnectionStatus` | Show WebRTC connection status |

---

### 6.3 Client Flow

1. **Host flow**
    - Auth via Supabase
    - Create room (POST `/rooms`)
    - Wait for peer join via WebSocket
    - Initialize WebRTC → send offer
    - Send `sync:init` after data channel ready
    - Run game state and broadcast updates
2. **Guest flow**
    - Auth via Supabase
    - Join room (via code)
    - Receive offer → send answer
    - Wait for `sync:init` → start playing
    - Send actions to host → receive updated state

---

## 7. Security

- All signaling connections require JWT from Supabase.
- Backend only routes signals between authenticated users.
- P2P data channel encrypts traffic via WebRTC (DTLS/SRTP).

---

## 8. Deployment

| Service | Platform | Notes |
| --- | --- | --- |
| **Frontend** | Vercel / Cloudflare Pages | Solid.js build |
| **Backend (signaling)** | Render / Fly.io | Must support WebSocket |
| **STUN/TURN** | Use public STUN (e.g. Google) or Coturn instance | Required for NAT traversal |
| **MongoDB Atlas** | Card + deck data |  |
| **Supabase** | Auth only |  |

---

## 9. Future Expansion (Post-MVP)

| Feature | Description |
| --- | --- |
| NAT traversal via TURN | Add for better reliability |
| Host migration | Switch authority mid-match |
| Replay log | Record DataChannel events |
| Public matchmaking | Server pairs random users |
| Deck builder | Add custom decks |

---

## 10. Deliverables for AI Agent

AI assistants (Cursor, Copilot, etc.) can generate:

### 🗂 Suggested Folder Structure

```
/backend
  /src
    /auth
    /cards
    /preset-deck
    /signal
    main.ts
/frontend
  /src
    /components
    /pages
      login.tsx
      rooms/
        create.tsx
        join.tsx
      match/[roomCode].tsx
    /webrtc/
      connection.ts
      messages.ts
      state.ts

```

### 🧠 Prompt Example

> Generate a NestJS WebSocket signaling server following PRD section 4.3,
> 
> 
> with routes `/rooms` and namespace `/signal`.
> 
> Implement Solid.js WebRTC client based on PRD section 6.3 using DataChannel events in section 5.3.
> 

---

Would you like me to extend this PRD with **deterministic game loop pseudocode** (so the AI can generate the exact logic for turn/phase handling inside the P2P session