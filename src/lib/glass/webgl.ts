"use client";

import { useCallback, useState } from "react";

import { useGlassCapabilities, type GlassRenderMode } from "./capabilities";

export type GlassCanvasPreset = "surface" | "control";

export interface MountGlassCanvasOptions {
  preset?: GlassCanvasPreset;
}

export interface UseGlassCanvasOptions extends MountGlassCanvasOptions {
  forceFallback?: boolean;
}

export interface UseGlassCanvasResult {
  mode: GlassRenderMode;
  attachCanvas: (canvas: HTMLCanvasElement | null) => (() => void) | undefined;
}

interface PresetConfig {
  rimFalloff: string;
  alphaBase: string;
  alphaEdge: string;
  defaultPillRadius: boolean;
}

const MAX_DEVICE_PIXEL_RATIO = 2;

const PRESET_CONFIG: Record<GlassCanvasPreset, PresetConfig> = {
  surface: {
    rimFalloff: "6.0",
    alphaBase: "0.35",
    alphaEdge: "0.55",
    defaultPillRadius: false,
  },
  control: {
    rimFalloff: "5.0",
    alphaBase: "0.3",
    alphaEdge: "0.5",
    defaultPillRadius: true,
  },
};

const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// Refract a soft studio light along the rounded rim, leaving the content area clear.
function createFragmentShader({ rimFalloff, alphaBase, alphaEdge }: PresetConfig): string {
  return `#version 300 es
precision highp float;
uniform vec2 size;
uniform float radius;
out vec4 color;
void main() {
  vec2 p = gl_FragCoord.xy - size * 0.5;
  vec2 q = abs(p) - size * 0.5 + radius;
  float depth = radius - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
  vec2 slope = vec2(dFdx(depth), dFdy(depth)) * exp(-max(depth, 0.0) / ${rimFalloff});
  vec3 ray = refract(vec3(0.0, 0.0, -1.0), normalize(vec3(slope * 2.0, 1.0)), 0.67);
  float light = dot(ray.xy, vec2(-0.6, 0.8));
  float alpha = abs(light) * (${alphaBase} + ${alphaEdge} * exp(-abs(depth)));
  vec3 tint = mix(vec3(0.18, 0.34, 0.56), vec3(1.0), smoothstep(-0.25, 0.2, light));
  color = vec4(tint * alpha, alpha);
}`;
}

function attachShader(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  type: number,
  source: string,
): void {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("Shader unavailable");
  try {
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error("Shader failed");
    gl.attachShader(program, shader);
  } finally {
    gl.deleteShader(shader);
  }
}

function getClampedDevicePixelRatio(): number {
  const ratio = typeof window !== "undefined" ? window.devicePixelRatio : 1;
  return Math.min(Number.isFinite(ratio) && ratio > 0 ? ratio : 1, MAX_DEVICE_PIXEL_RATIO);
}

export function mountGlassCanvas(
  canvas: HTMLCanvasElement,
  onFallback: () => void,
  options: MountGlassCanvasOptions = {},
): () => void {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) throw new Error("WebGL2 unavailable");
  const program = gl.createProgram();
  if (!program) throw new Error("Program unavailable");

  const config = PRESET_CONFIG[options.preset ?? "surface"];
  let observer: ResizeObserver | undefined;

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    onFallback();
  };

  const dispose = () => {
    observer?.disconnect();
    canvas.removeEventListener("webglcontextlost", handleContextLost);
    gl.useProgram(null);
    gl.deleteProgram(program);
    // Strict Mode can reattach the ref to this same canvas before the next microtask.
    queueMicrotask(() => {
      if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
    });
  };

  try {
    canvas.addEventListener("webglcontextlost", handleContextLost);
    attachShader(gl, program, gl.VERTEX_SHADER, VERTEX_SHADER);
    attachShader(gl, program, gl.FRAGMENT_SHADER, createFragmentShader(config));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Link failed");
    gl.useProgram(program);

    const sizeUniform = gl.getUniformLocation(program, "size");
    const radiusUniform = gl.getUniformLocation(program, "radius");

    const getScaledSize = () => {
      const dpr = getClampedDevicePixelRatio();
      return {
        dpr,
        width: Math.max(1, Math.round(canvas.clientWidth * dpr)),
        height: Math.max(1, Math.round(canvas.clientHeight * dpr)),
      };
    };

    const draw = () => {
      const { dpr, width, height } = getScaledSize();
      const parsedCorner = parseFloat(getComputedStyle(canvas).borderTopLeftRadius);
      const cssCorner =
        Number.isFinite(parsedCorner) && parsedCorner > 0
          ? parsedCorner
          : config.defaultPillRadius
            ? Math.max(1, canvas.clientHeight) / 2
            : 0;
      const scaledRadius = Math.min(cssCorner * dpr, width / 2, height / 2);

      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(sizeUniform, width, height);
      gl.uniform1f(radiusUniform, scaledRadius);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) onFallback();
    };

    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        const { width, height } = getScaledSize();
        if (width !== canvas.width || height !== canvas.height) draw();
      });
      observer.observe(canvas);
    }

    draw();
    return dispose;
  } catch (error) {
    dispose();
    throw error;
  }
}

export function useGlassCanvas({
  forceFallback,
  preset = "surface",
}: UseGlassCanvasOptions = {}): UseGlassCanvasResult {
  const [failed, setFailed] = useState(false);
  const { mode } = useGlassCapabilities({ forceFallback: forceFallback || failed });

  const attachCanvas = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return;
      const handleFallback = () => setFailed(true);
      try {
        return mountGlassCanvas(canvas, handleFallback, { preset });
      } catch {
        handleFallback();
      }
    },
    [preset],
  );

  return { mode, attachCanvas };
}
