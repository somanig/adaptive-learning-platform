import React, { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { VisualModelConfig } from '../types/domain';

interface Props {
  config: VisualModelConfig;
}

export const MathVisualStudio: React.FC<Props> = ({ config }) => {
  const [valA, setValA] = useState(config.defaultA);
  const [valB, setValB] = useState(config.defaultB);
  const [valC, setValC] = useState(config.defaultC ?? 4);

  const reset = () => {
    setValA(config.defaultA);
    setValB(config.defaultB);
    setValC(config.defaultC ?? 4);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-slate-100">
        <div>
          <h4 className="text-sm font-semibold text-slate-900">Interactive Visual Model</h4>
          <p className="text-xs text-slate-500 mt-0.5">{config.caption}</p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-6 bg-[#F8FAFB] flex flex-col justify-center min-h-[260px]">
          {config.type === 'number_bond' && (
            <NumberBondView whole={config.defaultC ?? 10} partA={Math.min(valA, config.defaultC ?? 10)} />
          )}
          {config.type === 'place_value' && (
            <PlaceValueView hundreds={valA} tens={valB} ones={valC} />
          )}
          {config.type === 'fraction_strips' && (
            <FractionStripsView numA={Math.min(valA, valB)} denA={valB} denB={valC} />
          )}
          {config.type === 'bar_model' && (
            <BarModelView usedUnits={Math.min(valA, valB - 1)} totalUnits={valB} unitValue={valC} unitLabel={config.unit ?? 'SGD'} />
          )}
          {config.type === 'area_grid' && (
            <AreaGridView length={valA} breadth={valB} unit={config.unit ?? 'cm'} />
          )}
          {config.type === 'ratio_scaler' && (
            <RatioScalerView baseA={valA} baseB={valB} scale={valC} />
          )}
          {config.type === 'percent_grid' && (
            <PercentGridView pct={valA} whole={valB} unit={config.unit ?? 'SGD'} />
          )}
          {config.type === 'angle_dial' && (
            <AngleDialView degrees={valA} />
          )}
          {config.type === 'algebra_balance' && (
            <AlgebraBalanceView mysteryY={valA} extra={valB} target={valC} />
          )}
        </div>

        <div className="lg:col-span-4 p-5 border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col justify-center gap-5 bg-white">
          {config.type === 'number_bond' && (
            <>
              <SliderControl
                label={config.labelA ?? 'Part A'}
                value={Math.min(valA, config.defaultC ?? 10)}
                min={0}
                max={config.defaultC ?? 10}
                unit={config.unit ?? 'items'}
                onChange={setValA}
              />
              <div className="text-xs text-slate-600 leading-relaxed pt-3 border-t border-slate-100">
                <span className="font-mono tabular-nums text-slate-900 font-medium">
                  {Math.min(valA, config.defaultC ?? 10)} + {(config.defaultC ?? 10) - Math.min(valA, config.defaultC ?? 10)} = {config.defaultC ?? 10}
                </span>
                <p className="mt-1">Moving counters changes the split, never the whole.</p>
              </div>
            </>
          )}

          {config.type === 'place_value' && (
            <>
              <SliderControl label="Hundreds" value={valA} min={0} max={9} unit="H" onChange={setValA} />
              <SliderControl label="Tens" value={valB} min={0} max={9} unit="T" onChange={setValB} />
              <SliderControl label="Ones" value={valC} min={0} max={9} unit="O" onChange={setValC} />
            </>
          )}

          {config.type === 'fraction_strips' && (
            <>
              <SliderControl label="Shaded parts (Strip A)" value={Math.min(valA, valB)} min={1} max={valB} unit="parts" onChange={setValA} />
              <SliderControl label="Equal parts (Strip A)" value={valB} min={2} max={8} unit="ths" onChange={(n) => { setValB(n); if (valA > n) setValA(n); }} />
              <SliderControl label="Equal parts (Strip B)" value={valC} min={2} max={12} unit="ths" onChange={setValC} />
            </>
          )}

          {config.type === 'bar_model' && (
            <>
              <SliderControl label="Total equal units" value={valB} min={3} max={8} unit="units" onChange={(n) => { setValB(n); if (valA >= n) setValA(n - 1); }} />
              <SliderControl label="Shaded / used units" value={Math.min(valA, valB - 1)} min={1} max={valB - 1} unit="units" onChange={setValA} />
              <SliderControl label="Value of 1 unit" value={valC} min={2} max={25} unit={config.unit ?? 'SGD'} onChange={setValC} />
            </>
          )}

          {config.type === 'area_grid' && (
            <>
              <SliderControl label="Length" value={valA} min={2} max={10} unit={config.unit ?? 'cm'} onChange={setValA} />
              <SliderControl label="Breadth" value={valB} min={2} max={7} unit={config.unit ?? 'cm'} onChange={setValB} />
              <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Area (inside)</span>
                  <span className="font-mono tabular-nums font-medium text-[#0F766E]">{valA * valB} {config.unit ?? 'cm'}²</span>
                </div>
                <div className="flex justify-between">
                  <span>Perimeter (border)</span>
                  <span className="font-mono tabular-nums font-medium text-slate-900">{2 * (valA + valB)} {config.unit ?? 'cm'}</span>
                </div>
              </div>
            </>
          )}

          {config.type === 'ratio_scaler' && (
            <>
              <SliderControl label="Base Group A" value={valA} min={1} max={6} unit="units" onChange={setValA} />
              <SliderControl label="Base Group B" value={valB} min={1} max={6} unit="units" onChange={setValB} />
              <SliderControl label="Scale multiplier" value={valC} min={1} max={6} unit="×" onChange={setValC} />
            </>
          )}

          {config.type === 'percent_grid' && (
            <>
              <SliderControl label={config.labelA ?? 'Percentage'} value={valA} min={5} max={95} step={5} unit="%" onChange={setValA} />
              <SliderControl label={config.labelB ?? 'Whole value'} value={valB} min={20} max={240} step={10} unit={config.unit ?? 'SGD'} onChange={setValB} />
            </>
          )}

          {config.type === 'angle_dial' && (
            <>
              <SliderControl label="Angle turn" value={valA} min={10} max={350} step={5} unit="°" onChange={setValA} />
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                <p className="font-medium text-slate-900">
                  {valA < 90 ? 'Acute angle' : valA === 90 ? 'Right angle' : valA < 180 ? 'Obtuse angle' : valA === 180 ? 'Straight angle' : 'Reflex angle'}
                </p>
                <p>Compare against 90° (quarter-turn) and 180° (half-turn).</p>
              </div>
            </>
          )}

          {config.type === 'algebra_balance' && (
            <>
              <SliderControl label="Test value for y" value={valA} min={1} max={8} unit="" onChange={setValA} />
              <SliderControl label="Constant extra (+)" value={valB} min={0} max={6} unit="" onChange={setValB} />
              <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 space-y-1">
                <p className="font-mono tabular-nums text-slate-900 font-medium">
                  2({valA}) + {valB} = {2 * valA + valB}
                </p>
                <p>
                  Target right side: <span className="font-mono tabular-nums">{valC}</span> —{' '}
                  {2 * valA + valB === valC ? (
                    <span className="text-emerald-700 font-medium">Balanced</span>
                  ) : (
                    <span className="text-amber-700 font-medium">Unbalanced</span>
                  )}
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit: string;
  onChange: (n: number) => void;
}

const SliderControl: React.FC<SliderProps> = ({ label, value, min, max, step = 1, unit, onChange }) => (
  <label className="block">
    <div className="flex items-center justify-between text-xs mb-1.5">
      <span className="font-medium text-slate-700">{label}</span>
      <span className="font-mono tabular-nums text-slate-900 font-medium">
        {value}{unit ? ` ${unit}` : ''}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full accent-[#0F766E] cursor-pointer h-2"
    />
  </label>
);

const NumberBondView: React.FC<{ whole: number; partA: number }> = ({ whole, partA }) => {
  const partB = whole - partA;
  const cols = whole > 10 ? 7 : 5;
  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-8">
      <svg viewBox="0 0 180 140" className="w-44 h-36 shrink-0" role="img" aria-label={`Number bond ${whole} split into ${partA} and ${partB}`}>
        <line x1="90" y1="36" x2="45" y2="104" stroke="#CBD5E1" strokeWidth="2.5" />
        <line x1="90" y1="36" x2="135" y2="104" stroke="#CBD5E1" strokeWidth="2.5" />
        <circle cx="90" cy="34" r="24" fill="#0F766E" />
        <text x="90" y="40" textAnchor="middle" fill="#FFFFFF" fontSize="18" fontWeight="600" className="tabular-nums">{whole}</text>
        <circle cx="45" cy="106" r="22" fill="#CCFBF1" stroke="#0F766E" strokeWidth="2" />
        <text x="45" y="112" textAnchor="middle" fill="#0F172A" fontSize="16" fontWeight="600" className="tabular-nums">{partA}</text>
        <circle cx="135" cy="106" r="22" fill="#E2E8F0" stroke="#475569" strokeWidth="2" />
        <text x="135" y="112" textAnchor="middle" fill="#0F172A" fontSize="16" fontWeight="600" className="tabular-nums">{partB}</text>
      </svg>

      <div>
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: whole }).map((_, idx) => (
            <div
              key={idx}
              className={`w-8 h-8 rounded-full border transition-colors ${
                idx < partA ? 'bg-[#0F766E] border-[#0F766E]' : 'bg-slate-200 border-slate-300'
              }`}
            />
          ))}
        </div>
        <p className="text-xs text-slate-600 mt-3 text-center">
          Teal: {partA} · Slate: {partB} · Whole: {whole}
        </p>
      </div>
    </div>
  );
};

const PlaceValueView: React.FC<{ hundreds: number; tens: number; ones: number }> = ({ hundreds, tens, ones }) => {
  const total = hundreds * 100 + tens * 10 + ones;
  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="text-3xl font-semibold font-mono tabular-nums text-slate-900">{total}</p>
        <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
          {hundreds * 100} + {tens * 10} + {ones}
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <PlaceColumn label="Hundreds" count={hundreds} chip="100" tone="bg-[#0F766E]/12 text-[#0F766E] border-[#0F766E]/30" />
        <PlaceColumn label="Tens" count={tens} chip="10" tone="bg-slate-200/70 text-slate-800 border-slate-300" />
        <PlaceColumn label="Ones" count={ones} chip="1" tone="bg-amber-50 text-amber-800 border-amber-200" />
      </div>
    </div>
  );
};

const PlaceColumn: React.FC<{ label: string; count: number; chip: string; tone: string }> = ({ label, count, chip, tone }) => (
  <div className="bg-white border border-slate-200 rounded-lg p-3 min-h-[120px]">
    <p className="text-xs font-medium text-slate-500 text-center mb-2">{label}</p>
    <div className="flex flex-wrap gap-1.5 justify-center">
      {count === 0 ? (
        <span className="text-xs text-slate-400 italic mt-4">0 disks</span>
      ) : (
        Array.from({ length: count }).map((_, i) => (
          <span key={i} className={`inline-flex items-center justify-center w-8 h-8 rounded-full border text-[11px] font-mono tabular-nums font-medium ${tone}`}>
            {chip}
          </span>
        ))
      )}
    </div>
  </div>
);

const FractionStripsView: React.FC<{ numA: number; denA: number; denB: number }> = ({ numA, denA, denB }) => {
  const value = numA / denA;
  const equivB = Math.round(value * denB * 100) / 100;
  return (
    <div className="space-y-6">
      <div>
        <div className="flex justify-between text-xs text-slate-600 mb-1.5">
          <span>Strip A (divided into {denA} equal parts)</span>
          <span className="font-mono tabular-nums font-medium text-[#0F766E]">{numA}/{denA} ≈ {(value * 100).toFixed(0)}%</span>
        </div>
        <div className="flex w-full h-12 rounded-lg overflow-hidden border border-slate-300 bg-white">
          {Array.from({ length: denA }).map((_, i) => (
            <div
              key={i}
              className={`flex-1 flex items-center justify-center text-xs font-mono tabular-nums border-r last:border-r-0 border-slate-200 transition-colors ${
                i < numA ? 'bg-[#0F766E] text-white' : 'bg-white text-slate-400'
              }`}
            >
              1/{denA}
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex justify-between text-xs text-slate-600 mb-1.5">
          <span>Strip B (compare in {denB} equal parts)</span>
          <span className="font-mono tabular-nums font-medium text-slate-800">{equivB}/{denB}</span>
        </div>
        <div className="flex w-full h-12 rounded-lg overflow-hidden border border-slate-300 bg-white">
          {Array.from({ length: denB }).map((_, i) => {
            const left = i / denB;
            const covered = left + 0.001 < value;
            return (
              <div
                key={i}
                className={`flex-1 flex items-center justify-center text-[11px] font-mono tabular-nums border-r last:border-r-0 border-slate-200 transition-colors ${
                  covered ? 'bg-slate-700 text-white' : 'bg-white text-slate-400'
                }`}
              >
                {denB <= 8 ? `1/${denB}` : ''}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const BarModelView: React.FC<{ usedUnits: number; totalUnits: number; unitValue: number; unitLabel: string }> = ({
  usedUnits,
  totalUnits,
  unitValue,
  unitLabel,
}) => {
  const leftUnits = totalUnits - usedUnits;
  const prefix = unitLabel === 'SGD' ? '$' : '';
  return (
    <div className="space-y-5">
      <div>
        <div className="flex justify-between text-xs text-slate-600 mb-2">
          <span>Whole bar ({totalUnits} equal units)</span>
          <span className="font-mono tabular-nums font-medium text-slate-900">
            Total = {prefix}{totalUnits * unitValue}
          </span>
        </div>
        <div className="flex w-full h-14 rounded-lg overflow-hidden border border-slate-300 bg-white">
          {Array.from({ length: totalUnits }).map((_, idx) => {
            const isUsed = idx < usedUnits;
            return (
              <div
                key={idx}
                className={`flex-1 flex flex-col items-center justify-center border-r last:border-r-0 border-slate-300 transition-colors ${
                  isUsed ? 'bg-[#0F766E] text-white' : 'bg-amber-50 text-amber-900'
                }`}
              >
                <span className="text-[11px] font-mono tabular-nums font-medium">
                  {prefix}{unitValue}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <p className="text-slate-500">Used / shaded ({usedUnits} units)</p>
          <p className="text-base font-semibold font-mono tabular-nums text-[#0F766E] mt-0.5">
            {prefix}{usedUnits * unitValue}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-3">
          <p className="text-slate-500">Remaining ({leftUnits} units)</p>
          <p className="text-base font-semibold font-mono tabular-nums text-amber-800 mt-0.5">
            {prefix}{leftUnits * unitValue}
          </p>
        </div>
      </div>
    </div>
  );
};

const AreaGridView: React.FC<{ length: number; breadth: number; unit: string }> = ({ length, breadth, unit }) => (
  <div className="flex flex-col items-center justify-center gap-3">
    <p className="text-xs font-mono tabular-nums text-slate-600">Length = {length} {unit}</p>
    <div className="flex items-center gap-3">
      <p className="text-xs font-mono tabular-nums text-slate-600 -rotate-90 whitespace-nowrap w-8 text-center">
        {breadth} {unit}
      </p>
      <div
        className="grid border-2 border-slate-900 rounded-sm overflow-hidden bg-white"
        style={{
          gridTemplateColumns: `repeat(${length}, 28px)`,
          gridTemplateRows: `repeat(${breadth}, 28px)`,
        }}
      >
        {Array.from({ length: length * breadth }).map((_, i) => (
          <div key={i} className="bg-[#0F766E]/15 border border-[#0F766E]/30" />
        ))}
      </div>
    </div>
    <p className="text-xs text-slate-500">
      Shaded unit squares inside = <span className="font-mono tabular-nums text-slate-900 font-medium">{length * breadth} {unit}²</span>
    </p>
  </div>
);

const RatioScalerView: React.FC<{ baseA: number; baseB: number; scale: number }> = ({ baseA, baseB, scale }) => {
  const scaledA = baseA * scale;
  const scaledB = baseB * scale;
  const total = scaledA + scaledB;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-slate-800">
          Base ratio <span className="font-mono tabular-nums">{baseA} : {baseB}</span>
        </p>
        <p className="text-sm font-semibold font-mono tabular-nums text-[#0F766E]">
          Scaled (×{scale}) = {scaledA} : {scaledB} · Total {total}
        </p>
      </div>
      <div className="space-y-3">
        <div>
          <p className="text-xs text-slate-500 mb-1">Group A ({scaledA} items)</p>
          <div className="h-9 bg-white border border-slate-200 rounded-lg overflow-hidden flex items-center">
            <div
              className="h-full bg-[#0F766E] transition-all duration-150"
              style={{ width: `${Math.min(100, (scaledA / Math.max(1, total)) * 100)}%` }}
            />
          </div>
        </div>
        <div>
          <p className="text-xs text-slate-500 mb-1">Group B ({scaledB} items)</p>
          <div className="h-9 bg-white border border-slate-200 rounded-lg overflow-hidden flex items-center">
            <div
              className="h-full bg-slate-700 transition-all duration-150"
              style={{ width: `${Math.min(100, (scaledB / Math.max(1, total)) * 100)}%` }}
            />
          </div>
        </div>
      </div>
      <p className="text-xs text-slate-600">
        Group A is <span className="font-mono tabular-nums">{baseA}/{baseA + baseB}</span> ({Math.round((baseA / (baseA + baseB)) * 100)}%) of the total.
      </p>
    </div>
  );
};

const PercentGridView: React.FC<{ pct: number; whole: number; unit: string }> = ({ pct, whole, unit }) => {
  const part = Number(((pct / 100) * whole).toFixed(2));
  const remaining = Number((whole - part).toFixed(2));
  const prefix = unit === 'SGD' ? '$' : '';
  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
      <div className="grid grid-cols-10 gap-0.5 bg-slate-200 p-1 rounded-lg border border-slate-300">
        {Array.from({ length: 100 }).map((_, idx) => (
          <div
            key={idx}
            className={`w-4 h-4 rounded-[2px] transition-colors ${
              idx < pct ? 'bg-[#0F766E]' : 'bg-white'
            }`}
          />
        ))}
      </div>
      <div className="space-y-2.5 text-xs min-w-[160px]">
        <div>
          <p className="text-slate-500">Shaded ({pct}% of {prefix}{whole})</p>
          <p className="text-xl font-semibold font-mono tabular-nums text-[#0F766E]">
            {prefix}{part}
          </p>
        </div>
        <div className="pt-2 border-t border-slate-200">
          <p className="text-slate-500">Remaining ({100 - pct}%)</p>
          <p className="text-base font-medium font-mono tabular-nums text-slate-800">
            {prefix}{remaining}
          </p>
        </div>
      </div>
    </div>
  );
};

const AngleDialView: React.FC<{ degrees: number }> = ({ degrees }) => {
  const rad = ((degrees - 90) * Math.PI) / 180;
  const x2 = 100 + Math.cos(rad) * 68;
  const y2 = 100 + Math.sin(rad) * 68;
  const largeArc = degrees > 180 ? 1 : 0;
  const arcPath = `M 100 32 A 68 68 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 200 200" className="w-52 h-52" role="img" aria-label={`Angle measuring ${degrees} degrees`}>
        <circle cx="100" cy="100" r="76" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
        <line x1="100" y1="24" x2="100" y2="176" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 3" />
        <line x1="24" y1="100" x2="176" y2="100" stroke="#E2E8F0" strokeWidth="1" strokeDasharray="3 3" />
        <path d={arcPath} fill="none" stroke="#0F766E" strokeWidth="5" strokeLinecap="round" opacity="0.35" />
        <line x1="100" y1="100" x2="100" y2="32" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="100" y1="100" x2={x2} y2={y2} stroke="#0F766E" strokeWidth="3" strokeLinecap="round" />
        <circle cx="100" cy="100" r="4.5" fill="#0F172A" />
        <text x="100" y="16" textAnchor="middle" fontSize="10" fill="#64748B">0° / N</text>
        <text x="188" y="103" textAnchor="middle" fontSize="10" fill="#64748B">90°</text>
        <text x="100" y="191" textAnchor="middle" fontSize="10" fill="#64748B">180°</text>
        <text x="12" y="103" textAnchor="middle" fontSize="10" fill="#64748B">270°</text>
      </svg>
      <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 -mt-1">{degrees}° clockwise from North</p>
    </div>
  );
};

const AlgebraBalanceView: React.FC<{ mysteryY: number; extra: number; target: number }> = ({
  mysteryY,
  extra,
  target,
}) => {
  const left = 2 * mysteryY + extra;
  const diff = Math.max(-10, Math.min(10, target - left));
  const tilt = diff * 1.1;
  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 280 155" className="w-full max-w-sm h-40" role="img" aria-label={`Balance scale comparing 2y + ${extra} with ${target}`}>
        <polygon points="140,95 122,138 158,138" fill="#475569" />
        <rect x="92" y="138" width="96" height="8" rx="3" fill="#334155" />
        <g transform={`rotate(${tilt} 140 90)`}>
          <rect x="42" y="86" width="196" height="7" rx="3" fill="#0F172A" />
          {/* Left pan */}
          <rect x="34" y="54" width="66" height="32" rx="6" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.5" />
          <text x="67" y="74" textAnchor="middle" fontSize="12" fontWeight="600" fill="#0F172A">
            2y + {extra} = {left}
          </text>
          {/* Right pan */}
          <rect x="180" y="54" width="66" height="32" rx="6" fill="#F1F5F9" stroke="#475569" strokeWidth="1.5" />
          <text x="213" y="74" textAnchor="middle" fontSize="12" fontWeight="600" fill="#0F172A">
            {target}
          </text>
        </g>
      </svg>
      <p className="text-xs text-slate-600 mt-1">
        {left === target
          ? `Balanced! When y = ${mysteryY}, both sides equal ${target}.`
          : left < target
          ? `Left pan (${left}) is lighter than right pan (${target}). Try a larger y.`
          : `Left pan (${left}) is heavier than right pan (${target}). Try a smaller y.`}
      </p>
    </div>
  );
};
