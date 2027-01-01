/**
 * Question diagrams: the shapes a question shows are described by numbers, never by
 * image files. The generator builds a diagram from the numbers it already used, the
 * Worker reads it back as untrusted data before serving it, and the student app draws
 * it as SVG.
 */

export type DiagramShape = 'circle' | 'square' | 'triangle';

/** `known` is a quantity the question states; `empty` is an unused part; `unknown` is what the learner finds. */
export type BarSegmentTone = 'known' | 'empty' | 'unknown';

export type BarSegment = {
  units: number;
  label: string | null;
  tone: BarSegmentTone;
};

export type BarModelRow = {
  label: string | null;
  segments: BarSegment[];
  braceLabel: string | null;
};

export type BarModelDiagram = {
  kind: 'bar_model';
  caption: string;
  rows: BarModelRow[];
};

export type PartsPictureDiagram = {
  kind: 'picture';
  layout: 'parts';
  caption: string;
  parts: number;
  shadedParts: number;
  label: string | null;
};

export type GroupsPictureDiagram = {
  kind: 'picture';
  layout: 'groups';
  caption: string;
  shape: DiagramShape;
  groups: { count: number; label: string | null }[];
};

export type QuestionDiagram = BarModelDiagram | PartsPictureDiagram | GroupsPictureDiagram;

export const DIAGRAM_LIMITS = {
  captionLength: 80,
  labelLength: 24,
  rows: 3,
  segmentsPerRow: 12,
  segmentUnits: 1_000_000,
  parts: 12,
  minParts: 2,
  groups: 12,
  shapesPerGroup: 12,
} as const;

const SHAPES: readonly DiagramShape[] = ['circle', 'square', 'triangle'];
const TONES: readonly BarSegmentTone[] = ['known', 'empty', 'unknown'];

function readText(value: unknown, maxLength: number): string | null {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength ? value : null;
}

function readOptionalText(value: unknown, maxLength: number): string | null | undefined {
  if (value === null) return null;
  return readText(value, maxLength) ?? undefined;
}

function readInteger(value: unknown, min: number, max: number): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readSegment(value: unknown): BarSegment | null {
  if (!isRecord(value)) return null;
  const units = readInteger(value.units, 1, DIAGRAM_LIMITS.segmentUnits);
  const label = readOptionalText(value.label, DIAGRAM_LIMITS.labelLength);
  const tone = TONES.find((candidate) => candidate === value.tone);
  if (units === null || label === undefined || tone === undefined) return null;
  return { units, label, tone };
}

function readRow(value: unknown): BarModelRow | null {
  if (!isRecord(value)) return null;
  const label = readOptionalText(value.label, DIAGRAM_LIMITS.labelLength);
  const braceLabel = readOptionalText(value.braceLabel, DIAGRAM_LIMITS.labelLength);
  if (label === undefined || braceLabel === undefined) return null;
  if (!Array.isArray(value.segments) || value.segments.length === 0) return null;
  if (value.segments.length > DIAGRAM_LIMITS.segmentsPerRow) return null;
  const segments: BarSegment[] = [];
  for (const candidate of value.segments) {
    const segment = readSegment(candidate);
    if (!segment) return null;
    segments.push(segment);
  }
  return { label, segments, braceLabel };
}

function readBarModel(value: Record<string, unknown>): BarModelDiagram | null {
  const caption = readText(value.caption, DIAGRAM_LIMITS.captionLength);
  if (caption === null) return null;
  if (!Array.isArray(value.rows) || value.rows.length === 0) return null;
  if (value.rows.length > DIAGRAM_LIMITS.rows) return null;
  const rows: BarModelRow[] = [];
  for (const candidate of value.rows) {
    const row = readRow(candidate);
    if (!row) return null;
    rows.push(row);
  }
  return { kind: 'bar_model', caption, rows };
}

