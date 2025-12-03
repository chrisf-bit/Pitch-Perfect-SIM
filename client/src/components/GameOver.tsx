import { TeamState } from '../types';

interface GameOverProps {
  teamState: TeamState;
  onDismiss: () => void;  // ← ADD THIS
}

export default function GameOver({ teamState, onDismiss }: GameOverProps) {
  const finalCash = teamState.balanceSheets[teamState.balanceSheets.length - 1]?.cash || 0;
  
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-gradient-to-br from-red-900 to-gray-900 p-8 rounded-2xl shadow-2xl max-w-2xl text-center border-4 border-red-500 relative">
        
        {/* Close button */}
        <button
          onClick={onDismiss}
          className="absolute top-4 right-4 text-white/50 hover:text-white text-2xl"
        >
          ✕
        </button>
        
        <div className="text-8xl mb-4">💀</div>
        <h1 className="text-6xl font-bold text-red-500 mb-4">BANKRUPT</h1>
        <h2 className="text-3xl font-bold text-white mb-6">Game Over</h2>
        
        <div className="bg-black/30 rounded-lg p-6 mb-6">
          <p className="text-xl text-white mb-4">
            <span className="font-bold">{teamState.companyName}</span> ran out of cash in Quarter {teamState.bankruptQuarter}
          </p>
          <p className="text-lg text-red-300">
            Final Cash Position: <span className="font-bold">${(finalCash / 1000000).toFixed(1)}M</span>
          </p>
        </div>
        
        <div className="text-white/70 space-y-2 text-sm mb-6">
          <p>✅ You can still review your financial history</p>
          <p>❌ You cannot submit new inputs</p>
          <p>📊 The game continues for other teams</p>
        </div>
        
        {/* Big dismiss button */}
        <button
          onClick={onDismiss}
          className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-bold py-3 px-8 rounded-lg transition-all"
        >
          View Financial History →
        </button>
        
        <div className="mt-4 text-white/50 text-xs">
          Better luck next time! 🎯
        </div>
      </div>
    </div>
  );
}
