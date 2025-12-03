// client/src/components/InputPanel.tsx

import { TeamState, BikeType } from '../types';

interface InputPanelProps {
  teamState: TeamState;
  onUpdateTeam: (team: TeamState) => void;
  onSubmit: () => void;
  disabled: boolean;
}

export default function InputPanel({ teamState, onUpdateTeam, onSubmit, disabled }: InputPanelProps) {
  const latestIncome = teamState.incomeStatements[teamState.incomeStatements.length - 1];
  const latestBalance = teamState.balanceSheets[teamState.balanceSheets.length - 1];
  const prevInputs = teamState.previousInputs[teamState.previousInputs.length - 1];
  
  const cumulativeInnovation = teamState.previousInputs.reduce((sum, input) => sum + input.innovationInvestment, 0);
  const initialSGA = 8343704;
  const maxITCumulative = initialSGA * 0.20 / 1000000;
  const cumulativeIT = teamState.previousInputs.reduce((sum, input) => sum + input.itInvestment, 0);
  
  const maxCapacity = teamState.hasFactory2 ? 100000 : 50000;
  const totalProduction = teamState.currentInputs.bikes.reduce((sum, bike) => sum + bike.requestedProduction, 0);
  const maxDebt = (latestIncome.netRevenue * 0.50) / 1000000;

  const updateInput = (field: string, value: any) => {
    onUpdateTeam({
      ...teamState,
      currentInputs: {
        ...teamState.currentInputs,
        [field]: value,
      },
    });
  };

  const updateBike = (index: number, field: string, value: any) => {
    const newBikes = [...teamState.currentInputs.bikes];
    newBikes[index] = { ...newBikes[index], [field]: value };
    updateInput('bikes', newBikes);
  };

  const getPriceLimits = (bikeType: BikeType) => {
    const prevBike = prevInputs?.bikes.find(b => b.type === bikeType);
    const initialPrices = {
      mountain: 950,
      eAssist: 1300,
      carbon: 7800,
      electric: 4500,
    };
    const basePrice = prevBike?.listPrice || initialPrices[bikeType] || 0;
    return {
      min: Math.floor(basePrice * 0.90),
      max: Math.ceil(basePrice * 1.10),
    };
  };

  const validateInputs = (): string | null => {
    for (let i = 0; i < teamState.currentInputs.bikes.length; i++) {
      const bike = teamState.currentInputs.bikes[i];
      const limits = getPriceLimits(bike.type as BikeType);
      if (bike.listPrice < limits.min || bike.listPrice > limits.max) {
        return `${bike.type} bike price must be between $${limits.min} and $${limits.max}`;
      }
    }

    if (totalProduction > maxCapacity) {
      return `Total production (${totalProduction.toLocaleString()}) exceeds capacity (${maxCapacity.toLocaleString()})`;
    }
    
    if (teamState.currentInputs.marketingExpensePercent > 5) {
      return 'Marketing cannot exceed 5% of revenue';
    }
    
    if (teamState.currentInputs.debtRequested > maxDebt) {
      return `New debt cannot exceed $${maxDebt.toFixed(1)}M`;
    }
    
    return null;
  };

  const getAdditionalSalesCapacity = (additionalHeads: number): number => {
    const capacityTable = [
      100, 96, 92, 88, 84, 80, 76, 72, 68, 64,
      60, 56, 52, 48, 44, 40, 36, 32, 28, 24,
      20, 16, 12, 8, 4, 0
    ];
    let total = 0;
    for (let i = 0; i < Math.min(additionalHeads, 26); i++) {
      total += capacityTable[i];
    }
    return total;
  };

  const handleSubmitInputs = () => {
    const error = validateInputs();
    if (error) {
      alert(`❌ Cannot submit: ${error}`);
      return;
    }
    onSubmit();
  };

  return (
    <div className="bg-white/10 backdrop-blur-md rounded-lg p-3 space-y-1.5">
      <h2 className="text-lg font-bold mb-2 text-center">Inputs</h2>

      <div className="grid grid-cols-12 gap-2 mb-1 pb-1 border-b border-white/20">
        <div className="col-span-5 text-xs font-semibold text-white/70">Variable</div>
        <div className="col-span-3 text-xs font-semibold text-white/70 text-center">Prev QTR</div>
        <div className="col-span-4 text-xs font-semibold text-white/70 text-center">Next QTR</div>
      </div>

      <div className="grid grid-cols-12 gap-2 items-center">
        <div className="col-span-5 text-xs">
          <div className="font-medium text-white/90">Marketing % Rev</div>
          <div className="text-white/50">Max 5%</div>
        </div>
        <div className="col-span-3">
          <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
            {(prevInputs?.marketingExpensePercent ?? teamState.currentInputs.marketingExpensePercent).toFixed(1)}
          </div>
        </div>
        <div className="col-span-4">
          <input
            type="number"
            min="0"
            max="5"
            step="0.1"
            value={teamState.currentInputs.marketingExpensePercent}
            onChange={(e) => {
              const val = Math.min(5, Math.max(0, parseFloat(e.target.value) || 0));
              updateInput('marketingExpensePercent', val);
            }}
            disabled={disabled}
            className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-white text-sm text-center"
          />
        </div>
      </div>

      {teamState.currentInputs.bikes.map((bike, idx) => {
        const priceLimits = getPriceLimits(bike.type as BikeType);
        const bikeName = bike.type === 'eAssist' ? 'E-Assist' : 
                        bike.type === 'electric' ? 'Electric' :
                        bike.type.charAt(0).toUpperCase() + bike.type.slice(1);
        const prevBike = prevInputs?.bikes.find(b => b.type === bike.type) || bike;
        
        return (
          <div key={bike.type} className="border-t border-white/20 pt-2 mt-2">
            <h3 className="text-sm font-semibold mb-1.5">{bikeName} Bike</h3>
            
            <div className="grid grid-cols-12 gap-2 items-center mb-1">
              <div className="col-span-5 text-xs">
                <div className="font-medium text-white/90">List Price $</div>
                <div className={bike.listPrice < priceLimits.min || bike.listPrice > priceLimits.max ? 'text-red-400' : 'text-white/50'}>
                  ${priceLimits.min}-${priceLimits.max}
                  {(bike.listPrice < priceLimits.min || bike.listPrice > priceLimits.max) && ' ⚠️'}
                </div>
              </div>
              <div className="col-span-3">
                <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
                  {prevBike.listPrice}
                </div>
              </div>
              <div className="col-span-4">
                <input
                  type="number"
                  value={bike.listPrice}
                  onChange={(e) => updateBike(idx, 'listPrice', parseFloat(e.target.value) || 0)}
                  disabled={disabled}
                  className={`w-full px-2 py-1 bg-white/10 border rounded text-sm text-center ${
                    bike.listPrice < priceLimits.min || bike.listPrice > priceLimits.max
                      ? 'border-red-500 text-white'
                      : 'border-white/20 text-white'
                  }`}
                />
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 items-center mb-1">
              <div className="col-span-5 text-xs">
                <div className="font-medium text-white/90">Discount %</div>
                <div className="text-white/50">Max 20%</div>
              </div>
              <div className="col-span-3">
                <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
                  {Math.round(prevBike.discount * 1000) / 10}
                </div>
              </div>
              <div className="col-span-4">
                <input
                  type="number"
                  min="0"
                  max="20"
                  step="0.1"
                  value={Math.round(bike.discount * 1000) / 10}
                  onChange={(e) => {
                    const val = Math.min(20, Math.max(0, parseFloat(e.target.value) || 0));
                    updateBike(idx, 'discount', val / 100);
                  }}
                  disabled={disabled}
                  className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-sm text-white text-center"
                />
              </div>
            </div>

            <div className="grid grid-cols-12 gap-2 items-center">
              <div className="col-span-5 text-xs">
                <div className="font-medium text-white/90">Production Units</div>
                <div className="text-white/50">Max {maxCapacity.toLocaleString()}</div>
              </div>
              <div className="col-span-3">
                <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
                  {prevBike.requestedProduction.toLocaleString()}
                </div>
              </div>
              <div className="col-span-4">
                <input
                  type="number"
                  min="0"
                  value={bike.requestedProduction}
                  onChange={(e) => updateBike(idx, 'requestedProduction', parseInt(e.target.value) || 0)}
                  disabled={disabled}
                  className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-sm text-white text-center"
                />
              </div>
            </div>
          </div>
        );
      })}
      
      {totalProduction > maxCapacity && (
        <div className="bg-red-500/20 border border-red-500/50 rounded p-1.5 text-xs text-center">
          ⚠️ Total {totalProduction.toLocaleString()} exceeds capacity {maxCapacity.toLocaleString()}
        </div>
      )}

      <div className="border-t border-white/20 pt-2 mt-2">
        <h3 className="text-xs font-semibold mb-1.5 uppercase tracking-wide text-center">Production</h3>
        
        <div className="grid grid-cols-12 gap-2 items-center mb-1">
          <div className="col-span-5 text-xs">
            <div className="font-medium text-white/90">Efficiency $M</div>
            <div className="text-white/50">Improves efficiency</div>
          </div>
          <div className="col-span-3">
            <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
              {prevInputs?.productionEfficiencyInvestment.toFixed(1) || '0.0'}
            </div>
          </div>
          <div className="col-span-4">
            <input
              type="number"
              min="0"
              step="0.1"
              value={teamState.currentInputs.productionEfficiencyInvestment}
              onChange={(e) => updateInput('productionEfficiencyInvestment', parseFloat(e.target.value) || 0)}
              disabled={disabled}
              className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-sm text-white text-center"
            />
          </div>
        </div>
        
        <div className="grid grid-cols-12 gap-2 items-center mb-1">
          <div className="col-span-5 text-xs">
            <div className="font-medium text-white/90">Shifts</div>
            <div className="text-white/50">1(-50%), 2(std), 3(+33%)</div>
          </div>
          <div className="col-span-3">
            <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
              {prevInputs?.productionShifts || 2}
            </div>
          </div>
          <div className="col-span-4">
            <select
              value={teamState.currentInputs.productionShifts}
              onChange={(e) => updateInput('productionShifts', parseInt(e.target.value))}
              disabled={disabled}
              className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-sm text-white text-center [&>option]:text-gray-900 [&>option]:bg-white"
            >
              <option value={1}>1</option>
              <option value={2}>2</option>
              <option value={3}>3</option>
            </select>
          </div>
        </div>
        
        {/* New Factory - ALWAYS VISIBLE */}
        <div className="grid grid-cols-12 gap-2 items-center">
          <div className="col-span-5 text-xs">
            <div className="font-medium text-white/90">New Factory $M</div>
            <div className={`${
              (teamState.quarter === 3 || teamState.quarter === 4) && !teamState.hasFactory2 && teamState.level === 3
                ? 'text-green-400'
                : 'text-white/50'
            }`}>
              {teamState.hasFactory2 
                ? '✓ Factory 2 Active' 
                : (teamState.quarter === 3 || teamState.quarter === 4) && teamState.level === 3
                  ? '$50M = 2x capacity'
                  : 'Only Q3/Q4 (Level 3)'}
            </div>
          </div>
          <div className="col-span-3">
            <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
              {prevInputs?.newFactoryInvestment || 0}
            </div>
          </div>
          <div className="col-span-4">
            <input
              type="number"
              min="0"
              max="50"
              step="1"
              value={teamState.currentInputs.newFactoryInvestment}
              onChange={(e) => {
                const val = Math.min(50, Math.max(0, parseFloat(e.target.value) || 0));
                updateInput('newFactoryInvestment', val);
              }}
              disabled={
                disabled || 
                teamState.hasFactory2 || 
                (teamState.quarter !== 3 && teamState.quarter !== 4) ||
                teamState.level !== 3
              }
              className={`w-full px-2 py-1 border rounded text-sm text-center ${
                disabled || 
                teamState.hasFactory2 || 
                (teamState.quarter !== 3 && teamState.quarter !== 4) ||
                teamState.level !== 3
                  ? 'bg-white/5 border-white/10 text-white/30 cursor-not-allowed'
                  : 'bg-white/10 border-white/20 text-white'
              }`}
            />
          </div>
        </div>
      </div>

      <div className="border-t border-white/20 pt-2 mt-2">
        <h3 className="text-xs font-semibold mb-1.5 uppercase tracking-wide text-center">Investments</h3>
        
        <div className="grid grid-cols-12 gap-2 items-center mb-1">
          <div className="col-span-5 text-xs">
            <div className="font-medium text-white/90">Sales FTEs</div>
            <div className="text-white/50">Base 43, +{getAdditionalSalesCapacity(teamState.currentInputs.salesHeadcount - 43)} cap</div>
          </div>
          <div className="col-span-3">
            <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
              {prevInputs?.salesHeadcount || 43}
            </div>
          </div>
          <div className="col-span-4">
            <input
              type="number"
              min={prevInputs?.salesHeadcount || 43}
              value={teamState.currentInputs.salesHeadcount}
              onChange={(e) => {
                const val = Math.max(prevInputs?.salesHeadcount || 43, parseInt(e.target.value) || 43);
                updateInput('salesHeadcount', val);
              }}
              disabled={disabled}
              className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-sm text-white text-center"
            />
          </div>
        </div>
        
        <div className="grid grid-cols-12 gap-2 items-center mb-1">
          <div className="col-span-5 text-xs">
            <div className="font-medium text-white/90">Innovation $M</div>
            <div className="text-white/50">${cumulativeInnovation.toFixed(1)}M / $50M{cumulativeInnovation >= 20 && !teamState.hasElectricBike && ' ⚡'}</div>
          </div>
          <div className="col-span-3">
            <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
              {prevInputs?.innovationInvestment.toFixed(1) || '0.0'}
            </div>
          </div>
          <div className="col-span-4">
            <input
              type="number"
              min="0"
              step="0.1"
              value={teamState.currentInputs.innovationInvestment}
              onChange={(e) => {
                const val = parseFloat(e.target.value) || 0;
                const newTotal = cumulativeInnovation + val;
                if (newTotal <= 50) {
                  updateInput('innovationInvestment', val);
                }
              }}
              disabled={disabled}
              className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-sm text-white text-center"
            />
          </div>
        </div>
        
        <div className="grid grid-cols-12 gap-2 items-center">
          <div className="col-span-5 text-xs">
            <div className="font-medium text-white/90">IT $M</div>
            <div className="text-white/50">${cumulativeIT.toFixed(1)}M / ${maxITCumulative.toFixed(1)}M</div>
          </div>
          <div className="col-span-3">
            <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
              {prevInputs?.itInvestment.toFixed(1) || '0.0'}
            </div>
          </div>
          <div className="col-span-4">
            <input
              type="number"
              min="0"
              step="0.1"
              value={teamState.currentInputs.itInvestment}
              onChange={(e) => {
                const val = parseFloat(e.target.value) || 0;
                const newTotal = cumulativeIT + val;
                if (newTotal <= maxITCumulative) {
                  updateInput('itInvestment', val);
                }
              }}
              disabled={disabled}
              className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-sm text-white text-center"
            />
          </div>
        </div>
      </div>

      <div className="border-t border-white/20 pt-2 mt-2">
        <h3 className="text-xs font-semibold mb-1.5 uppercase tracking-wide text-center">Debt</h3>
        
        <div className="grid grid-cols-12 gap-2 items-center mb-1">
          <div className="col-span-5 text-xs">
            <div className="font-medium text-white/90">Borrow $M</div>
            <div className="text-white/50">Max ${maxDebt.toFixed(1)}M</div>
          </div>
          <div className="col-span-3">
            <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
              {prevInputs?.debtRequested.toFixed(1) || '0.0'}
            </div>
          </div>
          <div className="col-span-4">
            <input
              type="number"
              min="0"
              max={maxDebt}
              step="0.1"
              value={teamState.currentInputs.debtRequested}
              onChange={(e) => {
                const val = Math.min(maxDebt, Math.max(0, parseFloat(e.target.value) || 0));
                updateInput('debtRequested', val);
              }}
              disabled={disabled}
              className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-sm text-white text-center"
            />
          </div>
        </div>
        
        <div className="grid grid-cols-12 gap-2 items-center">
          <div className="col-span-5 text-xs">
            <div className="font-medium text-white/90">Pay Off $M</div>
            <div className="text-white/50">Q5:${(latestBalance.convertibleLoan / 1000000).toFixed(1)}M Q8:${(Math.max(0, latestBalance.shortTermDebt) / 1000000).toFixed(1)}M</div>
          </div>
          <div className="col-span-3">
            <div className="w-full px-2 py-1 bg-white/5 border border-white/10 rounded text-sm text-white text-center">
              {prevInputs?.debtPaidOff.toFixed(1) || '0.0'}
            </div>
          </div>
          <div className="col-span-4">
            <input
              type="number"
              min="0"
              step="0.1"
              value={teamState.currentInputs.debtPaidOff}
              onChange={(e) => updateInput('debtPaidOff', parseFloat(e.target.value) || 0)}
              disabled={disabled}
              className="w-full px-2 py-1 bg-white/10 border border-white/20 rounded text-sm text-white text-center"
            />
          </div>
        </div>
      </div>

      <button
        onClick={handleSubmitInputs}
        disabled={disabled}
        className="w-full bg-gradient-to-r from-green-500 to-blue-500 text-white py-2 rounded-lg font-semibold hover:from-green-600 hover:to-blue-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-2"
      >
        {disabled ? '✓ Submitted' : 'Submit Inputs'}
      </button>
    </div>
  );
}