function readPartsPicture(value: Record<string, unknown>): PartsPictureDiagram | null {
  const caption = readText(value.caption, DIAGRAM_LIMITS.captionLength);
  const parts = readInteger(value.parts, DIAGRAM_LIMITS.minParts, DIAGRAM_LIMITS.parts);
  const shadedParts = readInteger(value.shadedParts, 0, DIAGRAM_LIMITS.parts);
  const label = readOptionalText(value.label, DIAGRAM_LIMITS.labelLength);
  if (caption === null || parts === null || shadedParts === null || label === undefined) return null;
  if (shadedParts > parts) return null;
  return { kind: 'picture', layout: 'parts', caption, parts, shadedParts, label };
}

function readGroupsPicture(value: Record<string, unknown>): GroupsPictureDiagram | null {
  const caption = readText(value.caption, DIAGRAM_LIMITS.captionLength);
  const shape = SHAPES.find((candidate) => candidate === value.shape);
  if (caption === null || shape === undefined) return null;
  if (!Array.isArray(value.groups) || value.groups.length === 0) return null;
  if (value.groups.length > DIAGRAM_LIMITS.groups) return null;
  const groups: { count: number; label: string | null }[] = [];
  for (const candidate of value.groups) {
    if (!isRecord(candidate)) return null;
    const count = readInteger(candidate.count, 1, DIAGRAM_LIMITS.shapesPerGroup);
    const label = readOptionalText(candidate.label, DIAGRAM_LIMITS.labelLength);
    if (count === null || label === undefined) return null;
    groups.push({ count, label });
  }
  return { kind: 'picture', layout: 'groups', caption, shape, groups };
}

/**
 * Reads a diagram from untrusted data. Anything outside the drawing limits is dropped
 * whole, so a stored or generated value can never produce an unreadable picture.
 */
export function readQuestionDiagram(value: unknown): QuestionDiagram | null {
  if (!isRecord(value)) return null;
  if (value.kind === 'bar_model') return readBarModel(value);
  if (value.kind === 'picture') {
    if (value.layout === 'parts') return readPartsPicture(value);
    if (value.layout === 'groups') return readGroupsPicture(value);
  }
  return null;
}

export function describeDiagram(diagram: QuestionDiagram): string {
  if (diagram.kind === 'bar_model') {
    const bars = diagram.rows.map((row, index) => {
      const parts = row.segments.map((segment) => segment.tone === 'unknown' ? 'unknown part' : `${segment.units} units`).join(' and ');
      const brace = row.braceLabel === null ? '' : row.braceLabel === '?' ? ', total unknown' : `, total ${row.braceLabel}`;
      return `bar ${index + 1} shows ${parts}${brace}`;
    });
    return `Bar model: ${bars.join('; ')}. ${diagram.caption}`;
  }
  if (diagram.layout === 'parts') {
    return `Picture: ${diagram.parts} equal parts with ${diagram.shadedParts} shaded. ${diagram.caption}`;
  }
  const total = diagram.groups.reduce((sum, group) => sum + group.count, 0);
  return `Picture: ${diagram.groups.length} groups holding ${total} shapes. ${diagram.caption}`;
}

export function sumBarModel(partA: number, partB: number): BarModelDiagram | null {
  if (!Number.isInteger(partA) || !Number.isInteger(partB) || partA < 1 || partB < 1) return null;
  if (partA > DIAGRAM_LIMITS.segmentUnits || partB > DIAGRAM_LIMITS.segmentUnits) return null;
  return {
    kind: 'bar_model',
    caption: 'The two parts make the whole. Find the whole.',
    rows: [{
      label: null,
      segments: [
        { units: partA, label: String(partA), tone: 'known' },
        { units: partB, label: String(partB), tone: 'known' },
      ],
      braceLabel: '?',
    }],
  };
}

export function differenceBarModel(whole: number, knownPart: number): BarModelDiagram | null {
  const missing = whole - knownPart;
  if (!Number.isInteger(whole) || !Number.isInteger(knownPart)) return null;
  if (knownPart < 1 || missing < 1) return null;
  if (whole > DIAGRAM_LIMITS.segmentUnits) return null;
  return {
    kind: 'bar_model',
    caption: 'One part is known. Find the other part.',
    rows: [{
      label: null,
      segments: [
        { units: knownPart, label: String(knownPart), tone: 'known' },
        { units: missing, label: null, tone: 'unknown' },
      ],
      braceLabel: String(whole),
    }],
  };
}

