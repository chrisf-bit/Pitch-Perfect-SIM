// client/src/components/GameBoard.tsx
// Main game interface for team players

import React, { useState } from 'react';
import { Socket } from 'socket.io-client';
import { TeamState, Notification, ServerToClientEvents, ClientToServerEvents } from '../types';
import InputPanel from './InputPanel';
import Dashboard from './Dashboard';
import NotificationsTab from './Tabs/Notifications';
import ConnectionIndicator from './ConnectionIndicator';
import BalanceSheetTab from './Tabs/BalanceSheet';
import IncomeStatementTab from './Tabs/IncomeStatement';
import CashFlowTab from './Tabs/CashFlow';
import MarketInventoryTab from './Tabs/MarketInventory';  // ← Add this line
import GameOver from './GameOver';

interface GameBoardProps {
  socket: Socket<ServerToClientEvents, ClientToServerEvents> | null;
  gameId: string;
  teamState: TeamState;
  notifications: Notification[];
  onUpdateTeam: (team: TeamState) => void;
}

type TabType = 'notifications' | 'income' | 'balance' | 'cashflow' | 'market';

export default function GameBoard({
  socket,
  gameId,
  teamState,
  notifications,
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
    alert('Inputs submitted! Waiting for other teams...');
  };

  const latestIncome = teamState.incomeStatements[teamState.incomeStatements.length - 1];
  const latestBalance = teamState.balanceSheets[teamState.balanceSheets.length - 1];

  return (
    <div className="min-h-screen bg-gray-900 text-white p-4">
          {/* ← ADD THIS LINE HERE */}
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
{/* Header */}
<header className="bg-white/10 backdrop-blur-md rounded-lg p-3 mb-4">
  <div className="flex items-center justify-between gap-4">
    {/* Left: Team Name */}
    <div className="flex-shrink-0">
      <div className="flex items-center gap-2">
        <h1 className="text-xl font-bold">{teamState.companyName}</h1>
        {/* Connection Indicator */}
        <ConnectionIndicator socket={socket} />
      </div>
      <p className="text-xs text-white/70">Market Masters™</p>
    </div>
    
    {/* Center: Quick Stats */}
    <div className="flex gap-3 flex-1 justify-center">
      <div className="bg-white/5 rounded px-3 py-1.5 min-w-[90px]">
        <div className="text-xs text-white/70">Cash</div>
        <div className="text-sm font-bold">
          ${(latestBalance.cash / 1000000).toFixed(1)}M
        </div>
      </div>
      <div className="bg-white/5 rounded px-3 py-1.5 min-w-[90px]">
        <div className="text-xs text-white/70">Revenue</div>
        <div className="text-sm font-bold">
          ${(latestIncome.netRevenue / 1000000).toFixed(1)}M
        </div>
      </div>
      <div className="bg-white/5 rounded px-3 py-1.5 min-w-[90px]">
        <div className="text-xs text-white/70">Profit</div>
        <div className="text-sm font-bold">
          ${(latestIncome.netIncome / 1000000).toFixed(1)}M
        </div>
      </div>
      <div className="bg-white/5 rounded px-3 py-1.5 min-w-[90px]">
        <div className="text-xs text-white/70">Units Sold</div>
        <div className="text-sm font-bold">
          {latestIncome.unitsSold.total.toLocaleString()}
        </div>
      </div>
    </div>
    
    {/* Right: Quarter & Status */}
    <div className="text-right flex-shrink-0">
      <div className="text-2xl font-bold">Q{teamState.quarter}</div>
      <div className="text-xs text-white/70">
        {teamState.submittedThisQuarter ? '✓ Submitted' : 'Input Required'}
      </div>
    </div>
  </div>
</header>

      {/* Main Content Grid */}
      <div className="grid grid-cols-12 gap-4">
        {/* Left Panel - Inputs */}
        <div className="col-span-3">
          <InputPanel
            teamState={teamState}
            onUpdateTeam={onUpdateTeam}
            onSubmit={handleSubmitInputs}
            disabled={teamState.submittedThisQuarter}
          />
        </div>

        {/* Center Panel - Tabs */}
        <div className="col-span-6">
          <div className="bg-white/10 backdrop-blur-md rounded-lg overflow-hidden">
            {/* Tab Headers */}
            <div className="flex border-b border-white/20">
              {[
                { id: 'notifications' as TabType, label: 'Notifications', icon: '🔔' },
                { id: 'income' as TabType, label: 'Income Statement', icon: '💰' },
                { id: 'balance' as TabType, label: 'Balance Sheet', icon: '📊' },
                { id: 'cashflow' as TabType, label: 'Cash Flow', icon: '💵' },
                { id: 'market' as TabType, label: 'Market & Inventory', icon: '📦' }, 
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                    activeTab === tab.id
                      ? 'bg-white/20 border-b-2 border-white'
                      : 'hover:bg-white/5'
                  }`}
                >
                  {tab.icon} {tab.label}
                </button>
              ))}
            </div>

            {/* Quarter Selector */}
            <div className="p-4 bg-white/5 flex items-center justify-between">
              <label className="text-sm font-medium">View Quarter:</label>
              <select
                value={selectedQuarter}
                onChange={(e) => setSelectedQuarter(Number(e.target.value))}
                className="bg-white/10 border border-white/20 rounded px-3 py-1 text-sm"
              >
                {teamState.incomeStatements.map((_, idx) => (
                  <option key={idx + 1} value={idx + 1}>
                    Q{idx + 1}
                  </option>
                ))}
              </select>
            </div>

            {/* Tab Content */}
            <div className="p-4">
              {activeTab === 'notifications' && (
                <NotificationsTab notifications={notifications} />
              )}
              {activeTab === 'income' && (
                <IncomeStatementTab
                  statement={teamState.incomeStatements[selectedQuarter - 1]}
                />
              )}
              {activeTab === 'balance' && (
                <BalanceSheetTab
                  statement={teamState.balanceSheets[selectedQuarter - 1]}
                />
              )}
              {activeTab === 'cashflow' && (
                <CashFlowTab
                  statement={teamState.cashFlows[selectedQuarter - 1]}
                />
              )}
              {activeTab === 'market' && (
                <MarketInventoryTab teamState={teamState} />
              )}
            </div>
          </div>
        </div>

        {/* Right Panel - Dashboard */}
        <div className="col-span-3">
          <Dashboard teamState={teamState} />
        </div>
      </div>
    </div>
  );
}