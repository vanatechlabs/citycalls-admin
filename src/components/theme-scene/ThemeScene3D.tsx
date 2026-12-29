'use client';

import { useEffect, useRef, useState } from 'react';

import { fragmentShader, VERTEX_SHADER } from '@/lib/themeScene/shader';
import { sceneFor } from '@/lib/themeScene/graphics';
import { celebrationIndex, uniformsFor, type SceneLook } from '@/lib/themeScene/uniforms';

interface Props extends SceneLook {
  className?: string;
}

const FRAME_MS = 1000 / 30;
const MAX_WIDTH = 760;

function compile(gl: WebGL2RenderingContext, ...look: Parameters<typeof fragmentShader>) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, fragmentShader(...look)]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.bindAttribLocation(program, 0, 'a');
  gl.linkProgram(program);
  return program;
}

/**
 * The theme's 3D festival scene. Draws at most 30 frames a second and only
 * while it is on screen; the top and bottom edges fade into the header behind.
 */
export default function ThemeScene3D(props: Props) {
  const { graphics, base, header, accent, tag, year, className } = props;
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scene = sceneFor(graphics, base);
  const party = celebrationIndex(graphics, base);
  const latest = useRef(uniformsFor(props));
  // Kept with the scene it is about, so a newly picked one shows as loading.
  const look = `${scene}-${party}`;
  const [result, setResult] = useState<{ look: string; ok: boolean } | null>(null);
  const state = result?.look !== look ? 'loading' : result.ok ? 'ready' : 'unsupported';
  const sharp = graphics.quality === 'battery' ? 0.8 : graphics.quality === 'high' ? 2 : 1.5;

  useEffect(() => {
    latest.current = uniformsFor({ graphics, base, header, accent, tag, year });
  }, [graphics, base, header, accent, tag, year]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
    if (!canvas || !gl) {
      setResult({ look, ok: false });
      return;
    }
    // Compiling takes a second or two on Windows; with this extension the
    // browser does it in the background and the page stays responsive.
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    const program = compile(gl, scene, party);
    const buffer = gl.createBuffer();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ready = false;
    let visible = true;
    let last = 0;
    let frame = 0;

    const setup = () => {
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        if (!gl.isContextLost()) console.warn('Theme scene could not start:', gl.getProgramInfoLog(program));
        setResult({ look, ok: false });
        return false;
      }
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      setResult({ look, ok: true });
      return true;
    };
    const draw = (time: number) => {
      const width = Math.min(MAX_WIDTH, Math.round(canvas.clientWidth * sharp));
      const height = Math.round((width * canvas.clientHeight) / Math.max(1, canvas.clientWidth));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(gl.getUniformLocation(program, 'uRes'), width, height);
      gl.uniform1f(gl.getUniformLocation(program, 'uTime'), still ? 2.3 : time / 1000);
      for (const [name, value] of Object.entries(latest.current)) {
        const at = gl.getUniformLocation(program, name);
        if (value.length === 4) gl.uniform4fv(at, value);
        else gl.uniform3fv(at, value);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick);
      if (gl.isContextLost()) return;
      if (!ready) {
        if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return;
        ready = setup();
        if (!ready) cancelAnimationFrame(frame);
        return;
      }
      if (!visible || time - last < FRAME_MS) return;
      last = time;
      draw(time);
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(canvas);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
    };
  }, [scene, party, look, sharp]);

  return (
    <div className={`relative ${className ?? ''}`}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full transition-opacity duration-500" style={{ opacity: state === 'ready' ? 1 : state === 'loading' && result?.ok ? 0.35 : 0 }} aria-hidden />
      {state !== 'ready' && (
        <span className="absolute inset-0 flex items-center justify-center text-[13px] font-semibold opacity-70">
          {state === 'loading' ? 'Loading 3D scene…' : 'This browser cannot show the 3D scene'}
        </span>
      )}
    </div>
  );
}
