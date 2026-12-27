<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const layer = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const ready = ref(false)
let dispose: (() => void) | undefined

const vertexSource = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`

const fragmentSource = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec4 view;
uniform vec2 motion;
uniform vec3 palette[4];

vec2 hash(vec2 point) {
  vec3 q = fract(point.xyx * vec3(0.1031, 0.103, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0;
}

float noise(vec2 point) {
  vec2 cell = floor(point), f = fract(point), edge = vec2(1, 0);
  vec2 ease = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(mix(dot(hash(cell), f), dot(hash(cell + edge.xy), f - edge.xy), ease.x),
             mix(dot(hash(cell + edge.yx), f - edge.yx), dot(hash(cell + 1.0), f - 1.0), ease.x), ease.y);
}

float fbm(vec2 point) {
  float sum = 0.0, weight = 0.5;
  for (int i = 0; i < 4; i++) {
    sum += weight * noise(point);
    point = mat2(1.6, 1.2, -1.2, 1.6) * point + vec2(3.1, 1.7);
    weight *= 0.45;
  }
  return sum;
}

void main() {
  vec2 screen = gl_FragCoord.xy / view.xy;
  vec2 uv = (gl_FragCoord.xy - 0.5 * view.xy) / min(view.x, view.y);
  vec2 fromPointer = uv - view.zw;
  float nearPointer = motion.y * exp(-dot(fromPointer, fromPointer) * 5.0);
  float t = motion.x * 0.055;
  vec2 p = (uv - fromPointer * nearPointer * 0.4) * 0.92;
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t));
  vec2 r = vec2(fbm(p + 3.0 * q + vec2(1.7, 9.2) + 0.6 * t),
                fbm(p + 3.0 * q + vec2(8.3, 2.8) - 0.5 * t));

  float wave = 0.54 + 1.75 * fbm(p + 2.4 * r);
  float cloud = smoothstep(0.3, 0.78, wave);
  float crest = exp(-abs(r.x - r.y) * 14.0) * cloud;
  float right = smoothstep(0.04, 0.94, screen.x);
  float blend = smoothstep(-0.26, 0.28, r.y + (screen.x - screen.y) * 0.3);
  vec3 green = mix(palette[3], palette[1], blend);
  green = mix(green, palette[2], smoothstep(0.54, 0.85, wave) * 0.85);
  float amount = clamp((0.16 + cloud * 0.74 + crest * 0.12) * (0.48 + 0.52 * right), 0.0, 1.0);
  amount = clamp(amount + nearPointer * 0.08, 0.0, 1.0);
  gl_FragColor = vec4(mix(palette[0], green, amount), 1.0);
}
`

function compile(gl: WebGLRenderingContext, type: number, source: string) {
 const shader = gl.createShader(type)
 if (!shader) return null
 gl.shaderSource(shader, source)
 gl.compileShader(shader)
 if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
 gl.deleteShader(shader)
 return null
}

function createScene(gl: WebGLRenderingContext) {
 const program = gl.createProgram()
 const buffer = gl.createBuffer()
 const vertex = compile(gl, gl.VERTEX_SHADER, vertexSource)
 const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource)
 if (program && vertex && fragment) {
  gl.attachShader(program, vertex)
  gl.attachShader(program, fragment)
  gl.bindAttribLocation(program, 0, 'position')
  gl.linkProgram(program)
 }
 if (vertex) gl.deleteShader(vertex)
 if (fragment) gl.deleteShader(fragment)
 if (!program || !buffer || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
  gl.deleteProgram(program)
  gl.deleteBuffer(buffer)
  return null
 }
 gl.useProgram(program)
 gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
 gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
 gl.enableVertexAttribArray(0)
 gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
 return {
  program, buffer,
  view: gl.getUniformLocation(program, 'view'),
  motion: gl.getUniformLocation(program, 'motion'),
  palette: gl.getUniformLocation(program, 'palette[0]'),
 }
}

function rgb(hex: string) {
 const value = Number.parseInt(hex.trim().slice(1), 16)
 return [16, 8, 0].map(shift => ((value >> shift) & 255) / 255)
}

