"use client";

import { useEffect, useRef } from "react";

export interface LiquidEtherProps {
  colors?: string[];
  mouseForce?: number;
  cursorSize?: number;
  persistence?: number;
  autoDemo?: boolean;
  autoSpeed?: number;
  autoIntensity?: number;
  intensity?: number;
  viscosity?: number;
  resolution?: number;
  clickBurst?: boolean;
  bounceEdges?: boolean;
  intro?: boolean;
  lightMode?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

interface FboTarget {
  texture: WebGLTexture;
  fbo: WebGLFramebuffer;
  width: number;
  height: number;
  attach: (unit: number) => number;
}

interface DoubleFboTarget {
  width: number;
  height: number;
  read: FboTarget;
  write: FboTarget;
  swap: () => void;
}

const DEFAULT_COLORS = ["#105666", "#d3968c", "#a9b7c6"];

function hexToRgb(hex: string): RgbColor {
  const clean = hex.trim().replace(/^#/, "");
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16) / 255;
    const g = parseInt(clean[1] + clean[1], 16) / 255;
    const b = parseInt(clean[2] + clean[2], 16) / 255;
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  } else if (clean.length >= 6) {
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
      return { r, g, b };
    }
  }
  return { r: 0.2, g: 0.5, b: 0.6 };
}

function samplePalette(palette: RgbColor[], t: number): RgbColor {
  if (palette.length === 0) return { r: 0.3, g: 0.6, b: 0.7 };
  if (palette.length === 1) return palette[0];
  const wrapped = ((t % 1) + 1) % 1;
  const scaled = wrapped * palette.length;
  const idx = Math.floor(scaled) % palette.length;
  const nextIdx = (idx + 1) % palette.length;
  const frac = scaled - Math.floor(scaled);
  const a = palette[idx];
  const b = palette[nextIdx];
  return {
    r: a.r + (b.r - a.r) * frac,
    g: a.g + (b.g - a.g) * frac,
    b: a.b + (b.b - a.b) * frac,
  };
}

const BASE_VERTEX_SHADER = `#version 300 es
precision highp float;
in vec2 aPosition;
out vec2 vUv;
out vec2 vL;
out vec2 vR;
out vec2 vT;
out vec2 vB;
uniform vec2 texelSize;

void main() {
  vUv = aPosition * 0.5 + 0.5;
  vL = vUv - vec2(texelSize.x, 0.0);
  vR = vUv + vec2(texelSize.x, 0.0);
  vT = vUv + vec2(0.0, texelSize.y);
  vB = vUv - vec2(0.0, texelSize.y);
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const SPLAT_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTarget;
uniform float aspectRatio;
uniform vec3 color;
uniform vec2 point;
uniform float radius;

void main() {
  vec2 p = vUv - point;
  p.x *= aspectRatio;
  vec3 splat = exp(-dot(p, p) / max(radius, 0.00001)) * color;
  vec3 base = texture(uTarget, vUv).xyz;
  fragColor = vec4(base + splat, 1.0);
}
`;

const ADVECTION_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 texelSize;
uniform float dt;
uniform float dissipation;
uniform bool bounceEdges;

void main() {
  vec2 coord = vUv - dt * texture(uVelocity, vUv).xy * texelSize;
  if (bounceEdges) {
    if (coord.x < 0.0) coord.x = -coord.x;
    if (coord.x > 1.0) coord.x = 2.0 - coord.x;
    if (coord.y < 0.0) coord.y = -coord.y;
    if (coord.y > 1.0) coord.y = 2.0 - coord.y;
  }
  vec4 result = texture(uSource, clamp(coord, 0.001, 0.999));
  fragColor = result * dissipation;
}
`;

const DIVERGENCE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vL;
in vec2 vR;
in vec2 vT;
in vec2 vB;
out vec4 fragColor;

uniform sampler2D uVelocity;
uniform bool bounceEdges;

void main() {
  float L = texture(uVelocity, vL).x;
  float R = texture(uVelocity, vR).x;
  float T = texture(uVelocity, vT).y;
  float B = texture(uVelocity, vB).y;
  vec2 C = texture(uVelocity, vUv).xy;

  if (bounceEdges) {
    if (vL.x < 0.0) L = -C.x;
    if (vR.x > 1.0) R = -C.x;
    if (vT.y > 1.0) T = -C.y;
    if (vB.y < 0.0) B = -C.y;
  }

  float div = 0.5 * (R - L + T - B);
  fragColor = vec4(div, 0.0, 0.0, 1.0);
}
`;

const PRESSURE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vL;
in vec2 vR;
in vec2 vT;
in vec2 vB;
out vec4 fragColor;

