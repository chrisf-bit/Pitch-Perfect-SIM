// client/src/components/FacilitatorView.tsx

import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Socket } from 'socket.io-client';
import { TeamState, ServerToClientEvents, ClientToServerEvents } from '../types';

interface FacilitatorViewProps {
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
}

export default function FacilitatorView({ socket }: FacilitatorViewProps) {
  const { gameId } = useParams<{ gameId: string }>();
  const [gameState, setGameState] = useState<any>(null);
  const [teams, setTeams] = useState<TeamState[]>([]);
  const [currentQuarter, setCurrentQuarter] = useState(1);

  useEffect(() => {
    if (!socket || !gameId) return;

    console.log('🎮 Facilitator: Joining game room', gameId);

    // Join the game room
    socket.emit('reconnectFacilitator', gameId);

    // Request initial game state
    socket.emit('getGameState', gameId, (state: any) => {
      console.log('📊 Facilitator: Received game state', state);
      if (state) {
        setGameState(state);
        setTeams(state.teams || []);
        setCurrentQuarter(state.currentQuarter);
      }
    });

        // ADD HEARTBEAT - Auto-refresh every 15 seconds
    const heartbeat = setInterval(() => {
      if (socket.connected && gameId) {
        socket.emit('getGameState', gameId, (state: any) => {
          if (state) {
            console.log('💓 Facilitator heartbeat: Q' + state.currentQuarter);
            setGameState(state);
            setTeams(state.teams || []);
            setCurrentQuarter(state.currentQuarter);
          }
        });
      }
    }, 15000); // Every 15 seconds (faster than teams)

    // Listen for team joins
    socket.on('teamJoined', () => {
      console.log('👤 Team joined - refreshing state');
      socket.emit('getGameState', gameId, (state: any) => {
        if (state) {
          setGameState(state);
          setTeams(state.teams || []);
        }
      });
    });

    // Listen for team submissions
    socket.on('inputsSubmitted', () => {
      console.log('📝 Team submitted - refreshing state');
      socket.emit('getGameState', gameId, (state: any) => {
        if (state) {
          setGameState(state);
          setTeams(state.teams || []);
        }
      });
    });

    // Listen for quarter start
    socket.on('quarterStarted', (quarter) => {
      console.log('▶️ Quarter started:', quarter);
      setCurrentQuarter(quarter);
      socket.emit('getGameState', gameId, (state: any) => {
        if (state) {
          setGameState(state);
          setTeams(state.teams || []);
        }
      });
    });

    // Listen for game end
    socket.on('gameEnded', () => {
      console.log('🏁 Game ended');
      socket.emit('getGameState', gameId, (state: any) => {
        if (state) {
          setGameState(state);
        }
      });
    });

    return () => {
      clearInterval(heartbeat);  
      socket.off('teamJoined');
      socket.off('inputsSubmitted');
      socket.off('quarterStarted');
      socket.off('gameEnded');
    };
  }, [socket, gameId]);

  const handleStartQuarter = () => {
    if (!socket || !gameId) return;
    socket.emit('startQuarter', gameId);
  };

  const handleEndGame = () => {
    if (!socket || !gameId) return;
    if (confirm('Are you sure you want to end the game early?')) {
      socket.emit('endGame', gameId);
    }
  };

    // ← ADD THESE NEW FUNCTIONS HERE

  const handleExportGame = () => {
    if (!socket || !gameId) return;
    
    socket.emit('exportGame', gameId, (data: any) => {
      // Create JSON file
      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      // Create download link
      const link = document.createElement('a');
      link.href = url;
      link.download = `market-masters-backup-${gameId}-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      alert('✅ Backup downloaded successfully!');
    });
  };

  const handleImportGame = () => {
    if (!socket || !gameId) return;
    
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = (e: any) => {
      const file = e.target.files[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (event: any) => {
        try {
          const gameData = JSON.parse(event.target.result);
          
          if (!confirm(`Restore game from ${gameData.exportedAt}?\n\nThis will overwrite the current game state!`)) {
            return;
          }
          
          socket.emit('importGame', gameId, gameData, (result: any) => {
            if (result.success) {
              alert('✅ Game restored successfully! Refreshing...');
              window.location.reload();
            } else {
              alert(`❌ Failed to restore game: ${result.error}`);
            }
          });
        } catch (error) {
          alert('❌ Invalid backup file!');
          console.error('Error parsing backup:', error);
        }
      };
      reader.readAsText(file);
    };
    
    input.click();
  };

  // ← ADD THESE NEW FUNCTIONS HERE

  const handleForceRefreshAll = () => {
    if (!socket || !gameId) return;
    
    if (confirm('Force refresh all teams? This will sync everyone to the current game state.')) {
      socket.emit('forceRefreshAllTeams', gameId);
      alert('✅ Refresh signal sent to all teams!');
    }
  };

  const handleResetSubmission = (teamId: string, teamName: string) => {
    if (!socket || !gameId) return;
    
    if (confirm(`Reset submission status for ${teamName}?\n\nThis will allow them to edit and resubmit their inputs.`)) {
      socket.emit('resetTeamSubmission', gameId, teamId, (result: any) => {
        if (result.success) {
          alert(`✅ Submission reset for ${teamName}`);
          // Refresh game state
          socket.emit('getGameState', gameId, (state: any) => {
            if (state) {
              setGameState(state);
              setTeams(state.teams || []);
            }
          });
        } else {
          alert(`❌ Failed: ${result.error}`);
        }
      });
    }
  };

 const handleForceAdvance = () => {
    if (!socket || !gameId) return;
    
    if (confirm(`⚠️ FORCE ADVANCE TO NEXT QUARTER?\n\nThis will process the current quarter and advance all teams.\n\nCurrent Quarter: ${currentQuarter}`)) {
      socket.emit('forceAdvanceQuarter', gameId, (result: any) => {
        if (result.success) {
          alert('✅ Processing quarter and advancing!');
          // Don't reload - just refresh game state
          socket.emit('getGameState', gameId, (state: any) => {
            if (state) {
              setGameState(state);
              setTeams(state.teams || []);
            }
          });
        } else {
          alert(`❌ Failed: ${result.error}`);
        }
      });
    }
  };
    if (!gameState) {
    return (
      <div className="min-h-screen bg-gray-900 text-white flex items-center justify-center">
        <div className="text-xl">Loading game state...</div>
      </div>
    );
  }

  const allTeamsSubmitted = teams.length > 0 && teams.every(team => team.submittedThisQuarter);
  const activeEvents = gameState.activeEvents || [];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900 text-white p-6">
      {/* Header */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">🎮 Facilitator Dashboard</h1>
            <p className="text-white/70 mt-1">{gameState.config?.gameName || 'Game'}</p>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold">Q{currentQuarter}</div>
            <div className="text-sm text-white/70">
              Level {gameState.config?.level || 1} | {teams.length}/{gameState.config?.numberOfTeams || 0} Teams
            </div>
          </div>
        </div>

        {/* Game Info */}
        <div className="grid grid-cols-4 gap-4 mt-6">
          <div className="bg-white/5 rounded p-3">
            <div className="text-xs text-white/70">Game ID</div>
            <div className="font-mono text-sm font-bold">{gameId}</div>
          </div>
          <div className="bg-white/5 rounded p-3">
            <div className="text-xs text-white/70">Teams Submitted</div>
            <div className="text-lg font-bold">
              {teams.filter(t => t.submittedThisQuarter).length} / {teams.length}
            </div>
          </div>
          <div className="bg-white/5 rounded p-3">
            <div className="text-xs text-white/70">Active Events</div>
            <div className="text-lg font-bold">{activeEvents.filter((e: any) => e.active).length}</div>
          </div>
          <div className="bg-white/5 rounded p-3">
            <div className="text-xs text-white/70">Status</div>
            <div className="text-lg font-bold">
              {gameState.gameEnded ? '🏁 Ended' : allTeamsSubmitted ? '✅ Ready' : '⏳ Waiting'}
            </div>
          </div>
        </div>
      </div>

{/* Control Panel */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 mb-6">
        <h2 className="text-xl font-bold mb-4">Game Controls</h2>
        <div className="flex gap-4 mb-4">
          <button
            onClick={handleStartQuarter}
            disabled={!allTeamsSubmitted || gameState.gameEnded || currentQuarter >= (gameState.config?.maxQuarters || 8)}
            className="flex-1 bg-gradient-to-r from-green-500 to-blue-500 text-white py-3 px-6 rounded-lg font-semibold hover:from-green-600 hover:to-blue-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {allTeamsSubmitted ? '▶️ Start Next Quarter' : '⏳ Waiting for Teams'}
          </button>
          <button
            onClick={handleEndGame}
            disabled={gameState.gameEnded}
            className="bg-red-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-red-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            🛑 End Game
          </button>
        </div>
        
        <div className="flex gap-4 pt-4 border-t border-white/20">
          <button
            onClick={handleExportGame}
            className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-lg font-semibold hover:bg-blue-700 transition-all flex items-center justify-center gap-2"
          >
            💾 Download Backup
          </button>
          <button
            onClick={handleImportGame}
            className="flex-1 bg-purple-600 text-white py-2 px-4 rounded-lg font-semibold hover:bg-purple-700 transition-all flex items-center justify-center gap-2"
          >
            📤 Restore Backup
          </button>
        </div>
        <div className="text-xs text-white/50 mt-2 text-center">
          💡 Download backups regularly to prevent data loss
        </div>
      </div>

  {/* Emergency Controls */}
      <div className="bg-red-900/20 border border-red-500/50 backdrop-blur-md rounded-lg p-4 mb-6">
        <h2 className="text-lg font-bold mb-2 text-red-400">⚠️ Emergency Controls</h2>
        <p className="text-xs text-white/70 mb-3">Use these only if something goes wrong during the session</p>
        <div className="grid grid-cols-3 gap-3">
          <button
            onClick={handleForceRefreshAll}
            className="bg-yellow-600 text-white py-2 px-4 rounded-lg text-sm font-semibold hover:bg-yellow-700 transition-all"
          >
            🔄 Refresh All Teams
          </button>
          <button
            onClick={handleForceAdvance}
            disabled={currentQuarter >= (gameState.config?.maxQuarters || 8)}
            className="bg-orange-600 text-white py-2 px-4 rounded-lg text-sm font-semibold hover:bg-orange-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            ⏭️ Force Next Quarter
          </button>
          <div className="text-xs text-white/50 flex items-center justify-center">
            Reset buttons in team cards →
          </div>
        </div>
      </div>

      {/* Teams Overview */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-6">
        <h2 className="text-xl font-bold mb-4">Teams</h2>
        <div className="grid grid-cols-1 gap-4">
          {teams.map((team) => {
            const latestIncome = team.incomeStatements[team.incomeStatements.length - 1];
            const latestBalance = team.balanceSheets[team.balanceSheets.length - 1];
            
            return (
              <div
                key={team.teamId}
                className={`bg-white/5 rounded-lg p-4 border-2 ${
                  team.submittedThisQuarter ? 'border-green-500' : 'border-yellow-500'
                } ${team.isBankrupt ? 'opacity-50' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold">{team.companyName}</h3>
                      {team.submittedThisQuarter && <span className="text-green-400">✓</span>}
                      {team.isBankrupt && <span className="text-red-400">💀 BANKRUPT</span>}
                      {team.submittedThisQuarter && !team.isBankrupt && (
                        <button
                          onClick={() => handleResetSubmission(team.teamId, team.companyName)}
                          className="ml-2 text-xs bg-yellow-600 hover:bg-yellow-700 px-2 py-1 rounded"
                          title="Reset submission"
                        >
                          🔄 Reset
                        </button>
                      )}
                    </div>
                    <div className="text-sm text-white/70">Quarter {team.quarter}</div>
                  </div>

                  <div className="grid grid-cols-4 gap-6 text-right">
                    <div>
                      <div className="text-xs text-white/70">Cash</div>
                      <div className={`font-bold ${latestBalance.cash < 0 ? 'text-red-400' : 'text-green-400'}`}>
                        ${(latestBalance.cash / 1000000).toFixed(1)}M
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-white/70">Revenue</div>
                      <div className="font-bold text-blue-400">
                        ${(latestIncome.netRevenue / 1000000).toFixed(1)}M
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-white/70">Profit</div>
                      <div className={`font-bold ${latestIncome.netIncome < 0 ? 'text-red-400' : 'text-green-400'}`}>
                        ${(latestIncome.netIncome / 1000000).toFixed(1)}M
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-white/70">Units</div>
                      <div className="font-bold text-yellow-400">
                        {latestIncome.unitsSold.total.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Team Details */}
                <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-3 gap-4 text-sm">
                  <div>
                    <span className="text-white/50">Cumulative Profit:</span>{' '}
                    <span className="font-semibold">${(team.cumulativeProfit / 1000000).toFixed(1)}M</span>
                  </div>
                  <div>
                    <span className="text-white/50">Efficiency:</span>{' '}
                    <span className="font-semibold">{(team.factoryEfficiency * 100).toFixed(1)}%</span>
                  </div>
                  <div>
                    <span className="text-white/50">Factory 2:</span>{' '}
                    <span className="font-semibold">{team.hasFactory2 ? '✓ Yes' : '✗ No'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {teams.length === 0 && (
          <div className="text-center text-white/50 py-8">
            No teams have joined yet. Share the Game ID: <span className="font-mono font-bold">{gameId}</span>
          </div>
        )}
      </div>

      {/* Active Events */}
      {activeEvents.filter((e: any) => e.active).length > 0 && (
        <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 mt-6">
          <h2 className="text-xl font-bold mb-4">🎲 Active Events</h2>
          <div className="space-y-2">
            {activeEvents
              .filter((e: any) => e.active)
              .map((event: any) => (
                <div key={event.type} className="bg-orange-500/20 border border-orange-500/50 rounded p-3">
                  <div className="font-semibold">{event.type}</div>
                  <div className="text-sm text-white/70">Quarter {event.quarter}</div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Game Ended */}
      {gameState.gameEnded && (
        <div className="bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border-2 border-yellow-500 rounded-lg p-6 mt-6">
          <h2 className="text-2xl font-bold mb-2">🏆 Game Ended!</h2>
          <p className="text-white/80">
            Winner: <span className="font-bold">{teams.find(t => t.teamId === gameState.winner)?.companyName || 'TBD'}</span>
          </p>
        </div>
      )}
    </div>
  );
}