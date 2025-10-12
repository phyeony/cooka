import { lazy, Suspense } from 'solid-js';
import styles from './App.module.css';
import GameLobby from './components/GameLobby';

// Lazy load the GamePage component for better performance
// const GamePage = lazy(() => import('./pages/GamePage'));

function App() {
  return (
    <div class={styles.App}>
      <header class={styles.header}>
        <h1>Cooka</h1>
        <p>P2P Gaming Platform</p>
      </header>
      
      <main class={styles.main}>
        <Suspense fallback={<p>Loading game...</p>}>
        <GameLobby></GameLobby>
        </Suspense>
      </main>
    </div>
  );
}

export default App;
