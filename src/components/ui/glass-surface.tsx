"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useState,
  type ComponentPropsWithoutRef,
} from "react";

import { useGlassCapabilities, type GlassRenderMode } from "@/lib/glass";
import { cn } from "@/lib/utils";

export type GlassSurfaceElement = "div" | "section" | "article" | "header" | "nav";
export type GlassSurfaceIntensity = "subtle" | "default" | "strong";

export interface GlassSurfaceProps extends ComponentPropsWithoutRef<"div"> {
  as?: GlassSurfaceElement;
  intensity?: GlassSurfaceIntensity;
  interactive?: boolean;
  forceFallback?: boolean;
  onModeChange?: (mode: GlassRenderMode) => void;
}

const vertexShader = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// Refract a soft studio light along the rounded rim, leaving the reading area clear.
const fragmentShader = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float radius;
out vec4 color;
void main() {
  vec2 p = gl_FragCoord.xy - size * 0.5;
  vec2 q = abs(p) - size * 0.5 + radius;
  float depth = radius - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
  vec2 slope = vec2(dFdx(depth), dFdy(depth)) * exp(-max(depth, 0.0) / 6.0);
  vec3 ray = refract(vec3(0.0, 0.0, -1.0), normalize(vec3(slope * 2.0, 1.0)), 0.67);
  float light = dot(ray.xy, vec2(-0.6, 0.8));
  float alpha = abs(light) * (0.35 + 0.55 * exp(-abs(depth)));
  vec3 tint = mix(vec3(0.18, 0.34, 0.56), vec3(1.0), smoothstep(-0.25, 0.2, light));
  color = vec4(tint * alpha, alpha);
}`;

function attachShader(
  gl: WebGL2RenderingContext,
  program: WebGLProgram,
  type: number,
  source: string,
) {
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

function mountGlass(canvas: HTMLCanvasElement, fallback: () => void) {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) throw new Error("WebGL2 unavailable");
  const program = gl.createProgram();
  if (!program) throw new Error("Program unavailable");

  let observer: ResizeObserver | undefined;
  const dispose = () => {
    observer?.disconnect();
    canvas.removeEventListener("webglcontextlost", fallback);
    gl.useProgram(null);
    gl.deleteProgram(program);
    // Strict Mode can reattach the ref to this same canvas before the next microtask.
    queueMicrotask(() => {
      if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
    });
  };

  try {
    canvas.addEventListener("webglcontextlost", fallback);
    attachShader(gl, program, gl.VERTEX_SHADER, vertexShader);
    attachShader(gl, program, gl.FRAGMENT_SHADER, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Link failed");
    gl.useProgram(program);
    const size = gl.getUniformLocation(program, "size");
    const radius = gl.getUniformLocation(program, "radius");
    const draw = () => {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const corner = parseFloat(getComputedStyle(canvas).borderTopLeftRadius) || 0;
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(size, width, height);
      gl.uniform1f(radius, Math.min(corner, width / 2, height / 2));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) fallback();
    };
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        if (canvas.clientWidth !== canvas.width || canvas.clientHeight !== canvas.height) draw();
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

const blur = {
  subtle: "backdrop-blur-md",
  default: "backdrop-blur-xl",
  strong: "backdrop-blur-2xl",
};

export function GlassSurface({
  as: Element = "div",
  intensity = "default",
  interactive,
  forceFallback,
  onModeChange,
  className,
  children,
  ...props
}: GlassSurfaceProps) {
  const [failed, setFailed] = useState(false);
  const { mode } = useGlassCapabilities({ forceFallback: forceFallback || failed });
  const notify = useEffectEvent((next: GlassRenderMode) => onModeChange?.(next));
  useEffect(() => {
    notify(mode);
  }, [mode]);

  const attachCanvas = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const fallback = () => setFailed(true);
    try {
      return mountGlass(canvas, fallback);
    } catch {
      fallback();
    }
  }, []);

  return (
    <Element
      {...props}
      data-glass-mode={mode}
      className={cn(
        "relative isolate rounded-2xl border border-(--glass-border)! bg-(--glass-bg) text-foreground shadow-(--glass-shadow)",
        blur[intensity],
        interactive &&
          "hover:backdrop-saturate-125 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-foreground",
        className,
      )}
    >
      {mode === "webgl" && (
        <canvas
          ref={attachCanvas}
          aria-hidden="true"
          data-glass-canvas="true"
          className="pointer-events-none absolute inset-0 -z-10 size-full rounded-[inherit]"
        />
      )}
      {children}
    </Element>
  );
}
