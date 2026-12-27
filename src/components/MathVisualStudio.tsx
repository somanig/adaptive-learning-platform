import React, { useState } from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';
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
    <div className="bg-white border border-[#EAE4D8] rounded-2xl overflow-hidden shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#E8F6FE]/55 border-b border-[#D9ECF8]">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#55B9F5]/25 text-[#0B5582]">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h4 className="text-sm font-bold text-[#182230]">Interactive Visual Model</h4>
            <p className="text-xs text-[#4B5B70] mt-0.5">{config.caption}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={reset}
          className="inline-flex min-h-[36px] items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B5582] bg-white border border-[#BFE3FB] rounded-xl hover:bg-[#E8F6FE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          Reset
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-8 p-5 sm:p-6 bg-[#FFFCF6] flex flex-col justify-center min-h-[260px]">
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
            <BarModelView
              usedUnits={Math.min(valA, valB - 1)}
              totalUnits={valB}
              unitValue={valC}
              unitLabel={config.unit ?? 'SGD'}
            />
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
          {config.type === 'angle_dial' && <AngleDialView degrees={valA} />}
          {config.type === 'algebra_balance' && (
            <AlgebraBalanceView mysteryY={valA} extra={valB} target={valC} />
          )}
        </div>

        <div className="lg:col-span-4 p-5 border-t lg:border-t-0 lg:border-l border-[#EAE4D8] flex flex-col justify-center gap-5 bg-white">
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
              <div className="rounded-xl bg-[#E4FAF5] border border-[#B2EAE0] p-3.5 text-xs text-[#0A6355] leading-relaxed">
                <span className="font-mono tabular-nums text-[#182230] font-bold text-sm">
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
              <SliderControl
                label="Shaded parts (Strip A)"
                value={Math.min(valA, valB)}
                min={1}
                max={valB}
                unit="parts"
                onChange={setValA}
              />
              <SliderControl
                label="Equal parts (Strip A)"
                value={valB}
                min={2}
                max={8}
                unit="ths"
                onChange={(n) => {
                  setValB(n);
                  if (valA > n) setValA(n);
                }}
              />
              <SliderControl label="Equal parts (Strip B)" value={valC} min={2} max={12} unit="ths" onChange={setValC} />
            </>
          )}

          {config.type === 'bar_model' && (
            <>
              <SliderControl
                label="Total equal units"
                value={valB}
                min={3}
                max={8}
                unit="units"
                onChange={(n) => {
                  setValB(n);
                  if (valA >= n) setValA(n - 1);
                }}
              />
              <SliderControl
                label="Shaded / used units"
                value={Math.min(valA, valB - 1)}
                min={1}
                max={valB - 1}
                unit="units"
                onChange={setValA}
              />
              <SliderControl
                label="Value of 1 unit"
                value={valC}
                min={2}
                max={25}
                unit={config.unit ?? 'SGD'}
                onChange={setValC}
              />
            </>
          )}

          {config.type === 'area_grid' && (
            <>
              <SliderControl label="Length" value={valA} min={2} max={10} unit={config.unit ?? 'cm'} onChange={setValA} />
              <SliderControl label="Breadth" value={valB} min={2} max={7} unit={config.unit ?? 'cm'} onChange={setValB} />
              <div className="rounded-xl bg-[#FFEFED] border border-[#FAC5BE] p-3.5 space-y-1.5 text-xs text-[#7D241C]">
                <div className="flex justify-between">
                  <span>Area (inside)</span>
                  <span className="font-mono tabular-nums font-bold text-[#992C22]">
                    {valA * valB} {config.unit ?? 'cm'}²
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Perimeter (border)</span>
                  <span className="font-mono tabular-nums font-bold text-[#182230]">
                    {2 * (valA + valB)} {config.unit ?? 'cm'}
                  </span>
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
              <div className="rounded-xl bg-[#FFF7DE] border border-[#F5DB8B] p-3.5 text-xs text-[#5D3C00] space-y-1">
                <p className="font-bold text-[#182230]">
                  {valA < 90
                    ? 'Acute angle'
                    : valA === 90
                      ? 'Right angle'
                      : valA < 180
                        ? 'Obtuse angle'
                        : valA === 180
                          ? 'Straight angle'
                          : 'Reflex angle'}
                </p>
                <p>Compare against 90° (quarter-turn) and 180° (half-turn).</p>
              </div>
            </>
          )}

          {config.type === 'algebra_balance' && (
            <>
              <SliderControl label="Test value for y" value={valA} min={1} max={8} unit="" onChange={setValA} />
              <SliderControl label="Constant extra (+)" value={valB} min={0} max={6} unit="" onChange={setValB} />
              <div
                className={`rounded-xl border p-3.5 text-xs space-y-1 ${
                  2 * valA + valB === valC
                    ? 'bg-[#E9F9EE] border-[#B9E6C5] text-[#17552C]'
                    : 'bg-[#FFF7DE] border-[#F5DB8B] text-[#5D3C00]'
                }`}
              >
                <p className="font-mono tabular-nums text-[#182230] font-bold text-sm">
                  2({valA}) + {valB} = {2 * valA + valB}
                </p>
                <p>
                  Target right side: <span className="font-mono tabular-nums font-semibold">{valC}</span> ·{' '}
                  <span className="font-bold">
                    {2 * valA + valB === valC ? 'Balanced!' : 'Keep testing'}
                  </span>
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
      <span className="font-semibold text-[#182230]">{label}</span>
      <span className="font-mono tabular-nums text-[#0B5582] font-bold">
        {value}
        {unit ? ` ${unit}` : ''}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="w-full"
    />
  </label>
);

const NumberBondView: React.FC<{ whole: number; partA: number }> = ({ whole, partA }) => {
  const partB = whole - partA;
  const cols = whole > 10 ? 7 : 5;
  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-8">
      <svg
        viewBox="0 0 180 140"
        className="w-44 h-36 shrink-0"
        role="img"
        aria-label={`Number bond ${whole} split into ${partA} and ${partB}`}
      >
        <line x1="90" y1="36" x2="45" y2="104" stroke="#BFE3FB" strokeWidth="4" strokeLinecap="round" />
        <line x1="90" y1="36" x2="135" y2="104" stroke="#FAC5BE" strokeWidth="4" strokeLinecap="round" />
        <circle cx="90" cy="34" r="24" fill="#55B9F5" />
        <text x="90" y="40" textAnchor="middle" fill="#0E2438" fontSize="18" fontWeight="700" className="tabular-nums">
          {whole}
        </text>
        <circle cx="45" cy="106" r="22" fill="#40CDB5" />
        <text x="45" y="112" textAnchor="middle" fill="#0C2924" fontSize="16" fontWeight="700" className="tabular-nums">
          {partA}
        </text>
        <circle cx="135" cy="106" r="22" fill="#FF887D" />
        <text x="135" y="112" textAnchor="middle" fill="#33100C" fontSize="16" fontWeight="700" className="tabular-nums">
          {partB}
        </text>
      </svg>

      <div>
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
          {Array.from({ length: whole }).map((_, idx) => (
            <div
              key={idx}
              className={`w-8 h-8 rounded-full transition-colors shadow-xs ${
                idx < partA ? 'bg-[#40CDB5] border-2 border-[#0A6355]/25' : 'bg-[#FF887D] border-2 border-[#992C22]/25'
              }`}
            />
          ))}
        </div>
        <p className="text-xs font-medium text-[#4B5B70] mt-3 text-center">
          <span className="text-[#0A6355] font-semibold">Turquoise: {partA}</span> ·{' '}
          <span className="text-[#992C22] font-semibold">Coral: {partB}</span> · Whole: {whole}
        </p>
      </div>
    </div>
  );
};

