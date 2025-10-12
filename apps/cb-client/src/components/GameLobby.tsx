import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js';
import * as Engine from '../engine';
import { useSocketService } from '../services/socket.service';
import styles from './GameLobby.module.css';
import { cards as cardData } from '../../data/ko/cards';
interface GameLobbyProps {
  onBack?: () => void;
}

export default function GameLobby(props: GameLobbyProps) {
  const socketService = useSocketService();
  const [isConnecting, setIsConnecting] = createSignal(false);
  const [isCreatingRoom, setIsCreatingRoom] = createSignal(false);
  const [isJoining, setIsJoining] = createSignal(false);
  const [roomCode, setRoomCode] = createSignal('');
  const [error, setError] = createSignal<string | null>(null);
  const [copySuccess, setCopySuccess] = createSignal<boolean>(false);
  const [gameStarted, setGameStarted] = createSignal<boolean>(false);
  const [gameState, setGameState] = createSignal<any>({ score: 0 });
  const [engine, setEngine] = createSignal<Engine.EngineApi | null>(null);
  const [matchState, setMatchState] = createSignal<Engine.MatchState | null>(
    null
  );
  const [myDeckChoice, setMyDeckChoice] = createSignal<
    ('RED' | 'GREEN') | null
  >(null);
  const [peerDeckChoice, setPeerDeckChoice] = createSignal<
    ('RED' | 'GREEN') | null
  >(null);
  

  // Handle room code input change
  const handleCodeChange = (event: InputEvent) => {
    const input = event.target as HTMLInputElement;
    setRoomCode(input.value);
  };

  // onMount(() => {
  //   const c = {}
  //   cardData.forEach(card => { c[card.id] = card })
  //   console.log("CARD MAP", c)
  // })

  // Copy room code to clipboard
  const copyRoomCode = async () => {
    if (!socketService.roomId()) return;

    try {
      await navigator.clipboard.writeText(socketService.roomId()!);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error('Failed to copy room code:', err);
    }
  };

  // Handle creating a new game room
  const handleCreateRoom = () => {
    setError(null);
    setIsCreatingRoom(true);
    setIsJoining(false);

    try {
      socketService.createRoom();
    } catch (err) {
      setError('Failed to create room. Please try again.');
      setIsCreatingRoom(false);
      console.error(err);
    }
  };

  // Handle joining a game room
  const handleJoinRoom = () => {
    if (!roomCode()) {
      setError('Please enter a room code');
      return;
    }

    setError(null);
    setIsJoining(true);
    setIsCreatingRoom(false);

    try {
      socketService.joinRoom(roomCode());
    } catch (err) {
      setError('Failed to join room. Please check the code and try again.');
      setIsJoining(false);
      console.error(err);
    }
  };

  // Start the game
  const startGame = () => {
    if (socketService.peers().length > 0) {
      setGameStarted(true);
      socketService.broadcastMessage({ type: 'gameStart' });
    } else {
      setError('Waiting for another player to join...');
      setTimeout(() => setError(null), 3000);
    }
  };

  // Listen for data channel messages
  const messageHandler = (senderId: string, data: any) => {
    console.log(
      `Message from ${senderId}:`,
      data,
      'Is Host:',
      isCreatingRoom()
    );
    if (data.type === 'gameStart') {
      setGameStarted(true);
    }

    // Guests request actions; host applies and broadcasts
    if (data.type === 'actionRequest') {
      if (!isCreatingRoom()) return; // only host handles requests
      const eng = engine();
      if (!eng) return;
      const { action, actorId } = data as {
        action: Engine.EngineAction;
        actorId: string;
      };
      const res = eng.applyAction(action, actorId);
      if (res.ok) {
        setMatchState(eng.getState());
        socketService.broadcastMessage({
          type: 'engineCommit',
          commit: res.commit,
          delta: res.delta,
        });
      }
    }

    if (data.type === 'gameStateUpdate') {
      setGameState(data.state);
    }

    // Host broadcasts initial match setup
    if (data.type === 'matchStart') {
      // Guest constructs mirror engine
      if (!isCreatingRoom()) {
        const me = socketService.playerId()!;
        const rngSeed: string = data.rngSeed;
        const firstPlayerSeat: 0 | 1 = data.firstPlayerSeat;
        // Build players array (seat 0 at index 0)
        const playersMeta: Array<{ id: string; name: string; seat: 0 | 1 }> =
          data.players;
        const playersBySeat = [0, 1].map((seat) => {
          const meta = playersMeta.find((p) => p.seat === seat)!;
          return buildPlayer(meta.id, meta.name, seat as 0 | 1);
        }) as [Engine.Player, Engine.Player];

        const eng = Engine.createEngine({
          hostId: data.hostId,
          rngSeed,
          players: playersBySeat.map(stripFlags) as [
            Omit<Engine.Player, 'flags'>,
            Omit<Engine.Player, 'flags'>
          ],
          firstPlayerSeat,
        });
        setEngine(eng);
        setMatchState(eng.getState());
        setGameStarted(true);
  // reset deck choices on new match
  setMyDeckChoice(null);
  setPeerDeckChoice(null);
      }
    }

    // Engine commit from host: guest replays the action deterministically
    if (data.type === 'engineCommit') {
      if (isCreatingRoom()) return; // host ignores its own broadcast
      const eng = engine();
      if (!eng) return;
      const res = eng.applyAction(data.commit.payload, data.commit.actorId);
      if (res.ok) {
        setMatchState(eng.getState());
        if (res.commit.stateHash !== data.commit.stateHash) {
          console.warn('State hash mismatch with host', {
            host: data.commit.stateHash,
            local: res.commit.stateHash,
          });
        }
      }
    }

    // Deck choice messaging: both host and guest broadcast their seat + choice
    if (data.type === 'deckChoice') {
      const { seat, choice } = data as { seat: 0 | 1; choice: 'RED' | 'GREEN' };
      const meSeat = currentSeat();
      if (meSeat !== null && seat !== meSeat) {
        setPeerDeckChoice(choice);
      } else if (meSeat !== null && seat === meSeat) {
        setMyDeckChoice(choice);
      }

      confirmBothPlayersDecks();
    
    }
  };

  // createEffect(() => {
  //   if (peerDeckChoice() && myDeckChoice() && isCreatingRoom()) {

  //   }
  // })

  // Setup socket connection
  onMount(() => {
    setIsConnecting(true);
    socketService.connect();
    const unsubscribe = socketService.onDataChannelMessage(messageHandler);
  // no-op
  });

  // Setup socket connection
  onMount(() => {
    setIsConnecting(true);
    socketService.connect();
    const unsubscribe = socketService.onDataChannelMessage(messageHandler);
    setIsConnecting(false);

    onCleanup(() => {
      unsubscribe();
      socketService.disconnect();
    });
  });

  

  function updateGameState() {
    const newState = { score: gameState().score + 1 };
    setGameState(newState);
    socketService.broadcastMessage({
      type: 'gameStateUpdate',
      state: newState,
    });
  }

  function startMatch() {
    // Only host starts the match
    if (!isCreatingRoom()) return;
    if (!socketService.playerId()) return;
    const myId = socketService.playerId()!;
    const peers = socketService.peers();
    if (peers.length === 0) {
      setError('Waiting for another player to join...');
      setTimeout(() => setError(null), 3000);
      return;
    }

    // Seat assignment: host -> 0, guest -> 1 (MVP)
    const hostSeat: 0 | 1 = 0;
    const guestSeat: 0 | 1 = 1;
    const guestId = peers[0];
    const rngSeed = `${socketService.roomId() || 'room'}-${Date.now()}`;

    const p0 = buildPlayer(myId, 'Host', hostSeat);
    const p1 = buildPlayer(guestId, 'Guest', guestSeat);
    const eng = Engine.createEngine({
      hostId: myId,
      rngSeed,
      players: [stripFlags(p0), stripFlags(p1)],
      firstPlayerSeat: hostSeat,
    });
    setEngine(eng);
    setMatchState(eng.getState());
  // reset deck choices for a new match lifecycle
  setMyDeckChoice(null);
  setPeerDeckChoice(null);

    // Broadcast match start to guest with minimal meta
    socketService.broadcastMessage({
      type: 'matchStart',
      hostId: myId,
      rngSeed,
      firstPlayerSeat: hostSeat,
      players: [
        { id: p0.id, name: p0.name, seat: p0.seat },
        { id: p1.id, name: p1.name, seat: p1.seat },
      ],
    });

    // Host advances to MULLIGAN and shares commit
    const res = eng.applyAction({ type: 'START_MATCH' }, myId);
    if (res.ok) {
      setMatchState(eng.getState());
      socketService.broadcastMessage({
        type: 'engineCommit',
        commit: res.commit,
        delta: res.delta,
      });
    }
  }

  function currentSeat(): 0 | 1 | null {
    const eng = engine();
    if (!eng) return null;
    const me = socketService.playerId();
    const s = eng.getState();
    const seat = s.players.find((p) => p.id === me)?.seat;
    return seat ?? null;
  }

  function confirmDeck(choice: 'RED' | 'GREEN') {
    setMyDeckChoice(choice);
    const seat = currentSeat();
    if (seat === null) return;
    socketService.broadcastMessage({ type: 'deckChoice', seat, choice });
    
    confirmBothPlayersDecks();
  }

  function confirmBothPlayersDecks() {
// If host and both choices known, initialize decks immediately
    if (isCreatingRoom() && peerDeckChoice() && myDeckChoice()) {
      const eng = engine();
      if (!eng) return;
      const myId = socketService.playerId()!;
      const init = eng.applyAction(
        { type: 'INIT_DECKS', presets: { 0: myDeckChoice()!, 1: peerDeckChoice()! } },
        myId,
      );
      if (init.ok) {
        setMatchState(eng.getState());
        socketService.broadcastMessage({ type: 'engineCommit', commit: init.commit, delta: init.delta });
      }
    }
  }

  function requestMulligan() {
    const seat = currentSeat();
    if (seat === null) return;
    const action: Engine.EngineAction = {
      type: 'MULLIGAN_DECISION',
      player: seat,
      count: 1,
    };
    const me = socketService.playerId()!;
    if (isCreatingRoom()) {
      const eng = engine();
      if (!eng) return;
      const res = eng.applyAction(action, me);
      if (res.ok) {
        setMatchState(eng.getState());
        socketService.broadcastMessage({
          type: 'engineCommit',
          commit: res.commit,
          delta: res.delta,
        });
      }
    } else {
      socketService.broadcastMessage({
        type: 'actionRequest',
        action,
        actorId: me,
      });
    }
  }

  function buildPlayer(id: string, name: string, seat: 0 | 1): Engine.Player {
    const hidden = (name: Engine.ZoneName) =>
      name === 'DECK' || name === 'HAND' || name === 'EXTRA_DECK';
    const z = (name: Engine.ZoneName): Engine.Zone => ({
      name,
      hidden: hidden(name),
      cards: [],
    });
    return {
      id,
      name,
      seat,
      deck: z('DECK'),
      hand: z('HAND'),
      trash: { name: 'TRASH', hidden: false, cards: [] },
      battleArea: { name: 'BATTLE_AREA', hidden: false, cards: [] },
      supportArea: { name: 'SUPPORT_AREA', hidden: false, cards: [] },
      stageArea: { name: 'STAGE_AREA', hidden: false, cards: [] },
      breakArea: { name: 'BREAK_AREA', hidden: false, cards: [] },
      extraDeck: z('EXTRA_DECK'),
      flags: { mulliganUsed: false },
    };
  }

  function stripFlags(p: Engine.Player): Omit<Engine.Player, 'flags'> {
    const { flags, ...rest } = p;
    return rest;
  }
  return (
    <div class={styles.container}>
      <h1>P2P Game Room</h1>

      <Show when={isConnecting()}>
        <p class={styles.status}>Connecting to server...</p>
      </Show>

      {/* The main lobby screen with both options */}
      <Show
        when={
          socketService.connected() &&
          !socketService.roomId() &&
          !isCreatingRoom() &&
          !isJoining()
        }
      >
        <div class={styles.lobbyContainer}>
          <div class={styles.createSection}>
            <h2>Create a Game</h2>
            <button class={styles.createButton} onClick={handleCreateRoom}>
              Create New Game Room
            </button>
          </div>

          <div class={styles.divider}></div>

          <div class={styles.joinSection}>
            <h2>Join a Game</h2>
            <div class={styles.joinForm}>
              <input
                id="roomCode"
                type="text"
                value={roomCode()}
                onInput={handleCodeChange}
                placeholder="Enter room code"
                class={styles.input}
              />

              <button
                class={styles.joinButton}
                disabled={!roomCode()}
                onClick={handleJoinRoom}
              >
                Join Game
              </button>
            </div>
          </div>

          <div class={styles.bottomActions}>
            <button class={styles.backButton} onClick={props.onBack}>
              Back
            </button>
          </div>
        </div>
      </Show>

      {/* Creating room status */}
      <Show when={(isCreatingRoom() || isJoining()) && !socketService.roomId()}>
        <p class={styles.status}>
          {isCreatingRoom() ? 'Creating room...' : 'Joining game room...'}
        </p>
      </Show>

      {/* Room created and waiting for players */}
      <Show when={socketService.roomId() && !gameStarted()}>
        <div class={styles.roomInfo}>
          <h2>Game Room Ready!</h2>
          <p>Share this code with your friend:</p>

          <div class={styles.codeBox}>
            <span class={styles.code}>{socketService.roomId()}</span>
            <button
              class={styles.copyButton}
              onClick={copyRoomCode}
              title="Copy to clipboard"
            >
              {copySuccess() ? 'Copied!' : 'Copy'}
            </button>
          </div>

          <div class={styles.playersList}>
            <h3>Players ({socketService.peers().length + 1}):</h3>
            <ul>
              <li>You ({isCreatingRoom() ? 'Host' : 'Guest'})</li>
              {socketService.peers().map((peerId) => (
                <li>Player {peerId.substring(0, 5)}...</li>
              ))}
            </ul>
          </div>

          {/* Only show start button for the host */}
          <Show when={isCreatingRoom()}>
            <button
              class={styles.startButton}
              disabled={socketService.peers().length === 0}
              onClick={startGame}
            >
              {socketService.peers().length === 0
                ? 'Waiting for players...'
                : 'Start Game'}
            </button>
          </Show>

          {/* Show waiting message for guests */}
          <Show when={isJoining()}>
            <p class={styles.waitingMessage}>
              Waiting for host to start the game...
            </p>
          </Show>
        </div>
      </Show>

      {/* Game in progress */}
      <Show when={gameStarted()}>
        <div class={styles.gameArea}>
          <h2>Game in Progress</h2>

          <div class={styles.gameCanvas}></div>
          {/* Deck selection UI before decks are initialized */}
          <Show
            when={
              matchState() &&
              matchState()!.players.every((p) => p.hand.cards.length === 0)
            }
          >
            <div style={{ 'margin-bottom': '8px' }}>
              <p>Select your deck:</p>
              <button
                disabled={!!myDeckChoice()}
                onClick={() => confirmDeck('RED')}
              >
                Choose RED
              </button>
              <button
                disabled={!!myDeckChoice()}
                onClick={() => confirmDeck('GREEN')}
              >
                Choose GREEN
              </button>
              <div style={{ 'margin-top': '4px' }}>
                <span>Your choice: {myDeckChoice() ?? '-'}</span>
                <span style={{ 'margin-left': '12px' }}>
                  Opponent: {peerDeckChoice() ?? 'waiting...'}
                </span>
              </div>
              <Show
                when={isCreatingRoom() && myDeckChoice() && !peerDeckChoice()}
              >
                <p>Waiting for opponent to choose a deck…</p>
              </Show>
            </div>
          </Show>
          {/* Mulligan UI during Mulligan phase, after initial hands drawn */}
          <Show
            when={
              matchState() &&
              matchState()!.phase === 'MULLIGAN' &&
              matchState()!.players.some((p) => p.hand.cards.length > 0)
            }
          >
            <div style={{ 'margin-bottom': '8px' }}>
              <p>Mulligan (once):</p>
              <button onClick={requestMulligan}>Mulligan</button>
            </div>
          </Show>
          <Show when={isCreatingRoom() && !matchState()}>
            <button onclick={startMatch}>Start Match</button>
          </Show>

          <div>Match state: {JSON.stringify(matchState())}</div>

          <div class={styles.players}>
            <h3>Connected Players:</h3>
            <ul>
              <li>You {socketService.playerId()?.substring(0, 5)}...</li>
              {socketService.peers().map((peerId) => (
                <li>Player {peerId.substring(0, 5)}...</li>
              ))}
            </ul>
          </div>
          <div class={styles.players}>
            <h3>Test p2p data channel:</h3>
            <div>Local score: {JSON.stringify(gameState())}</div>
            <button onclick={updateGameState}>update game state</button>
          </div>
        </div>
      </Show>

      {error() && <p class={styles.error}>{error()}</p>}
    </div>
  );
}
