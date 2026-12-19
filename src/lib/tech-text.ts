export interface TechTextOptions {
  text?: string;
  fontFamily?: string;
  fontWeight?: number;
  fontSize?: number;
  letterSpacing?: number;
  color?: string;
  accentColor?: string;
  align?: 'left' | 'center' | 'right';
  reach?: number;
  softness?: number;
  dashLength?: number;
  dashGap?: number;
  strokeWidth?: number;
  lineStyle?: 'dashed' | 'solid';
  reveal?: 'area' | 'letter' | 'off';
  specks?: number;
  selection?: boolean;
  labels?: boolean;
  draggable?: boolean;
  bounce?: number;
  sweep?: boolean;
  speed?: number;
  clickKick?: boolean;
  intro?: 'none' | 'type' | 'assemble' | 'metrics';
  introDuration?: number;
  guides?: boolean;
}

type Settings = Required<TechTextOptions>;

interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface SpriteArt {
  canvas: HTMLCanvasElement;
  left: number;
  top: number;
}

interface GlyphItem {
  char: string;
  index: number;
  x: number;
  box: Box;
  offsetX: number;
  offsetY: number;
  vx: number;
  vy: number;
  outline: number;
  shown: number;
  fill: SpriteArt;
  dashes: SpriteArt;
}

interface MetricLine {
  y: number;
  label: string;
}

interface WordMetrics {
  size: number;
  baseline: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  lines: MetricLine[];
}

interface PendingKick {
  index: number;
  at: number;
  velocity: number;
}

const DEFAULT_SETTINGS: Settings = {
  text: 'alvainds',
  fontFamily: '',
  fontWeight: 600,
  fontSize: 150,
  letterSpacing: -0.05,
  color: 'currentColor',
  accentColor: 'currentColor',
  align: 'center',
  reach: 200,
  softness: 0.7,
  dashLength: 4,
  dashGap: 2,
  strokeWidth: 1.5,
  lineStyle: 'dashed',
  reveal: 'letter',
  specks: 15,
  selection: true,
  labels: true,
  draggable: true,
  bounce: 0.4,
  sweep: true,
  speed: 1,
  clickKick: true,
  intro: 'none',
  introDuration: 2,
  guides: false,
};

const LABEL_FONT = '10px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
const SPRING_K = 320;
const INTRO_DELAY = 0.15;
const KICK_DECAY = 0.62;
const INHERIT_RE = /^(currentcolor|inherit)$/i;

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, Number(v) || 0));
}

