import { CHARACTER_HEIGHT, characterMatrix, identity, multiply, type Placed } from './math';

export type Scene = { placed: Placed | null; scale: number; rotation: number; hidden?: boolean };
export type Renderer = ReturnType<typeof createRenderer>;

const CAMERA_TEXTURE_FLIP_Y = false;
const WHITE = new Float32Array([1, 1, 1, 1]);
const RETICLE_COLOR = new Float32Array([0.3, 0.95, 0.55, 0.95]);

const VERTEX = `
attribute vec3 a_position;
attribute vec2 a_uv;
uniform mat4 u_mvp;
varying vec2 v_uv;
void main() {
  gl_Position = u_mvp * vec4(a_position, 1.0);
  v_uv = a_uv;
}`;

const FRAGMENT = `
precision mediump float;
uniform sampler2D u_texture;
uniform vec4 u_color;
uniform float u_textured;
uniform float u_sideShade;
varying vec2 v_uv;
void main() {
  vec4 texel = texture2D(u_texture, v_uv);
  if (u_sideShade > 0.0) {
    gl_FragColor = vec4(texel.rgb / max(texel.a, 0.001) * u_sideShade, 1.0);
    return;
  }
  vec4 outputColor = mix(vec4(u_color.rgb * u_color.a, u_color.a), texel, u_textured);
  if (outputColor.a < 0.01) discard;
  gl_FragColor = outputColor;
}`;

const CAMERA_VERTEX = `
attribute vec2 a_position;
uniform float u_flipY;
varying vec2 v_uv;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_uv = a_position * 0.5 + 0.5;
  if (u_flipY > 0.5) v_uv.y = 1.0 - v_uv.y;
}`;

const CAMERA_FRAGMENT = `
precision mediump float;
uniform sampler2D u_camera;
varying vec2 v_uv;
void main() {
  gl_FragColor = vec4(texture2D(u_camera, v_uv).rgb, 1.0);
}`;

function link(gl: WebGLRenderingContext, vertex: string, fragment: string) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? '');
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? '');
  return program;
}

function quad(aspect: number, z: number) {
  const half = CHARACTER_HEIGHT * aspect / 2, h = CHARACTER_HEIGHT;
  return new Float32Array([-half, 0, z, 0, 0, half, 0, z, 1, 0, -half, h, z, 0, 1, half, h, z, 1, 1]);
}

function reticle(hit: ArrayLike<number>, radius = 0.11) {
  const result: number[] = [];
  for (let i = 0; i < 48; i++) {
    const angle = (i / 48) * Math.PI * 2;
    const [x, y, z] = [Math.cos(angle) * radius, 0.003, Math.sin(angle) * radius];
    for (let row = 0; row < 3; row++) result.push(hit[row] * x + hit[4 + row] * y + hit[8 + row] * z + hit[12 + row]);
    result.push(0, 0);
  }
  return new Float32Array(result);
}

