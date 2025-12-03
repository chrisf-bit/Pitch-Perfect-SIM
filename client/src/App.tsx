import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useSocket } from './hooks/useSocket';
import GameBoard from './components/GameBoard';
import FacilitatorView from './components/FacilitatorView';
import { TeamState } from './types';

function Lobby() {
  const [gameId, setGameId] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [gameLevel, setGameLevel] = useState(3);
  const [numberOfTeams, setNumberOfTeams] = useState(2);
  const socket = useSocket();
  const navigate = useNavigate();

  const handleCreateGame = () => {
    if (!socket) return;
    socket.emit('createGame', {
      gameName: 'Market Masters Game',
      level: gameLevel,
      numberOfTeams: numberOfTeams,
      maxQuarters: 8,
    }, (newGameId) => {
      setGameId(newGameId);
      alert(`Game created! Game ID: ${newGameId}\n\nShare this ID with players.\n\nFacilitator link: /facilitator/${newGameId}`);
    });
  };

 const handleJoinGame = () => {
  console.log('🔵 Join Game clicked');
  console.log('Socket exists:', !!socket);
  console.log('Game ID:', gameId);
  console.log('Company Name:', companyName);
  
  if (!socket || !gameId || !companyName) {
    console.log('❌ Missing requirements');
    alert('Please fill in Game ID and Company Name');
    return;
  }
  
  console.log('📤 Emitting joinGame to server...');
  
  socket.emit('joinGame', gameId, companyName, (teamState) => {
    console.log('✅ Server responded with teamState:', teamState);
    if (teamState) {
      navigate(`/game/${gameId}/${teamState.teamId}`, { state: { teamState } });
    } else {
      console.log('❌ No teamState received');
      alert('Failed to join game - server did not return team data');
    }
  });
  
  console.log('⏳ Waiting for server response...');
};

  const handleGoToFacilitator = () => {
    if (!gameId) {
      alert('Please enter a Game ID first');
      return;
    }
    navigate(`/facilitator/${gameId}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-2xl w-full">
        <h1 className="text-4xl font-bold text-purple-900 mb-2 text-center">
          🏆 Market Masters™
        </h1>
        <p className="text-gray-600 text-center mb-8">
          AlixPartners Business Simulation Game
        </p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Game ID
            </label>
            <input
              type="text"
              value={gameId}
              onChange={(e) => setGameId(e.target.value)}
              placeholder="Enter game ID"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Company Name
            </label>
            <input
              type="text"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g., Apex Cycles"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Game Level
            </label>
            <select
              value={gameLevel}
              onChange={(e) => setGameLevel(Number(e.target.value))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
            >
              <option value={1}>Level 1 - Basic (2 bike types)</option>
              <option value={2}>Level 2 - Intermediate (2 bike types)</option>
              <option value={3}>Level 3 - Advanced (3 bike types)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Number of Teams
            </label>
            <input
              type="number"
              min="2"
              max="8"
              value={numberOfTeams}
              onChange={(e) => setNumberOfTeams(Number(e.target.value))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg"
            />
          </div>

          <div className="flex gap-4">
            <button
              onClick={handleCreateGame}
              disabled={!socket}
              className="flex-1 bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 disabled:opacity-50"
            >
              Create Game
            </button>

            <button
              onClick={handleJoinGame}
              disabled={!socket || !gameId || !companyName}
              className="flex-1 bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50"
            >
              Join Game
            </button>
          </div>

          <button
            onClick={handleGoToFacilitator}
            disabled={!socket || !gameId}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            🎮 Facilitator View
          </button>

          <div className="mt-4 text-center text-sm">
            {socket ? (
              <span className="text-green-600">● Connected</span>
            ) : (
              <span className="text-red-600">● Connecting...</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function GameView() {
  const { gameId, teamId } = useParams<{ gameId: string; teamId: string }>();
  const location = useLocation();
  const [teamData, setTeamData] = useState<TeamState | null>(location.state?.teamState || null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const socket = useSocket();

useEffect(() => {
  if (!socket || !gameId || !teamId) return;

  console.log('🔌 GameView: Joining socket rooms', { gameId, teamId });

  // Join the socket rooms and request fresh state
  socket.emit('reconnectTeam', gameId, teamId);
  socket.emit('getTeamState', gameId, teamId, (freshTeamState: TeamState) => {
    console.log('🔄 Refreshed team state:', freshTeamState);
    setTeamData(freshTeamState);
  });

  // Heartbeat: Auto-sync every 30 seconds if team has already submitted OR if no changes made
  const heartbeat = setInterval(() => {
    if (socket.connected && gameId && teamId) {
      socket.emit('getTeamState', gameId, teamId, (freshTeamState: TeamState) => {
        // Always sync if quarter changed (team missed an update)
        if (freshTeamState.quarter !== teamData?.quarter) {
          console.log('💓 Heartbeat: Quarter mismatch! Syncing Q' + freshTeamState.quarter);
          setTeamData(freshTeamState);
        } else if (teamData?.submittedThisQuarter) {
          // Only sync other changes if already submitted
          console.log('💓 Heartbeat: Synced state');
          setTeamData(freshTeamState);
        } else {
          console.log('💓 Heartbeat: Skipped (protecting unsaved inputs)');
        }
      });
    }
  }, 30000);

  socket.on('resultsReady', (updatedTeam, notifications) => {
    console.log('📊 Results received');
    setTeamData(updatedTeam);
    setNotifications(notifications || []);
  });

  socket.on('quarterStarted', (quarter: number) => {
    console.log('▶️ Quarter started:', quarter);
    socket.emit('getTeamState', gameId, teamId, (freshTeamState: TeamState) => {
      console.log('🔄 Quarter update - refreshed state');
      setTeamData(freshTeamState);
    });
  });

  socket.on('gameEnded', (leaderboard) => {
    console.log('🏁 Game ended!');
    alert('🏁 Game has ended! Check the leaderboard.');
  });

  socket.on('gameRestored', () => {
    console.log('🔄 Game was restored from backup');
    alert('🔄 Game state has been restored. Refreshing...');
    window.location.reload();
  });

  socket.on('forceRefresh', () => {
    console.log('🔄 Facilitator requested force refresh');
    socket.emit('getTeamState', gameId, teamId, (freshTeamState: TeamState) => {
      console.log('🔄 Force refreshed team state');
      setTeamData(freshTeamState);
    });
  });

  return () => {
    clearInterval(heartbeat);
    socket.off('resultsReady');
    socket.off('quarterStarted');
    socket.off('gameEnded');
    socket.off('gameRestored');
    socket.off('forceRefresh');
  };
}, [socket, gameId, teamId]);

  if (!teamData || !socket || !gameId) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">
        <div className="text-xl">Loading game...</div>
      </div>
    );
  }

  return (
    <GameBoard
      socket={socket}
      gameId={gameId}
      teamState={teamData}
      notifications={notifications}
      onUpdateTeam={setTeamData}
    />
  );
}

function App() {
  // Keep server awake - ping every 5 minutes
  useEffect(() => {
    const keepAlive = setInterval(() => {
      fetch('https://market-masters-backend.onrender.com/health')
        .then(res => res.json())
        .then(data => console.log('💓 Keep-alive ping:', data.status))
        .catch(err => console.log('⚠️ Keep-alive failed:', err.message));
    }, 300000); // Every 5 minutes

    return () => clearInterval(keepAlive);
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Lobby />} />
        <Route path="/game/:gameId/:teamId" element={<GameView />} />
        <Route path="/facilitator/:gameId" element={<FacilitatorViewWrapper />} />
      </Routes>
    </BrowserRouter>
  );
}

function FacilitatorViewWrapper() {
  const socket = useSocket();
  return <FacilitatorView socket={socket} />;
}

export default App;