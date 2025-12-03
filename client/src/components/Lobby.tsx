// client/src/components/Lobby.tsx
// Lobby for creating and joining games

import { useState, useEffect } from 'react';
import { Socket } from 'socket.io-client';
import { GameLevel, TeamState, ServerToClientEvents, ClientToServerEvents } from '../types';

interface LobbyProps {
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
  onGameCreated: (gameId: string) => void;
  onJoinGame: (gameId: string, team: TeamState) => void;
  onSwitchToFacilitator: () => void;
}

export default function Lobby({ socket, onGameCreated, onJoinGame, onSwitchToFacilitator }: LobbyProps) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [gameName, setGameName] = useState('');
  const [level, setLevel] = useState<GameLevel>(2);
  const [numberOfTeams, setNumberOfTeams] = useState(4);
  const [joinGameId, setJoinGameId] = useState('');
  const [companyName, setCompanyName] = useState('');

  const handleCreateGame = () => {
    if (!socket || !gameName) return;

    socket.emit(
      'createGame',
      {
        gameName,
        level,
        numberOfTeams,
        maxQuarters: 8,
      },
      (gameId) => {
        onGameCreated(gameId);
        alert(`Game created! Share this ID: ${gameId}`);
      }
    );
  };

  const handleJoinGame = () => {
    if (!socket || !joinGameId || !companyName) return;

    socket.emit('joinGame', joinGameId, companyName, (teamState) => {
      onJoinGame(joinGameId, teamState);
    });
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl p-8 max-w-2xl w-full">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-purple-900 mb-2">
            🏆 Market Masters™
          </h1>
          <p className="text-gray-600">
            AlixPartners Business Simulation Game
          </p>
        </div>

        {/* Mode Selection */}
        <div className="flex gap-2 mb-6">
          <button
            onClick={() => setMode('create')}
            className={`flex-1 py-3 rounded-lg font-semibold transition-colors ${
              mode === 'create'
                ? 'bg-purple-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Create Game
          </button>
          <button
            onClick={() => setMode('join')}
            className={`flex-1 py-3 rounded-lg font-semibold transition-colors ${
              mode === 'join'
                ? 'bg-purple-600 text-white'
                : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
            }`}
          >
            Join Game
          </button>
        </div>

        {/* Create Game Form */}
        {mode === 'create' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Game Name
              </label>
              <input
                type="text"
                value={gameName}
                onChange={(e) => setGameName(e.target.value)}
                placeholder="e.g., Q4 2025 Simulation"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Complexity Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(Number(e.target.value) as GameLevel)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                <option value={1}>Level 1 - Basic (1 Product, 1 Customer)</option>
                <option value={2}>Level 2 - Intermediate (2 Products, 2 Customers)</option>
                <option value={3}>Level 3 - Advanced (3+ Products, 3 Customers)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Number of Teams
              </label>
              <select
                value={numberOfTeams}
                onChange={(e) => setNumberOfTeams(Number(e.target.value))}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'Team' : 'Teams'}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={handleCreateGame}
              disabled={!gameName || !socket}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 text-white py-3 rounded-lg font-semibold hover:from-purple-700 hover:to-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Create Game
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
                onChange={(e) => setJoinGameId(e.target.value)}
                placeholder="Enter game ID"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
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
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              />
            </div>

            <button
              onClick={handleJoinGame}
              disabled={!joinGameId || !companyName || !socket}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 text-white py-3 rounded-lg font-semibold hover:from-purple-700 hover:to-blue-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Join Game
            </button>
          </div>
        )}

        {/* Facilitator Link */}
        <div className="mt-8 pt-6 border-t border-gray-200 text-center">
          <button
            onClick={onSwitchToFacilitator}
            className="text-purple-600 hover:text-purple-800 font-medium text-sm"
          >
            → Switch to Facilitator View
          </button>
        </div>

        {/* Connection Status */}
        <div className="mt-4 text-center text-sm">
          {socket ? (
            <span className="text-green-600">● Connected to server</span>
          ) : (
            <span className="text-red-600">● Connecting...</span>
          )}
        </div>
      </div>
    </div>
  );
}