import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calculator,
  CheckCircle2,
  Circle,
  Clock,
  Compass,
  Equal,
  Layers,
  Percent,
  PieChart,
  Shapes,
  Sparkles,
  AlertCircle,
  Info,
} from 'lucide-react';
import type { MathStrand, MoeStrand } from '../../types/domain';

/* -------------------------------------------------------------------------- */
/* Consistent colour-coding across all 4 workspaces (colour as learning aid)  */
/* -------------------------------------------------------------------------- */

export interface StrandVisualTheme {
  label: string;
  shortLabel: string;
  accentHex: string;
  softBgClass: string;
  surfaceClass: string;
  borderClass: string;
  inkClass: string;
  barClass: string;
  iconBgClass: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
}

export const STRAND_THEME: Record<MathStrand, StrandVisualTheme> = {
  'Whole Numbers': {
    label: 'Whole Numbers',
    shortLabel: 'Numbers',
    accentHex: '#55B9F5',
    softBgClass: 'bg-[#E8F6FE]',
    surfaceClass: 'bg-[#F3FAFF]',
    borderClass: 'border-[#BFE3FB]',
    inkClass: 'text-[#0B5582]',
    barClass: 'bg-[#55B9F5]',
    iconBgClass: 'bg-[#55B9F5]/20 text-[#0B5582]',
    icon: Calculator,
  },
  'Fractions & Decimals': {
    label: 'Fractions & Decimals',
    shortLabel: 'Fractions',
    accentHex: '#40CDB5',
    softBgClass: 'bg-[#E4FAF5]',
    surfaceClass: 'bg-[#F2FCF9]',
    borderClass: 'border-[#B2EAE0]',
    inkClass: 'text-[#0A6355]',
    barClass: 'bg-[#40CDB5]',
    iconBgClass: 'bg-[#40CDB5]/22 text-[#0A6355]',
    icon: PieChart,
  },
  'Ratio & Percentage': {
    label: 'Ratio & Percentage',
    shortLabel: 'Ratio & %',
    accentHex: '#FFD45C',
    softBgClass: 'bg-[#FFF7DE]',
    surfaceClass: 'bg-[#FFFBF0]',
    borderClass: 'border-[#F7DE91]',
    inkClass: 'text-[#7A4F00]',
    barClass: 'bg-[#FFD45C]',
    iconBgClass: 'bg-[#FFD45C]/35 text-[#7A4F00]',
    icon: Percent,
  },
  'Measurement & Geometry': {
    label: 'Measurement & Geometry',
    shortLabel: 'Geometry',
    accentHex: '#FF887D',
    softBgClass: 'bg-[#FFEFED]',
    surfaceClass: 'bg-[#FFF6F5]',
    borderClass: 'border-[#FAC5BE]',
    inkClass: 'text-[#992C22]',
    barClass: 'bg-[#FF887D]',
    iconBgClass: 'bg-[#FF887D]/25 text-[#992C22]',
    icon: Shapes,
  },
  'Data Analysis': {
    label: 'Data Analysis',
    shortLabel: 'Data',
    accentHex: '#A995F5',
    softBgClass: 'bg-[#EEE8FF]',
    surfaceClass: 'bg-[#F6F3FF]',
    borderClass: 'border-[#D5C9FB]',
    inkClass: 'text-[#46329B]',
    barClass: 'bg-[#A995F5]',
    iconBgClass: 'bg-[#A995F5]/25 text-[#46329B]',
    icon: BarChart3,
  },
  Algebra: {
    label: 'Algebra',
    shortLabel: 'Algebra',
    accentHex: '#7BCF91',
    softBgClass: 'bg-[#E9F9EE]',
    surfaceClass: 'bg-[#F3FCF6]',
    borderClass: 'border-[#BCE7C7]',
    inkClass: 'text-[#1B6435]',
    barClass: 'bg-[#7BCF91]',
    iconBgClass: 'bg-[#7BCF91]/25 text-[#1B6435]',
    icon: Equal,
  },
};

export const MOE_STRAND_THEME: Record<MoeStrand, StrandVisualTheme> = {
  'Number and Algebra': STRAND_THEME['Whole Numbers'],
  'Measurement and Geometry': STRAND_THEME['Measurement & Geometry'],
  Statistics: STRAND_THEME['Data Analysis'],
};