const PlaceValueView: React.FC<{ hundreds: number; tens: number; ones: number }> = ({
  hundreds,
  tens,
  ones,
}) => {
  const total = hundreds * 100 + tens * 10 + ones;
  return (
    <div className="space-y-4">
      <div className="text-center">
        <p className="text-4xl font-bold font-mono tabular-nums text-[#182230]">{total}</p>
        <p className="text-xs text-[#4B5B70] font-mono tabular-nums mt-1">
          <span className="text-[#0B5582] font-semibold">{hundreds * 100}</span> +{' '}
          <span className="text-[#0A6355] font-semibold">{tens * 10}</span> +{' '}
          <span className="text-[#7A4F00] font-semibold">{ones}</span>
        </p>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <PlaceColumn
          label="Hundreds"
          count={hundreds}
          chip="100"
          boxClass="bg-[#E8F6FE] border-[#BFE3FB]"
          chipClass="bg-[#55B9F5] text-[#0E2438]"
        />
        <PlaceColumn
          label="Tens"
          count={tens}
          chip="10"
          boxClass="bg-[#E4FAF5] border-[#B2EAE0]"
          chipClass="bg-[#40CDB5] text-[#0C2924]"
        />
        <PlaceColumn
          label="Ones"
          count={ones}
          chip="1"
          boxClass="bg-[#FFF7DE] border-[#F5DB8B]"
          chipClass="bg-[#FFD45C] text-[#2B1F00]"
        />
      </div>
    </div>
  );
};

