// client/src/components/GameBoard.tsx
// Main game interface for agency teams in Pitch Perfect

import React, { useState } from 'react';
import { Socket } from 'socket.io-client';
import { 
  TeamState, 
  Notification, 
  ServerToClientEvents, 
  ClientToServerEvents,
  ClientOpportunity,
  GameEvent,
  EVENT_INFO,
} from '../types';
import InputPanel from './InputPanel';
import Dashboard from './Dashboard';
import NotificationsTab from './Tabs/Notifications';
import ConnectionIndicator from './ConnectionIndicator';
import AgencyMetricsTab from './Tabs/AgencyMetrics';
import QuarterlyResultsTab from './Tabs/QuarterlyResults';
import ClientPipelineTab from './Tabs/ClientPipeline';
import GameOver from './GameOver';

interface GameBoardProps {
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
  gameId: string;
  teamState: TeamState;
  notifications: Notification[];
  opportunities: ClientOpportunity[];
  activeEvents: GameEvent[];
  onUpdateTeam: (team: TeamState) => void;
}

type TabType = 'notifications' | 'results' | 'metrics' | 'clients';

export default function GameBoard({
  socket,
  gameId,
  teamState,
  notifications,
  opportunities,
  activeEvents,
  onUpdateTeam,
}: GameBoardProps) {
  const [activeTab, setActiveTab] = useState<TabType>('notifications');
  const [selectedQuarter, setSelectedQuarter] = useState(teamState.quarter);
  const [bankruptPopupDismissed, setBankruptPopupDismissed] = useState(false);

  // Auto-update to latest quarter when new results arrive
  React.useEffect(() => {
    setSelectedQuarter(teamState.quarter);
  }, [teamState.quarter]);

  const handleSubmitInputs = () => {
    if (!socket) return;
    
    socket.emit('submitInputs', gameId, teamState.teamId, teamState.currentInputs);
    alert('Decisions submitted! Waiting for other agencies...');
  };

  const latestResult = teamState.quarterlyResults[teamState.quarterlyResults.length - 1];
  const latestMetrics = teamState.agencyMetrics[teamState.agencyMetrics.length - 1];

  // Get burnout status
  const getBurnoutStatus = (burnout: number) => {
    if (burnout <= 30) return { label: 'Healthy', color: 'text-green-400', bg: 'bg-green-500/20' };
    if (burnout <= 60) return { label: 'Strained', color: 'text-yellow-400', bg: 'bg-yellow-500/20' };
    return { label: 'Critical', color: 'text-red-400', bg: 'bg-red-500/20' };
  };

  const burnoutStatus = getBurnoutStatus(teamState.burnout);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 text-white p-4">
      {/* Bankruptcy Popup - only show if not dismissed */}
      {teamState.isBankrupt && !bankruptPopupDismissed && (
        <GameOver 
          teamState={teamState} 
          onDismiss={() => setBankruptPopupDismissed(true)}
        />
      )}

      {/* Show bankruptcy banner if dismissed */}
      {teamState.isBankrupt && bankruptPopupDismissed && (
        <div className="bg-red-900/50 border-2 border-red-500 rounded-lg p-3 mb-4 text-center">
          <span className="text-xl">💀</span>
          <span className="font-bold ml-2">BANKRUPT</span>
          <span className="ml-2 text-sm text-white/70">- Review Only Mode</span>
        </div>
      )}

      {/* Active Events Banner */}
      {activeEvents.filter(e => e.active).length > 0 && (
        <div className="bg-orange-500/20 border border-orange-500/50 rounded-lg p-3 mb-4">
          <div className="flex items-center gap-4 overflow-x-auto">
            <span className="text-sm font-semibold text-orange-400 flex-shrink-0">
              📢 Active Events:
            </span>
            {activeEvents.filter(e => e.active).map((event, idx) => {
              const info = EVENT_INFO[event.type];
              return (
                <div 
                  key={idx}
                  className="flex items-center gap-2 bg-white/10 rounded px-3 py-1 flex-shrink-0"
                >
                  <span>{info?.icon || '📰'}</span>
                  <span className="text-sm">{info?.name || event.type}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Header */}
      <header className="bg-white/10 backdrop-blur-md rounded-lg p-3 mb-4">
        <div className="flex items-center justify-between gap-4">
          {/* Left: Agency Name */}
          <div className="flex-shrink-0">
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold">{teamState.companyName}</h1>
              {/* Connection Indicator */}
              <ConnectionIndicator socket={socket} />
            </div>
            <p className="text-xs text-white/70">🎯 Pitch Perfect</p>
          </div>
          
          {/* Center: Quick Stats */}
          <div className="flex gap-2 flex-1 justify-center flex-wrap">
            <div className="bg-white/5 rounded px-3 py-1.5 min-w-[80px]">
              <div className="text-xs text-white/70">Cash</div>
              <div className={`text-sm font-bold ${teamState.cash >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                ${(teamState.cash / 1000).toFixed(0)}k
              </div>
            </div>
            <div className="bg-white/5 rounded px-3 py-1.5 min-w-[80px]">
              <div className="text-xs text-white/70">Reputation</div>
              <div className={`text-sm font-bold ${
                teamState.reputation >= 70 ? 'text-green-400' :
                teamState.reputation >= 40 ? 'text-yellow-400' : 'text-red-400'
              }`}>
                {teamState.reputation}/100
              </div>
            </div>
            <div className="bg-white/5 rounded px-3 py-1.5 min-w-[80px]">
              <div className="text-xs text-white/70">Staff</div>
              <div className="text-sm font-bold text-blue-400">
                {teamState.staff}
              </div>
            </div>
            <div className={`rounded px-3 py-1.5 min-w-[80px] ${burnoutStatus.bg}`}>
              <div className="text-xs text-white/70">Burnout</div>
              <div className={`text-sm font-bold ${burnoutStatus.color}`}>
                {teamState.burnout}%
              </div>
            </div>
            <div className="bg-white/5 rounded px-3 py-1.5 min-w-[80px]">
              <div className="text-xs text-white/70">Clients</div>
              <div className="text-sm font-bold text-cyan-400">
                {teamState.clients.length}
              </div>
            </div>
          </div>
          
          {/* Right: Quarter & Status */}
          <div className="text-right flex-shrink-0">
            <div className="text-2xl font-bold">Q{teamState.quarter}</div>
            <div className={`text-xs ${teamState.submittedThisQuarter ? 'text-green-400' : 'text-yellow-400'}`}>
              {teamState.submittedThisQuarter ? '✓ Submitted' : '⏳ Decisions Required'}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Grid */}
      <div className="grid grid-cols-12 gap-4">
        {/* Left Panel - Inputs */}
        <div className="col-span-12 lg:col-span-3 order-2 lg:order-1">
          <InputPanel
            teamState={teamState}
            opportunities={opportunities}
            onUpdateTeam={onUpdateTeam}
            onSubmit={handleSubmitInputs}
            disabled={teamState.submittedThisQuarter || teamState.isBankrupt}
          />
        </div>

        {/* Center Panel - Tabs */}
        <div className="col-span-12 lg:col-span-6 order-3 lg:order-2">
          <div className="bg-white/10 backdrop-blur-md rounded-lg overflow-hidden">
            {/* Tab Headers */}
            <div className="flex border-b border-white/20 overflow-x-auto">
              {[
                { id: 'notifications' as TabType, label: 'Updates', icon: '🔔' },
                { id: 'results' as TabType, label: 'Results', icon: '💰' },
                { id: 'metrics' as TabType, label: 'Metrics', icon: '📊' },
                { id: 'clients' as TabType, label: 'Clients', icon: '🏢' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-white/20 border-b-2 border-white'
                      : 'hover:bg-white/5'
                  }`}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            {/* Quarter Selector (for historical views) */}
            {(activeTab === 'results' || activeTab === 'metrics') && teamState.quarterlyResults.length > 0 && (
              <div className="p-3 bg-white/5 flex items-center justify-between">
                <label className="text-sm font-medium">View Quarter:</label>
                <select
                  value={selectedQuarter}
                  onChange={(e) => setSelectedQuarter(Number(e.target.value))}
                  className="bg-white/10 border border-white/20 rounded px-3 py-1 text-sm"
                >
                  {teamState.quarterlyResults.map((_, idx) => (
                    <option key={idx + 1} value={idx + 1}>
                      Q{idx + 1}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Tab Content */}
            <div className="p-4 max-h-[600px] overflow-y-auto">
              {activeTab === 'notifications' && (
                <NotificationsTab 
                  notifications={notifications}
                  activeEvents={activeEvents}
                  currentQuarter={teamState.quarter}
                />
              )}
              {activeTab === 'results' && (
                <QuarterlyResultsTab teamState={teamState} />
              )}
              {activeTab === 'metrics' && (
                <AgencyMetricsTab teamState={teamState} />
              )}
              {activeTab === 'clients' && (
                <ClientPipelineTab teamState={teamState} />
              )}
            </div>
          </div>
        </div>

        {/* Right Panel - Dashboard */}
        <div className="col-span-12 lg:col-span-3 order-1 lg:order-3">
          <Dashboard teamState={teamState} />
        </div>
      </div>

      {/* Available Opportunities (Mobile-friendly) */}
      {opportunities.length > 0 && !teamState.submittedThisQuarter && (
        <div className="lg:hidden mt-4 bg-white/10 backdrop-blur-md rounded-lg p-4">
          <h3 className="font-semibold mb-2">🎯 Available Opportunities ({opportunities.length})</h3>
          <p className="text-sm text-white/70">
            Use the Decisions panel to pitch for clients.
          </p>
        </div>
      )}

      {/* Submission Status Footer */}
      <footer className="mt-4 text-center">
        {teamState.submittedThisQuarter ? (
          <div className="inline-flex items-center gap-2 bg-green-500/20 text-green-400 px-4 py-2 rounded-lg">
            <span>✓</span>
            <span>Decisions submitted for Q{teamState.quarter}</span>
            <span className="text-white/50">• Waiting for other agencies...</span>
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 bg-yellow-500/20 text-yellow-400 px-4 py-2 rounded-lg">
            <span className="animate-pulse">●</span>
            <span>Make your decisions and submit before the deadline</span>
          </div>
        )}
      </footer>
    </div>
  );
}