export function getStrandTheme(strand: MathStrand | MoeStrand | string): StrandVisualTheme {
  if (strand in STRAND_THEME) return STRAND_THEME[strand as MathStrand];
  if (strand in MOE_STRAND_THEME) return MOE_STRAND_THEME[strand as MoeStrand];
  return STRAND_THEME['Whole Numbers'];
}

/* -------------------------------------------------------------------------- */
/* Compact geometric brand mark                                               */
/* -------------------------------------------------------------------------- */

export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dim = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-11 w-11' : 'h-8 w-8';
  return (
    <svg
      viewBox="0 0 36 36"
      className={`${dim} shrink-0`}
      aria-hidden="true"
      fill="none"
    >
      <rect x="2" y="2" width="15" height="15" rx="4.5" fill="#55B9F5" />
      <rect x="19" y="2" width="15" height="15" rx="7.5" fill="#FFD45C" />
      <rect x="2" y="19" width="15" height="15" rx="7.5" fill="#40CDB5" />
      <rect x="19" y="19" width="15" height="15" rx="4.5" fill="#FF887D" />
      <circle cx="9.5" cy="9.5" r="2.75" fill="#FFFCF6" />
      <path d="M23.5 29L29.5 23M23.5 23L29.5 29" stroke="#FFFCF6" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Surface cards — soft elevation without nested border clutter               */
/* -------------------------------------------------------------------------- */

export type SurfaceTone =
  | 'white'
  | 'warm'
  | 'sky'
  | 'turquoise'
  | 'sunny'
  | 'coral'
  | 'lavender'
  | 'fresh'
  | 'peach'
  | 'lilac';

const SURFACE_STYLES: Record<SurfaceTone, string> = {
  white: 'bg-white border border-[#EAE4D8] shadow-card',
  warm: 'bg-[#FFFCF6] border border-[#E7E0D2]',
  sky: 'bg-[#E8F6FE] border border-[#BFE3FB]',
  turquoise: 'bg-[#E4FAF5] border border-[#B2EAE0]',
  sunny: 'bg-[#FFF7DE] border border-[#F5DB8B]',
  coral: 'bg-[#FFEFED] border border-[#F9C6C0]',
  lavender: 'bg-[#EEE8FF] border border-[#D4C7FA]',
  fresh: 'bg-[#E9F9EE] border border-[#B9E6C5]',
  peach: 'bg-[#FFE1CC]/65 border border-[#F5C5A3]',
  lilac: 'bg-[#EEE8FF]/85 border border-[#D4C7FA]',
};

export function SurfaceCard({
  tone = 'white',
  padding = 'md',
  className = '',
  children,
}: {
  tone?: SurfaceTone;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  className?: string;
  children: React.ReactNode;
}) {
  const padClass =
    padding === 'none'
      ? ''
      : padding === 'sm'
        ? 'p-4'
        : padding === 'lg'
          ? 'p-6 sm:p-7'
          : 'p-5 sm:p-6';
  return (
    <div className={`rounded-2xl ${SURFACE_STYLES[tone]} ${padClass} ${className}`}>
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Buttons — WCAG AA compliant ink on bright cheerful fills                   */
/* -------------------------------------------------------------------------- */

export type ButtonVariant =
  | 'primary'
  | 'sky'
  | 'turquoise'
  | 'sunny'
  | 'coral'
  | 'lavender'
  | 'secondary'
  | 'ghost'
  | 'danger';

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  // Deep accessible sky-blue button with white ink (~5.4:1 contrast)
  primary:
    'bg-[#0E74B3] text-white hover:bg-[#0B5E92] active:bg-[#094D77] shadow-sm',
  // Bright Sky Blue fill with dark charcoal ink (~7.2:1 contrast)
  sky:
    'bg-[#55B9F5] text-[#0E2438] hover:bg-[#3EAFF3] active:bg-[#2DA2EB] shadow-sm',
  // Turquoise fill with dark charcoal ink (~8.2:1 contrast)
  turquoise:
    'bg-[#40CDB5] text-[#0C2924] hover:bg-[#2FC0A7] active:bg-[#25AD95] shadow-sm',
  // Sunny Yellow fill with dark ink (~10.5:1 contrast)
  sunny:
    'bg-[#FFD45C] text-[#2B1F00] hover:bg-[#F7C740] active:bg-[#EDB92B] shadow-sm',
  // Coral fill with dark ink (~6.8:1 contrast)
  coral:
    'bg-[#FF887D] text-[#33100C] hover:bg-[#FA7366] active:bg-[#F26052] shadow-sm',
  // Lavender fill with dark ink (~6.9:1 contrast)
  lavender:
    'bg-[#A995F5] text-[#1D1247] hover:bg-[#9780F0] active:bg-[#846CE8] shadow-sm',
  secondary:
    'bg-white text-[#182230] border border-[#D8D1C2] hover:bg-[#F7F3EA] hover:border-[#C7BFAE]',
  ghost:
    'bg-transparent text-[#334155] hover:bg-[#F2ECE0] hover:text-[#182230]',
  danger:
    'bg-[#B91C1C] text-white hover:bg-[#991B1B] shadow-sm',
};

export interface WorkspaceButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'sm' | 'md' | 'lg';
}

export function WorkspaceButton({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...props
}: WorkspaceButtonProps) {
  const sizeClass =
    size === 'sm'
      ? 'min-h-[36px] px-3.5 py-1.5 text-sm rounded-xl gap-1.5'
      : size === 'lg'
        ? 'min-h-[48px] px-6 py-3 text-base rounded-2xl gap-2'
        : 'min-h-[42px] px-4.5 py-2 text-sm rounded-xl gap-2';

  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${sizeClass} ${BUTTON_STYLES[variant]} ${className}`}
      {...props}
    />
  );
}

/* -------------------------------------------------------------------------- */
/* Workspace header & natural-case metadata (zero-pill discipline)            */
/* -------------------------------------------------------------------------- */

export function WorkspaceHeader({
  kicker,
  kickerIcon,
  title,
  description,
  rightSlot,
}: {
  kicker?: string;
  kickerIcon?: React.ReactNode;
  title: string;
  description?: string;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-2xl">
        {kicker && (
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B5582]">
            {kickerIcon}
            <span>{kicker}</span>
          </p>
        )}
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#182230] sm:text-3xl">
          {title}
        </h1>
        {description && (
          <p className="mt-1.5 text-sm leading-relaxed text-[#4B5B70] sm:text-[15px]">
            {description}
          </p>
        )}
      </div>
      {rightSlot && <div className="shrink-0">{rightSlot}</div>}
    </div>
  );
}

export function StrandTag({
  strand,
  showIcon = true,
  className = '',
}: {
  strand: MathStrand | MoeStrand | string;
  showIcon?: boolean;
  className?: string;
}) {
  const theme = getStrandTheme(strand);
  const Icon = theme.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${theme.inkClass} ${className}`}>
      {showIcon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span>{strand}</span>
    </span>
  );
}

