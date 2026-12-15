import { findBearing, type CheckResult, type Status } from '@margin/engine';
import { useStore } from '../state/store';
import { show } from '../units';

export interface BearingRef {
  shaft: number;
  which: 'A' | 'B';
}

const RANK: Record<Status, number> = { fail: 3, incomplete: 2, marginal: 1, pass: 0 };
export function worst(checks: CheckResult[]): Status {
  if (checks.length === 0) return 'incomplete';
  return checks.reduce<Status>((a, c) => (RANK[c.status] > RANK[a] ? c.status : a), 'pass');
}

const W = 920; // drawing width for the axial span, px
const LEFT = 170; // label column
const RIGHT = 150;
const PITCH = 170; // vertical distance between shaft centre lines, px
const TOP = 100;

/**
 * Unfolded side view of the gearbox, not to scale. Shafts are evenly spaced; axial positions are
 * stretched to the drawing width. Mating gears are drawn in proportion to their pitch radii so they
 * touch at the pitch line. Bearing boxes are sized from catalog dimensions (scaled).
 */
export function Schematic({
  selected,
  onSelect,
}: {
  selected: BearingRef | null;
  onSelect: (b: BearingRef) => void;
}) {
  const { design, evaluation } = useStore();
  const { shafts, stages } = design;
  const zs: number[] = [];
  shafts.forEach((sh) => {
    zs.push(sh.bearingA.position, sh.bearingB.position);
    sh.externalLoads.forEach((l) => zs.push(l.position));
    if (sh.gearPosition !== null) zs.push(sh.gearPosition);
    if (sh.pinionPosition !== null) zs.push(sh.pinionPosition);
  });
  const finite = zs.filter(Number.isFinite);
  const zMin = Math.min(...finite, 0) - 0.01;
  const zMax = Math.max(...finite, 0.05) + 0.01;
  const sx = W / (zMax - zMin);
  const X = (z: number) => LEFT + (z - zMin) * sx;
  const Y = (i: number) => TOP + i * PITCH;
  const lastStage = stages[stages.length - 1];
  const bottomGear = lastStage
    ? PITCH * (lastStage.gearTeeth / (lastStage.pinionTeeth + lastStage.gearTeeth))
    : 0;
  const height = TOP + (shafts.length - 1) * PITCH + Math.max(80, bottomGear + 16);
  const width = LEFT + W + RIGHT;
  const maxD = Math.max(
    0.03,
    ...shafts.flatMap((sh) =>
      [sh.bearingA, sh.bearingB].map((b) => findBearing(b.designation)?.outerDiameter ?? 0.04),
    ),
  );
  const bScale = 56 / maxD; // px per metre for bearing boxes (largest bearing 56 px tall)
  const checksFor = (prefix: string) => evaluation.checks.filter((c) => c.id.startsWith(prefix));
  const loads = evaluation.shaftLoads;

  const gearRect = (
    i: number,
    z: number,
    faceWidth: number,
    rDraw: number,
    st: Status,
    title: string,
    testId: string,
  ) => {
    const w = Math.max(10, faceWidth * sx);
    return (
      <rect
        className={`sch-gear s-${st}`}
        x={X(z) - w / 2}
        y={Y(i) - rDraw}
        width={w}
        height={2 * rDraw}
        data-testid={testId}
      >
        <title>{title}</title>
      </rect>
    );
  };

  return (
    <figure className="schematic">
      <div
        className="sch-scroll"
        tabIndex={0}
        role="region"
        aria-label="Schematic drawing (scrolls sideways on small screens)"
      >
        <svg
          viewBox={`0 0 ${width} ${height}`}
          role="group"
          aria-label="Gearbox schematic: shafts, gears, bearings and loads"
        >
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0 0L10 5L0 10z" fill="var(--accent)" />
            </marker>
          </defs>
          {shafts.map((sh, i) => {
            const y = Y(i);
            const za = Math.min(
              sh.bearingA.position,
              sh.bearingB.position,
              ...sh.externalLoads.map((l) => l.position),
              sh.gearPosition ?? Infinity,
              sh.pinionPosition ?? Infinity,
            );
            const zb = Math.max(
              sh.bearingA.position,
              sh.bearingB.position,
              ...sh.externalLoads.map((l) => l.position),
              sh.gearPosition ?? -Infinity,
              sh.pinionPosition ?? -Infinity,
            );
            const speed = evaluation.drivetrain.design?.shafts[i];
            return (
              <g key={sh.id}>
                <text x={16} y={y - 4} className="sch-label">
                  {sh.label}
                </text>
                {speed ? (
                  <text x={16} y={y + 14} className="sch-sub">
                    {`${show(design.units, speed.speed, 'speed', undefined, 3)} · ${show(design.units, speed.torque, 'torque', undefined, 3)}`}
                  </text>
                ) : null}
                <line x1={X(za) - 14} x2={X(zb) + 14} y1={y} y2={y} className="shaft-line" />
              </g>
            );
          })}
          {/* gears: stage k pinion on shaft k, gear on shaft k+1; drawn radii sum to the shaft pitch */}
          {stages.map((s, k) => {
            const rp = s.pinionTeeth / (s.pinionTeeth + s.gearTeeth);
            const rDrawP = PITCH * rp;
            const rDrawG = PITCH * (1 - rp);
            const zp = shafts[k]?.pinionPosition;
            const zg = shafts[k + 1]?.gearPosition;
            const stP = worst(checksFor(`gear-${s.id}-pinion-`));
            const stG = worst(checksFor(`gear-${s.id}-gear-`));
            const rating = evaluation.stageRatings[k];
            return (
              <g key={s.id}>
                {zg !== null && zg !== undefined
                  ? gearRect(
                      k + 1,
                      zg,
                      s.faceWidth,
                      rDrawG,
                      stG,
                      `${s.label} gear, ${s.gearTeeth} teeth: ${stG}`,
                      `sch-gear-${k}`,
                    )
                  : null}
                {zp !== null && zp !== undefined
                  ? gearRect(
                      k,
                      zp,
                      s.faceWidth,
                      rDrawP,
                      stP,
                      `${s.label} pinion, ${s.pinionTeeth} teeth: ${stP}`,
                      `sch-pinion-${k}`,
                    )
                  : null}
                {zp !== null && zp !== undefined ? (
                  <text
                    x={X(zp) - Math.max(10, s.faceWidth * sx) / 2 - 8}
                    y={Y(k) + PITCH / 2 - 4}
                    className="sch-note"
                    textAnchor="end"
                  >
                    {`${s.label}: ${s.pinionTeeth}/${s.gearTeeth} teeth`}
                    {rating && rating.ok ? (
                      <tspan
                        x={X(zp) - Math.max(10, s.faceWidth * sx) / 2 - 8}
                        dy={15}
                      >{`W_t ${show(design.units, rating.Wt, 'force', undefined, 3)}`}</tspan>
                    ) : null}
                  </text>
                ) : null}
              </g>
            );
          })}
          {shafts.map((sh, i) => {
            const y = Y(i);
            const R = loads[i]?.reactions;
            return (
              <g key={`${sh.id}-b`}>
                {sh.externalLoads.map((l) => (
                  <g key={l.id} className="sch-load">
                    <line
                      x1={X(l.position)}
                      x2={X(l.position)}
                      y1={y - 58}
                      y2={y - 6}
                      markerEnd="url(#arrow)"
                    />
                    <text x={X(l.position)} y={y - 64} textAnchor="middle">
                      {`${l.label.replace(/\s*\(.*\)$/, '')}: ${show(design.units, l.magnitude, 'force', undefined, 3)}`}
                    </text>
                  </g>
                ))}
                {(['A', 'B'] as const).map((which) => {
                  const seat = which === 'A' ? sh.bearingA : sh.bearingB;
                  const spec = findBearing(seat.designation);
                  const h = (spec?.outerDiameter ?? 0.04) * bScale;
                  const w = Math.max(14, (spec?.width ?? 0.012) * bScale);
                  const st = worst(checksFor(`bearing-${sh.id}-${which}-`));
                  const sel = selected?.shaft === i && selected.which === which;
                  const react = R ? R[which].radial : NaN;
                  const cx = X(seat.position);
                  return (
                    <g
                      key={which}
                      className={`sch-bearing s-${st}${sel ? ' selected' : ''}`}
                      role="button"
                      tabIndex={0}
                      aria-pressed={sel}
                      data-testid={`bearing-${i}-${which}`}
                      data-status={st}
                      aria-label={`${sh.label} bearing ${which}, ${seat.designation}, status ${st}. Select to swap.`}
                      onClick={() => onSelect({ shaft: i, which })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelect({ shaft: i, which });
                        }
                      }}
                    >
                      <rect x={cx - w / 2} y={y - h / 2} width={w} height={h} />
                      <path
                        d={`M${cx - w / 2} ${y - h / 2}L${cx + w / 2} ${y + h / 2}M${cx + w / 2} ${y - h / 2}L${cx - w / 2} ${y + h / 2}`}
                        className="x"
                      />
                      <text x={cx} y={y + h / 2 + 16} textAnchor="middle" className="sch-bname">
                        {`${which} · ${seat.designation}`}
                      </text>
                      {Number.isFinite(react) ? (
                        <text x={cx} y={y + h / 2 + 31} textAnchor="middle">
                          {`R ${show(design.units, react, 'force', undefined, 3)}`}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption>
        Unfolded side view, not to scale: shafts evenly spaced, gears drawn in proportion to their
        pitch diameters. Colours and outlines show each part&apos;s worst check (solid green pass,
        amber marginal, red dashed or thick fail). Select a bearing to swap it.
      </figcaption>
    </figure>
  );
}