function extrusionSides(image: HTMLImageElement, aspect: number, depth = 0.02) {
  const gridWidth = 192;
  const gridHeight = Math.max(1, Math.round(gridWidth / aspect));
  const context = Object.assign(document.createElement('canvas'), { width: gridWidth, height: gridHeight })
    .getContext('2d', { willReadFrequently: true });
  if (!context) return new Float32Array(0);
  try {
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, gridWidth, gridHeight);
    const pixels = context.getImageData(0, 0, gridWidth, gridHeight).data;
    const iso = 0.5;
    const alphaAt = (x: number, y: number) =>
      x < 0 || y < 0 || x >= gridWidth || y >= gridHeight ? 0 : pixels[(y * gridWidth + x) * 4 + 3] / 255;
    const sampleAlpha = (x: number, y: number) => {
      const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      const top = alphaAt(x0, y0) * (1 - fx) + alphaAt(x0 + 1, y0) * fx;
      const bottom = alphaAt(x0, y0 + 1) * (1 - fx) + alphaAt(x0 + 1, y0 + 1) * fx;
      return top * (1 - fy) + bottom * fy;
    };
    const width = CHARACTER_HEIGHT * aspect, half = depth / 2;
    const toLocal = ([x, y]: number[]) => [((x + 0.5) / gridWidth - 0.5) * width, CHARACTER_HEIGHT * (1 - (y + 0.5) / gridHeight)];
    const toUv = ([x, y]: number[]) => [Math.max(0, Math.min(1, (x + 0.5) / gridWidth)), Math.max(0, Math.min(1, 1 - (y + 0.5) / gridHeight))];
    const vertices: number[] = [];
    const wall = (p1: number[], p2: number[]) => {
      const mx = (p1[0] + p2[0]) / 2, my = (p1[1] + p2[1]) / 2;
      const gx = sampleAlpha(mx + 0.5, my) - sampleAlpha(mx - 0.5, my);
      const gy = sampleAlpha(mx, my + 0.5) - sampleAlpha(mx, my - 0.5);
      const length = Math.hypot(gx, gy) || 1;
      const ix = gx / length * 1.5, iy = gy / length * 1.5;
      const [x1, y1] = toLocal(p1), [x2, y2] = toLocal(p2);
      const [u1, v1] = toUv([p1[0] + ix, p1[1] + iy]), [u2, v2] = toUv([p2[0] + ix, p2[1] + iy]);
      vertices.push(
        x1, y1, half, u1, v1, x2, y2, half, u2, v2, x2, y2, -half, u2, v2,
        x1, y1, half, u1, v1, x2, y2, -half, u2, v2, x1, y1, -half, u1, v1,
      );
    };
    const crossing = (a: number, b: number) => (iso - a) / (b - a);
    for (let y = -1; y < gridHeight; y++) {
      for (let x = -1; x < gridWidth; x++) {
        const tl = alphaAt(x, y), tr = alphaAt(x + 1, y), br = alphaAt(x + 1, y + 1), bl = alphaAt(x, y + 1);
        const index = (tl >= iso ? 8 : 0) | (tr >= iso ? 4 : 0) | (br >= iso ? 2 : 0) | (bl >= iso ? 1 : 0);
        if (index === 0 || index === 15) continue;
        const T = [x + crossing(tl, tr), y], R = [x + 1, y + crossing(tr, br)];
        const B = [x + crossing(bl, br), y + 1], L = [x, y + crossing(tl, bl)];
        const centerSolid = (tl + tr + br + bl) / 4 >= iso;
        if (index === 1 || index === 14) wall(L, B);
        else if (index === 2 || index === 13) wall(B, R);
        else if (index === 3 || index === 12) wall(L, R);
        else if (index === 4 || index === 11) wall(T, R);
        else if (index === 6 || index === 9) wall(T, B);
        else if (index === 7 || index === 8) wall(T, L);
        else if ((index === 5) === centerSolid) { wall(T, L); wall(B, R); }
        else { wall(T, R); wall(L, B); }
      }
    }
    return new Float32Array(vertices);
  } catch (error) {
    console.warn('캐릭터 두께 메시를 만들지 못했어요.', error);
    return new Float32Array(0);
  }
}