export function MetaLine({
  items,
  className = '',
}: {
  items: (string | number | null | undefined | false)[];
  className?: string;
}) {
  const filtered = items.filter((item) => item !== null && item !== undefined && item !== false && item !== '');
  if (filtered.length === 0) return null;
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-[#4B5B70] ${className}`}>
      {filtered.map((item, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && <span aria-hidden="true" className="text-[#94A3B8]">·</span>}
          <span className="tabular-nums">{item}</span>
        </React.Fragment>
      ))}
    </p>
  );
}

/* -------------------------------------------------------------------------- */
/* Status label — NEVER colour-only (always pairs icon + plain text)          */
/* -------------------------------------------------------------------------- */

export type SemanticTone = 'sky' | 'turquoise' | 'fresh' | 'sunny' | 'coral' | 'lavender' | 'neutral';

const STATUS_INK: Record<SemanticTone, string> = {
  sky: 'text-[#0B5582]',
  turquoise: 'text-[#0A6355]',
  fresh: 'text-[#1B6435]',
  sunny: 'text-[#7A4F00]',
  coral: 'text-[#992C22]',
  lavender: 'text-[#46329B]',
  neutral: 'text-[#4B5B70]',
};

export function StatusLabel({
  tone,
  label,
  icon,
  className = '',
}: {
  tone: SemanticTone;
  label: string;
  icon?: 'check' | 'clock' | 'sparkle' | 'alert' | 'circle' | 'book' | 'compass';
  className?: string;
}) {
  const renderIcon = () => {
    const cls = 'h-3.5 w-3.5 shrink-0';
    switch (icon) {
      case 'check':
        return <CheckCircle2 className={cls} aria-hidden="true" />;
      case 'clock':
        return <Clock className={cls} aria-hidden="true" />;
      case 'sparkle':
        return <Sparkles className={cls} aria-hidden="true" />;
      case 'alert':
        return <AlertCircle className={cls} aria-hidden="true" />;
      case 'book':
        return <BookOpen className={cls} aria-hidden="true" />;
      case 'compass':
        return <Compass className={cls} aria-hidden="true" />;
      case 'circle':
      default:
        return <Circle className={cls} aria-hidden="true" />;
    }
  };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${STATUS_INK[tone]} ${className}`}>
      {renderIcon()}
      <span>{label}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Segmented horizontal tab navigation                                        */
/* -------------------------------------------------------------------------- */

export interface TabOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }>;
  count?: number;
}

export function SegmentedTabs<T extends string>({
  tabs,
  activeId,
  onChange,
  ariaLabel,
  accent = 'sky',
}: {
  tabs: TabOption<T>[];
  activeId: T;
  onChange: (id: T) => void;
  ariaLabel: string;
  accent?: 'sky' | 'turquoise' | 'lavender' | 'coral';
}) {
  const activeStyle =
    accent === 'turquoise'
      ? 'bg-[#E4FAF5] text-[#0A6355] border-[#82DCCB] shadow-sm'
      : accent === 'lavender'
        ? 'bg-[#EEE8FF] text-[#46329B] border-[#C5B4FA] shadow-sm'
        : accent === 'coral'
          ? 'bg-[#FFEFED] text-[#992C22] border-[#F6B2AA] shadow-sm'
          : 'bg-[#E8F6FE] text-[#0B5582] border-[#9AD2F7] shadow-sm';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-white/90 p-1.5 border border-[#EAE4D8]"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeId;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`inline-flex min-h-[38px] items-center gap-2 rounded-xl border px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              isActive
                ? activeStyle
                : 'border-transparent text-[#4B5B70] hover:bg-[#F5F0E6] hover:text-[#182230]'
            }`}
          >
            {Icon && <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span className="tabular-nums text-xs opacity-80">{tab.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Progress & real-data stacked evidence bars                                 */
/* -------------------------------------------------------------------------- */

export function ProgressBar({
  value,
  max,
  label,
  barColorClass = 'bg-[#40CDB5]',
  trackColorClass = 'bg-[#EFEAE0]',
  heightClass = 'h-2.5',
}: {
  value: number;
  max: number;
  label: string;
  barColorClass?: string;
  trackColorClass?: string;
  heightClass?: string;
}) {
  const safeMax = Math.max(1, max);
  const clamped = Math.max(0, Math.min(value, safeMax));
  const pct = (clamped / safeMax) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      className={`w-full overflow-hidden rounded-full ${trackColorClass} ${heightClass}`}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${barColorClass}`}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export interface StackedSegment {
  label: string;
  count: number;
  barClass: string;
  textClass: string;
  swatchHex: string;
}

