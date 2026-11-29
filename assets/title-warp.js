const heading = document.querySelector('.hero h1');
const label = heading.querySelector('.hero-title-text');
const baseline = heading.querySelector('.hero-title-baseline');
const canvas = heading.querySelector('.hero-title-warp');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const introDuration = 1600;

const vertexSource = `#version 300 es
void main() {
  vec2 point = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  gl_Position = vec4(point, 0.0, 1.0);
}`;

const fragmentSource = `#version 300 es
precision highp float;
uniform sampler2D uText;
uniform vec2 uSize;
uniform vec2 uPointer;
uniform float uPresence;
uniform vec2 uTap;
uniform float uAge;
uniform float uIntroProgress;
out vec4 color;

void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec2 aspect = vec2(uSize.x / uSize.y, 1.0);
  vec2 fromPointer = (uv - uPointer) * aspect;
  float lens = 1.0 - smoothstep(0.0, 0.62, length(fromPointer));
  vec2 bend = -fromPointer * lens * uPresence * 0.88;

  vec2 fromTap = (uv - uTap) * aspect;
  float radius = length(fromTap);
  float ring = radius - uAge * 1.8;
  float wave = sin(ring * 34.0) * exp(-ring * ring * 95.0);
  float ripple = wave * (1.0 - smoothstep(0.0, 0.95, uAge));
  bend += fromTap / max(radius, 0.001) * ripple * 0.075;

  float phase = uIntroProgress * 8.0;
  float settling = 1.0 - uIntroProgress;
  vec2 openingWave = vec2(sin(uv.y * 16.0 + uv.x * 12.0 - phase) * 0.11,
                         sin(uv.x * 35.0 + uv.y * 5.0 + phase) * 0.15);
  bend += openingWave * settling * settling;

  vec2 displaced = uv + bend / aspect;
  vec4 text = texture(uText, displaced);
  vec2 fringe = bend * 0.2 / aspect;
  float lime = max(0.0, texture(uText, displaced + fringe).a - text.a) * 0.72;
  float moss = max(0.0, texture(uText, displaced - fringe).a - text.a) * 0.66;
  float reveal = mix(0.78, 1.0, smoothstep(0.0, 0.4, uIntroProgress));
  color = vec4(text.rgb * text.a + vec3(0.91, 0.97, 0.57) * lime + vec3(0.23, 0.36, 0.16) * moss,
               min(1.0, text.a + lime + moss)) * reveal;
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

function createProgram(gl) {
  const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (program && vertex && fragment) {
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
  }
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (program && gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  gl.deleteProgram(program);
  return null;
}

function createWarp() {
  const raster = document.createElement('canvas');
  const text = raster.getContext('2d');
  if (!text || !('letterSpacing' in text)) return;
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return;
  const program = createProgram(gl);
  const texture = gl.createTexture();
  if (!program || !texture) return;

  gl.useProgram(program);
  const uniforms = Object.fromEntries(['uSize', 'uPointer', 'uPresence', 'uTap', 'uAge', 'uIntroProgress']
    .map(name => [name, gl.getUniformLocation(program, name)]));
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  let frame = 0;
  let dirty = true;
  let pointer = [0.5, 0.5];
  let target = pointer;
  let presence = 0;
  let targetPresence = 0;
  let tap = pointer;
  let tappedAt = -Infinity;
  let introStartedAt = motion.matches ? -Infinity : performance.now();
  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);

  function rasterize() {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    const scale = Math.min(devicePixelRatio, 2, maxSize / box.width, maxSize / box.height);
    canvas.width = raster.width = Math.ceil(box.width * scale);
    canvas.height = raster.height = Math.ceil(box.height * scale);
    const style = getComputedStyle(label);
    const range = document.createRange();
    range.selectNodeContents(label);
    text.setTransform(raster.width / box.width, 0, 0, raster.height / box.height, 0, 0);
    text.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    text.letterSpacing = style.letterSpacing;
    text.fillStyle = style.color;
    text.fillText(label.textContent, range.getBoundingClientRect().left - box.left,
      baseline.getBoundingClientRect().top - box.top);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uSize, canvas.width, canvas.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, raster);
    dirty = false;
    return true;
  }

  function hideWarp() {
    heading.classList.remove('is-warped');
    presence = targetPresence = 0;
    tappedAt = -Infinity;
    introStartedAt = -Infinity;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function draw(time) {
    frame = 0;
    if (motion.matches || gl.isContextLost()) return hideWarp();
    const age = Math.min(1, Math.max(0, (time - tappedAt) / 1000));
    const introProgress = Math.min(1, Math.max(0, (time - introStartedAt) / introDuration));
    presence += (targetPresence - presence) * 0.26;
    if (presence < 0.005 && !targetPresence && age === 1 && introProgress === 1) return hideWarp();
    if (dirty && !rasterize()) return hideWarp();

    const dx = target[0] - pointer[0];
    const dy = target[1] - pointer[1];
    pointer = [pointer[0] + dx * 0.34, pointer[1] + dy * 0.34];
    gl.uniform2fv(uniforms.uPointer, pointer);
    gl.uniform1f(uniforms.uPresence, presence);
    gl.uniform2fv(uniforms.uTap, tap);
    gl.uniform1f(uniforms.uAge, age);
    gl.uniform1f(uniforms.uIntroProgress, introProgress);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    heading.classList.add('is-warped');
    if (introProgress < 1 || age < 1 || Math.abs(presence - targetPresence) > 0.004 || Math.abs(dx) + Math.abs(dy) > 0.001) scheduleDraw();
  }

  function scheduleDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function position(event) {
    const box = canvas.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width, 1 - (event.clientY - box.top) / box.height];
  }

  heading.addEventListener('pointermove', event => {
    if (motion.matches || event.pointerType === 'touch') return;
    target = position(event);
    if (!targetPresence) pointer = target;
    targetPresence = 1;
    scheduleDraw();
  });
  heading.addEventListener('pointerleave', () => {
    targetPresence = 0;
    if (presence) scheduleDraw();
  });
  heading.addEventListener('pointerdown', event => {
    if (motion.matches || !event.isPrimary || event.button !== 0) return;
    tap = position(event);
    tappedAt = performance.now();
    scheduleDraw();
  });
  new ResizeObserver(() => {
    dirty = true;
    if (presence || tappedAt !== -Infinity) scheduleDraw();
  }).observe(heading);
  motion.addEventListener('change', () => { if (motion.matches) hideWarp(); });
  canvas.addEventListener('webglcontextlost', hideWarp);
  if (!motion.matches) scheduleDraw();
}

await document.fonts.ready;
createWarp();
