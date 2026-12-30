// Realistic 3D backdrop, in plain WebGL 2 so no 3D library has to be downloaded.
// Each scene is a few pictures with depth, taken along one camera path. The two pictures nearest to the
// camera are re-projected to its exact position and blended, which gives real 3D movement for ~100-500 KB a scene.
import data from "./scenes.json";

export type SceneId = keyof typeof data;
type V3 = number[];
type Cam = { x: V3; y: V3; z: V3; p: V3 };
type Key = { c: WebGLTexture; d: WebGLTexture };
type Bank = { keys: (Key | undefined)[]; use: number; at: number };
type Shot = [SceneId, number];

const SWAY: Record<SceneId, number> = { s1: 0.13, s2: 1.1, s3: 0.13, s4: 0.28, s5: 0.2 };
const PUSH: Record<SceneId, number> = { s1: 1.6, s2: 7, s3: 4, s4: 3, s5: 1.5 };
// where the subject sits left to right, so tall phone screens keep it in view
const FOCUS: Record<SceneId, number[]> = { s1: [0, 0], s2: [-0.05, 0.1, 0.3, 0.42, 0.3], s3: [0, 0], s4: [0, 0.1, 0.12, 0.1, 0], s5: [0.12, 0.28, 0.42, 0.4, 0.3] };
/** Raise this when the pictures change, so browsers fetch the new ones (also in SceneBackdrop and PublicPages). */
export const VERSION = "?v=2";
const GRID = 240, KEEP = 3, FADE = 1.3;

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const ease = (v: number, a = 0, b = 1) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
export const keyCount = (s: SceneId) => data[s].inv.length;
const along = (a: number[], u: number) => { const x = clamp(u) * (a.length - 1), i = Math.min(a.length - 2, Math.floor(x)); return a[i] + (a[i + 1] - a[i]) * (x - i); };
const spline = (pts: V3[], u: number): V3 => {
  const n = pts.length - 1, x = clamp(u, 0, 0.99999) * n, i = Math.floor(x), f = x - i;
  const [a, b, c, d] = [-1, 0, 1, 2].map((j) => pts[clamp(i + j, 0, n)]);
  return [0, 1, 2].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * f ** 3));
};
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const lookAt = (p: V3, t: V3): Cam => { const z = unit(p.map((v, i) => v - t[i])), x = unit(cross([0, 0, 1], z)); return { x, y: cross(z, x), z, p }; };
const cameraAt = (s: SceneId, u: number) => lookAt(spline(data[s].P, u), spline(data[s].T, u));
const toWorld = ({ x, y, z, p }: Cam) => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...p, 1]);

const QUAD = `#version 300 es
out vec2 u;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);u=p;gl_Position=vec4(p*2.-1.,0.,1.);}`;
const MESH_V = `#version 300 es
precision highp float;precision highp sampler2D;uniform sampler2D d;uniform mat4 m,vp;uniform float inv,t;out vec2 u;out float z;
void main(){ivec2 g=ivec2(gl_VertexID%${GRID},gl_VertexID/${GRID});u=(vec2(g)+.5)/${GRID}.;vec4 q=texelFetch(d,g,0);
z=1./max((q.r*65280.+q.g*255.)/65535.*inv,1./3500.);gl_Position=vp*(m*vec4((u*2.-1.)*t*z,-z,1.));}`;
const MESH_F = `#version 300 es
precision highp float;precision highp sampler2D;uniform sampler2D c,d;uniform float inv;in vec2 u;in float z;out vec4 o;
void main(){vec4 q=texture(d,u);float r=1./max((q.r*65280.+q.g*255.)/65535.*inv,1./3500.),bad=abs(r-z)/min(r,z);vec2 e=min(u,1.-u);float n=min(e.x,e.y);
o=vec4(texture(c,u).rgb,max((1.-smoothstep(.02,.12,bad))*smoothstep(0.,.16,n),.012*smoothstep(0.,.03,n)));}`;
const JOIN = `#version 300 es
precision highp float;uniform sampler2D a,b,f;uniform vec4 g;uniform float w;in vec2 u;out vec4 o;
void main(){vec4 A=texture(a,u),B=texture(b,u);float i=(1.-w)*A.a+2e-3*A.a*A.a,l=w*B.a+2e-3*B.a*B.a,h=2e-4;
vec3 F=texture(f,.5+.5*((u*2.-1.)*g.xy+g.zw)).rgb;o=vec4((A.rgb*i+B.rgb*l+F*h)/(i+l+h),1.);}`;
const MIX = `#version 300 es
precision highp float;uniform sampler2D a,b;uniform float w,n;in vec2 u;out vec4 o;
void main(){vec3 c=mix(texture(a,u).rgb,texture(b,u).rgb,w);vec2 p=floor(gl_FragCoord.xy);c+=n*(fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5);o=vec4(c,1.);}`;