export function StackedEvidenceBar({
  segments,
  ariaLabel,
  showLegend = true,
  heightClass = 'h-3.5',
}: {
  segments: StackedSegment[];
  ariaLabel: string;
  showLegend?: boolean;
  heightClass?: string;
}) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  const safeTotal = Math.max(1, total);

  return (
    <div className="space-y-2.5">
      <div
        role="img"
        aria-label={ariaLabel}
        className={`flex w-full overflow-hidden rounded-full bg-[#EFEAE0] ${heightClass}`}
      >
        {segments.map((seg, i) => {
          if (seg.count <= 0) return null;
          const width = (seg.count / safeTotal) * 100;
          return (
            <div
              key={i}
              className={`h-full transition-all duration-300 ${seg.barClass}`}
              style={{ width: `${width}%` }}
              title={`${seg.label}: ${seg.count}`}
            />
          );
        })}
      </div>
      {showLegend && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-medium text-[#4B5B70]">
          {segments.map((seg, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: seg.swatchHex }}
                aria-hidden="true"
              />
              <span className={seg.textClass}>{seg.label}</span>
              <span className="font-mono font-semibold tabular-nums text-[#182230]">
                {seg.count}
              </span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Notice banner (replaces thick left borders with warm soft surface tints)   */
/* -------------------------------------------------------------------------- */

export function NoticeBanner({
  tone = 'peach',
  title,
  children,
  icon,
  className = '',
}: {
  tone?: 'peach' | 'sky' | 'sunny' | 'turquoise' | 'lilac' | 'coral' | 'fresh';
  title?: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  const styles = {
    peach: 'bg-[#FFF1E6] border-[#F6CAA9] text-[#5E3011]',
    sky: 'bg-[#E8F6FE] border-[#BFE3FB] text-[#0B4A70]',
    sunny: 'bg-[#FFF7DE] border-[#F4D986] text-[#5D3C00]',
    turquoise: 'bg-[#E4FAF5] border-[#B2EAE0] text-[#0B5348]',
    lilac: 'bg-[#EEE8FF] border-[#D5C9FB] text-[#3B2A85]',
    coral: 'bg-[#FFEFED] border-[#F9C4BE] text-[#7D241C]',
    fresh: 'bg-[#E9F9EE] border-[#B9E6C5] text-[#17552C]',
  }[tone];

  return (
    <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm leading-relaxed ${styles} ${className}`}>
      <span className="mt-0.5 shrink-0" aria-hidden="true">
        {icon ?? <Info className="h-4 w-4" />}
      </span>
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold text-[#182230]">{title}</p>}
        <div className={title ? 'mt-0.5' : ''}>{children}</div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Empty state                                                                */
/* -------------------------------------------------------------------------- */

export function EmptyState({
  title,
  description,
  action,
  tone = 'sky',
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  tone?: 'sky' | 'lilac' | 'peach';
}) {
  const iconTone =
    tone === 'lilac'
      ? 'bg-[#EEE8FF] text-[#46329B]'
      : tone === 'peach'
        ? 'bg-[#FFE1CC] text-[#824016]'
        : 'bg-[#E8F6FE] text-[#0B5582]';
  return (
    <SurfaceCard tone="white" className="text-center py-10 px-6">
      <div className={`mx-auto flex h-12 w-12 items-center justify-center rounded-2xl ${iconTone}`}>
        <Layers className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-base font-bold text-[#182230]">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-[#4B5B70]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </SurfaceCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Resilient editorial illustration frame with pastel geometric SVG fallback  */
/* -------------------------------------------------------------------------- */

export function IllustrationFrame({
  src,
  alt,
  aspectClass = 'aspect-[16/9]',
  className = '',
  imgClassName = 'object-cover',
  fallbackTone = 'sky',
}: {
  src: string;
  alt: string;
  aspectClass?: string;
  className?: string;
  imgClassName?: string;
  fallbackTone?: 'sky' | 'peach' | 'lilac';
}) {
  const [failed, setFailed] = useState(false);

  const bg =
    fallbackTone === 'peach'
      ? 'bg-[#FFE1CC]/60'
      : fallbackTone === 'lilac'
        ? 'bg-[#EEE8FF]'
        : 'bg-[#E8F6FE]';

  if (failed || !src) {
    return (
      <div
        className={`relative flex w-full items-center justify-center overflow-hidden rounded-2xl ${bg} ${aspectClass} ${className}`}
        role="img"
        aria-label={alt}
      >
        <svg viewBox="0 0 320 180" className="h-full w-full" aria-hidden="true">
          <circle cx="62" cy="52" r="28" fill="#FFD45C" opacity="0.8" />
          <rect x="112" y="64" width="66" height="66" rx="16" fill="#55B9F5" opacity="0.85" />
          <circle cx="220" cy="108" r="34" fill="#40CDB5" opacity="0.85" />
          <path d="M250 40 L292 104 L208 104 Z" fill="#FF887D" opacity="0.75" />
          <rect x="44" y="112" width="52" height="36" rx="12" fill="#A995F5" opacity="0.8" />
        </svg>
      </div>
    );
  }

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl ${bg} ${aspectClass} ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`h-full w-full ${imgClassName}`}
      />
    </div>
  );
}