onMounted(() => {
 const surface = canvas.value
 const hero = layer.value?.parentElement
 if (!surface || !hero) return
 const gl = surface.getContext('webgl', { alpha: false, antialias: false, depth: false })
 if (!gl) return

 const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
 const events = new AbortController()
 const signal = events.signal
 let scene: ReturnType<typeof createScene>
 let inView = true
 let frame = 0
 let last = 0
 let time = 80
 let pull = 0
 let hovering = false
 let pointerX = 0
 let pointerY = 0
 let size = hero.getBoundingClientRect()

 function draw(now: number) {
  frame = 0
  if (!scene || !gl || !surface || !inView || document.hidden) return
  const moving = !reducedMotion.matches
  const step = moving && last ? Math.min((now - last) / 1000, 0.1) : 0
  last = moving ? now : 0
  time += step
  pull += ((hovering && moving ? 1 : 0) - pull) * (1 - Math.exp(-step * 3))
  const ratio = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(1_000_000 / Math.max(1, size.width * size.height)))
  const width = Math.max(1, Math.floor(size.width * ratio))
  const height = Math.max(1, Math.floor(size.height * ratio))
  if (surface.width !== width) surface.width = width
  if (surface.height !== height) surface.height = height
  gl.viewport(0, 0, width, height)
  gl.uniform4f(scene.view, width, height, pointerX, pointerY)
  gl.uniform2f(scene.motion, time, moving ? pull : 0)
  gl.drawArrays(gl.TRIANGLES, 0, 3)
  ready.value = true
  if (moving) wake()
 }

 function wake() {
  if (scene && inView && !document.hidden && !frame) frame = requestAnimationFrame(draw)
 }

 function resize() {
  if (!hero) return
  size = hero.getBoundingClientRect()
  wake()
 }

 function rebuild() {
  if (!gl || !hero) return
  scene = createScene(gl)
  if (!scene) return
  const styles = getComputedStyle(hero)
  const colors = ['--hero-base', '--hero-lime', '--hero-green', '--hero-mint']
  gl.uniform3fv(scene.palette, colors.flatMap(color => rgb(styles.getPropertyValue(color))))
  wake()
 }

 const resizeObserver = new ResizeObserver(resize)
 resizeObserver.observe(hero)
 const intersection = new IntersectionObserver(([entry]) => {
  inView = entry?.isIntersecting ?? false
  last = 0
  wake()
 })
 intersection.observe(hero)
 hero.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch' || reducedMotion.matches) return
  const { width, height, left, top } = hero.getBoundingClientRect()
  const side = Math.max(1, Math.min(width, height))
  pointerX = (event.clientX - left - width / 2) / side
  pointerY = (top + height / 2 - event.clientY) / side
  hovering = true
 }, { passive: true, signal })
 hero.addEventListener('pointerleave', () => { hovering = false }, { signal })
 surface.addEventListener('webglcontextlost', event => {
  event.preventDefault()
  scene = null
  last = 0
  ready.value = false
 }, { signal })
 surface.addEventListener('webglcontextrestored', rebuild, { signal })
 reducedMotion.addEventListener('change', wake, { signal })
 window.addEventListener('resize', resize, { signal })
 document.addEventListener('visibilitychange', () => { last = 0; wake() }, { signal })
 rebuild()

 dispose = () => {
  cancelAnimationFrame(frame)
  events.abort()
  resizeObserver.disconnect()
  intersection.disconnect()
  if (scene) {
   gl.deleteProgram(scene.program)
   gl.deleteBuffer(scene.buffer)
  }
 }
})

onBeforeUnmount(() => dispose?.())
</script>

<template>
 <div ref="layer" class="hero-shader" aria-hidden="true" :data-renderer="ready ? 'webgl' : 'css'">
  <canvas ref="canvas"></canvas>
 </div>
</template>

<style scoped>
.hero-shader {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 85% 8%, color-mix(in srgb, var(--hero-green) 70%, transparent), transparent 52%),
    radial-gradient(ellipse at 91% 87%, color-mix(in srgb, var(--hero-mint) 85%, transparent), transparent 62%),
    radial-gradient(ellipse at 59% 76%, color-mix(in srgb, var(--hero-lime) 80%, transparent), transparent 58%),
    var(--hero-base);
}
.hero-shader canvas { display: block; width: 100%; height: 100%; visibility: hidden; }
.hero-shader[data-renderer="webgl"] canvas { visibility: visible; }
</style>
