// Realistic 3D backdrop, in plain WebGL 2 so no 3D library has to be downloaded.
// Each scene is a few pictures with depth, taken along one camera path. The two pictures nearest to the
// camera are re-projected to its exact position and blended, which gives real 3D movement for ~100-500 KB a scene.
import data from "./scenes.json";

export type SceneId = keyof typeof data;
type V3 = number[];
type Cam = { x: V3; y: V3; z: V3; p: V3 };
type Key = { c: WebGLTexture; d: WebGLTexture };
type Bank = { keys: (Key | undefined)[]; use: number; at: number; want: number; pos: number; late: boolean; drawn: number };
type Shot = [SceneId, number];

const SWAY: Record<SceneId, number> = { s1: 0.13, s2: 1.1, s3: 0.13, s4: 0.28, s5: 0.2 };
// where the subject sits left to right, so tall phone screens keep it in view
const FOCUS: Record<SceneId, number[]> = { s1: [0, 0], s2: [-0.05, 0.1, 0.3, 0.42, 0.3], s3: [0, 0], s4: [0, 0.1, 0.12, 0.1, 0], s5: [0.12, 0.28, 0.42, 0.4, 0.3] };
/** Raise this when the pictures change, so browsers fetch the new ones (also in SceneBackdrop and PublicPages). */
export const VERSION = "?v=6";
/** Picture sets: a small and a medium square, a tall one for phones (framed on the subject), a wide one for laptops. `e` is the picture extension, `d` the depth folder and its size. */
export const SETS = { s: { e: "webp", d: "d", gw: 240, gh: 240, tall: 1 }, m: { e: "avif", d: "d", gw: 240, gh: 240, tall: 1 }, t: { e: "avif", d: "f", gw: 190, gh: 360, tall: 1 }, w: { e: "avif", d: "e", gw: 320, gh: 180, tall: 0.5625 } };
export type Folder = keyof typeof SETS;
const KEEP = 3, FADE = 1.3;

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
// Every picture is drawn as three layers: 0 the near surfaces, 1 what lies behind them, 2 a soft filler for places the
// picture never saw. A mask with 4x4 points per mesh cell tells near from far, so outlines stay sharp while moving.
const MESH_V = (GW: number, GH: number) => `#version 300 es
precision highp float;precision highp sampler2D;uniform sampler2D d;uniform mat4 m,vp;uniform float inv;uniform vec3 t;out vec2 u;flat out int layer;
void main(){ivec2 g=ivec2(gl_VertexID%${GW},gl_VertexID/${GW});u=(vec2(g)+.5)/vec2(${GW}.,${GH}.);vec4 q=texelFetch(d,g,0);layer=gl_InstanceID;
float n=(q.r*65280.+q.g*255.)/65520.*inv;if(layer>0)n*=q.b*q.b*q.b;float z=1./max(n,1./3500.);vec2 k=u*2.-1.;
// the filler reaches well past the edge of the picture, for moments when no picture covers a corner of the view
if(layer==2){if(g.x==0||g.x==${GW - 1})k.x*=2.2;if(g.y==0||g.y==${GH - 1})k.y*=1.6;}gl_Position=vp*(m*vec4((k*t.xy+vec2(t.z,0.))*z,-z,1.));}`;
const MESH_F = (GW: number, GH: number) => `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;uniform sampler2D c,d;uniform float inv,move;in vec2 u;flat in int layer;layout(location=0) out vec4 o;layout(location=1) out vec4 dist;
const ivec2 S=ivec2(${GW * 4},${GH * 4});
bool near(ivec2 p){p=clamp(p,ivec2(0),S-1);vec4 q=texelFetch(d,p/4+ivec2(0,${GH}),0);int b=int(q.r*255.+.5)|(int(q.g*255.+.5)<<8);p%=4;return ((b>>(p.y*4+p.x))&1)==1;}
// how far near and far move apart on screen, for the mesh cell this point is in
float split(ivec2 q){vec4 v=texelFetch(d,q,0);return (v.r*65280.+v.g*255.)/65520.*inv*(1.-v.b*v.b*v.b)*move;}
void main(){dist=vec4(clamp(log2(20./gl_FragCoord.w)/17.,0.,1.),0.,0.,1.);ivec2 p=ivec2(u*vec2(S));bool k=near(p);vec2 e=min(u,1.-u);float a=max(smoothstep(0.,.18,min(e.x,e.y)),.05);
ivec2 q=clamp(ivec2(floor(u*vec2(S/4)-.5)),ivec2(0),S/4-2);bool torn=max(max(split(q),split(q+ivec2(1,0))),max(split(q+ivec2(0,1)),split(q+1)))>.008;
if(layer<2){if(k!=(layer==0))discard;
// the thin rim of background that touches an object carries some of its colour: leave it to the filler
if(layer==1&&torn&&(near(p+ivec2(2,0))||near(p-ivec2(2,0))||near(p+ivec2(0,2))||near(p-ivec2(0,2))||near(p+ivec2(3,1))||near(p-ivec2(3,1))||near(p+ivec2(-1,3))||near(p-ivec2(-1,3))))discard;o=vec4(texture(c,u).rgb,a);gl_FragDepth=gl_FragCoord.z;return;}
vec2 v=u;float l=1.;if(torn){bool found=!k;vec2 spare=vec2(-1.);
if(k)for(int i=0;i<64;i++){float h=float(i)*.785398;vec2 w=vec2(cos(h),sin(h));float r=float(3+3*(i/8));if(near(p+ivec2(w*r)))continue;if(spare.x<0.)spare=(vec2(p)+w*r+.5)/vec2(S);if(!near(p+ivec2(w*(r+4.)))){v=(vec2(p)+w*(r+5.))/vec2(S);l=1.5;found=true;break;}}
else for(int i=0;i<24;i++){float h=float(i)*.785398;vec2 w=vec2(cos(h),sin(h));float r=1.5+1.5*float(i/8);if(near(p+ivec2(round(w*r)))){if(!near(p-ivec2(w*(7.-r))))v=(vec2(p)-w*(7.-r))/vec2(S);break;}}
if(!found){if(spare.x<0.)discard;v=spare;l=0.;}}
if(min(e.x,e.y)<.012)l=3.;o=vec4(textureLod(c,v,l).rgb,.02);gl_FragDepth=1.;}`;
const JOIN = `#version 300 es
precision highp float;uniform sampler2D a,b,f,e,za,zb;uniform vec4 g;uniform vec2 c;uniform float w,k;in vec2 u;out vec4 o;
void main(){vec4 A=texture(a,u),B=texture(b,u);float p=A.a>.04?pow(max(A.a-.052,0.)/.948,2.)+2e-4:A.a*.01,q=B.a>.04?pow(max(B.a-.052,0.)/.948,2.)+2e-4:B.a*.01,i=max(1.-w,.02)*p,l=max(w,.02)*q,h=1e-10;
// both pictures show a surface but at clearly different distances: the nearer one hides the other
if(A.a>.04&&B.a>.04){float n=(texture(za,u).r-texture(zb,u).r)*17.;if(n>.2)i*=1e-3;else if(n<-.2)l*=1e-3;}
vec2 v=(u*2.-1.)*g.xy+g.zw;vec3 F=mix(texture(f,.5+.5*(v-vec2(c.x,0.))).rgb,texture(e,.5+.5*(v-vec2(c.y,0.))).rgb,w);o=vec4(mix((A.rgb*i+B.rgb*l+F*h)/(i+l+h),F,k),1.);}`;
const MIX = `#version 300 es
precision highp float;uniform sampler2D a,b;uniform float w,n;in vec2 u;out vec4 o;
void main(){vec3 c=mix(texture(a,u).rgb,texture(b,u).rgb,w);vec2 p=floor(gl_FragCoord.xy);c+=n*(fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453)-.5);o=vec4(c,1.);}`;