export class SceneEngine {
  private gl: WebGL2RenderingContext;
  private bank = new Map<SceneId, Bank>();
  private tick = 0; private seen: SceneId[] = []; private fade = 0; private clock = 0; private painted = false;
  private size = ""; private W = 1; private H = 1; private quality = 1; private slow = 0;
  private mesh: Program; private join: Program; private mixer: Program;
  private a!: Target; private b!: Target; private c1!: Target; private c2!: Target; private out!: Target; private hold!: Target;
  private folder: string; private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, folder: string) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL 2 is not available");
    this.gl = gl; this.canvas = canvas; this.folder = folder;
    this.mesh = program(gl, MESH_V, MESH_F); this.join = program(gl, QUAD, JOIN); this.mixer = program(gl, QUAD, MIX);
    const idx = new Uint32Array((GRID - 1) * (GRID - 1) * 6); let q = 0;
    for (let y = 0; y < GRID - 1; y++) for (let x = 0; x < GRID - 1; x++) { const k = y * GRID + x; idx.set([k, k + 1, k + GRID, k + 1, k + GRID + 1, k + GRID], q); q += 6; }
    gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }

  /** Start loading a scene (rough steps first, so it can be shown early). Only the last few scenes stay in memory. */
  load(s: SceneId): Bank {
    let b = this.bank.get(s);
    if (!b) {
      const made: Bank = (b = { keys: Array(keyCount(s)).fill(undefined), use: 0, at: 0 }); this.bank.set(s, made);
      const n = keyCount(s), order = [...new Set([0, n - 1, ...[8, 4, 2, 1].flatMap((g) => Array.from({ length: n }, (_, i) => i).filter((i) => i % g === 0))])];
      const get = async (i: number, tries = 0): Promise<void> => {
        try {
          const [c, d] = await Promise.all([image(`/scenes/${this.folder}/${s}_${i}.webp${VERSION}`), image(`/scenes/d/${s}_${i}.webp${VERSION}`)]);
          if (this.bank.get(s) !== made) return;
          made.keys[i] = { c: this.texture(c, true), d: this.texture(d, false) };
          if (!made.at && made.keys.filter(Boolean).length > 1) made.at = performance.now();
        } catch { if (tries < 3) { await new Promise((r) => setTimeout(r, 1200 * (tries + 1))); return get(i, tries + 1); } }
      };
      void (async () => { const rest = [...order]; await Promise.all([0, 1, 2, 3].map(async () => { while (rest.length) await get(rest.shift()!); })); })();
    }
    b.use = ++this.tick;
    if (this.bank.size > KEEP) {
      const [old, v] = [...this.bank].sort((x, y) => x[1].use - y[1].use)[0];
      v.keys.forEach((k) => { if (k) { this.gl.deleteTexture(k.c); this.gl.deleteTexture(k.d); } }); this.bank.delete(old);
    }
    return b;
  }

  /** Draw scene `a`, or a dissolve from `a` to `b`. Returns false while nothing is ready yet. */
  draw(a: Shot, b: Shot | null, mix: number, look: { mx: number; my: number; t: number }): boolean {
    const now = performance.now(), dt = clamp((now - this.clock) / 1000, 0, 0.1); this.clock = now; this.resize(dt);
    let one = this.view(a, look, () => this.c1), two = b && mix > 0.001 ? this.view(b, look, () => this.c2) : false; const got: SceneId[] = [];
    if (!one && !two) return false;
    if (!one) { mix = 1; got.push(b![0]); } else { got.push(a[0]); if (two) { mix *= ease((now - this.bank.get(b![0])!.at) / 1000, 0, 0.9); if (mix > 0.02) got.push(b![0]); } else mix = 0; }
    if (this.painted && !got.some((s) => this.seen.includes(s))) { [this.out, this.hold] = [this.hold, this.out]; this.fade = 1; }
    this.seen = got; this.fade = Math.max(0, this.fade - dt / FADE); this.painted = true;
    this.blend(this.c1, this.c2, mix, this.out, 0); this.blend(this.out, this.hold, ease(this.fade), null, 0.028);
    return true;
  }

  destroy() { this.bank.clear(); this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }

  private resize(dt: number) {
    // step the resolution down once if this device cannot keep up
    if (this.painted && this.quality === 1) { this.slow = dt > 0.034 ? this.slow + 1 : Math.max(0, this.slow - 0.5); if (this.slow > 45) this.quality = 0.66; }
    const r = Math.min(devicePixelRatio || 1, 1.5) * this.quality, W = Math.round(this.canvas.clientWidth * r), H = Math.round(this.canvas.clientHeight * r), key = `${W}x${H}`;
    if (key === this.size || !W || !H) return; this.size = key; this.W = this.canvas.width = W; this.H = this.canvas.height = H; this.painted = false;
    const gl = this.gl, make = (old: Target | undefined, depth: boolean): Target => {
      if (old) { gl.deleteTexture(old.t); gl.deleteFramebuffer(old.f); if (old.d) gl.deleteRenderbuffer(old.d); }
      const t = gl.createTexture()!, f = gl.createFramebuffer()!; let d: WebGLRenderbuffer | null = null; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); params(gl, gl.LINEAR, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
      return { t, f, d };
    };
    this.a = make(this.a, true); this.b = make(this.b, true); this.c1 = make(this.c1, false); this.c2 = make(this.c2, false); this.out = make(this.out, false); this.hold = make(this.hold, false);
  }

  private view([s, u]: Shot, look: { mx: number; my: number; t: number }, into: () => Target): boolean {
    const S = data[s], bank = this.load(s), n = S.inv.length, x = clamp(u) * (n - 1); let lo = -1, hi = -1;
    for (let i = 0; i < n; i++) if (bank.keys[i]) { if (i <= x) lo = i; if (i >= x && hi < 0) hi = i; }
    if (lo < 0 || hi < 0) return false; if (lo === hi) { if (bank.keys[lo + 1]) hi = lo + 1; else if (bank.keys[lo - 1]) lo = lo - 1; }
    const cam = cameraAt(s, u), k = SWAY[s], over = Math.max(0, u - 0.9) * 10, sx = look.mx * k + Math.sin(look.t * 0.45) * k * 0.3, sy = look.my * k * 0.5 + Math.sin(look.t * 0.33 + 1) * k * 0.16, sz = -over * over * PUSH[s] * 0.35;
    const p = cam.p.map((v, i) => v + cam.x[i] * sx + cam.y[i] * sy + cam.z[i] * sz);
    const full = Math.tan(S.fov / 2), a = this.W / this.H, tn = full * 0.87, hx = a < 1 ? tn * a : tn, hy = a < 1 ? tn : tn / a, room = tn - hx, ox = clamp(along(FOCUS[s], u) * tn, -room, room), oy = a > 1 ? clamp(-0.06 * tn, hy - tn, tn - hy) : 0;
    // off-centre projection times view, written out
    const N = 0.05, F = 9000, { x: X, y: Y, z: Z } = cam, tx = -dot(X, p), ty = -dot(Y, p), tz = -dot(Z, p), A = ox / hx, B = oy / hy, C = -(F + N) / (F - N), D = (-2 * F * N) / (F - N), vp = new Float32Array(16);
    for (let i = 0; i < 4; i++) { const vx = i < 3 ? X[i] : tx, vy = i < 3 ? Y[i] : ty, vz = i < 3 ? Z[i] : tz; vp[i * 4] = vx / hx + A * vz; vp[i * 4 + 1] = vy / hy + B * vz; vp[i * 4 + 2] = C * vz + (i === 3 ? D : 0); vp[i * 4 + 3] = -vz; }
    const gl = this.gl, m = this.mesh; gl.useProgram(m.p); gl.enable(gl.DEPTH_TEST); gl.viewport(0, 0, this.W, this.H); gl.clearColor(0, 0, 0, 0);
    ([[lo, this.a], [hi, this.b]] as const).forEach(([i, target]) => {
      const key = bank.keys[i]!; gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.bind(m, "c", 0, key.c); this.bind(m, "d", 1, key.d);
      gl.uniformMatrix4fv(m.u("m"), false, toWorld(cameraAt(s, i / (n - 1)))); gl.uniformMatrix4fv(m.u("vp"), false, vp); gl.uniform1f(m.u("inv"), S.inv[i]); gl.uniform1f(m.u("t"), full); gl.drawElements(gl.TRIANGLES, (GRID - 1) * (GRID - 1) * 6, gl.UNSIGNED_INT, 0);
    });
    gl.disable(gl.DEPTH_TEST); const j = this.join, f = hi === lo ? 0 : (x - lo) / (hi - lo); gl.useProgram(j.p); gl.bindFramebuffer(gl.FRAMEBUFFER, into().f); this.bind(j, "a", 0, this.a.t); this.bind(j, "b", 1, this.b.t); this.bind(j, "f", 2, bank.keys[f < 0.5 ? lo : hi]!.c);
    gl.uniform4f(j.u("g"), hx / full, hy / full, ox / full, oy / full); gl.uniform1f(j.u("w"), ease(f, 0.3, 0.7)); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  }

  private blend(a: Target, b: Target, w: number, into: Target | null, grain: number) { const gl = this.gl, m = this.mixer; gl.useProgram(m.p); gl.bindFramebuffer(gl.FRAMEBUFFER, into ? into.f : null); gl.viewport(0, 0, this.W, this.H); this.bind(m, "a", 0, a.t); this.bind(m, "b", 1, b.t); gl.uniform1f(m.u("w"), w); gl.uniform1f(m.u("n"), grain); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  private bind(m: Program, name: string, slot: number, t: WebGLTexture) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(m.u(name), slot); }
  private texture(img: HTMLImageElement, smooth: boolean) { const gl = this.gl, t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); if (smooth) gl.generateMipmap(gl.TEXTURE_2D); params(gl, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST, smooth ? gl.LINEAR : gl.NEAREST); return t; }
}

type Target = { t: WebGLTexture; f: WebGLFramebuffer; d: WebGLRenderbuffer | null };
type Program = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
const params = (gl: WebGL2RenderingContext, min: number, mag: number) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
const image = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };
function program(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
  const p = gl.createProgram()!; for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || "Shader error"); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "Link error"); const c = new Map<string, WebGLUniformLocation | null>(); return { p, u: (n) => { if (!c.has(n)) c.set(n, gl.getUniformLocation(p, n)); return c.get(n)!; } };
}