export function fractionSumBars(firstNumerator: number, denominator: number, secondNumerator: number): BarModelDiagram | null {
  if (!Number.isInteger(denominator) || denominator < DIAGRAM_LIMITS.minParts || denominator > DIAGRAM_LIMITS.parts) return null;
  if (!Number.isInteger(firstNumerator) || firstNumerator < 0 || firstNumerator > denominator) return null;
  if (!Number.isInteger(secondNumerator) || secondNumerator < 0 || secondNumerator > denominator) return null;
  const bar = (shaded: number, label: string): BarModelRow => ({
    label,
    segments: Array.from({ length: denominator }, (_unused, index) => ({
      units: 1,
      label: null,
      tone: index < shaded ? 'known' : 'empty',
    })),
    braceLabel: null,
  });
  return {
    kind: 'bar_model',
    caption: `Each bar is split into ${denominator} equal parts. Find the sum.`,
    rows: [
      bar(firstNumerator, `${firstNumerator}/${denominator}`),
      bar(secondNumerator, `${secondNumerator}/${denominator}`),
      { label: 'Sum', segments: [{ units: 1, label: null, tone: 'unknown' }], braceLabel: '?' },
    ],
  };
}

export function ratioBars(firstPart: number, secondPart: number, total: number): BarModelDiagram | null {
  if (!Number.isInteger(firstPart) || !Number.isInteger(secondPart)) return null;
  if (firstPart < 1 || secondPart < 1) return null;
  if (!Number.isInteger(total) || total < 1 || total > DIAGRAM_LIMITS.segmentUnits * DIAGRAM_LIMITS.segmentsPerRow) return null;
  return {
    kind: 'bar_model',
    caption: `The two bars compare ${firstPart} equal parts with ${secondPart} equal parts. The total is ${total}.`,
    rows: [
      { label: 'First part', segments: [{ units: firstPart, label: `${firstPart} parts`, tone: 'known' }], braceLabel: '?' },
      { label: 'Second part', segments: [{ units: secondPart, label: `${secondPart} parts`, tone: 'known' }], braceLabel: null },
    ],
  };
}

export function equalGroupsPicture(groups: number, perGroup: number, shape: DiagramShape = 'circle'): GroupsPictureDiagram | null {
  if (!Number.isInteger(groups) || groups < 1 || groups > DIAGRAM_LIMITS.groups) return null;
  if (!Number.isInteger(perGroup) || perGroup < 1 || perGroup > DIAGRAM_LIMITS.shapesPerGroup) return null;
  return {
    kind: 'picture',
    layout: 'groups',
    caption: `${groups} equal groups with ${perGroup} in each group. Find the total.`,
    shape,
    groups: Array.from({ length: groups }, (_unused, index) => ({ count: perGroup, label: `Group ${index + 1}` })),
  };
}

export function sharedIntoGroupsBarModel(groups: number, total: number): BarModelDiagram | null {
  if (!Number.isInteger(groups) || groups < 1 || groups > DIAGRAM_LIMITS.segmentsPerRow) return null;
  if (!Number.isInteger(total) || total < 1 || total > DIAGRAM_LIMITS.segmentUnits) return null;
  return {
    kind: 'bar_model',
    caption: `The whole is shared into ${groups} equal groups. Find one group.`,
    rows: [{
      label: null,
      segments: Array.from({ length: groups }, () => ({ units: 1, label: null, tone: 'unknown' })),
      braceLabel: String(total),
    }],
  };
}

export function fractionPartsPicture(shadedParts: number, parts: number, label: string | null = null): PartsPictureDiagram | null {
  if (!Number.isInteger(parts) || parts < DIAGRAM_LIMITS.minParts || parts > DIAGRAM_LIMITS.parts) return null;
  if (!Number.isInteger(shadedParts) || shadedParts < 0 || shadedParts > parts) return null;
  return {
    kind: 'picture',
    layout: 'parts',
    caption: `${parts} equal parts with ${shadedParts} shaded.`,
    parts,
    shadedParts,
    label,
  };
}
