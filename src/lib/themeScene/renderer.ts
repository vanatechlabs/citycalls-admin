import { fragmentShader, VERTEX_SHADER } from './shader';
import type { uniformsFor } from './uniforms';

// The WebGL calls shared by the live preview and the clip made for phones.

export function compileScene(gl: WebGL2RenderingContext, ...look: Parameters<typeof fragmentShader>) {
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
  // Compiling takes a second or two on Windows; with this extension the
  // browser does it in the background and the page stays responsive.
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const compiled = () => !parallel || gl.isContextLost() || Boolean(gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR));
  return { program, compiled };
}

/** Makes a compiled scene ready to draw; false when this browser can't. */
export function startScene(gl: WebGL2RenderingContext, program: WebGLProgram, buffer: WebGLBuffer) {
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    if (!gl.isContextLost()) console.warn('Theme scene could not start:', gl.getProgramInfoLog(program));
    return false;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return true;
}

export function drawScene(gl: WebGL2RenderingContext, program: WebGLProgram, uniforms: ReturnType<typeof uniformsFor>, seconds: number) {
  const { width, height } = gl.canvas;
  gl.viewport(0, 0, width, height);
  gl.uniform2f(gl.getUniformLocation(program, 'uRes'), width, height);
  gl.uniform1f(gl.getUniformLocation(program, 'uTime'), seconds);
  for (const [name, value] of Object.entries(uniforms)) {
    const at = gl.getUniformLocation(program, name);
    if (value.length === 4) gl.uniform4fv(at, value);
    else gl.uniform3fv(at, value);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