function approach(current: number, target: number, dt: number, tau: number): number {
  return current + (target - current) * (1 - Math.exp(-dt / tau));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hashNoise(...nums: number[]): number {
  let h = 2166136261;
  for (const n of nums) {
    h = Math.imul(h ^ (n | 0), 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 0x5bd1e995);
    h ^= h >>> 15;
  }
  return (h >>> 0) / 4294967296;
}

function formatSigned(v: number): string {
  if (v > 0) return `+${v}`;
  if (v < 0) return `-${Math.abs(v)}`;
  return '0';
}

export function mountTechText(container: HTMLElement, options: TechTextOptions = {}): () => void {
  const canvas = container.querySelector<HTMLCanvasElement>('.tech-text-canvas');
  const ctx = canvas?.getContext('2d');
  const probeCanvas = document.createElement('canvas');
  const probeCtx = probeCanvas.getContext('2d');
  if (!canvas || !ctx || !probeCtx) return () => {};

  const s: Settings = { ...DEFAULT_SETTINGS, ...options };
  const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

  let width = 1;
  let height = 1;
  let dpr = 1;
  let rafId = 0;
  let lastTime = performance.now();
  let visible = false;
  let alive = true;
  let sizeDirty = true;
  let layoutKey = '';
  let loadedFontSpec = '';
  let fontsReady = !document.fonts;

  let word: WordMetrics | null = null;
  let glyphs: GlyphItem[] = [];
  let sweepClock = 0;
  let pulseClock = 0;
  let introClock = 0;
  let introducing = s.intro !== 'none' && !reducedMotion;
  let placed = false;
  let presence = 0;
  let guideAlpha = 0;
  let draggingIdx = -1;
  let activeCursor = '';

  const pointer = { x: 0, y: 0, inside: false };
  const grab = { x: 0, y: 0 };
  const lens = { x: 0, y: 0 };
  const press = { x: 0, y: 0, time: 0, index: -1 };
  const frame = { x1: 0, y1: 0, x2: 0, y2: 0, alpha: 0, index: -1 };
  const kicks: PendingKick[] = [];

  const wake = () => {
    if (rafId || !visible || !alive) return;
    lastTime = performance.now();
    rafId = requestAnimationFrame(tick);
  };

  const invalidateLayout = () => {
    layoutKey = '';
    wake();
  };

  const onFontsReady = () => {
    fontsReady = true;
    invalidateLayout();
  };

  const getFontFamily = () => s.fontFamily || getComputedStyle(container).fontFamily || 'sans-serif';
  const getFontSpec = (size: number) => `${s.fontWeight} ${size}px ${getFontFamily()}`;

  const resolveColors = () => {
    const computedColor = getComputedStyle(container).color || '#ffffff';
    const resolve = (val: string) => (!val || INHERIT_RE.test(val.trim()) ? computedColor : val);
    return { ink: resolve(s.color), accent: resolve(s.accentColor) };
  };

  const applyCanvasFont = (target: CanvasRenderingContext2D, size: number) => {
    target.font = getFontSpec(size);
    const ctxWithSpacing = target as CanvasRenderingContext2D & { letterSpacing?: string };
    if ('letterSpacing' in ctxWithSpacing) {
      ctxWithSpacing.letterSpacing = `${s.letterSpacing * size}px`;
    }
    target.textAlign = 'left';
    target.textBaseline = 'alphabetic';
  };

  const buildSprite = (
    view: WordMetrics,
    char: string,
    gx: number,
    box: Box,
    isOutline: boolean,
    ink: string
  ): SpriteArt => {
    const pad = Math.ceil(s.strokeWidth * 2 + 4);
    const left = box.x1 - pad;
    const top = box.y1 - pad;
    const w = box.x2 - box.x1 + pad * 2;
    const h = box.y2 - box.y1 + pad * 2;

    const offscreen = document.createElement('canvas');
    offscreen.width = Math.max(1, Math.ceil(w * dpr));
    offscreen.height = Math.max(1, Math.ceil(h * dpr));
    const c = offscreen.getContext('2d');
    if (!c) return { canvas: offscreen, left, top };

    c.setTransform(dpr, 0, 0, dpr, -left * dpr, -top * dpr);
    applyCanvasFont(c, view.size);

    if (isOutline) {
      c.lineJoin = 'round';
      c.lineWidth = s.strokeWidth * 2;
      c.lineCap = 'butt';
      c.strokeStyle = ink;
      if (s.lineStyle !== 'solid') {
        c.setLineDash([Math.max(1, s.dashLength), Math.max(1, s.dashGap)]);
      }
      c.strokeText(char, gx, view.baseline);
      c.setLineDash([]);
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = '#000000';
      c.fillText(char, gx, view.baseline);
      c.globalCompositeOperation = 'source-over';
    } else {
      c.fillStyle = ink;
      c.fillText(char, gx, view.baseline);
    }

    return { canvas: offscreen, left, top };
  };

  const ensureLayout = (ink: string): WordMetrics => {
    const key = [
      s.text,
      getFontFamily(),
      s.fontWeight,
      s.fontSize,
      s.letterSpacing,
      s.align,
      ink,
      s.dashLength,
      s.dashGap,
      s.strokeWidth,
      s.lineStyle,
      width,
      height,
      dpr,
    ].join('|');

    if (key === layoutKey && word) return word;
    layoutKey = key;

    const wantedFont = getFontSpec(64);
    if (document.fonts && wantedFont !== loadedFontSpec) {
      loadedFontSpec = wantedFont;
      document.fonts.load(wantedFont, s.text).then(invalidateLayout, invalidateLayout);
    }

    applyCanvasFont(probeCtx, s.fontSize);
    let measured = probeCtx.measureText(s.text);
    const fitScale = Math.min(
      1,
      (width * 0.9) / Math.max(measured.actualBoundingBoxLeft + measured.actualBoundingBoxRight, 1),
      (height * 0.66) / Math.max(measured.actualBoundingBoxAscent + measured.actualBoundingBoxDescent, 1)
    );
    const size = s.fontSize * fitScale;

    applyCanvasFont(probeCtx, size);
    measured = probeCtx.measureText(s.text);

    const inkWidth = measured.actualBoundingBoxLeft + measured.actualBoundingBoxRight;
    const inkHeight = measured.actualBoundingBoxAscent + measured.actualBoundingBoxDescent;
    const margin = s.align === 'center' ? width * 0.05 : Math.min(14, width * 0.05);
    const startX =
      s.align === 'left'
        ? margin
        : s.align === 'right'
          ? width - margin - inkWidth
          : (width - inkWidth) / 2;

    const originX = startX + measured.actualBoundingBoxLeft;
    const baseline = (height - inkHeight) / 2 + measured.actualBoundingBoxAscent;
    const xHeight = baseline - probeCtx.measureText('x').actualBoundingBoxAscent;
    const capHeight = baseline - probeCtx.measureText('H').actualBoundingBoxAscent;
    const ascender = baseline - probeCtx.measureText('d').actualBoundingBoxAscent;
    const descender = baseline + probeCtx.measureText('p').actualBoundingBoxDescent;

    const nextWord: WordMetrics = {
      size,
      baseline,
      left: originX - measured.actualBoundingBoxLeft,
      right: originX + measured.actualBoundingBoxRight,
      top: baseline - measured.actualBoundingBoxAscent,
      bottom: baseline + measured.actualBoundingBoxDescent,
      lines: [
        { y: baseline, label: 'baseline' },
        { y: xHeight, label: 'x-height' },
        { y: capHeight, label: 'cap height' },
        ...(capHeight - ascender > Math.max(11, size * 0.06) ? [{ y: ascender, label: 'ascender' }] : []),
        { y: descender, label: 'descender' },
      ],
    };
    word = nextWord;

    const previous = glyphs;
    glyphs = [];
    let prefix = '';
    Array.from(s.text).forEach((char, idx) => {
      prefix += char;
      const own = probeCtx.measureText(char);
      const gx = originX + probeCtx.measureText(prefix).width - own.width;
      if (!char.trim()) return;

      const box: Box = {
        x1: gx - own.actualBoundingBoxLeft,
        y1: baseline - own.actualBoundingBoxAscent,
        x2: gx + own.actualBoundingBoxRight,
        y2: baseline + own.actualBoundingBoxDescent,
      };
      const prev = previous[glyphs.length];
      const keepState = prev?.char === char && prev.index === idx;

      glyphs.push({
        char,
        index: idx,
        x: gx,
        box,
        offsetX: keepState ? prev.offsetX : 0,
        offsetY: keepState ? prev.offsetY : 0,
        vx: keepState ? prev.vx : 0,
        vy: keepState ? prev.vy : 0,
        outline: keepState ? prev.outline : 0,
        shown: keepState ? prev.shown : 1,
        fill: buildSprite(nextWord, char, gx, box, false, ink),
        dashes: buildSprite(nextWord, char, gx, box, true, ink),
      });
    });

    if (draggingIdx >= 0 && glyphs[draggingIdx]?.index !== previous[draggingIdx]?.index) {
      draggingIdx = -1;
    }
    if (frame.index >= 0 && glyphs[frame.index]?.char !== previous[frame.index]?.char) {
      frame.index = -1;
    }

    return nextWord;
  };

  const findGlyphAt = (px: number, py: number): number => {
    if (!word || py < word.top - 24 || py > word.bottom + 24) return -1;
    let bestIdx = -1;
    let bestDist = Infinity;
    glyphs.forEach((g, i) => {
      const x1 = g.box.x1 + g.offsetX;
      const x2 = g.box.x2 + g.offsetX;
      const dist = px < x1 ? x1 - px : px > x2 ? px - x2 : 0;
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    });
    return bestDist < 28 ? bestIdx : -1;
  };

  const crisp = (v: number) => (Math.round(v * dpr) + 0.5) / dpr;

  const blitSprite = (target: CanvasRenderingContext2D, art: SpriteArt, dx: number, dy: number) => {
    target.drawImage(art.canvas, Math.round((art.left + dx) * dpr), Math.round((art.top + dy) * dpr));
  };

  const perimeterPoint = (dist: number, w: number, h: number): [number, number, number, number] => {
    const perim = 2 * (w + h);
    let d = ((dist % perim) + perim) % perim;
    if (d < w) return [frame.x1 + d, frame.y1, 0, -1];
    d -= w;
    if (d < h) return [frame.x2, frame.y1 + d, 1, 0];
    d -= h;
    if (d < w) return [frame.x2 - d, frame.y2, 0, 1];
    d -= w;
    return [frame.x1, frame.y2 - d, -1, 0];
  };

  const drawSpecks = (alpha: number, accent: string) => {
    const w = frame.x2 - frame.x1;
    const h = frame.y2 - frame.y1;
    if (w < 2 || h < 2) return;

    const perim = 2 * (w + h);
    const seed = frame.index + 1;
    const grid = 3;
    ctx.fillStyle = accent;
    ctx.strokeStyle = accent;

    for (let k = 0; k < s.specks; k++) {
      const period = 0.5 + hashNoise(seed, k, 11) * 1.2;
      const t = pulseClock / period + hashNoise(seed, k, 17);
      const cycle = Math.floor(t);
      const life = t - cycle;
      if (life > 0.7) continue;

      const [px, py, nx, ny] = perimeterPoint(hashNoise(seed, k, cycle) * perim, w, h);
      const pick = hashNoise(seed, k, cycle, 2);
      const size = pick < 0.46 ? 2 : pick < 0.7 ? 3 : pick < 0.84 ? 5 : pick < 0.94 ? 8 : 11;
      const isLarge = size >= 8;
      const offsetOut = (isLarge ? 9 : 4) + Math.floor(hashNoise(seed, k, cycle, 1) * 5) * grid;
      const sx = frame.x1 + Math.round((px + nx * offsetOut - frame.x1) / grid) * grid;
      const sy = frame.y1 + Math.round((py + ny * offsetOut - frame.y1) / grid) * grid;
      const tone = hashNoise(seed, k, cycle, 3);
      const blink = life < 0.06 || (life > 0.32 && life < 0.36) ? 0.35 : 1;

      ctx.globalAlpha = alpha * (isLarge ? 0.3 + 0.4 * tone : 0.3 + 0.6 * tone) * blink;
      const rx = Math.round(sx - size / 2);
      const ry = Math.round(sy - size / 2);
      if (tone < 0.26 || (isLarge && tone < 0.78)) {
        ctx.strokeRect(rx + 0.5, ry + 0.5, size, size);
        if (isLarge && tone > 0.5) ctx.fillRect(Math.round(sx) - 1, Math.round(sy) - 1, 2, 2);
      } else {
        ctx.fillRect(rx, ry, size, size);
      }
    }

    for (let j = 0; j < 2; j++) {
      const head = (pulseClock * 0.42 * s.speed + j * 0.5) * perim;
      for (let i = 0; i < 4; i++) {
        const [tx, ty] = perimeterPoint(head - i * 6, w, h);
        const dotSize = i === 0 ? 3 : 2;
        ctx.globalAlpha = alpha * [0.95, 0.55, 0.32, 0.16][i];
        ctx.fillRect(Math.round(tx - dotSize / 2), Math.round(ty - dotSize / 2), dotSize, dotSize);
      }
    }
    ctx.globalAlpha = 1;
  };

  const drawSelectionFrame = (accent: string) => {
    const glyph = glyphs[frame.index];
    if (!glyph || frame.alpha < 0.01) return;

    const a = frame.alpha;
    const x1 = crisp(frame.x1);
    const y1 = crisp(frame.y1);
    const x2 = crisp(frame.x2);
    const y2 = crisp(frame.y2);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = accent;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1;

    const moved = Math.hypot(glyph.offsetX, glyph.offsetY);
    if (moved > 1) {
      const hx = (glyph.box.x1 + glyph.box.x2) / 2;
      const hy = (glyph.box.y1 + glyph.box.y2) / 2;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(hx + glyph.offsetX, hy + glyph.offsetY);
      ctx.setLineDash([3, 4]);
      ctx.globalAlpha = 0.45 * a;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 0.7 * a;
      ctx.fillRect(Math.round(hx) - 2, Math.round(hy) - 2, 4, 4);
    }

    ctx.globalAlpha = 0.5 * a;
    ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);

    ctx.globalAlpha = 0.95 * a;
    const corners: [number, number][] = [
      [x1, y1],
      [x2, y1],
      [x2, y2],
      [x1, y2],
    ];
    for (const [cx, cy] of corners) {
      ctx.fillRect(Math.round(cx) - 2, Math.round(cy) - 2, 5, 5);
    }
    ctx.globalAlpha = 1;

    if (s.specks > 0) drawSpecks(a, accent);

    if (s.labels) {
      ctx.font = LABEL_FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.62 * a;
      const textLabel =
        moved > 1
          ? `${formatSigned(Math.round(glyph.offsetX))}, ${formatSigned(Math.round(-glyph.offsetY))}`
          : `${glyph.char}  ${Math.round(glyph.box.x2 - glyph.box.x1)} × ${Math.round(glyph.box.y2 - glyph.box.y1)}`;
      ctx.fillText(textLabel, Math.round(frame.x1), Math.round(frame.y1) - 7);
      ctx.globalAlpha = 1;
    }
  };

  const drawMetricGuides = (view: WordMetrics, accent: string, alpha: number) => {
    const pad = Math.max(12, view.size * 0.12);
    const x1 = Math.round(view.left - pad);
    const x2 = Math.round(view.right + pad);
    const showRight = width - x2 > x1;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    ctx.lineWidth = 1;
    ctx.font = LABEL_FONT;
    ctx.textBaseline = 'middle';
    ctx.textAlign = showRight ? 'left' : 'right';

    for (const line of view.lines) {
      const y = crisp(line.y);
      ctx.globalAlpha = alpha * 0.4;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.9;
      ctx.fillRect(x1 - 1, Math.round(line.y) - 1, 3, 3);
      ctx.fillRect(x2 - 1, Math.round(line.y) - 1, 3, 3);

      if (s.labels) {
        ctx.globalAlpha = alpha * 0.62;
        ctx.fillText(line.label, showRight ? x2 + 8 : x1 - 8, Math.round(line.y));
      }
    }

    ctx.textAlign = 'left';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
  };

  const triggerKick = (index: number) => {
    const strength = (word ? word.size : 120) * 11;
    kicks.push({ index, at: pulseClock, velocity: strength });
    for (let d = 1; d < glyphs.length; d++) {
      const velocity = strength * Math.pow(KICK_DECAY, d);
      if (velocity < 30) break;
      for (const neighbor of [index - d, index + d]) {
        if (neighbor >= 0 && neighbor < glyphs.length) {
          kicks.push({ index: neighbor, at: pulseClock + d * 0.055, velocity });
        }
      }
    }
    wake();
  };

  const tick = (now: number) => {
    rafId = 0;

    if (sizeDirty) {
      sizeDirty = false;
      width = Math.max(1, container.clientWidth);
      height = Math.max(1, container.clientHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.round(width * dpr);
      const ph = Math.round(height * dpr);
      if (canvas.width !== pw) canvas.width = pw;
      if (canvas.height !== ph) canvas.height = ph;
    }

    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    const { ink, accent } = resolveColors();
    const view = ensureLayout(ink);
    const damping = 2 * Math.sqrt(SPRING_K) * (1 - clamp01(s.bounce) * 0.96);

    const introEnabled = s.intro !== 'none' && !reducedMotion && glyphs.length > 0;
    if (introEnabled && fontsReady) introClock += dt;
    const progress = introEnabled ? clamp01((introClock - INTRO_DELAY) / Math.max(0.3, s.introDuration)) : 1;
    introducing = introEnabled && progress < 1;

    const sweeping = !introducing && s.sweep && !reducedMotion && !pointer.inside && draggingIdx < 0;
    if (sweeping) sweepClock += dt * s.speed;
    pulseClock += dt;

    let targetX = pointer.x;
    let targetY = pointer.y;
    if (sweeping) {
      targetX = view.left + (view.right - view.left) * (0.5 - 0.5 * Math.cos(sweepClock * 0.45));
      targetY = view.top + (view.bottom - view.top) * (0.45 + 0.1 * Math.sin(sweepClock * 0.8));
    }

    const active = !introducing && (pointer.inside || sweeping || draggingIdx >= 0);
    if (active && !placed) {
      lens.x = targetX;
      lens.y = targetY;
    }
    if (active) {
      const lag = pointer.inside ? 0.05 : 0.22;
      lens.x = approach(lens.x, targetX, dt, lag);
      lens.y = approach(lens.y, targetY, dt, lag);
    }
    placed = active;
    presence = approach(presence, s.reveal === 'area' && active && draggingIdx < 0 ? 1 : 0, dt, 0.16);

    for (let k = kicks.length - 1; k >= 0; k--) {
      if (kicks[k].at > pulseClock) continue;
      const g = glyphs[kicks[k].index];
      if (g) g.vy -= kicks[k].velocity;
      kicks.splice(k, 1);
    }

    let moving = false;
    glyphs.forEach((g, i) => {
      if (i === draggingIdx) {
        g.offsetX = approach(g.offsetX, pointer.x - grab.x, dt, 0.03);
        g.offsetY = approach(g.offsetY, pointer.y - grab.y, dt, 0.03);
        g.vx = 0;
        g.vy = 0;
        moving = true;
        return;
      }
      if (Math.abs(g.offsetX) < 0.05 && Math.abs(g.offsetY) < 0.05 && Math.hypot(g.vx, g.vy) < 0.5) {
        g.offsetX = 0;
        g.offsetY = 0;
        g.vx = 0;
        g.vy = 0;
        return;
      }
      g.vx += (-SPRING_K * g.offsetX - damping * g.vx) * dt;
      g.vy += (-SPRING_K * g.offsetY - damping * g.vy) * dt;
      g.offsetX += g.vx * dt;
      g.offsetY += g.vy * dt;
      moving = true;
    });

    let typingIdx = -1;
    if (introducing && s.intro === 'type') {
      const step = 0.86 / glyphs.length;
      const cursorAt = Math.min(glyphs.length - 1, Math.floor(progress / step));
      typingIdx = progress < 0.93 ? cursorAt : -1;
      glyphs.forEach((g, i) => {
        g.shown = i < cursorAt ? 1 : i === cursorAt ? smoothstep(0, step * 0.3, progress - i * step) : 0;
      });
    } else {
      glyphs.forEach((g) => {
        g.shown = 1;
      });
    }

    const focusIdx = introducing
      ? typingIdx
      : draggingIdx >= 0
        ? draggingIdx
        : active
          ? findGlyphAt(lens.x, lens.y)
          : -1;

    if (focusIdx >= 0 && s.selection) {
      const g = glyphs[focusIdx];
      const bx1 = g.box.x1 + g.offsetX - 6;
      const by1 = g.box.y1 + g.offsetY - 6;
      const bx2 = g.box.x2 + g.offsetX + 6;
      const by2 = g.box.y2 + g.offsetY + 6;
      if (frame.index < 0 || frame.alpha < 0.02) {
        frame.x1 = bx1;
        frame.y1 = by1;
        frame.x2 = bx2;
        frame.y2 = by2;
      }
      const glide = focusIdx === draggingIdx ? 0.02 : 0.08;
      frame.x1 = approach(frame.x1, bx1, dt, glide);
      frame.y1 = approach(frame.y1, by1, dt, glide);
      frame.x2 = approach(frame.x2, bx2, dt, glide);
      frame.y2 = approach(frame.y2, by2, dt, glide);
      frame.index = focusIdx;
    }
    frame.alpha = approach(frame.alpha, focusIdx >= 0 && s.selection ? 1 : 0, dt, 0.1);

    glyphs.forEach((g, i) => {
      const targetOutline = introducing
        ? s.intro === 'type' && (i === typingIdx || (typingIdx >= 0 && i > typingIdx))
          ? 1
          : 0
        : s.reveal === 'letter' && i === focusIdx && i !== draggingIdx
          ? 1
          : 0;
      if (introducing && g.shown === 0) g.outline = targetOutline;
      g.outline = approach(g.outline, targetOutline, dt, 0.09);
      if (Math.abs(g.outline - targetOutline) > 0.002) moving = true;
      else g.outline = targetOutline;
    });

    guideAlpha = approach(guideAlpha, s.guides && !introducing && (focusIdx >= 0 || presence > 0.4) ? 1 : 0, dt, 0.14);

    const hovering = !introducing && focusIdx >= 0 && pointer.inside;
    const nextCursor =
      draggingIdx >= 0 ? 'grabbing' : hovering && s.draggable ? 'grab' : hovering && s.clickKick ? 'pointer' : '';
    if (nextCursor !== activeCursor) {
      activeCursor = nextCursor;
      container.style.cursor = nextCursor;
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (const g of glyphs) {
      const moved = Math.hypot(g.offsetX, g.offsetY);
      if (moved > 1) {
        ctx.globalAlpha = Math.min(1, moved / 24) * 0.55;
        blitSprite(ctx, g.dashes, 0, 0);
        ctx.globalAlpha = 1;
      }
    }

    if (guideAlpha > 0.005) {
      drawMetricGuides(view, accent, guideAlpha * 0.6);
    }

    for (const g of glyphs) {
      if (g.shown < 0.001) continue;
      if (g.outline < 0.999) {
        ctx.globalAlpha = (1 - g.outline) * g.shown;
        blitSprite(ctx, g.fill, g.offsetX, g.offsetY);
      }
      if (g.outline > 0.001) {
        ctx.globalAlpha = g.outline * g.shown;
        blitSprite(ctx, g.dashes, g.offsetX, g.offsetY);
      }
      ctx.globalAlpha = 1;
    }

    drawSelectionFrame(accent);

    const settling =
      moving ||
      introducing ||
      kicks.length > 0 ||
      (guideAlpha > 0.005 && guideAlpha < 0.995) ||
      (frame.alpha > 0.01 && frame.alpha < 0.99);

    if ((active || settling) && visible && alive) {
      rafId = requestAnimationFrame(tick);
    }
  };

  const updatePointer = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
  };

  const onPointerMove = (e: PointerEvent) => {
    updatePointer(e);
    pointer.inside = true;
    wake();
  };

  const onPointerLeave = () => {
    if (draggingIdx >= 0) return;
    pointer.inside = false;
    wake();
  };

  const onPointerDown = (e: PointerEvent) => {
    updatePointer(e);
    pointer.inside = true;
    const isPrimary = e.pointerType !== 'mouse' || e.button === 0;
    const idx = introducing || !isPrimary ? -1 : findGlyphAt(pointer.x, pointer.y);
    press.x = pointer.x;
    press.y = pointer.y;
    press.time = performance.now();
    press.index = idx;
    if (s.draggable && idx >= 0) {
      draggingIdx = idx;
      grab.x = pointer.x - glyphs[idx].offsetX;
      grab.y = pointer.y - glyphs[idx].offsetY;
      container.setPointerCapture?.(e.pointerId);
    }
    wake();
  };

  const onPointerUp = (e: PointerEvent) => {
    if (draggingIdx >= 0) {
      draggingIdx = -1;
      container.releasePointerCapture?.(e.pointerId);
      const rect = container.getBoundingClientRect();
      pointer.inside =
        e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
    }
    if (
      e.type === 'pointerup' &&
      press.index >= 0 &&
      s.clickKick &&
      !reducedMotion &&
      performance.now() - press.time < 450
    ) {
      const rect = container.getBoundingClientRect();
      if (Math.hypot(e.clientX - rect.left - press.x, e.clientY - rect.top - press.y) < 6) {
        triggerKick(press.index);
      }
    }
    press.index = -1;
    wake();
  };

  const onResize = () => {
    sizeDirty = true;
    wake();
  };

  container.addEventListener('pointermove', onPointerMove, { passive: true });
  container.addEventListener('pointerenter', onPointerMove, { passive: true });
  container.addEventListener('pointerdown', onPointerDown, { passive: true });
  container.addEventListener('pointerup', onPointerUp, { passive: true });
  container.addEventListener('pointercancel', onPointerUp, { passive: true });
  container.addEventListener('pointerleave', onPointerLeave, { passive: true });
  canvas.addEventListener('contextrestored', invalidateLayout);

  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(container);
  window.addEventListener('resize', onResize, { passive: true });

  const intersectionObserver = new IntersectionObserver(([entry]) => {
    visible = Boolean(entry?.isIntersecting);
    wake();
  });
  intersectionObserver.observe(container);

  const themeObserver = new MutationObserver(wake);
  for (const node of [document.documentElement, document.body]) {
    if (node) {
      themeObserver.observe(node, { attributes: true, attributeFilter: ['class', 'style', 'data-theme'] });
    }
  }

  const schemeQuery = window.matchMedia?.('(prefers-color-scheme: dark)');
  schemeQuery?.addEventListener?.('change', wake);
  if (document.fonts) document.fonts.ready.then(onFontsReady, onFontsReady);

  onResize();

  return () => {
    alive = false;
    cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    window.removeEventListener('resize', onResize);
    intersectionObserver.disconnect();
    themeObserver.disconnect();
    schemeQuery?.removeEventListener?.('change', wake);
    container.style.cursor = '';
    container.removeEventListener('pointermove', onPointerMove);
    container.removeEventListener('pointerenter', onPointerMove);
    container.removeEventListener('pointerdown', onPointerDown);
    container.removeEventListener('pointerup', onPointerUp);
    container.removeEventListener('pointercancel', onPointerUp);
    container.removeEventListener('pointerleave', onPointerLeave);
    canvas.removeEventListener('contextrestored', invalidateLayout);
  };
}
