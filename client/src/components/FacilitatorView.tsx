// client/src/components/FacilitatorView.tsx
// Facilitator dashboard for managing Pitch Perfect agency simulation

import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Socket } from 'socket.io-client';
import { 
  TeamState, 
  ServerToClientEvents, 
  ClientToServerEvents, 
  GameEvent,
  ClientOpportunity,
  EVENT_INFO,
  SERVICE_LINE_INFO,
  CLIENT_TYPE_INFO,
} from '../types';

interface FacilitatorViewProps {
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
}

export default function FacilitatorView({ socket }: FacilitatorViewProps) {
  const { gameId } = useParams<{ gameId: string }>();
  const [gameState, setGameState] = useState<any>(null);
  const [teams, setTeams] = useState<TeamState[]>([]);
  const [currentQuarter, setCurrentQuarter] = useState(1);
  const [opportunities, setOpportunities] = useState<ClientOpportunity[]>([]);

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
        setOpportunities(state.opportunities || []);
      }
    });

    // Heartbeat - Auto-refresh every 15 seconds
    const heartbeat = setInterval(() => {
      if (socket.connected && gameId) {
        socket.emit('getGameState', gameId, (state: any) => {
          if (state) {
            console.log('💓 Facilitator heartbeat: Q' + state.currentQuarter);
            setGameState(state);
            setTeams(state.teams || []);
            setCurrentQuarter(state.currentQuarter);
            setOpportunities(state.opportunities || []);
          }
        });
      }
    }, 15000);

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
    socket.on('quarterStarted', (quarter, _brief, _events, newOpportunities) => {
      console.log('▶️ Quarter started:', quarter);
      setCurrentQuarter(quarter);
      if (newOpportunities) {
        setOpportunities(newOpportunities);
      }
      socket.emit('getGameState', gameId, (state: any) => {
        if (state) {
          setGameState(state);
          setTeams(state.teams || []);
          setOpportunities(state.opportunities || []);
        }
      });
    });

    // Listen for new opportunities
    socket.on('opportunitiesGenerated', (newOpportunities) => {
      console.log('🎯 New opportunities:', newOpportunities.length);
      setOpportunities(newOpportunities);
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
      socket.off('opportunitiesGenerated');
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

  const handleExportGame = () => {
    if (!socket || !gameId) return;
    
    socket.emit('exportGame', gameId, (data: any) => {
      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `pitch-perfect-backup-${gameId}-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.json`;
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

  const handleForceRefreshAll = () => {
    if (!socket || !gameId) return;
    
    if (confirm('Force refresh all teams? This will sync everyone to the current game state.')) {
      socket.emit('forceRefreshAllTeams', gameId);
      alert('✅ Refresh signal sent to all teams!');
    }
  };

  const handleResetSubmission = (teamId: string, teamName: string) => {
    if (!socket || !gameId) return;
    
    if (confirm(`Reset submission status for ${teamName}?\n\nThis will allow them to edit and resubmit their decisions.`)) {
      socket.emit('resetTeamSubmission', gameId, teamId, (result: any) => {
        if (result.success) {
          alert(`✅ Submission reset for ${teamName}`);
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
    
    if (confirm('Force advance to next quarter?\n\nThis will process results even if not all teams have submitted.')) {
      socket.emit('forceAdvanceQuarter', gameId, (result: any) => {
        if (result.success) {
          alert('✅ Quarter advanced!');
        } else {
          alert(`❌ Failed: ${result.error}`);
        }
      });
    }
  };

  if (!gameState) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-white/70">Loading game state...</p>
        </div>
      </div>
    );
  }

  const activeEvents = gameState.activeEvents || [];
  const allTeamsSubmitted = teams.length > 0 && teams.every(t => t.submittedThisQuarter || t.isBankrupt);

  return (
    <div className="min-h-screen p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 mb-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h1 className="text-3xl font-bold">🎯 Pitch Perfect</h1>
            <p className="text-white/70">Facilitator Dashboard</p>
          </div>
          <div className="text-right">
            <div className="text-4xl font-bold">Q{currentQuarter}</div>
            <div className="text-sm text-white/70">of {gameState.config?.maxQuarters || 8}</div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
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
            <div className="text-xs text-white/70">Active Opportunities</div>
            <div className="text-lg font-bold">{opportunities.length}</div>
          </div>
          <div className="bg-white/5 rounded p-3">
            <div className="text-xs text-white/70">Active Events</div>
            <div className="text-lg font-bold">{activeEvents.filter((e: GameEvent) => e.active).length}</div>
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
            {allTeamsSubmitted ? '▶️ Process Quarter & Continue' : '⏳ Waiting for Teams'}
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

      {/* Current Opportunities */}
      {opportunities.length > 0 && (
        <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 mb-6">
          <h2 className="text-xl font-bold mb-4">🎯 Available Opportunities This Quarter</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {opportunities.map((opp) => {
              const serviceInfo = SERVICE_LINE_INFO[opp.serviceLine];
              const clientInfo = CLIENT_TYPE_INFO[opp.clientType];
              
              return (
                <div key={opp.id} className="bg-white/5 rounded-lg p-3 border border-white/10">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xl">{clientInfo.icon}</span>
                      <span className="font-medium">{opp.clientName}</span>
                    </div>
                    <span className="text-green-400 font-bold">${(opp.budget / 1000).toFixed(0)}k</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-white/70">
                    <span>{serviceInfo.icon} {serviceInfo.name}</span>
                    <span>•</span>
                    <span className={`px-1.5 py-0.5 rounded text-xs ${
                      opp.complexity === 'low' ? 'bg-green-500/20 text-green-400' :
                      opp.complexity === 'medium' ? 'bg-yellow-500/20 text-yellow-400' :
                      'bg-red-500/20 text-red-400'
                    }`}>
                      {opp.complexity}
                    </span>
                    {opp.deadline === 'urgent' && (
                      <span className="px-1.5 py-0.5 rounded text-xs bg-orange-500/20 text-orange-400">
                        ⚡ urgent
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Teams Overview */}
      <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 mb-6">
        <h2 className="text-xl font-bold mb-4">Agency Teams</h2>
        <div className="grid grid-cols-1 gap-4">
          {teams.map((team) => {
            const latestResult = team.quarterlyResults[team.quarterlyResults.length - 1];
            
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
                      {team.submittedThisQuarter && <span className="text-green-400">✓ Submitted</span>}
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

                  <div className="grid grid-cols-5 gap-4 text-right">
                    <div>
                      <div className="text-xs text-white/70">Cash</div>
                      <div className={`font-bold ${team.cash < 0 ? 'text-red-400' : 'text-green-400'}`}>
                        ${(team.cash / 1000).toFixed(0)}k
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-white/70">Reputation</div>
                      <div className={`font-bold ${
                        team.reputation >= 70 ? 'text-green-400' :
                        team.reputation >= 40 ? 'text-yellow-400' : 'text-red-400'
                      }`}>
                        {team.reputation}/100
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-white/70">Staff</div>
                      <div className="font-bold text-blue-400">{team.staff}</div>
                    </div>
                    <div>
                      <div className="text-xs text-white/70">Burnout</div>
                      <div className={`font-bold ${
                        team.burnout <= 30 ? 'text-green-400' :
                        team.burnout <= 60 ? 'text-yellow-400' : 'text-red-400'
                      }`}>
                        {team.burnout}%
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-white/70">Clients</div>
                      <div className="font-bold text-cyan-400">{team.clients.length}</div>
                    </div>
                  </div>
                </div>

                {/* Team Details */}
                <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-4 gap-4 text-sm">
                  <div>
                    <span className="text-white/50">Cumulative Profit:</span>{' '}
                    <span className={`font-semibold ${team.cumulativeProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                      ${(team.cumulativeProfit / 1000).toFixed(0)}k
                    </span>
                  </div>
                  <div>
                    <span className="text-white/50">Tech Level:</span>{' '}
                    <span className="font-semibold text-purple-400">{team.techLevel.toFixed(1)}</span>
                  </div>
                  <div>
                    <span className="text-white/50">Training:</span>{' '}
                    <span className="font-semibold text-blue-400">{team.trainingLevel.toFixed(1)}</span>
                  </div>
                  <div>
                    <span className="text-white/50">Market Presence:</span>{' '}
                    <span className="font-semibold text-orange-400">{Math.round(team.marketPresence)}</span>
                  </div>
                </div>

                {/* Pitches this quarter */}
                {team.currentInputs.pitches.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-white/10">
                    <div className="text-xs text-white/50 mb-2">Pitching for:</div>
                    <div className="flex flex-wrap gap-2">
                      {team.currentInputs.pitches.map((pitch, idx) => (
                        <span 
                          key={idx}
                          className="px-2 py-1 bg-blue-500/20 text-blue-400 rounded text-xs"
                        >
                          {pitch.clientName} (${(pitch.budget / 1000).toFixed(0)}k @ {pitch.discount}% off)
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {teams.length === 0 && (
          <div className="text-center text-white/50 py-8">
            <span className="text-4xl mb-4 block">🏢</span>
            No agencies have joined yet.
            <br />
            Share the Game ID: <span className="font-mono font-bold text-blue-400">{gameId}</span>
          </div>
        )}
      </div>

      {/* Active Events */}
      {activeEvents.filter((e: GameEvent) => e.active).length > 0 && (
        <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 mb-6">
          <h2 className="text-xl font-bold mb-4">🎲 Active Market Events</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {activeEvents
              .filter((e: GameEvent) => e.active)
              .map((event: GameEvent, idx: number) => {
                const eventInfo = EVENT_INFO[event.type];
                const isPositive = ['viralTrend', 'aiTools', 'industryAward', 'referralSurge'].includes(event.type);
                
                return (
                  <div 
                    key={`${event.type}-${idx}`} 
                    className={`rounded-lg p-4 border ${
                      isPositive 
                        ? 'bg-green-500/10 border-green-500/50' 
                        : 'bg-orange-500/10 border-orange-500/50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-2xl">{eventInfo?.icon || '📰'}</span>
                      <div>
                        <div className="font-semibold">{eventInfo?.name || event.type}</div>
                        <div className="text-sm text-white/70">{eventInfo?.description}</div>
                        <div className="text-xs text-white/50 mt-1">
                          Started Q{event.quarter} • Duration: {event.duration} quarter(s)
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Leaderboard */}
      {teams.length > 1 && (
        <div className="bg-white/10 backdrop-blur-md rounded-lg p-6 mb-6">
          <h2 className="text-xl font-bold mb-4">🏆 Current Standings</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/20">
                  <th className="text-left py-2 px-3">#</th>
                  <th className="text-left py-2 px-3">Agency</th>
                  <th className="text-right py-2 px-3">Profit</th>
                  <th className="text-right py-2 px-3">Rep</th>
                  <th className="text-right py-2 px-3">Clients</th>
                  <th className="text-right py-2 px-3">Cash</th>
                  <th className="text-right py-2 px-3">Burnout</th>
                </tr>
              </thead>
              <tbody>
                {[...teams]
                  .sort((a, b) => b.cumulativeProfit - a.cumulativeProfit)
                  .map((team, idx) => (
                    <tr 
                      key={team.teamId} 
                      className={`border-b border-white/10 ${idx === 0 ? 'bg-yellow-500/10' : ''}`}
                    >
                      <td className="py-2 px-3 font-bold">
                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                      </td>
                      <td className="py-2 px-3 font-medium">{team.companyName}</td>
                      <td className={`py-2 px-3 text-right ${team.cumulativeProfit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                        ${(team.cumulativeProfit / 1000).toFixed(0)}k
                      </td>
                      <td className="py-2 px-3 text-right">{team.reputation}</td>
                      <td className="py-2 px-3 text-right">{team.clients.length}</td>
                      <td className="py-2 px-3 text-right">${(team.cash / 1000).toFixed(0)}k</td>
                      <td className={`py-2 px-3 text-right ${team.burnout <= 30 ? 'text-green-400' : team.burnout <= 60 ? 'text-yellow-400' : 'text-red-400'}`}>
                        {team.burnout}%
                      </td>
                    </tr>
                  ))
                }
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Game Ended */}
      {gameState.gameEnded && (
        <div className="bg-gradient-to-r from-yellow-500/20 to-orange-500/20 border-2 border-yellow-500 rounded-lg p-6">
          <h2 className="text-2xl font-bold mb-2">🏆 Game Complete!</h2>
          <p className="text-white/80">
            Winner: <span className="font-bold text-yellow-400">
              {teams.find(t => t.teamId === gameState.winner)?.companyName || 'TBD'}
            </span>
          </p>
          <div className="mt-4 text-sm text-white/60">
            Final scores are calculated based on: Profit (25%), Reputation (25%), Clients (20%), Cash (15%), Team Wellbeing (15%)
          </div>
        </div>
      )}
    </div>
  );
}