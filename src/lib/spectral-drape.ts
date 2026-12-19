export interface SpectralDrapeOptions {
  /** Scales the grid density (1.0 = 190x190 desktop, 120x120 mobile). */
  density?: number;
  /** Base dot size in CSS pixels before perspective scaling. */
  dotSize?: number;
  /** Flow animation speed multiplier. */
  speed?: number;
  /** Fold lift amplitude multiplier. */
  amplitude?: number;
  /** Enable cursor brush-aside and gentle parallax interaction. */
  interactive?: boolean;
  /** Enable concentric ripple waves on click/tap inside the hero. */
  clickRipple?: boolean;
}

interface RippleState {
  x: number;
  y: number;
  age: number;
  active: boolean;
}

const VERTEX_SHADER_SOURCE = /* glsl */ `
  attribute vec3 aPoint;

  uniform float uTime;
  uniform vec2 uResolution;
  uniform float uDpr;
  uniform float uDotSize;
  uniform float uAmplitude;
  uniform vec2 uPointer;
  uniform float uPointerStrength;
  uniform vec3 uRipples[3];

  varying float vCrest;
  varying float vAlpha;

  void main() {
    // Strict isoparametric UV lattice (zero jitter) so dots form crisp parallel contour lines
    float u = aPoint.x;
    float v = aPoint.y;
    vec2 uv = vec2(u, v);

    float aspect = max(0.5, uResolution.x / max(uResolution.y, 1.0));
    float t = uTime;

    // 8 meandering ribbon strands sculpting billowing silk folds out of negative space
    float lift = 0.0;
    float z = 0.0;
    float curlX = 0.0;
    float curlY = 0.0;

    for (int i = 0; i < 8; i++) {
      float fi = float(i);
      float phase = fi * 1.18 + 0.35;
      float freq = 1.45 + mod(fi, 3.0) * 0.42;

      // Strand center line drifting organically across the UV sheet
      float baseV = -0.95 + (fi / 7.0) * 1.90;
      float curve =
        sin(u * freq + t * (0.55 + mod(fi, 4.0) * 0.11) + phase) * 0.34 +
        cos(u * (freq * 0.65) - t * 0.38 + phase * 1.7) * 0.19;
      float centerV = baseV + curve;

      float dist = v - centerV;
      // Sharp Gaussian ribbon ridge
      float width = 3.2 + mod(fi, 3.0) * 0.9;
      float band = exp(-dist * dist * width);

      // Undulating vertical height along the strand
      float strandWave = 0.62 + 0.38 * sin(u * 2.15 - t * 0.68 + phase * 2.1);
      float h = band * strandWave;

      lift = max(lift, h);
      z += h * (mod(fi, 2.0) < 0.5 ? 0.38 : -0.24) * uAmplitude;

      // Subtle lateral curl/overhang so folds twist and self-overlap in 3D space
      curlX += sin(v * 2.4 + t * 0.42 + phase) * h * 0.14 * uAmplitude;
      curlY += dist * h * 0.32 * uAmplitude;
    }

    // Secondary soft cross-drape ripple along the lifted ribbons
    float crossWave = sin(u * 3.1 - v * 2.3 + t * 0.6) * 0.08 * lift * uAmplitude;
    z += crossWave;

    // Click ripples (up to 3 concurrent concentric waves)
    float rippleLift = 0.0;
    for (int i = 0; i < 3; i++) {
      vec3 rp = uRipples[i];
      if (rp.z >= 0.0 && rp.z < 3.6) {
        vec2 diff = uv - rp.xy;
        float rDist = length(diff);
        float wave = sin(rDist * 20.0 - rp.z * 7.5);
        float env = exp(-rDist * 2.4) * exp(-rp.z * 1.15);
        rippleLift += wave * env * 0.22;
      }
    }
    z += rippleLift * (0.35 + 0.65 * lift);
    lift = clamp(lift + abs(rippleLift) * 1.1, 0.0, 1.0);

    // Pointer brush-aside interaction
    vec2 toPoint = uv - uPointer;
    float pDist = length(toPoint);
    float pInfluence = exp(-pDist * pDist * 9.0) * uPointerStrength;
    vec2 brush = (pDist > 0.0001 ? normalize(toPoint) : vec2(0.0)) * pInfluence * 0.10;

    // Assemble 3D surface point with lateral curl
    vec3 pos = vec3(
      uv.x * 1.48 + curlX + brush.x,
      uv.y * 1.28 + curlY + brush.y,
      z + pInfluence * 0.16
    );

    // Oblique 3D camera rotations matching diagonal drape sweep:
    // tilt ≈ -40° (-0.70 rad), turn ≈ -45° (-0.78 rad), roll ≈ 110° (1.92 rad)
    float tilt = -0.70 + uPointer.y * uPointerStrength * 0.07;
    float turn = -0.78 + uPointer.x * uPointerStrength * 0.09;
    float roll = 1.92;

    float ct = cos(tilt), st = sin(tilt);
    float cy = cos(turn), sy = sin(turn);
    float cr = cos(roll), sr = sin(roll);

    // Rotate X (tilt)
    pos.yz = mat2(ct, -st, st, ct) * pos.yz;
    // Rotate Y (turn)
    pos.xz = mat2(cy, sy, -sy, cy) * pos.xz;
    // Rotate Z (roll)
    pos.xy = mat2(cr, -sr, sr, cr) * pos.xy;

    // Perspective projection framed cleanly inside the hero banner
    float camZ = 2.45;
    float depth = max(0.55, camZ - pos.z);
    float invDepth = 1.0 / depth;
    float fov = 2.05;

    vec2 projected;
    projected.x = (pos.x * fov * invDepth) / max(1.0, aspect * 0.56);
    projected.y = pos.y * fov * invDepth;

    // Shift slightly toward the right so the left side behind 'alvainds' stays spacious
    projected.x += 0.22;

    gl_Position = vec4(projected, 0.0, 1.0);

    // Pure negative-space masking: fade unlifted regions cleanly to zero
    float vis = smoothstep(0.05, 0.45, lift);
    float edgeFade = 1.0 - smoothstep(0.86, 1.06, max(abs(u), abs(v)));
    float depthFade = 1.0 - smoothstep(1.3, 3.6, depth);

    // Ridge highlight intensity peaks tightly on crests of the lifted folds
    float crest = smoothstep(0.28, 0.92, lift);
    float sizePx = uDotSize * (0.70 + crest * 0.72 + pInfluence * 0.35) * (2.15 * invDepth) * uDpr;
    gl_PointSize = clamp(sizePx, 1.0 * uDpr, 4.2 * uDpr);

    vCrest = crest;
    vAlpha = clamp(vis * edgeFade * (0.28 + 0.72 * depthFade), 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER_SOURCE = /* glsl */ `
  precision mediump float;

  uniform float uTheme;

  varying float vCrest;
  varying float vAlpha;

  void main() {
    if (vAlpha <= 0.004) discard;

    vec2 c = gl_PointCoord - 0.5;
    float dist = length(c);
    if (dist > 0.5) discard;

    // Crisp pinpoint dot core with tight falloff (edge0 < edge1 for GLSL ES 1.00)
    float mask = 1.0 - smoothstep(0.18, 0.5, dist);

    // Dark mode (#000000 bg): additive silver-blue slopes -> crisp luminous white crests
    vec3 darkSlope = vec3(0.55, 0.58, 0.68);
    vec3 darkCrest = vec3(1.0, 1.0, 1.0);
    vec3 darkColor = mix(darkSlope, darkCrest, vCrest);
    float darkAlpha = mix(0.14, 0.58, vCrest);

    // Light mode (#ffffff bg): premultiplied grey slopes -> deep charcoal crests
    vec3 lightSlope = vec3(0.45, 0.45, 0.50);
    vec3 lightCrest = vec3(0.06, 0.06, 0.08);
    vec3 lightColor = mix(lightSlope, lightCrest, vCrest);
    float lightAlpha = mix(0.16, 0.68, vCrest);

    vec3 color = mix(darkColor, lightColor, uTheme);
    float alpha = clamp(mix(darkAlpha, lightAlpha, uTheme) * vAlpha * mask, 0.0, 1.0);

    gl_FragColor = vec4(color * alpha, alpha);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn('[SpectralDrape] Shader compile error:', gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vertexShader = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
  const fragmentShader = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
  if (!vertexShader || !fragmentShader) {
    if (vertexShader) gl.deleteShader(vertexShader);
    if (fragmentShader) gl.deleteShader(fragmentShader);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);
    return null;
  }

  gl.attachShader(program, vertexShader);
  gl.attachShader(program, fragmentShader);
  gl.linkProgram(program);

  gl.deleteShader(vertexShader);
  gl.deleteShader(fragmentShader);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('[SpectralDrape] Program link error:', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }

  return program;
}

