import type {
  BarModelDiagram,
  GroupsPictureDiagram,
  PartsPictureDiagram,
  QuestionDiagram,
} from '../../shared/questionDiagram';
import { describeDiagram } from '../../shared/questionDiagram';
import '../styles/question-diagram.css';

const WIDTH = 300;
const BAR_HEIGHT = 26;
const ROW_HEIGHT = 62;
const SHAPE_SIZE = 13;
const SHAPE_GAP = 4;

function BarModel({ diagram }: { diagram: BarModelDiagram }) {
  const height = diagram.rows.length * ROW_HEIGHT;
  return (
    <svg viewBox={`0 0 ${WIDTH} ${height}`} className="mh-diagram-svg">
      {diagram.rows.map((row, rowIndex) => {
        const totalUnits = row.segments.reduce((sum, segment) => sum + segment.units, 0);
        const y = rowIndex * ROW_HEIGHT;
        let offset = 0;
        return (
          <g key={`row-${rowIndex}`}>
            {row.label && <text x={0} y={y + 10} className="mh-diagram-row-label">{row.label}</text>}
            {row.segments.map((segment, segmentIndex) => {
              const width = (segment.units / totalUnits) * WIDTH;
              const x = offset;
              offset += width;
              return (
                <g key={`segment-${rowIndex}-${segmentIndex}`}>
                  <rect
                    x={x}
                    y={y + 16}
                    width={width}
                    height={BAR_HEIGHT}
                    className={`mh-diagram-bar is-${segment.tone}`}
                  />
                  {segment.label && width >= 26 && (
                    <text x={x + width / 2} y={y + 16 + BAR_HEIGHT / 2 + 4} className="mh-diagram-bar-label">
                      {segment.label}
                    </text>
                  )}
                </g>
              );
            })}
            {row.braceLabel && (
              <text x={WIDTH / 2} y={y + 16 + BAR_HEIGHT + 16} className="mh-diagram-brace-label">
                {row.braceLabel}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function PartsPicture({ diagram }: { diagram: PartsPictureDiagram }) {
  const boxWidth = WIDTH / diagram.parts;
  return (
    <svg viewBox={`0 0 ${WIDTH} 40`} className="mh-diagram-svg">
      {Array.from({ length: diagram.parts }, (_unused, index) => (
        <rect
          key={`part-${index}`}
          x={index * boxWidth}
          y={6}
          width={boxWidth}
          height={28}
          className={`mh-diagram-part ${index < diagram.shadedParts ? 'is-known' : 'is-empty'}`}
        />
      ))}
    </svg>
  );
}

const GROUP_COLUMNS = 2;
const GROUP_CELL_WIDTH = 150;
const SHAPES_PER_LINE = 6;

function GroupShape({ shape, x, y }: { shape: GroupsPictureDiagram['shape']; x: number; y: number }) {
  const half = SHAPE_SIZE / 2;
  if (shape === 'square') {
    return <rect x={x} y={y} width={SHAPE_SIZE} height={SHAPE_SIZE} className="mh-diagram-shape" />;
  }
  if (shape === 'triangle') {
    return <polygon points={`${x + half},${y} ${x + SHAPE_SIZE},${y + SHAPE_SIZE} ${x},${y + SHAPE_SIZE}`} className="mh-diagram-shape" />;
  }
  return <circle cx={x + half} cy={y + half} r={half} className="mh-diagram-shape" />;
}

function GroupsPicture({ diagram }: { diagram: GroupsPictureDiagram }) {
  const lineHeight = SHAPE_SIZE + SHAPE_GAP;
  const linesPerGroup = Math.max(...diagram.groups.map((group) => Math.ceil(group.count / SHAPES_PER_LINE)));
  const cellHeight = linesPerGroup * lineHeight + 20;
  const rows = Math.ceil(diagram.groups.length / GROUP_COLUMNS);
  return (
    <svg viewBox={`0 0 ${WIDTH} ${rows * cellHeight}`} className="mh-diagram-svg">
      {diagram.groups.map((group, groupIndex) => {
        const cellX = (groupIndex % GROUP_COLUMNS) * GROUP_CELL_WIDTH;
        const cellY = Math.floor(groupIndex / GROUP_COLUMNS) * cellHeight + 10;
        return (
          <g key={`group-${groupIndex}`}>
            {Array.from({ length: group.count }, (_unused, shapeIndex) => (
              <GroupShape
                key={`group-${groupIndex}-shape-${shapeIndex}`}
                shape={diagram.shape}
                x={cellX + (shapeIndex % SHAPES_PER_LINE) * lineHeight}
                y={cellY + Math.floor(shapeIndex / SHAPES_PER_LINE) * lineHeight}
              />
            ))}
            {group.label && (
              <text x={cellX} y={cellY + linesPerGroup * lineHeight + 12} className="mh-diagram-row-label">
                {group.label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

export default function QuestionDiagramView({ diagram }: { diagram: QuestionDiagram }) {
  return (
    <figure className="mh-diagram" role="img" aria-label={describeDiagram(diagram)}>
      {diagram.kind === 'bar_model' && <BarModel diagram={diagram} />}
      {diagram.kind === 'picture' && diagram.layout === 'parts' && <PartsPicture diagram={diagram} />}
      {diagram.kind === 'picture' && diagram.layout === 'groups' && <GroupsPicture diagram={diagram} />}
      <figcaption className="mh-diagram-caption">
        {diagram.caption}
        {diagram.kind === 'picture' && diagram.layout === 'parts' && diagram.label ? ` ${diagram.label}` : ''}
      </figcaption>
    </figure>
  );
}
