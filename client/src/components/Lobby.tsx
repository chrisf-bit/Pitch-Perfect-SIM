// client/src/components/Lobby.tsx
// Lobby for creating and joining Pitch Perfect agency simulation games

import { useState } from 'react';
import { Socket } from 'socket.io-client';
import { GameLevel, TeamState, ServerToClientEvents, ClientToServerEvents } from '../types';

interface LobbyProps {
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
  onGameCreated: (gameId: string) => void;
  onJoinGame: (gameId: string, team: TeamState) => void;
  onSwitchToFacilitator: () => void;
}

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

export default function Lobby({ socket, onGameCreated, onJoinGame, onSwitchToFacilitator }: LobbyProps) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [gameName, setGameName] = useState('');
  const [level, setLevel] = useState<GameLevel>(2);
  const [numberOfTeams, setNumberOfTeams] = useState(4);
  const [joinGameId, setJoinGameId] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateGame = () => {
    if (!socket || !gameName) return;

    setIsCreating(true);
    setError(null);

    socket.emit(
      'createGame',
      {
        gameName,
        level,
        numberOfTeams,
        maxQuarters: 8,
      },
      (response) => {
        setIsCreating(false);
        if (typeof response === 'string') {
          // Legacy: just gameId returned
          onGameCreated(response);
          alert(`Game created! Share this ID with teams: ${response}`);
        } else if (response.success && response.gameId) {
          onGameCreated(response.gameId);
          alert(`Game created! Share this ID with teams: ${response.gameId}`);
        } else {
          setError(response.error || 'Failed to create game');
        }
      }
    );
  };

  const handleJoinGame = () => {
    if (!socket || !joinGameId || !companyName) return;

    setIsJoining(true);
    setError(null);

    socket.emit('joinGame', joinGameId, companyName, (response) => {
      setIsJoining(false);
      if ('teamId' in response && 'companyName' in response) {
        // Could be TeamState or partial response
        onJoinGame(joinGameId, response as TeamState);
      } else if ('success' in response && response.success && response.teamState) {
        onJoinGame(joinGameId, response.teamState);
      } else if ('error' in response) {
        setError(response.error || 'Failed to join game');
      } else {
        // Assume it's a TeamState
        onJoinGame(joinGameId, response as TeamState);
      }
    });
  };

  const suggestAgencyName = () => {
    const randomName = AGENCY_NAME_SUGGESTIONS[Math.floor(Math.random() * AGENCY_NAME_SUGGESTIONS.length)];
    setCompanyName(randomName);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-2xl w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-purple-900 mb-2">
            🎯 Pitch Perfect
          </h1>
          <p className="text-gray-600">
            Agency Management Simulation
          </p>
          <p className="text-sm text-gray-500 mt-1">
            Win clients. Build your reputation. Grow your agency.
          </p>
        </div>

        {/* Mode Selection */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => { setMode('create'); setError(null); }}
            className={`flex-1 py-3 rounded-lg font-semibold transition-colors ${
              mode === 'create'
                ? 'bg-purple-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            🎮 Create Game
          </button>
          <button
            onClick={() => { setMode('join'); setError(null); }}
            className={`flex-1 py-3 rounded-lg font-semibold transition-colors ${
              mode === 'join'
                ? 'bg-purple-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            🚀 Join Game
          </button>
        </div>

        {/* Error Display */}
        {error && (
          <div className="mb-4 p-3 bg-red-100 border border-red-300 text-red-700 rounded-lg text-sm">
            ❌ {error}
          </div>
        )}

        {/* Create Game Form */}
        {mode === 'create' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Session Name
              </label>
              <input
                type="text"
                value={gameName}
                onChange={(e) => setGameName(e.target.value)}
                placeholder="e.g., Q4 Strategy Workshop"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Complexity Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(Number(e.target.value) as GameLevel)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900"
              >
                <option value={1}>Level 1 - Beginner (Fewer events, forgiving)</option>
                <option value={2}>Level 2 - Standard (Balanced challenge)</option>
                <option value={3}>Level 3 - Expert (More events, competitive)</option>
              </select>
              <p className="text-xs text-gray-500 mt-1">
                {level === 1 && '🟢 Great for learning the basics. Fewer market disruptions.'}
                {level === 2 && '🟡 Balanced experience with moderate market events.'}
                {level === 3 && '🔴 Challenging! Frequent events and tighter competition.'}
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Number of Agencies
              </label>
              <select
                value={numberOfTeams}
                onChange={(e) => setNumberOfTeams(Number(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900"
              >
                {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Agency' : 'Agencies'}
                  </option>
                ))}
              </select>
            </div>

            {/* Game Info Box */}
            <div className="bg-purple-50 rounded-lg p-4 text-sm">
              <h4 className="font-semibold text-purple-900 mb-2">📋 Game Overview</h4>
              <ul className="text-gray-600 space-y-1">
                <li>• 8 quarters of agency management</li>
                <li>• Pitch for clients, manage staff, build reputation</li>
                <li>• Balance growth with team wellbeing</li>
                <li>• Winner determined by profit, reputation, clients & culture</li>
              </ul>
            </div>

            <button
              onClick={handleCreateGame}
              disabled={!gameName || !socket || isCreating}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 text-white py-3 rounded-lg font-semibold hover:from-purple-700 hover:to-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isCreating ? (
                <>
                  <span className="animate-spin">⏳</span> Creating...
                </>
              ) : (
                <>🎮 Create Game</>
              )}
            </button>
          </div>
        )}

        {/* Join Game Form */}
        {mode === 'join' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Game ID
              </label>
              <input
                type="text"
                value={joinGameId}
                onChange={(e) => setJoinGameId(e.target.value.toUpperCase())}
                placeholder="Enter game ID from facilitator"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent font-mono text-gray-900"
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
                  className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent text-gray-900"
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
              <p className="text-xs text-gray-500 mt-1">
                Choose a creative name for your agency!
              </p>
            </div>

            {/* Tips Box */}
            <div className="bg-blue-50 rounded-lg p-4 text-sm">
              <h4 className="font-semibold text-blue-900 mb-2">💡 Tips for Success</h4>
              <ul className="text-gray-600 space-y-1">
                <li>• Don't over-discount — protect your margins</li>
                <li>• Watch your team's burnout level</li>
                <li>• Invest in capabilities for long-term wins</li>
                <li>• Balance client acquisition with delivery capacity</li>
              </ul>
            </div>

            <button
              onClick={handleJoinGame}
              disabled={!joinGameId || !companyName || !socket || isJoining}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 text-white py-3 rounded-lg font-semibold hover:from-purple-700 hover:to-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {isJoining ? (
                <>
                  <span className="animate-spin">⏳</span> Joining...
                </>
              ) : (
                <>🚀 Join Game</>
              )}
            </button>
          </div>
        )}

        {/* Facilitator Link */}
        <div className="mt-8 pt-6 border-t border-gray-200 text-center">
          <button
            onClick={onSwitchToFacilitator}
            className="text-purple-600 hover:text-purple-800 font-medium text-sm"
          >
            🎓 Switch to Facilitator View →
          </button>
        </div>

        {/* Connection Status */}
        <div className="mt-4 text-center text-sm">
          {socket ? (
            <span className="text-green-600">● Connected to server</span>
          ) : (
            <span className="text-red-600 animate-pulse">● Connecting to server...</span>
          )}
        </div>

        {/* Footer */}
        <div className="mt-6 text-center text-xs text-gray-400">
          Pitch Perfect v1.0 • Agency Management Simulation
        </div>
      </div>
    </div>
  );
}