export class SceneEngine {
  private gl: WebGL2RenderingContext;
  private bank = new Map<SceneId, Bank>();
  private tick = 0; private frame = 0; private seen: SceneId[] = []; private fade = 0; private clock = 0; private painted = false;
  private size = ""; private W = 1; private H = 1; private quality = 1; private slow = 0;
  private mesh: Program; private join: Program; private mixer: Program;
  private a!: Target; private b!: Target; private c1!: Target; private c2!: Target; private out!: Target; private hold!: Target;
  private folder: Folder; private count: number; private dt = 0; private calm = false; private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, folder: Folder) {
    // not alpha:false: Chrome may then show the fixed canvas as an empty hole
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL 2 is not available");
    this.gl = gl; this.canvas = canvas; this.folder = folder;
    this.mesh = program(gl, MESH_V(SETS[folder].gw, SETS[folder].gh), MESH_F(SETS[folder].gw, SETS[folder].gh)); this.join = program(gl, QUAD, JOIN); this.mixer = program(gl, QUAD, MIX);
    const { gw, gh } = SETS[folder], idx = new Uint32Array((this.count = (gw - 1) * (gh - 1) * 6)); let q = 0;
    for (let y = 0; y < gh - 1; y++) for (let x = 0; x < gw - 1; x++) { const k = y * gw + x; idx.set([k, k + 1, k + gw, k + 1, k + gw + 1, k + gw], q); q += 6; }
    gl.bindVertexArray(gl.createVertexArray()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }

  /** Start loading a scene: the picture for the current position first, then its neighbours outwards. Only the last few scenes stay in memory. */
  load(s: SceneId, want = 0): Bank {
    let b = this.bank.get(s);
    if (!b) {
      const made: Bank = (b = { keys: Array(keyCount(s)).fill(undefined), use: 0, at: 0, want, pos: -1, late: false, drawn: 0 }); this.bank.set(s, made);
      const get = async (i: number, tries = 0): Promise<void> => {
        try {
          const [c, d] = await Promise.all([image(`/scenes/${this.folder}/${s}_${i}.${SETS[this.folder].e}${VERSION}`), image(`/scenes/${SETS[this.folder].d}/${s}_${i}.webp${VERSION}`)]);
          if (this.bank.get(s) !== made) return;
          made.keys[i] = { c: this.texture(c, true), d: this.texture(d, false) };
          if (!made.at) made.at = performance.now();
        } catch { if (tries < 3) { await new Promise((r) => setTimeout(r, 1200 * (tries + 1))); return get(i, tries + 1); } }
      };
      const rest = made.keys.map((_, i) => i), next = () => { const goal = made.want * (rest.length ? made.keys.length - 1 : 0); rest.sort((x, y) => Math.abs(x - goal) - Math.abs(y - goal)); return rest.shift(); };
      for (let k = 0; k < 4; k++) void (async () => { for (let i = next(); i !== undefined; i = next()) await get(i); })();
    }
    b.use = ++this.tick;
    if (this.bank.size > KEEP) {
      const [old, v] = [...this.bank].sort((x, y) => x[1].use - y[1].use)[0];
      v.keys.forEach((k) => { if (k) { this.gl.deleteTexture(k.c); this.gl.deleteTexture(k.d); } }); this.bank.delete(old);
    }
    return b;
  }

  /** Draw scene `a`, or a dissolve from `a` to `b`. Returns false while nothing is ready yet. */
  draw(a: Shot, b: Shot | null, mix: number, look: { mx: number; my: number; t: number; settle: number; calm: boolean }): boolean {
    const now = performance.now(), dt = clamp((now - this.clock) / 1000, 0, 0.1); this.clock = now; this.dt = dt; this.calm = look.calm; this.frame++; this.resize(dt);
    let one = this.view(a, look, () => this.c1), two = b && mix > 0.001 ? this.view(b, look, () => this.c2) : false; const got: SceneId[] = [];
    if (!one && !two) return false;
    if (!one) { mix = 1; got.push(b![0]); } else { got.push(a[0]); if (two) { mix *= ease((now - this.bank.get(b![0])!.at) / 1000, 0, 0.9); if (mix > 0.02) got.push(b![0]); } else mix = 0; }
    if (this.painted && !got.some((s) => this.seen.includes(s))) { [this.out, this.hold] = [this.hold, this.out]; this.fade = 1; }
    this.seen = got; this.fade = Math.max(0, this.fade - dt / FADE); this.painted = true;
    this.blend(this.c1, this.c2, mix, this.out, 0); this.blend(this.out, this.hold, ease(this.fade), null, 0.012);
    return true;
  }

  destroy() { this.bank.clear(); this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }

  private resize(dt: number) {
    // step the resolution down once if this device cannot keep up
    if (this.painted && this.quality === 1) { this.slow = dt > 0.055 ? this.slow + 1 : Math.max(0, this.slow - 0.5); if (this.slow > 60) this.quality = 0.8; }
    const r = Math.min(devicePixelRatio || 1, 1.5) * this.quality, W = Math.round(this.canvas.clientWidth * r), H = Math.round(this.canvas.clientHeight * r), key = `${W}x${H}`;
    if (key === this.size || !W || !H) return; this.size = key; this.W = this.canvas.width = W; this.H = this.canvas.height = H; this.painted = false;
    const gl = this.gl, make = (old: Target | undefined, depth: boolean): Target => {
      if (old) { gl.deleteTexture(old.t); gl.deleteFramebuffer(old.f); if (old.d) gl.deleteRenderbuffer(old.d); if (old.z) gl.deleteTexture(old.z); }
      const t = gl.createTexture()!, f = gl.createFramebuffer()!; let d: WebGLRenderbuffer | null = null, z: WebGLTexture | null = null; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, W, H); params(gl, gl.LINEAR, gl.LINEAR);
      gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
        z = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, z); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, W, H); params(gl, gl.NEAREST, gl.NEAREST); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, z, 0); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); }
      return { t, f, d, z };
    };
    this.a = make(this.a, true); this.b = make(this.b, true); this.c1 = make(this.c1, false); this.c2 = make(this.c2, false); this.out = make(this.out, false); this.hold = make(this.hold, false);
  }

  private view([s, u]: Shot, look: { mx: number; my: number; t: number; settle: number }, into: () => Target): boolean {
    const S = data[s], bank = this.load(s, u), n = S.inv.length; bank.want = u;
    if (this.frame - bank.drawn > 1) bank.pos = -1; bank.drawn = this.frame; // coming back to a scene: start where it is wanted
    // only move through pictures that have arrived: the unbroken run around the camera (or, at first, around the wanted place)
    const have = (i: number) => !!bank.keys[i], closest = (v: number) => bank.keys.reduce((best, k, i) => (k && (best < 0 || Math.abs(i - v) < Math.abs(best - v)) ? i : best), -1);
    let first = closest((bank.pos < 0 ? u : bank.pos) * (n - 1)); if (first < 0) return false; let last = first;
    while (have(first - 1)) first--; while (have(last + 1)) last++;
    let goal = clamp(u, first / (n - 1), last / (n - 1)); const held = Math.abs(goal - u) > 1e-4;
    // come to rest exactly on the nearest picture: that is where the scene is sharpest
    if (this.calm) goal = clamp(Math.round(goal * (n - 1)), first, last) / (n - 1);
    if (held) bank.late = true;
    if (bank.pos < 0) bank.pos = goal; else { const d = goal - bank.pos; bank.pos += d * (this.calm || bank.late ? 1 - Math.exp(-3.2 * this.dt) : 1 - Math.exp(-14 * this.dt)); if (!held && Math.abs(goal - bank.pos) < 0.012) bank.late = false; }
    u = clamp(bank.pos, first / (n - 1), last / (n - 1)); const x = u * (n - 1), hi = Math.min(Math.floor(x + 1e-6) + 1, last), lo = Math.max(hi - 1, first);
    const cam = cameraAt(s, u), k = SWAY[s] * (1 - look.settle), sx = look.mx * k + Math.sin(look.t * 0.45) * k * 0.3, sy = look.my * k * 0.5 + Math.sin(look.t * 0.33 + 1) * k * 0.16;
    const p = cam.p.map((v, i) => v + cam.x[i] * sx + cam.y[i] * sy);
    // half sizes of the picture as tangents; phone pictures are narrow and already shifted towards the subject
    const full = Math.tan(S.fov / 2), set = SETS[this.folder], slim = this.folder === "t", wide = slim ? (full * set.gw) / set.gh : full, tall = full * set.tall, a = this.W / this.H, mx = full * 0.93, my = tall * 0.93;
    const shift = (i: number) => (slim ? along(FOCUS[s], i / (n - 1)) * 0.87 * full : 0), focus = along(FOCUS[s], u) * 0.87 * full;
    const hx = Math.min(slim ? wide * 0.94 : full * 0.87, my * a), hy = hx / a, rx = Math.max(0, slim ? wide * 0.99 - hx : mx - hx), ry = Math.max(0, my - hy), mid = slim ? focus : 0;
    // a slight drift of the frame keeps the picture alive while the camera rests
    const ox = mid + clamp(focus - mid + (look.mx * 0.014 + Math.sin(look.t * 0.4) * 0.006) * full, -rx, rx), oy = clamp(((a > 1 ? -0.05 : 0) + look.my * 0.008 + Math.sin(look.t * 0.3 + 1) * 0.004) * full, -ry, ry);
    // off-centre projection times view, written out
    const N = 0.05, F = 9000, { x: X, y: Y, z: Z } = cam, tx = -dot(X, p), ty = -dot(Y, p), tz = -dot(Z, p), A = ox / hx, B = oy / hy, C = -(F + N) / (F - N), D = (-2 * F * N) / (F - N), vp = new Float32Array(16);
    for (let i = 0; i < 4; i++) { const vx = i < 3 ? X[i] : tx, vy = i < 3 ? Y[i] : ty, vz = i < 3 ? Z[i] : tz; vp[i * 4] = vx / hx + A * vz; vp[i * 4 + 1] = vy / hy + B * vz; vp[i * 4 + 2] = C * vz + (i === 3 ? D : 0); vp[i * 4 + 3] = -vz; }
    const gl = this.gl, m = this.mesh; gl.useProgram(m.p); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.viewport(0, 0, this.W, this.H); gl.clearColor(0, 0, 0, 0);
    ([[lo, this.a], [hi, this.b]] as const).forEach(([i, target]) => {
      const key = bank.keys[i]!; gl.bindFramebuffer(gl.FRAMEBUFFER, target.f); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); this.bind(m, "c", 0, key.c); this.bind(m, "d", 1, key.d);
      gl.uniformMatrix4fv(m.u("m"), false, toWorld(cameraAt(s, i / (n - 1)))); gl.uniformMatrix4fv(m.u("vp"), false, vp); gl.uniform1f(m.u("inv"), S.inv[i]); gl.uniform3f(m.u("t"), wide, tall, shift(i)); gl.uniform1f(m.u("move"), Math.hypot(...p.map((v, j) => v - cameraAt(s, i / (n - 1)).p[j])) / full); gl.drawElementsInstanced(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0, 3);
    });
    gl.disable(gl.DEPTH_TEST); const j = this.join, f = hi === lo ? 0 : (x - lo) / (hi - lo); gl.useProgram(j.p); gl.bindFramebuffer(gl.FRAMEBUFFER, into().f); this.bind(j, "a", 0, this.a.t); this.bind(j, "b", 1, this.b.t); this.bind(j, "f", 2, bank.keys[lo]!.c); this.bind(j, "e", 3, bank.keys[hi]!.c); this.bind(j, "za", 4, this.a.z!); this.bind(j, "zb", 5, this.b.z!);
    gl.uniform4f(j.u("g"), hx / wide, hy / tall, ox / wide, oy / tall); gl.uniform2f(j.u("c"), shift(lo) / wide, shift(hi) / wide); gl.uniform1f(j.u("w"), ease(f, 0.36, 0.64));
    // at rest on a picture, show it untouched: perfectly sharp edges
    gl.uniform1f(j.u("k"), lo === hi ? 1 : ease(look.settle, 0.7, 0.97) * (1 - ease(Math.min(f, 1 - f), 0.02, 0.08))); gl.drawArrays(gl.TRIANGLES, 0, 3); return true;
  }

  private blend(a: Target, b: Target, w: number, into: Target | null, grain: number) { const gl = this.gl, m = this.mixer; gl.useProgram(m.p); gl.bindFramebuffer(gl.FRAMEBUFFER, into ? into.f : null); gl.viewport(0, 0, this.W, this.H); this.bind(m, "a", 0, a.t); this.bind(m, "b", 1, b.t); gl.uniform1f(m.u("w"), w); gl.uniform1f(m.u("n"), grain); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  private bind(m: Program, name: string, slot: number, t: WebGLTexture) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(m.u(name), slot); }
  private texture(img: HTMLImageElement, smooth: boolean) { const gl = this.gl, t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); if (smooth) gl.generateMipmap(gl.TEXTURE_2D); params(gl, smooth ? gl.LINEAR_MIPMAP_LINEAR : gl.NEAREST, smooth ? gl.LINEAR : gl.NEAREST); return t; }
}

type Target = { t: WebGLTexture; f: WebGLFramebuffer; d: WebGLRenderbuffer | null; z: WebGLTexture | null };
type Program = { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null };
const params = (gl: WebGL2RenderingContext, min: number, mag: number) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); };
const image = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };
function program(gl: WebGL2RenderingContext, vs: string, fs: string): Program {
  const p = gl.createProgram()!; for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || "Shader error"); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "Link error"); const c = new Map<string, WebGLUniformLocation | null>(); return { p, u: (n) => { if (!c.has(n)) c.set(n, gl.getUniformLocation(p, n)); return c.get(n)!; } };
}
