import { createEffect, createSignal, onCleanup, onMount, Show } from 'solid-js';
import { useSocketService } from '../services/socket.service';
import styles from './GameLobby.module.css';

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

  const [gameState, setGameState] = createSignal<any>({ score: 0});
  
  // Handle room code input change
  const handleCodeChange = (event: InputEvent) => {
    const input = event.target as HTMLInputElement;
    setRoomCode(input.value);
  };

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
    console.log(`Message from ${senderId}:`, data);
    if (data.type === 'gameStart') {
      setGameStarted(true);
    }

    if (data.type === 'gameStateUpdate') {
      setGameState(data.state);
    }
  };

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
    socketService.broadcastMessage({ type: 'gameStateUpdate', state: newState });
  }

  return (
    <div class={styles.container}>
      <h1>P2P Game Room</h1>
      
      <Show when={isConnecting()}>
        <p class={styles.status}>Connecting to server...</p>
      </Show>

      {/* The main lobby screen with both options */}
      <Show when={socketService.connected() && !socketService.roomId() && !isCreatingRoom() && !isJoining()}>
        <div class={styles.lobbyContainer}>
          <div class={styles.createSection}>
            <h2>Create a Game</h2>
            <button 
              class={styles.createButton} 
              onClick={handleCreateRoom}
            >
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
            <button 
              class={styles.backButton} 
              onClick={props.onBack}
            >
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
              {socketService.peers().map(peerId => (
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
          <p>Your game UI would go here</p>
          
          <div class={styles.gameCanvas}>
            <div>{ JSON.stringify(gameState()) }</div>
            <button onclick={updateGameState}>update game state</button>
          </div>
          
          <div class={styles.players}>
            <h3>Connected Players:</h3>
            <ul>
              <li>You {socketService.playerId()?.substring(0, 5)}...</li>
              {socketService.peers().map(peerId => (
                <li>Player {peerId.substring(0, 5)}...</li>
              ))}
            </ul>
          </div>
        </div>
      </Show>
      
      {error() && <p class={styles.error}>{error()}</p>}
    </div>
  );
}