function buildGridVertices(cols: number, rows: number): Float32Array {
  const data = new Float32Array(cols * rows * 3);
  let idx = 0;
  for (let r = 0; r < rows; r++) {
    const v = rows > 1 ? (r / (rows - 1)) * 2 - 1 : 0;
    for (let c = 0; c < cols; c++) {
      const u = cols > 1 ? (c / (cols - 1)) * 2 - 1 : 0;
      data[idx++] = u;
      data[idx++] = v;
      data[idx++] = 0;
    }
  }
  return data;
}

function readThemeValue(): number {
  return document.documentElement.dataset.theme === 'light' ? 1.0 : 0.0;
}

export function mountSpectralDrape(
  container: HTMLElement,
  options: SpectralDrapeOptions = {}
): () => void {
  const canvas = container.querySelector<HTMLCanvasElement>('.spectral-drape-canvas');
  if (!canvas) return () => {};

  const gl =
    canvas.getContext('webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: 'default',
      premultipliedAlpha: true,
    }) ||
    (canvas.getContext('experimental-webgl', {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: 'default',
      premultipliedAlpha: true,
    }) as WebGLRenderingContext | null);

  if (!gl) return () => {};

  const program = createProgram(gl);
  if (!program) return () => {};

  const density = options.density ?? 1.0;
  const dotSize = options.dotSize ?? 1.85;
  const speed = options.speed ?? 0.35;
  const amplitude = options.amplitude ?? 0.95;
  const interactive = options.interactive ?? true;
  const clickRipple = options.clickRipple ?? true;

  const isMobile = () => window.innerWidth <= 768;
  const getGridDims = () => {
    const mobile = isMobile();
    const base = mobile ? 100 : 136;
    const scale = Math.max(0.45, Math.min(1.4, density));
    const dim = Math.round(base * scale);
    return {
      cols: dim,
      rows: dim,
    };
  };

  let { cols, rows } = getGridDims();
  let vertexCount = cols * rows;
  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return () => {};
  }

  const uploadGrid = () => {
    const dims = getGridDims();
    cols = dims.cols;
    rows = dims.rows;
    vertexCount = cols * rows;
    const vertices = buildGridVertices(cols, rows);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  };

  uploadGrid();

  const aPoint = gl.getAttribLocation(program, 'aPoint');
  const uTime = gl.getUniformLocation(program, 'uTime');
  const uResolution = gl.getUniformLocation(program, 'uResolution');
  const uDpr = gl.getUniformLocation(program, 'uDpr');
  const uDotSize = gl.getUniformLocation(program, 'uDotSize');
  const uAmplitude = gl.getUniformLocation(program, 'uAmplitude');
  const uPointer = gl.getUniformLocation(program, 'uPointer');
  const uPointerStrength = gl.getUniformLocation(program, 'uPointerStrength');
  const uRipples = [
    gl.getUniformLocation(program, 'uRipples[0]'),
    gl.getUniformLocation(program, 'uRipples[1]'),
    gl.getUniformLocation(program, 'uRipples[2]'),
  ];
  const uTheme = gl.getUniformLocation(program, 'uTheme');

  gl.useProgram(program);
  gl.enable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);

  if (aPoint >= 0) {
    gl.enableVertexAttribArray(aPoint);
    gl.vertexAttribPointer(aPoint, 3, gl.FLOAT, false, 0, 0);
  }

  let width = 1;
  let height = 1;
  let dpr = 1;
  let lastMobileState = isMobile();

  let targetTheme = readThemeValue();
  let currentTheme = targetTheme;

  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let pointerX = 0;
  let pointerY = 0;
  let pointerTargetStrength = 0;
  let pointerStrength = 0;

  const ripples: RippleState[] = [
    { x: 0, y: 0, age: -1, active: false },
    { x: 0, y: 0, age: -1, active: false },
    { x: 0, y: 0, age: -1, active: false },
  ];
  let rippleCursor = 0;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  let isVisible = true;
  let isTabVisible = document.visibilityState !== 'hidden';
  let contextLost = false;
  let rafId = 0;
  let elapsed = 0;
  let lastTs = 0;
  let disposed = false;

  const renderFrame = (timeValue: number) => {
    if (disposed || contextLost) return;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);

    // Additive blending in Dark Mode so overlapping contour edges naturally glow;
    // normal premultiplied blending in Light Mode so dark graphite dots read crisply on white.
    if (currentTheme < 0.5) {
      gl.blendFunc(gl.ONE, gl.ONE);
    } else {
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    if (uTime) gl.uniform1f(uTime, timeValue);
    if (uResolution) gl.uniform2f(uResolution, width, height);
    if (uDpr) gl.uniform1f(uDpr, dpr);
    if (uDotSize) gl.uniform1f(uDotSize, dotSize);
    if (uAmplitude) gl.uniform1f(uAmplitude, amplitude);
    if (uPointer) gl.uniform2f(uPointer, pointerX, pointerY);
    if (uPointerStrength) gl.uniform1f(uPointerStrength, pointerStrength);
    if (uTheme) gl.uniform1f(uTheme, currentTheme);

    for (let i = 0; i < 3; i++) {
      const loc = uRipples[i];
      if (loc) {
        const rp = ripples[i];
        gl.uniform3f(loc, rp.x, rp.y, rp.active ? rp.age : -1.0);
      }
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    if (aPoint >= 0) {
      gl.vertexAttribPointer(aPoint, 3, gl.FLOAT, false, 0, 0);
    }
    gl.drawArrays(gl.POINTS, 0, vertexCount);
  };

  const stopLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTs = 0;
  };

  const tick = (ts: number) => {
    if (disposed || contextLost || reducedMotion || !isVisible || !isTabVisible) {
      stopLoop();
      return;
    }

    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    elapsed += dt * speed;

    const pEase = 1 - Math.exp(-dt * 8.0);
    pointerX += (pointerTargetX - pointerX) * pEase;
    pointerY += (pointerTargetY - pointerY) * pEase;
    pointerStrength += (pointerTargetStrength - pointerStrength) * (1 - Math.exp(-dt * 5.0));
    currentTheme += (targetTheme - currentTheme) * (1 - Math.exp(-dt * 12.0));

    for (let i = 0; i < 3; i++) {
      const rp = ripples[i];
      if (rp.active) {
        rp.age += dt;
        if (rp.age > 3.6) {
          rp.active = false;
          rp.age = -1;
        }
      }
    }

    renderFrame(elapsed);
    rafId = window.requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (disposed || contextLost || reducedMotion || !isVisible || !isTabVisible) return;
    if (!rafId) {
      lastTs = 0;
      rafId = window.requestAnimationFrame(tick);
    }
  };

  const resize = () => {
    const rect = container.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);

    const nextWidth = Math.round(width * dpr);
    const nextHeight = Math.round(height * dpr);
    if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
      canvas.width = nextWidth;
      canvas.height = nextHeight;
    }

    const mobileNow = isMobile();
    if (mobileNow !== lastMobileState) {
      lastMobileState = mobileNow;
      uploadGrid();
    }

    if (reducedMotion || !isVisible || !isTabVisible) {
      currentTheme = targetTheme;
      renderFrame(elapsed);
    }
  };

  resize();
  if (reducedMotion) {
    renderFrame(elapsed);
  } else {
    startLoop();
  }

  const hostEl = container.closest<HTMLElement>('.hub-hero') || container.parentElement;

  const toNormalizedPointer = (event: PointerEvent): [number, number] | null => {
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    return [x, y];
  };

  const onPointerMove = (event: PointerEvent) => {
    if (!interactive || reducedMotion) return;
    const pt = toNormalizedPointer(event);
    if (!pt) return;
    pointerTargetX = pt[0];
    pointerTargetY = pt[1];
    pointerTargetStrength = 1;
  };

  const onPointerLeave = () => {
    pointerTargetStrength = 0;
  };

  const onPointerDown = (event: PointerEvent) => {
    if (!clickRipple || reducedMotion) return;
    const pt = toNormalizedPointer(event);
    if (!pt) return;
    const rp = ripples[rippleCursor % 3];
    rippleCursor++;
    rp.x = pt[0];
    rp.y = pt[1];
    rp.age = 0;
    rp.active = true;
  };

  if (hostEl && (interactive || clickRipple)) {
    hostEl.addEventListener('pointermove', onPointerMove, { passive: true });
    hostEl.addEventListener('pointerleave', onPointerLeave, { passive: true });
    if (clickRipple) {
      hostEl.addEventListener('pointerdown', onPointerDown, { passive: true });
    }
  }

  const resizeObserver =
    'ResizeObserver' in window ? new ResizeObserver(() => resize()) : null;
  resizeObserver?.observe(container);

  const intersectionObserver =
    'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            isVisible = entries.some((entry) => entry.isIntersecting);
            if (isVisible) startLoop();
            else stopLoop();
          },
          { threshold: 0.01 }
        )
      : null;
  intersectionObserver?.observe(container);

  const onVisibilityChange = () => {
    isTabVisible = document.visibilityState !== 'hidden';
    if (isTabVisible) startLoop();
    else stopLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const themeObserver = new MutationObserver(() => {
    targetTheme = readThemeValue();
    if (reducedMotion) {
      currentTheme = targetTheme;
      renderFrame(elapsed);
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  const onReducedMotionChange = (event: MediaQueryListEvent) => {
    reducedMotion = event.matches;
    if (reducedMotion) {
      stopLoop();
      currentTheme = targetTheme;
      renderFrame(elapsed);
    } else {
      startLoop();
    }
  };
  reducedMotionQuery.addEventListener?.('change', onReducedMotionChange);

  const onContextLost = (event: Event) => {
    event.preventDefault();
    contextLost = true;
    stopLoop();
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  return () => {
    disposed = true;
    stopLoop();
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    themeObserver.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    reducedMotionQuery.removeEventListener?.('change', onReducedMotionChange);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    if (hostEl) {
      hostEl.removeEventListener('pointermove', onPointerMove);
      hostEl.removeEventListener('pointerleave', onPointerLeave);
      hostEl.removeEventListener('pointerdown', onPointerDown);
    }
    gl.deleteBuffer(buffer);
    gl.deleteProgram(program);
  };
}
