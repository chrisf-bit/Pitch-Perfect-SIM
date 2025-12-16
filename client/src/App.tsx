// client/src/App.tsx
// Main application for Pitch Perfect agency simulation

import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useNavigate, useParams, useLocation } from 'react-router-dom';
import { useSocket } from './hooks/useSocket';
import GameBoard from './components/GameBoard';
import FacilitatorView from './components/FacilitatorView';
import { TeamState, ClientOpportunity, GameEvent, Notification } from './types';

// Sample agency name suggestions
const AGENCY_NAME_SUGGESTIONS = [
  'Spark Creative',
  'Momentum Agency',
  'Bright Ideas Co',
  'Bold & Partners',
  'Elevate Media',
  'Catalyst Group',
  'Apex Creative',
  'Nova Digital',
  'Horizon Agency',
  'Pulse Marketing',
];

function Lobby() {
  const [gameId, setGameId] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [gameLevel, setGameLevel] = useState(2);
  const [numberOfTeams, setNumberOfTeams] = useState(4);
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const socket = useSocket();
  const navigate = useNavigate();

  const handleCreateGame = () => {
    if (!socket) return;
    
    setIsCreating(true);
    setError(null);
    
    socket.emit('createGame', {
      gameName: 'Pitch Perfect Game',
      level: gameLevel,
      numberOfTeams: numberOfTeams,
      maxQuarters: 8,
    }, (response) => {
      setIsCreating(false);
      const newGameId = typeof response === 'string' ? response : response.gameId;
      if (newGameId) {
        setGameId(newGameId);
        alert(`Game created! Game ID: ${newGameId}\n\nShare this ID with agencies.\n\nFacilitator link: /facilitator/${newGameId}`);
      } else {
        setError('Failed to create game');
      }
    });
  };

  const handleJoinGame = () => {
    console.log('🔵 Join Game clicked');
    
    if (!socket || !gameId || !companyName) {
      console.log('❌ Missing requirements');
      alert('Please fill in Game ID and Agency Name');
      return;
    }
    
    setIsJoining(true);
    setError(null);
    console.log('📤 Emitting joinGame to server...');
    
    socket.emit('joinGame', gameId, companyName, (teamState) => {
      setIsJoining(false);
      console.log('✅ Server responded with teamState:', teamState);
      if (teamState) {
        navigate(`/game/${gameId}/${teamState.teamId}`, { state: { teamState } });
      } else {
        console.log('❌ No teamState received');
        setError('Failed to join game - server did not return team data');
      }
    });
  };

  const handleGoToFacilitator = () => {
    if (!gameId) {
      alert('Please enter a Game ID first');
      return;
    }
    navigate(`/facilitator/${gameId}`);
  };

  const suggestAgencyName = () => {
    const randomName = AGENCY_NAME_SUGGESTIONS[Math.floor(Math.random() * AGENCY_NAME_SUGGESTIONS.length)];
    setCompanyName(randomName);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-2xl w-full">
        <h1 className="text-4xl font-bold text-purple-900 mb-2 text-center">
          🎯 Pitch Perfect
        </h1>
        <p className="text-gray-600 text-center mb-2">
          Agency Management Simulation
        </p>
        <p className="text-sm text-gray-500 text-center mb-8">
          Win clients. Build your reputation. Grow your agency.
        </p>

        {/* Error Display */}
        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-300 text-red-700 rounded-lg text-sm">
            ❌ {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Game ID
            </label>
            <input
              type="text"
              value={gameId}
              onChange={(e) => setGameId(e.target.value.toUpperCase())}
              placeholder="Enter game ID from facilitator"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg font-mono text-gray-900"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Agency Name
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g., Spark Creative"
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-900"
              />
              <button
                type="button"
                onClick={suggestAgencyName}
                className="px-3 py-2 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-600 text-sm transition-colors"
                title="Suggest a name"
              >
                🎲
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Complexity Level (for creating new games)
            </label>
            <select
              value={gameLevel}
              onChange={(e) => setGameLevel(Number(e.target.value))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900"
            >
              <option value={1}>Level 1 - Beginner (Fewer events)</option>
              <option value={2}>Level 2 - Standard (Balanced)</option>
              <option value={3}>Level 3 - Expert (More events)</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Number of Agencies (for creating new games)
            </label>
            <input
              type="number"
              min="1"
              max="8"
              value={numberOfTeams}
              onChange={(e) => setNumberOfTeams(Number(e.target.value))}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900"
            />
          </div>

          <div className="flex gap-4">
            <button
              onClick={handleCreateGame}
              disabled={!socket || isCreating}
              className="flex-1 bg-purple-600 text-white py-3 rounded-lg font-semibold hover:bg-purple-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isCreating ? (
                <><span className="animate-spin">⏳</span> Creating...</>
              ) : (
                '🎮 Create Game'
              )}
            </button>

            <button
              onClick={handleJoinGame}
              disabled={!socket || !gameId || !companyName || isJoining}
              className="flex-1 bg-green-600 text-white py-3 rounded-lg font-semibold hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isJoining ? (
                <><span className="animate-spin">⏳</span> Joining...</>
              ) : (
                '🚀 Join Game'
              )}
            </button>
          </div>

          <button
            onClick={handleGoToFacilitator}
            disabled={!socket || !gameId}
            className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 disabled:opacity-50"
          >
            🎓 Facilitator View
          </button>

          <div className="mt-4 text-center text-sm">
            {socket ? (
              <span className="text-green-600">● Connected to server</span>
            ) : (
              <span className="text-red-600 animate-pulse">● Connecting...</span>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 text-center text-xs text-gray-400">
          Pitch Perfect v1.0 • Agency Management Simulation
        </div>
      </div>
    </div>
  );
}