uniform sampler2D uPressure;
uniform sampler2D uDivergence;

void main() {
  float L = texture(uPressure, vL).x;
  float R = texture(uPressure, vR).x;
  float T = texture(uPressure, vT).x;
  float B = texture(uPressure, vB).x;
  float div = texture(uDivergence, vUv).x;
  float pressure = (L + R + B + T - div) * 0.25;
  fragColor = vec4(pressure, 0.0, 0.0, 1.0);
}
`;

const GRADIENT_SUBTRACT_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vL;
in vec2 vR;
in vec2 vT;
in vec2 vB;
out vec4 fragColor;

uniform sampler2D uPressure;
uniform sampler2D uVelocity;
uniform bool bounceEdges;

void main() {
  float L = texture(uPressure, vL).x;
  float R = texture(uPressure, vR).x;
  float T = texture(uPressure, vT).x;
  float B = texture(uPressure, vB).x;
  vec2 velocity = texture(uVelocity, vUv).xy;
  velocity.xy -= vec2(R - L, T - B) * 0.5;

  if (bounceEdges) {
    if (vUv.x < 0.005 || vUv.x > 0.995) velocity.x = -velocity.x * 0.85;
    if (vUv.y < 0.005 || vUv.y > 0.995) velocity.y = -velocity.y * 0.85;
  }

  fragColor = vec4(velocity, 0.0, 1.0);
}
`;

const CLEAR_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTexture;
uniform float value;

