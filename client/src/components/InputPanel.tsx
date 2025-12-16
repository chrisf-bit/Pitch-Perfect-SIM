// client/src/components/InputPanel.tsx

import { TeamState, ClientOpportunity, PitchInput } from '../types';
import { useState } from 'react';

interface InputPanelProps {
  teamState: TeamState;
  opportunities: ClientOpportunity[];
  onUpdateTeam: (team: TeamState) => void;
  onSubmit: () => void;
  disabled: boolean;
}

export default function InputPanel({ 
  teamState, 
  opportunities, 
  onUpdateTeam, 
  onSubmit, 
  disabled 
}: InputPanelProps) {
  const [selectedPitches, setSelectedPitches] = useState<PitchInput[]>([]);
  
  const updateInput = (field: string, value: any) => {
    onUpdateTeam({
      ...teamState,
      currentInputs: {
        ...teamState.currentInputs,
        [field]: value,
      },
    });
  };
  
  const togglePitch = (opp: ClientOpportunity) => {
    const existing = selectedPitches.find(p => p.opportunityId === opp.id);
    if (existing) {
      const newPitches = selectedPitches.filter(p => p.opportunityId !== opp.id);
      setSelectedPitches(newPitches);
      updateInput('pitches', newPitches);
    } else {
      const newPitch: PitchInput = {
        opportunityId: opp.id,
        clientName: opp.clientName,
        clientType: opp.clientType,
        serviceLine: opp.serviceLine,
        budget: opp.budget,
        discount: 0,
        complexity: opp.complexity,
        deadline: opp.deadline,
      };
      const newPitches = [...selectedPitches, newPitch];
      setSelectedPitches(newPitches);
      updateInput('pitches', newPitches);
    }
  };
  
  const updatePitchDiscount = (oppId: string, discount: number) => {
    const newPitches = selectedPitches.map(p => 
      p.opportunityId === oppId ? { ...p, discount } : p
    );
    setSelectedPitches(newPitches);
    updateInput('pitches', newPitches);
  };
  
  return (
    <div className="bg-white/10 backdrop-blur-md rounded-lg p-4 space-y-4">
      <h2 className="text-lg font-bold text-center">Agency Decisions</h2>
      
      {/* Section 1: Client Acquisition */}
      <div className="border-t border-white/20 pt-3">
        <h3 className="text-sm font-semibold mb-2">🎯 Client Acquisition</h3>
        <p className="text-xs text-white/60 mb-2">Select opportunities to pitch for:</p>
        
        <div className="space-y-2 max-h-48 overflow-y-auto">
          {opportunities.map(opp => {
            const selected = selectedPitches.find(p => p.opportunityId === opp.id);
            return (
              <div 
                key={opp.id}
                onClick={() => !disabled && togglePitch(opp)}
                className={`p-2 rounded border cursor-pointer transition-all ${
                  selected 
                    ? 'border-blue-500 bg-blue-500/20' 
                    : 'border-white/20 hover:border-white/40'
                }`}
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <span>{opp.clientIcon}</span>
                    <span className="text-sm">{opp.clientName}</span>
                    <span>{opp.serviceIcon}</span>
                  </div>
                  <span className="text-green-400 font-mono text-sm">
                    ${opp.budget.toLocaleString()}
                  </span>
                </div>
                
                {selected && (
                  <div className="mt-2 pt-2 border-t border-white/10" onClick={e => e.stopPropagation()}>
                    <label className="text-xs text-white/60">Discount: {selected.discount}%</label>
                    <input
                      type="range"
                      min="0"
                      max="30"
                      value={selected.discount}
                      onChange={(e) => updatePitchDiscount(opp.id, parseInt(e.target.value))}
                      className="w-full"
                      disabled={disabled}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      
      {/* Section 2: Campaign Delivery */}
      <div className="border-t border-white/20 pt-3">
        <h3 className="text-sm font-semibold mb-2">📦 Campaign Delivery</h3>
        
        <div className="mb-3">
          <label className="text-xs text-white/60">Quality Level</label>
          <div className="grid grid-cols-3 gap-2 mt-1">
            {['economy', 'standard', 'premium'].map(level => (
              <button
                key={level}
                onClick={() => updateInput('qualityLevel', level)}
                disabled={disabled}
                className={`py-1 px-2 rounded text-xs ${
                  teamState.currentInputs.qualityLevel === level
                    ? 'bg-blue-500 text-white'
                    : 'bg-white/10 text-white/70'
                }`}
              >
                {level.charAt(0).toUpperCase() + level.slice(1)}
              </button>
            ))}
          </div>
        </div>
        
        <div>
          <label className="text-xs text-white/60">
            Freelancer Budget: ${teamState.currentInputs.freelancerBudget.toLocaleString()}
          </label>
          <input
            type="range"
            min="0"
            max="100000"
            step="5000"
            value={teamState.currentInputs.freelancerBudget}
            onChange={(e) => updateInput('freelancerBudget', parseInt(e.target.value))}
            disabled={disabled}
            className="w-full"
          />
        </div>
      </div>
      
      {/* Section 3: Talent & Resourcing */}
      <div className="border-t border-white/20 pt-3">
        <h3 className="text-sm font-semibold mb-2">👥 Talent & Resourcing</h3>
        
        <div className="mb-3">
          <label className="text-xs text-white/60">Hiring Decision</label>
          <div className="grid grid-cols-3 gap-2 mt-1">
            {[
              { value: 'none', label: 'Hold' },
              { value: 'hire', label: 'Hire' },
              { value: 'layoff', label: 'Layoff' }
            ].map(opt => (
              <button
                key={opt.value}
                onClick={() => updateInput('hiringDecision', opt.value)}
                disabled={disabled}
                className={`py-1 px-2 rounded text-xs ${
                  teamState.currentInputs.hiringDecision === opt.value
                    ? opt.value === 'layoff' ? 'bg-red-500 text-white' : 'bg-blue-500 text-white'
                    : 'bg-white/10 text-white/70'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        
        <div>
          <label className="text-xs text-white/60">
            Wellbeing Investment: ${teamState.currentInputs.wellbeingInvestment.toLocaleString()}
          </label>
          <input
            type="range"
            min="0"
            max="50000"
            step="5000"
            value={teamState.currentInputs.wellbeingInvestment}
            onChange={(e) => updateInput('wellbeingInvestment', parseInt(e.target.value))}
            disabled={disabled}
            className="w-full"
          />
        </div>
      </div>
      
      {/* Section 4: Investments */}
      <div className="border-t border-white/20 pt-3">
        <h3 className="text-sm font-semibold mb-2">💡 Investments</h3>
        
        {[
          { field: 'toolsInvestment', label: 'Tools & Technology', max: 50000 },
          { field: 'trainingInvestment', label: 'Training & Development', max: 40000 },
          { field: 'marketingSpend', label: 'Sales & Marketing', max: 60000 },
        ].map(inv => (
          <div key={inv.field} className="mb-2">
            <label className="text-xs text-white/60">
              {inv.label}: ${(teamState.currentInputs as any)[inv.field].toLocaleString()}
            </label>
            <input
              type="range"
              min="0"
              max={inv.max}
              step="5000"
              value={(teamState.currentInputs as any)[inv.field]}
              onChange={(e) => updateInput(inv.field, parseInt(e.target.value))}
              disabled={disabled}
              className="w-full"
            />
          </div>
        ))}
        
        <label className="flex items-center gap-2 mt-2">
          <input
            type="checkbox"
            checked={teamState.currentInputs.processImprovement}
            onChange={(e) => updateInput('processImprovement', e.target.checked)}
            disabled={disabled}
          />
          <span className="text-sm">Process Improvement Initiative</span>
        </label>
      </div>
      
      {/* Submit Button */}
      <button
        onClick={onSubmit}
        disabled={disabled}
        className="w-full bg-gradient-to-r from-green-500 to-blue-500 text-white py-2 rounded-lg font-semibold hover:from-green-600 hover:to-blue-600 transition-all disabled:opacity-50"
      >
        {disabled ? '✓ Submitted' : 'Submit Decisions'}
      </button>
    </div>
  );
}