export function createRenderer(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('webgl', { alpha: true, antialias: true, xrCompatible: true, preserveDrawingBuffer: false });
  if (!context) throw new Error('WebGL을 시작하지 못했어요.');
  const gl: WebGLRenderingContext = context;
  let res = init();
  let image: HTMLImageElement | null = null;
  canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    res = init();
    target = null;
    if (image) setImage(image);
  });

  function init() {
    const program = link(gl, VERTEX, FRAGMENT);
    const cameraProgram = link(gl, CAMERA_VERTEX, CAMERA_FRAGMENT);
    const uniform = (name: string) => gl.getUniformLocation(program, name);
    const cameraQuad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, cameraQuad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    return {
      program, cameraProgram, cameraQuad, texture, vertexBuffer: gl.createBuffer(),
      attr: { position: gl.getAttribLocation(program, 'a_position'), uv: gl.getAttribLocation(program, 'a_uv') },
      loc: { mvp: uniform('u_mvp'), color: uniform('u_color'), textured: uniform('u_textured'), sideShade: uniform('u_sideShade'), sampler: uniform('u_texture') },
      cameraLoc: {
        position: gl.getAttribLocation(cameraProgram, 'a_position'),
        flipY: gl.getUniformLocation(cameraProgram, 'u_flipY'),
        sampler: gl.getUniformLocation(cameraProgram, 'u_camera'),
      },
    };
  }

  let aspect = 0.7;
  let loaded = false;
  let sides = new Float32Array(0);
  let front = quad(aspect, 0.01), back = quad(aspect, -0.01);
  let target: { framebuffer: WebGLFramebuffer; texture: WebGLTexture; depth: WebGLRenderbuffer; width: number; height: number } | null = null;

  function setImage(next: HTMLImageElement) {
    image = next;
    if (gl.isContextLost()) return;
    aspect = image.naturalWidth / image.naturalHeight;
    const pot = (size: number) => Math.min(1024, 2 ** Math.ceil(Math.log2(Math.max(1, size))));
    const potCanvas = Object.assign(document.createElement('canvas'), { width: pot(image.naturalWidth), height: pot(image.naturalHeight) });
    const context = potCanvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, potCanvas.width, potCanvas.height);
    gl.bindTexture(gl.TEXTURE_2D, res.texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, potCanvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    sides = extrusionSides(image, aspect);
    front = quad(aspect, 0.01);
    back = quad(aspect, -0.01);
    loaded = true;
  }

  function draw(vertices: Float32Array, mode: number, viewProjection: Float32Array, model: Float32Array, color: Float32Array, textured: boolean, sideShade = 0) {
    gl.bindBuffer(gl.ARRAY_BUFFER, res.vertexBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(res.attr.position);
    gl.vertexAttribPointer(res.attr.position, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(res.attr.uv);
    gl.vertexAttribPointer(res.attr.uv, 2, gl.FLOAT, false, 20, 12);
    gl.uniformMatrix4fv(res.loc.mvp, false, multiply(viewProjection, model));
    gl.uniform4fv(res.loc.color, color);
    gl.uniform1f(res.loc.textured, textured ? 1 : 0);
    gl.uniform1f(res.loc.sideShade, sideShade);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, res.texture);
    gl.uniform1i(res.loc.sampler, 0);
    gl.drawArrays(mode, 0, vertices.length / 5);
  }

  function beginFrame(framebuffer: WebGLFramebuffer | null) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  function drawScene(viewProjection: Float32Array, scene: Scene, time: number, reticleHit: ArrayLike<number> | null) {
    gl.useProgram(res.program);
    if (reticleHit) draw(reticle(reticleHit), gl.LINE_LOOP, viewProjection, identity(), RETICLE_COLOR, false);
    if (!scene.placed || !loaded || scene.hidden) return;
    const model = characterMatrix(scene.placed, time, aspect, scene.scale, scene.rotation);
    if (sides.length) draw(sides, gl.TRIANGLES, viewProjection, model, WHITE, true, 0.78);
    draw(front, gl.TRIANGLE_STRIP, viewProjection, model, WHITE, true);
    draw(back, gl.TRIANGLE_STRIP, viewProjection, model, WHITE, true);
  }

  function ensureTarget(width: number, height: number) {
    if (target?.width === width && target.height === height) return target;
    if (target) {
      gl.deleteFramebuffer(target.framebuffer);
      gl.deleteTexture(target.texture);
      gl.deleteRenderbuffer(target.depth);
    }
    const color = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, color);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
    const framebuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    return (target = { framebuffer, texture: color, depth, width, height });
  }

  function captureXR(cameraTexture: WebGLTexture, viewProjection: Float32Array, scene: Scene, time: number, width: number, height: number) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, ensureTarget(width, height).framebuffer);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.useProgram(res.cameraProgram);
    gl.disableVertexAttribArray(res.attr.position);
    gl.disableVertexAttribArray(res.attr.uv);
    gl.bindBuffer(gl.ARRAY_BUFFER, res.cameraQuad);
    gl.enableVertexAttribArray(res.cameraLoc.position);
    gl.vertexAttribPointer(res.cameraLoc.position, 2, gl.FLOAT, false, 8, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, cameraTexture);
    gl.uniform1i(res.cameraLoc.sampler, 0);
    gl.uniform1f(res.cameraLoc.flipY, CAMERA_TEXTURE_FLIP_Y ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(res.cameraLoc.position);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    drawScene(viewProjection, scene, time, null);

    const pixels = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const image = new ImageData(width, height);
    const rowBytes = width * 4;
    for (let row = 0; row < height; row++)
      image.data.set(pixels.subarray((height - 1 - row) * rowBytes, (height - row) * rowBytes), row * rowBytes);
    return image;
  }

  return { gl, setImage, beginFrame, drawScene, captureXR };
}