void main() {
  fragColor = value * texture(uTexture, vUv);
}
`;

const DISPLAY_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTexture;
uniform float intensity;
uniform bool lightMode;

void main() {
  vec3 c = texture(uTexture, vUv).rgb * intensity;
  // Soft filmic compression so overlapping dye never clips harshly
  vec3 mapped = c / (vec3(1.0) + c * 0.65);
  float energy = max(mapped.r, max(mapped.g, mapped.b));
  float alpha = clamp(energy * 1.15, 0.0, 0.92);

  if (lightMode) {
    vec3 hue = mapped / max(energy, 0.0001);
    float lightAlpha = clamp(energy * 0.65, 0.0, 0.52);
    fragColor = vec4(hue, lightAlpha);
  } else {
    fragColor = vec4(mapped, alpha);
  }
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vertexSrc: string,
  fragmentSrc: string
): {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
} | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertexSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    if (info) {
      uniforms[info.name] = gl.getUniformLocation(program, info.name);
    }
  }

  return { program, uniforms };
}

export default function LiquidEther({
  colors = DEFAULT_COLORS,
  mouseForce = 20,
  cursorSize = 100,
  persistence = 0.75,
  autoDemo = true,
  autoSpeed = 0.5,
  autoIntensity = 2.2,
  intensity = 1,
  viscosity = 0,
  resolution = 0.5,
  clickBurst = true,
  bounceEdges = false,
  intro = true,
  lightMode = false,
  className = "",
  style,
}: LiquidEtherProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const palette = (colors.length > 0 ? colors : DEFAULT_COLORS).map(
      hexToRgb
    );
    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const gl = canvas.getContext("webgl2", {
      alpha: true,
      depth: false,
      stencil: false,
      antialias: false,
      premultipliedAlpha: false,
    });

    if (!gl) {
      return;
    }

    const floatExt = gl.getExtension("EXT_color_buffer_float");
    const halfFloatExt = gl.getExtension("EXT_color_buffer_half_float");
    const linearFloat = gl.getExtension("OES_texture_float_linear");

    const useHalfFloat = Boolean(floatExt || halfFloatExt);
    const internalFormat = useHalfFloat ? gl.RGBA16F : gl.RGBA8;
    const texType = useHalfFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
    const filter = linearFloat || !useHalfFloat ? gl.LINEAR : gl.NEAREST;

    const splatProg = createProgram(
      gl,
      BASE_VERTEX_SHADER,
      SPLAT_FRAGMENT_SHADER
    );
    const advectionProg = createProgram(
      gl,
      BASE_VERTEX_SHADER,
      ADVECTION_FRAGMENT_SHADER
    );
    const divergenceProg = createProgram(
      gl,
      BASE_VERTEX_SHADER,
      DIVERGENCE_FRAGMENT_SHADER
    );
    const pressureProg = createProgram(
      gl,
      BASE_VERTEX_SHADER,
      PRESSURE_FRAGMENT_SHADER
    );
    const gradSubtractProg = createProgram(
      gl,
      BASE_VERTEX_SHADER,
      GRADIENT_SUBTRACT_FRAGMENT_SHADER
    );
    const clearProg = createProgram(
      gl,
      BASE_VERTEX_SHADER,
      CLEAR_FRAGMENT_SHADER
    );
    const displayProg = createProgram(
      gl,
      BASE_VERTEX_SHADER,
      DISPLAY_FRAGMENT_SHADER
    );

    if (
      !splatProg ||
      !advectionProg ||
      !divergenceProg ||
      !pressureProg ||
      !gradSubtractProg ||
      !clearProg ||
      !displayProg
    ) {
      return;
    }

    const quadBuffer = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, -1, 1, 1, 1, 1, -1]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const createFbo = (w: number, h: number): FboTarget => {
      const texture = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        internalFormat,
        w,
        h,
        0,
        gl.RGBA,
        texType,
        null
      );

      const fbo = gl.createFramebuffer()!;
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(
        gl.FRAMEBUFFER,
        gl.COLOR_ATTACHMENT0,
        gl.TEXTURE_2D,
        texture,
        0
      );
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      return {
        texture,
        fbo,
        width: w,
        height: h,
        attach(unit: number) {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, texture);
          return unit;
        },
      };
    };

    const createDoubleFbo = (w: number, h: number): DoubleFboTarget => {
      let read = createFbo(w, h);
      let write = createFbo(w, h);
      return {
        width: w,
        height: h,
        get read() {
          return read;
        },
        get write() {
          return write;
        },
        swap() {
          const temp = read;
          read = write;
          write = temp;
        },
      };
    };

    const destroyFbo = (target: FboTarget) => {
      gl.deleteFramebuffer(target.fbo);
      gl.deleteTexture(target.texture);
    };

    const destroyDoubleFbo = (target: DoubleFboTarget) => {
      destroyFbo(target.read);
      destroyFbo(target.write);
    };

    const blit = (target: FboTarget | null) => {
      if (target) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
        gl.viewport(0, 0, target.width, target.height);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
      }
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLE_FAN, 0, 4);
    };

    const simScale = Math.min(1, Math.max(0.15, resolution));
    const calcSimSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const displayW = Math.max(2, Math.floor(rect.width * dpr));
      const displayH = Math.max(2, Math.floor(rect.height * dpr));
      canvas.width = displayW;
      canvas.height = displayH;

      const simW = Math.max(64, Math.floor(displayW * simScale));
      const simH = Math.max(64, Math.floor(displayH * simScale));
      const dyeW = Math.max(96, Math.floor(displayW * Math.min(1, simScale * 1.35)));
      const dyeH = Math.max(96, Math.floor(displayH * Math.min(1, simScale * 1.35)));

      return { simW, simH, dyeW, dyeH };
    };

    let { simW, simH, dyeW, dyeH } = calcSimSize();
    let velocity = createDoubleFbo(simW, simH);
    let dye = createDoubleFbo(dyeW, dyeH);
    let divergence = createFbo(simW, simH);
    let pressure = createDoubleFbo(simW, simH);

    const splat = (
      x: number,
      y: number,
      dx: number,
      dy: number,
      color: RgbColor,
      radiusPx: number
    ) => {
      const aspectRatio = canvas.width / Math.max(1, canvas.height);
      const normRadius = Math.pow(
        Math.max(12, radiusPx) / Math.max(320, Math.min(canvas.width, canvas.height)),
        2
      ) * 0.45;

      gl.useProgram(splatProg.program);
      gl.uniform1i(splatProg.uniforms.uTarget, velocity.read.attach(0));
      gl.uniform1f(splatProg.uniforms.aspectRatio, aspectRatio);
      gl.uniform2f(splatProg.uniforms.point, x, y);
      gl.uniform3f(splatProg.uniforms.color, dx, dy, 0);
      gl.uniform1f(splatProg.uniforms.radius, normRadius);
      blit(velocity.write);
      velocity.swap();

      gl.uniform1i(splatProg.uniforms.uTarget, dye.read.attach(0));
      gl.uniform3f(splatProg.uniforms.color, color.r, color.g, color.b);
      gl.uniform1f(splatProg.uniforms.radius, normRadius * 1.3);
      blit(dye.write);
      dye.swap();
    };

    const triggerIntro = () => {
      const count = 5;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const x = 0.5 + Math.cos(angle) * 0.18;
        const y = 0.5 + Math.sin(angle) * 0.18;
        const vx = Math.cos(angle + 1.2) * 320;
        const vy = Math.sin(angle + 1.2) * 320;
        const c = samplePalette(palette, i / count);
        splat(
          x,
          y,
          vx,
          vy,
          { r: c.r * 1.1, g: c.g * 1.1, b: c.b * 1.1 },
          cursorSize * 1.4
        );
      }
    };

    if (intro) {
      triggerIntro();
    }

    let lastPointerX = 0.5;
    let lastPointerY = 0.5;
    let hasPointer = false;
    let lastPointerTime = 0;
    let colorPhase = 0;

    const toNormalizedCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const x = (clientX - rect.left) / rect.width;
      const y = 1 - (clientY - rect.top) / rect.height;
      return { x, y };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const pos = toNormalizedCoords(e.clientX, e.clientY);
      if (!pos) return;
      if (pos.x < 0 || pos.x > 1 || pos.y < 0 || pos.y > 1) {
        hasPointer = false;
        return;
      }

      if (!hasPointer) {
        lastPointerX = pos.x;
        lastPointerY = pos.y;
        hasPointer = true;
        lastPointerTime = performance.now();
        return;
      }

      const dx = (pos.x - lastPointerX) * mouseForce * 120;
      const dy = (pos.y - lastPointerY) * mouseForce * 120;
      lastPointerX = pos.x;
      lastPointerY = pos.y;
      lastPointerTime = performance.now();

      if (Math.abs(dx) + Math.abs(dy) > 0.01) {
        colorPhase += 0.012;
        const c = samplePalette(palette, colorPhase);
        splat(pos.x, pos.y, dx, dy, c, cursorSize);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (!clickBurst) return;
      const pos = toNormalizedCoords(e.clientX, e.clientY);
      if (!pos || pos.x < 0 || pos.x > 1 || pos.y < 0 || pos.y > 1) return;

      lastPointerX = pos.x;
      lastPointerY = pos.y;
      lastPointerTime = performance.now();
      colorPhase += 0.18;

      const burstPoints = 4;
      for (let i = 0; i < burstPoints; i++) {
        const a = (i / burstPoints) * Math.PI * 2 + colorPhase;
        const force = mouseForce * 18;
        const c = samplePalette(palette, colorPhase + i * 0.15);
        splat(
          pos.x,
          pos.y,
          Math.cos(a) * force,
          Math.sin(a) * force,
          { r: c.r * 1.25, g: c.g * 1.25, b: c.b * 1.25 },
          cursorSize * 1.25
        );
      }
    };

    const handleResize = () => {
      const next = calcSimSize();
      if (next.simW !== simW || next.simH !== simH) {
        simW = next.simW;
        simH = next.simH;
        dyeW = next.dyeW;
        dyeH = next.dyeH;
        destroyDoubleFbo(velocity);
        destroyDoubleFbo(dye);
        destroyFbo(divergence);
        destroyDoubleFbo(pressure);
        velocity = createDoubleFbo(simW, simH);
        dye = createDoubleFbo(dyeW, dyeH);
        divergence = createFbo(simW, simH);
        pressure = createDoubleFbo(simW, simH);
        if (intro) triggerIntro();
      }
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(canvas);

    let rafId = 0;
    let lastTime = performance.now();
    let autoPhase = 0;
    let autoPrevX = 0.5;
    let autoPrevY = 0.5;

    const stepSimulation = (now: number) => {
      const dt = Math.min(0.033, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Auto-demo gentle fluid motion when idle
      if (autoDemo && !reducedMotion && now - lastPointerTime > 1200) {
        autoPhase += dt * Math.max(0.05, autoSpeed) * 1.4;
        const ax =
          0.5 +
          Math.sin(autoPhase) * 0.28 +
          Math.cos(autoPhase * 0.55) * 0.08;
        const ay =
          0.5 +
          Math.sin(autoPhase * 1.35 + 1.1) * 0.24 +
          Math.cos(autoPhase * 0.7) * 0.08;
        const adx = (ax - autoPrevX) * autoIntensity * 260;
        const ady = (ay - autoPrevY) * autoIntensity * 260;
        autoPrevX = ax;
        autoPrevY = ay;
        colorPhase += dt * 0.14;
        const c = samplePalette(palette, colorPhase);
        const dyeScale = Math.min(1.4, autoIntensity * 0.22);
        splat(
          ax,
          ay,
          adx,
          ady,
          { r: c.r * dyeScale, g: c.g * dyeScale, b: c.b * dyeScale },
          cursorSize * 1.15
        );
      }

      const simTexelX = 1 / velocity.width;
      const simTexelY = 1 / velocity.height;

      // 1. Velocity advection
      const clampedViscosity = Math.max(0, Math.min(1, viscosity));
      const velocityDissipation = Math.pow(
        0.992 - clampedViscosity * 0.07,
        dt * 60
      );
      gl.useProgram(advectionProg.program);
      gl.uniform2f(advectionProg.uniforms.texelSize, simTexelX, simTexelY);
      gl.uniform1i(advectionProg.uniforms.uVelocity, velocity.read.attach(0));
      gl.uniform1i(advectionProg.uniforms.uSource, velocity.read.attach(0));
      gl.uniform1f(advectionProg.uniforms.dt, dt);
      gl.uniform1f(advectionProg.uniforms.dissipation, velocityDissipation);
      gl.uniform1i(advectionProg.uniforms.bounceEdges, bounceEdges ? 1 : 0);
      blit(velocity.write);
      velocity.swap();

      // 2. Dye advection with persistence
      const clampedPersistence = Math.max(0, Math.min(1, persistence));
      const dyeDissipation = Math.pow(
        0.91 + clampedPersistence * 0.082,
        dt * 60
      );
      gl.uniform2f(advectionProg.uniforms.texelSize, 1 / dye.width, 1 / dye.height);
      gl.uniform1i(advectionProg.uniforms.uVelocity, velocity.read.attach(0));
      gl.uniform1i(advectionProg.uniforms.uSource, dye.read.attach(1));
      gl.uniform1f(advectionProg.uniforms.dissipation, dyeDissipation);
      blit(dye.write);
      dye.swap();

      // 3. Divergence
      gl.useProgram(divergenceProg.program);
      gl.uniform2f(divergenceProg.uniforms.texelSize, simTexelX, simTexelY);
      gl.uniform1i(divergenceProg.uniforms.uVelocity, velocity.read.attach(0));
      gl.uniform1i(divergenceProg.uniforms.bounceEdges, bounceEdges ? 1 : 0);
      blit(divergence);

      // 4. Clear pressure partially for stability
      gl.useProgram(clearProg.program);
      gl.uniform1i(clearProg.uniforms.uTexture, pressure.read.attach(0));
      gl.uniform1f(clearProg.uniforms.value, 0.8);
      blit(pressure.write);
      pressure.swap();

      // 5. Jacobi pressure solve
      gl.useProgram(pressureProg.program);
      gl.uniform2f(pressureProg.uniforms.texelSize, simTexelX, simTexelY);
      gl.uniform1i(pressureProg.uniforms.uDivergence, divergence.attach(0));
      for (let i = 0; i < 16; i++) {
        gl.uniform1i(pressureProg.uniforms.uPressure, pressure.read.attach(1));
        blit(pressure.write);
        pressure.swap();
      }

      // 6. Gradient subtraction
      gl.useProgram(gradSubtractProg.program);
      gl.uniform2f(gradSubtractProg.uniforms.texelSize, simTexelX, simTexelY);
      gl.uniform1i(gradSubtractProg.uniforms.uPressure, pressure.read.attach(0));
      gl.uniform1i(gradSubtractProg.uniforms.uVelocity, velocity.read.attach(1));
      gl.uniform1i(gradSubtractProg.uniforms.bounceEdges, bounceEdges ? 1 : 0);
      blit(velocity.write);
      velocity.swap();

      // 7. Render to screen
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      gl.useProgram(displayProg.program);
      gl.uniform1i(displayProg.uniforms.uTexture, dye.read.attach(0));
      gl.uniform1f(displayProg.uniforms.intensity, Math.max(0, intensity));
      gl.uniform1i(displayProg.uniforms.lightMode, lightMode ? 1 : 0);
      blit(null);
      gl.disable(gl.BLEND);

      if (!reducedMotion) {
        rafId = window.requestAnimationFrame(stepSimulation);
      }
    };

    rafId = window.requestAnimationFrame(stepSimulation);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerdown", handlePointerDown);
      resizeObserver.disconnect();
      destroyDoubleFbo(velocity);
      destroyDoubleFbo(dye);
      destroyFbo(divergence);
      destroyDoubleFbo(pressure);
      gl.deleteProgram(splatProg.program);
      gl.deleteProgram(advectionProg.program);
      gl.deleteProgram(divergenceProg.program);
      gl.deleteProgram(pressureProg.program);
      gl.deleteProgram(gradSubtractProg.program);
      gl.deleteProgram(clearProg.program);
      gl.deleteProgram(displayProg.program);
      gl.deleteBuffer(quadBuffer);
      gl.deleteVertexArray(vao);
    };
  }, [
    autoDemo,
    autoIntensity,
    autoSpeed,
    bounceEdges,
    clickBurst,
    colors,
    cursorSize,
    intensity,
    intro,
    lightMode,
    mouseForce,
    persistence,
    resolution,
    viscosity,
  ]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`block h-full w-full ${className}`}
      style={{
        width: "100%",
        height: "100%",
        ...style,
      }}
    />
  );
}