const PlaceColumn: React.FC<{
  label: string;
  count: number;
  chip: string;
  boxClass: string;
  chipClass: string;
}> = ({ label, count, chip, boxClass, chipClass }) => (
  <div className={`border rounded-2xl p-3 min-h-[124px] ${boxClass}`}>
    <p className="text-xs font-bold text-[#182230] text-center mb-2">{label}</p>
    <div className="flex flex-wrap gap-1.5 justify-center">
      {count === 0 ? (
        <span className="text-xs text-[#4B5B70] italic mt-4">0 disks</span>
      ) : (
        Array.from({ length: count }).map((_, i) => (
          <span
            key={i}
            className={`inline-flex items-center justify-center w-8 h-8 rounded-full text-[11px] font-mono tabular-nums font-bold shadow-xs ${chipClass}`}
          >
            {chip}
          </span>
        ))
      )}
    </div>
  </div>
);

const FractionStripsView: React.FC<{ numA: number; denA: number; denB: number }> = ({
  numA,
  denA,
  denB,
}) => {
  const value = numA / denA;
  const equivB = Math.round(value * denB * 100) / 100;
  return (
    <div className="space-y-6">
      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span className="font-semibold text-[#182230]">Strip A (divided into {denA} equal parts)</span>
          <span className="font-mono tabular-nums font-bold text-[#0B5582]">
            {numA}/{denA} ≈ {(value * 100).toFixed(0)}%
          </span>
        </div>
        <div className="flex w-full h-12 rounded-xl overflow-hidden border border-[#BFE3FB] bg-white shadow-xs">
          {Array.from({ length: denA }).map((_, i) => (
            <div
              key={i}
              className={`flex-1 flex items-center justify-center text-xs font-mono tabular-nums font-semibold border-r last:border-r-0 border-white/70 transition-colors ${
                i < numA ? 'bg-[#55B9F5] text-[#0E2438]' : 'bg-white text-[#64748B]'
              }`}
            >
              1/{denA}
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="flex justify-between text-xs mb-1.5">
          <span className="font-semibold text-[#182230]">Strip B (compare in {denB} equal parts)</span>
          <span className="font-mono tabular-nums font-bold text-[#46329B]">
            {equivB}/{denB}
          </span>
        </div>
        <div className="flex w-full h-12 rounded-xl overflow-hidden border border-[#D4C7FA] bg-white shadow-xs">
          {Array.from({ length: denB }).map((_, i) => {
            const left = i / denB;
            const covered = left + 0.001 < value;
            return (
              <div
                key={i}
                className={`flex-1 flex items-center justify-center text-[11px] font-mono tabular-nums font-semibold border-r last:border-r-0 border-white/70 transition-colors ${
                  covered ? 'bg-[#A995F5] text-[#1D1247]' : 'bg-white text-[#64748B]'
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

const BarModelView: React.FC<{
  usedUnits: number;
  totalUnits: number;
  unitValue: number;
  unitLabel: string;
}> = ({ usedUnits, totalUnits, unitValue, unitLabel }) => {
  const leftUnits = totalUnits - usedUnits;
  const prefix = unitLabel === 'SGD' ? '$' : '';
  return (
    <div className="space-y-5">
      <div>
        <div className="flex justify-between text-xs mb-2">
          <span className="font-semibold text-[#182230]">Whole bar ({totalUnits} equal units)</span>
          <span className="font-mono tabular-nums font-bold text-[#182230]">
            Total = {prefix}
            {totalUnits * unitValue}
          </span>
        </div>
        <div className="flex w-full h-14 rounded-xl overflow-hidden border border-[#EAE4D8] bg-white shadow-xs">
          {Array.from({ length: totalUnits }).map((_, idx) => {
            const isUsed = idx < usedUnits;
            return (
              <div
                key={idx}
                className={`flex-1 flex flex-col items-center justify-center border-r last:border-r-0 border-white/80 transition-colors ${
                  isUsed ? 'bg-[#40CDB5] text-[#0C2924]' : 'bg-[#FFD45C] text-[#2B1F00]'
                }`}
              >
                <span className="text-[11px] font-mono tabular-nums font-bold">
                  {prefix}
                  {unitValue}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="bg-[#E4FAF5] border border-[#B2EAE0] rounded-xl p-3">
          <p className="font-medium text-[#0A6355]">Used / shaded ({usedUnits} units)</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#0C2924] mt-0.5">
            {prefix}
            {usedUnits * unitValue}
          </p>
        </div>
        <div className="bg-[#FFF7DE] border border-[#F5DB8B] rounded-xl p-3">
          <p className="font-medium text-[#7A4F00]">Remaining ({leftUnits} units)</p>
          <p className="text-lg font-bold font-mono tabular-nums text-[#2B1F00] mt-0.5">
            {prefix}
            {leftUnits * unitValue}
          </p>
        </div>
      </div>
    </div>
  );
};

const AreaGridView: React.FC<{ length: number; breadth: number; unit: string }> = ({
  length,
  breadth,
  unit,
}) => (
  <div className="flex flex-col items-center justify-center gap-3 overflow-x-auto py-1">
    <p className="text-xs font-mono tabular-nums font-semibold text-[#992C22]">
      Length = {length} {unit}
    </p>
    <div className="flex items-center gap-3">
      <p className="text-xs font-mono tabular-nums font-semibold text-[#992C22] -rotate-90 whitespace-nowrap w-10 text-center">
        {breadth} {unit}
      </p>
      <div
        className="grid border-[2.5px] border-[#992C22] rounded-lg overflow-hidden bg-white shadow-xs"
        style={{
          gridTemplateColumns: `repeat(${length}, 28px)`,
          gridTemplateRows: `repeat(${breadth}, 28px)`,
        }}
      >
        {Array.from({ length: length * breadth }).map((_, i) => (
          <div
            key={i}
            className="bg-[#FFE1CC]/70 border border-[#FF887D]/55"
          />
        ))}
      </div>
    </div>
    <p className="text-xs text-[#4B5B70]">
      Shaded unit squares inside ={' '}
      <span className="font-mono tabular-nums text-[#992C22] font-bold">
        {length * breadth} {unit}²
      </span>
    </p>
  </div>
);

const RatioScalerView: React.FC<{ baseA: number; baseB: number; scale: number }> = ({
  baseA,
  baseB,
  scale,
}) => {
  const scaledA = baseA * scale;
  const scaledB = baseB * scale;
  const total = scaledA + scaledB;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-[#182230]">
          Base ratio <span className="font-mono tabular-nums">{baseA} : {baseB}</span>
        </p>
        <p className="text-sm font-bold font-mono tabular-nums text-[#0B5582]">
          Scaled (×{scale}) = {scaledA} : {scaledB} · Total {total}
        </p>
      </div>
      <div className="space-y-3">
        <div>
          <p className="text-xs font-semibold text-[#0B5582] mb-1">Group A ({scaledA} items)</p>
          <div className="h-9 bg-white border border-[#EAE4D8] rounded-xl overflow-hidden flex items-center">
            <div
              className="h-full bg-[#55B9F5] transition-all duration-150 rounded-r-lg"
              style={{ width: `${Math.min(100, (scaledA / Math.max(1, total)) * 100)}%` }}
            />
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold text-[#992C22] mb-1">Group B ({scaledB} items)</p>
          <div className="h-9 bg-white border border-[#EAE4D8] rounded-xl overflow-hidden flex items-center">
            <div
              className="h-full bg-[#FF887D] transition-all duration-150 rounded-r-lg"
              style={{ width: `${Math.min(100, (scaledB / Math.max(1, total)) * 100)}%` }}
            />
          </div>
        </div>
      </div>
      <p className="text-xs text-[#4B5B70]">
        Group A is{' '}
        <span className="font-mono tabular-nums font-semibold text-[#182230]">
          {baseA}/{baseA + baseB}
        </span>{' '}
        ({Math.round((baseA / (baseA + baseB)) * 100)}%) of the total.
      </p>
    </div>
  );
};

const PercentGridView: React.FC<{ pct: number; whole: number; unit: string }> = ({
  pct,
  whole,
  unit,
}) => {
  const part = Number(((pct / 100) * whole).toFixed(2));
  const remaining = Number((whole - part).toFixed(2));
  const prefix = unit === 'SGD' ? '$' : '';
  return (
    <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
      <div className="grid grid-cols-10 gap-0.5 bg-[#EFEAE0] p-1.5 rounded-xl border border-[#DFD8C8]">
        {Array.from({ length: 100 }).map((_, idx) => (
          <div
            key={idx}
            className={`w-4 h-4 rounded-[3px] transition-colors ${
              idx < pct ? 'bg-[#40CDB5]' : 'bg-white'
            }`}
          />
        ))}
      </div>
      <div className="space-y-3 text-xs min-w-[168px]">
        <div className="rounded-xl bg-[#E4FAF5] border border-[#B2EAE0] p-3">
          <p className="font-medium text-[#0A6355]">
            Shaded ({pct}% of {prefix}
            {whole})
          </p>
          <p className="text-xl font-bold font-mono tabular-nums text-[#0C2924] mt-0.5">
            {prefix}
            {part}
          </p>
        </div>
        <div className="rounded-xl bg-white border border-[#EAE4D8] p-3">
          <p className="font-medium text-[#4B5B70]">Remaining ({100 - pct}%)</p>
          <p className="text-base font-bold font-mono tabular-nums text-[#182230] mt-0.5">
            {prefix}
            {remaining}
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
        <circle cx="100" cy="100" r="76" fill="#FFFFFF" stroke="#BFE3FB" strokeWidth="2" />
        <line x1="100" y1="24" x2="100" y2="176" stroke="#E5E0D5" strokeWidth="1.2" strokeDasharray="3 3" />
        <line x1="24" y1="100" x2="176" y2="100" stroke="#E5E0D5" strokeWidth="1.2" strokeDasharray="3 3" />
        <path d={arcPath} fill="none" stroke="#FF887D" strokeWidth="6" strokeLinecap="round" opacity="0.55" />
        <line x1="100" y1="100" x2="100" y2="32" stroke="#0B5582" strokeWidth="3" strokeLinecap="round" />
        <line x1="100" y1="100" x2={x2} y2={y2} stroke="#992C22" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="100" cy="100" r="5" fill="#182230" />
        <text x="100" y="16" textAnchor="middle" fontSize="10" fontWeight="600" fill="#4B5B70">0° / N</text>
        <text x="188" y="103" textAnchor="middle" fontSize="10" fontWeight="600" fill="#4B5B70">90°</text>
        <text x="100" y="191" textAnchor="middle" fontSize="10" fontWeight="600" fill="#4B5B70">180°</text>
        <text x="12" y="103" textAnchor="middle" fontSize="10" fontWeight="600" fill="#4B5B70">270°</text>
      </svg>
      <p className="text-sm font-mono tabular-nums font-bold text-[#182230] -mt-1">
        {degrees}° clockwise from North
      </p>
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
  const isBalanced = left === target;
  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox="0 0 280 155"
        className="w-full max-w-sm h-40"
        role="img"
        aria-label={`Balance scale comparing 2y + ${extra} with ${target}`}
      >
        <polygon points="140,95 120,138 160,138" fill="#55B9F5" />
        <rect x="88" y="138" width="104" height="9" rx="4" fill="#0B5582" />
        <g transform={`rotate(${tilt} 140 90)`}>
          <rect x="40" y="86" width="200" height="7" rx="3.5" fill="#182230" />
          <rect
            x="30"
            y="50"
            width="76"
            height="34"
            rx="8"
            fill={isBalanced ? '#7BCF91' : '#FFD45C'}
            stroke={isBalanced ? '#1B6435' : '#7A4F00'}
            strokeWidth="1.5"
          />
          <text x="68" y="72" textAnchor="middle" fontSize="12" fontWeight="700" fill="#182230">
            2y + {extra} = {left}
          </text>
          <rect
            x="174"
            y="50"
            width="76"
            height="34"
            rx="8"
            fill={isBalanced ? '#7BCF91' : '#EEE8FF'}
            stroke={isBalanced ? '#1B6435' : '#46329B'}
            strokeWidth="1.5"
          />
          <text x="212" y="72" textAnchor="middle" fontSize="12" fontWeight="700" fill="#182230">
            {target}
          </text>
        </g>
      </svg>
      <p className="text-xs font-medium text-[#4B5B70] mt-1 text-center">
        {isBalanced
          ? `Balanced! When y = ${mysteryY}, both sides equal ${target}.`
          : left < target
            ? `Left pan (${left}) is lighter than right pan (${target}). Try a larger y.`
            : `Left pan (${left}) is heavier than right pan (${target}). Try a smaller y.`}
      </p>
    </div>
  );
};