function GameView() {
  const { gameId, teamId } = useParams<{ gameId: string; teamId: string }>();
  const location = useLocation();
  const [teamData, setTeamData] = useState<TeamState | null>(location.state?.teamState || null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [opportunities, setOpportunities] = useState<ClientOpportunity[]>([]);
  const [activeEvents, setActiveEvents] = useState<GameEvent[]>([]);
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

    // Get current opportunities
    socket.emit('getOpportunities', gameId, (opps: ClientOpportunity[]) => {
      console.log('🎯 Received opportunities:', opps?.length || 0);
      setOpportunities(opps || []);
    });

    // Get game state for events
    socket.emit('getGameState', gameId, (gameState: any) => {
      if (gameState?.activeEvents) {
        console.log('📢 Active events:', gameState.activeEvents.filter((e: GameEvent) => e.active).length);
        setActiveEvents(gameState.activeEvents);
      }
      if (gameState?.opportunities) {
        setOpportunities(gameState.opportunities);
      }
    });

    // Heartbeat: Auto-sync every 30 seconds
    const heartbeat = setInterval(() => {
      if (socket.connected && gameId && teamId) {
        socket.emit('getTeamState', gameId, teamId, (freshTeamState: TeamState) => {
          // Always sync if quarter changed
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

    // Listen for results
    socket.on('resultsReady', (updatedTeam: TeamState, newNotifications: Notification[]) => {
      console.log('📊 Results received');
      setTeamData(updatedTeam);
      setNotifications(prev => [...(newNotifications || []), ...prev]);
    });

    // Listen for quarter start with new opportunities
    socket.on('quarterStarted', (quarter: number, brief?: string, events?: GameEvent[], newOpportunities?: ClientOpportunity[]) => {
      console.log('▶️ Quarter started:', quarter);
      
      if (events) {
        setActiveEvents(events);
      }
      if (newOpportunities) {
        setOpportunities(newOpportunities);
      }
      
      socket.emit('getTeamState', gameId, teamId, (freshTeamState: TeamState) => {
        console.log('🔄 Quarter update - refreshed state');
        setTeamData(freshTeamState);
      });
    });

    // Listen for new opportunities
    socket.on('opportunitiesGenerated', (newOpportunities: ClientOpportunity[]) => {
      console.log('🎯 New opportunities received:', newOpportunities.length);
      setOpportunities(newOpportunities);
    });

    // Listen for game end
    socket.on('gameEnded', (leaderboard) => {
      console.log('🏁 Game ended!');
      alert('🏁 Game has ended! Check the final standings.');
    });

    // Listen for game restore
    socket.on('gameRestored', () => {
      console.log('🔄 Game was restored from backup');
      alert('🔄 Game state has been restored. Refreshing...');
      window.location.reload();
    });

    // Listen for force refresh
    socket.on('forceRefresh', () => {
      console.log('🔄 Facilitator requested force refresh');
      socket.emit('getTeamState', gameId, teamId, (freshTeamState: TeamState) => {
        console.log('🔄 Force refreshed team state');
        setTeamData(freshTeamState);
      });
      socket.emit('getOpportunities', gameId, (opps: ClientOpportunity[]) => {
        setOpportunities(opps || []);
      });
      socket.emit('getGameState', gameId, (gameState: any) => {
        if (gameState?.activeEvents) {
          setActiveEvents(gameState.activeEvents);
        }
      });
    });

    return () => {
      clearInterval(heartbeat);
      socket.off('resultsReady');
      socket.off('quarterStarted');
      socket.off('opportunitiesGenerated');
      socket.off('gameEnded');
      socket.off('gameRestored');
      socket.off('forceRefresh');
    };
  }, [socket, gameId, teamId]);

  if (!teamData || !socket || !gameId) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <div className="text-xl">Loading game...</div>
          <div className="text-sm text-white/50 mt-2">Connecting to Pitch Perfect</div>
        </div>
      </div>
    );
  }

  return (
    <GameBoard
      socket={socket}
      gameId={gameId}
      teamState={teamData}
      notifications={notifications}
      opportunities={opportunities}
      activeEvents={activeEvents}
      onUpdateTeam={setTeamData}
    />
  );
}

function FacilitatorViewWrapper() {
  const socket = useSocket();
  return <FacilitatorView socket={socket} />;
}

function App() {
  // Keep server awake - ping every 5 minutes
  useEffect(() => {
    const keepAlive = setInterval(() => {
      // Update this URL to your actual backend
      fetch('/health')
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

export default App;