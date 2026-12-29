"use client";

import { Loader2 } from "lucide-react";
import type React from "react";
import { useCallback, useState, type ComponentPropsWithoutRef, type ReactNode } from "react";

import { useGlassCapabilities } from "@/lib/glass";
import { cn } from "@/lib/utils";

export type GlassButtonSize = "sm" | "md" | "lg" | "icon";
export type GlassButtonVariant = "default" | "subtle";

export interface GlassButtonProps extends ComponentPropsWithoutRef<"button"> {
  size?: GlassButtonSize;
  variant?: GlassButtonVariant;
  forceFallback?: boolean;
}

export interface GlassActionButtonProps extends Omit<GlassButtonProps, "variant"> {
  loading?: boolean;
  loadingLabel?: string;
  icon?: ReactNode;
}

const VERTEX_SHADER = `#version 300 es
void main() {
  vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

// Subtle refractive studio rim along pill edges while keeping label contrast crisp.
const FRAGMENT_SHADER = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float radius;
out vec4 color;
void main() {
  vec2 p = gl_FragCoord.xy - size * 0.5;
  vec2 q = abs(p) - size * 0.5 + radius;
  float depth = radius - length(max(q, 0.0)) - min(max(q.x, q.y), 0.0);
  vec2 slope = vec2(dFdx(depth), dFdy(depth)) * exp(-max(depth, 0.0) / 5.0);
  vec3 ray = refract(vec3(0.0, 0.0, -1.0), normalize(vec3(slope * 2.0, 1.0)), 0.67);
  float light = dot(ray.xy, vec2(-0.6, 0.8));
  float alpha = abs(light) * (0.3 + 0.5 * exp(-abs(depth)));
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

function mountButtonGlass(canvas: HTMLCanvasElement, fallback: () => void) {
  const gl = canvas.getContext("webgl2", { antialias: false, depth: false });
  if (!gl) throw new Error("WebGL2 unavailable");
  const program = gl.createProgram();
  if (!program) throw new Error("Program unavailable");

  let observer: ResizeObserver | undefined;
  const handleContextLost = (event: Event) => {
    event.preventDefault();
    fallback();
  };

  const dispose = () => {
    observer?.disconnect();
    canvas.removeEventListener("webglcontextlost", handleContextLost);
    gl.useProgram(null);
    gl.deleteProgram(program);
    queueMicrotask(() => {
      if (!canvas.isConnected) gl.getExtension("WEBGL_lose_context")?.loseContext();
    });
  };

  try {
    canvas.addEventListener("webglcontextlost", handleContextLost);
    attachShader(gl, program, gl.VERTEX_SHADER, VERTEX_SHADER);
    attachShader(gl, program, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Link failed");
    gl.useProgram(program);
    const sizeUniform = gl.getUniformLocation(program, "size");
    const radiusUniform = gl.getUniformLocation(program, "radius");
    const draw = () => {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const corner = parseFloat(getComputedStyle(canvas).borderTopLeftRadius) || height / 2;
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
      gl.uniform2f(sizeUniform, width, height);
      gl.uniform1f(radiusUniform, Math.min(corner, width / 2, height / 2));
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

function useButtonGlassMode(forceFallback?: boolean) {
  const [failed, setFailed] = useState(false);
  const { mode } = useGlassCapabilities({ forceFallback: forceFallback || failed });

  const attachCanvas = useCallback((canvas: HTMLCanvasElement | null) => {
    if (!canvas) return;
    const fallback = () => setFailed(true);
    try {
      return mountButtonGlass(canvas, fallback);
    } catch {
      fallback();
    }
  }, []);

  return { mode, attachCanvas };
}

const SIZE_CLASSES: Record<GlassButtonSize, string> = {
  sm: "min-h-9 px-3.5 text-sm gap-1.5",
  md: "min-h-10 px-4 text-sm gap-2",
  lg: "min-h-12 px-6 text-base gap-2.5",
  icon: "size-11 p-0",
};

const VARIANT_CLASSES: Record<GlassButtonVariant, string> = {
  default: cn(
    "shadow-(--glass-shadow) backdrop-blur-xl",
    "hover:bg-white/85 dark:hover:bg-white/[0.12] hover:backdrop-saturate-125",
    "active:bg-white/75 dark:active:bg-white/[0.08]",
  ),
  subtle: cn(
    "backdrop-blur-md text-foreground/90",
    "hover:text-foreground hover:bg-white/75 dark:hover:bg-white/[0.09]",
    "active:bg-white/65 dark:active:bg-white/[0.06]",
  ),
};

const BASE_BUTTON_CLASSES = cn(
  "relative isolate inline-flex shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-full font-medium select-none",
  "border border-(--glass-border)! bg-(--glass-bg) text-foreground",
  "before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:rounded-[inherit]",
  "before:bg-linear-to-b before:from-white/55 before:to-transparent dark:before:from-white/[0.08]",
  "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-ring",
  "motion-safe:transition-[background-color,color,box-shadow,transform,border-color] motion-safe:duration-150 motion-safe:ease-out",
  "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-45",
);

function GlassButtonCanvas({
  attachCanvas,
}: {
  attachCanvas: (canvas: HTMLCanvasElement | null) => (() => void) | undefined;
}): React.JSX.Element {
  return (
    <canvas
      ref={attachCanvas}
      aria-hidden="true"
      data-glass-canvas="true"
      className="pointer-events-none absolute inset-0 -z-10 size-full rounded-[inherit]"
    />
  );
}

export function GlassButton({
  type = "button",
  size = "md",
  variant = "default",
  forceFallback,
  className,
  children,
  ...props
}: GlassButtonProps): React.JSX.Element {
  const { mode, attachCanvas } = useButtonGlassMode(forceFallback);

  return (
    <button
      {...props}
      type={type}
      data-glass-mode={mode}
      className={cn(
        BASE_BUTTON_CLASSES,
        SIZE_CLASSES[size],
        VARIANT_CLASSES[variant],
        "motion-safe:active:scale-[0.97]",
        className,
      )}
    >
      {mode === "webgl" && <GlassButtonCanvas attachCanvas={attachCanvas} />}
      {children}
    </button>
  );
}

export function GlassActionButton({
  type = "button",
  size = "lg",
  forceFallback,
  loading = false,
  loadingLabel,
  icon,
  disabled,
  onClick,
  onKeyDown,
  className,
  children,
  ...props
}: GlassActionButtonProps): React.JSX.Element {
  const { mode, attachCanvas } = useButtonGlassMode(forceFallback);
  const isBlocked = Boolean(loading || disabled);
  const labelContent = loading ? (loadingLabel ?? children) : children;

  const handleClick: ComponentPropsWithoutRef<"button">["onClick"] = (event) => {
    if (isBlocked) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  };

  const handleKeyDown: ComponentPropsWithoutRef<"button">["onKeyDown"] = (event) => {
    if (loading && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      return;
    }
    onKeyDown?.(event);
  };

  return (
    <button
      {...props}
      type={type}
      disabled={disabled}
      aria-busy={loading ? "true" : undefined}
      aria-disabled={loading && !disabled ? "true" : undefined}
      data-glass-mode={mode}
      data-loading={loading ? "true" : undefined}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cn(
        BASE_BUTTON_CLASSES,
        "group/action font-semibold tracking-[-0.01em] shadow-(--glass-shadow) backdrop-blur-xl",
        "hover:bg-white/85 dark:hover:bg-white/[0.12] hover:backdrop-saturate-150",
        "active:bg-white/75 dark:active:bg-white/[0.09]",
        SIZE_CLASSES[size],
        loading ? "cursor-progress" : "motion-safe:active:scale-[0.97]",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 -z-20 rounded-[inherit]",
          "bg-linear-to-r from-felt-blue/16 via-felt-green/12 via-50% to-felt-coral/16",
          "dark:from-felt-blue/25 dark:via-felt-green/20 dark:to-felt-coral/25",
          "opacity-75 motion-safe:transition-opacity motion-safe:duration-200",
          "group-hover/action:opacity-100 group-focus-visible/action:opacity-100",
          loading && "opacity-100 motion-safe:animate-pulse",
        )}
      />
      {mode === "webgl" && <GlassButtonCanvas attachCanvas={attachCanvas} />}
      {loading ? (
        <Loader2
          aria-hidden="true"
          className="size-4 shrink-0 text-felt-blue motion-safe:animate-spin"
        />
      ) : (
        icon && <span className="inline-flex shrink-0 items-center justify-center">{icon}</span>
      )}
      {labelContent != null && labelContent !== false && <span>{labelContent}</span>}
    </button>
  );
}
