import { createSignal, Show } from 'solid-js';
import GameLobby from '../components/GameLobby';
import styles from './GamePage.module.css';

export default function GamePage() {
  const [showMenu, setShowMenu] = createSignal(false);

  const handleBack = () => {
    setShowMenu(true);
  };

  return (
    <div class={styles.container}>
      <Show when={showMenu()}>
        <div class={styles.menu}>
          <h1>Cooka P2P Game</h1>
          <button 
            class={styles.startButton}
            onClick={() => setShowMenu(false)}
          >
            Play Now
          </button>
        </div>
      </Show>
      
      <Show when={!showMenu()}>
        <GameLobby onBack={() => setShowMenu(true)} />
      </Show>
    </div>
  );
}