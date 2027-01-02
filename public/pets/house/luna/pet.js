/* A pet drawn from whole pictures and bent as one soft piece (WebGL mesh), so there are no cut parts.
   Pet(canvas, {poses, info, images}) gives: pose(), jump(), walk(), say(), and springs in pet.to. */
window.PET_TEST = location.search === '?test';        // test mode: she does nothing by herself
const VS = `
attribute vec2 a; varying vec2 uv;
uniform vec4 bone[5]; uniform vec2 boneP[5];           // pivot + tip vector, half width + angle
uniform vec3 neck; uniform float headW; uniform vec2 turn, headOff; uniform float headR, breath, bend, rot, fat;
uniform vec2 belly, stretch, at, scale; uniform float flip, kick, tip; uniform vec4 leg;      // leg: knee, foot, middle of each leg; kick: feet toward us or away; tip: the whole body leans toward us or away
const float FLOOR = .932;
vec2 spin(vec2 v, float r){ float c = cos(r), s = sin(r); return vec2(c*v.x - s*v.y, s*v.x + c*v.y); }
void main(){
  uv = a; vec2 p = a;
  for (int i = 0; i < 5; i++) {
    vec2 d = bone[i].zw; float L = length(d); if (L < .001) continue; d /= L;
    vec2 v = a - bone[i].xy;
    float w = smoothstep(0., 1., dot(v, d) / L) * (1. - smoothstep(boneP[i].x, boneP[i].x * 1.35, abs(v.x*d.y - v.y*d.x)));
    p = bone[i].xy + spin(p - bone[i].xy, boneP[i].y * w);
  }
  float g = (a.y - belly.y) / .11; p.x += (a.x - belly.x) * breath * exp(-g*g);
  float fg = (a.y - belly.y) / .13; p.x += (a.x - belly.x) * fat * exp(-fg*fg);      // thinner or rounder, little by little
  float hw = (1. - smoothstep(neck.y - .055, neck.y + .03, a.y)) * neck.z;
  hw *= 1. - smoothstep(headW, headW + .04, abs(a.x - neck.x)) * smoothstep(neck.y - .16, neck.y - .10, a.y);
  vec2 q = (a - vec2(neck.x, neck.y - .135)) / vec2(headW - .005, .17);
  p += turn * max(0., 1. - dot(q, q)) * hw;            // the face slides inside the head: looks like turning
  p = mix(p, neck.xy + spin(p - neck.xy, headR) + headOff, hw);
  if (kick != 0.) { float lx = a.x < .5 ? leg.z : leg.w, lk = smoothstep(leg.x, leg.y, a.y) * (1. - smoothstep(.085, .12, abs(a.x - lx))); p.x = lx + (p.x - lx) * (1. + kick * .30 * lk); p.y -= (kick > 0. ? kick * .075 : kick * .02) * lk; }
  float up = FLOOR - p.y, H = min(max(up, 0.), FLOOR - neck.y), fi = bend * H;   // the spine bends in an arc; the head leans but keeps its shape
  if (abs(bend) > .001) p = vec2(.5 + (1. - cos(fi)) / bend, FLOOR - sin(fi) / bend) + vec2(sin(fi), -cos(fi)) * (up - H) + vec2(cos(fi), sin(fi)) * (p.x - .5);
  { float h = FLOOR - p.y, f = 1. / (1. + tip * h); p = vec2(.5 + (p.x - .5) * f, FLOOR - h * f); }
  p = vec2(.5, FLOOR) + spin((p - vec2(.5, FLOOR)) * stretch * vec2(flip, 1.), rot);
  p = at + (p - vec2(.5, FLOOR)) * scale;
  gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.);
}`;
const FS = `
#extension GL_EXT_shader_texture_lod : enable
#extension GL_OES_standard_derivatives : enable
precision highp float; varying vec2 uv;
uniform sampler2D tex, alt, blank, sadT, mudT; uniform float altMix, alpha, lid, smile, curve, open, wide, sad, mud, mudTop;
uniform vec4 eye[2], mouth, lip, teeth; uniform float jaw, frown, rise, sag;      /* sag: how far the middle of the top lip hangs under the corners */ uniform vec2 neckR; uniform vec3 litMul, litFloor; uniform vec4 litRim; uniform vec2 litDir; uniform sampler2D accT; uniform vec4 acc[3]; uniform vec2 accA[3], headC;      /* things she wears: middle and half size, then turn and on/off */ uniform vec3 tint[2]; uniform vec2 gaze, baseEye[2];
// where the mouth bends the picture the card would pick a tiny blurred copy and draw dots, so it is told the real size
#if defined(GL_EXT_shader_texture_lod) && defined(GL_OES_standard_derivatives)
#define PIC(s, q) texture2DGradEXT(s, q, dFdx(uv), dFdy(uv))
#define LIPS(s, q) texture2DGradEXT(s, q, dFdx(uv) * .9, dFdy(uv) * min(3., .8 / open))
#else
#define PIC(s, q) texture2D(s, q)
#define LIPS(s, q) texture2D(s, q)
#endif
vec4 skin(vec2 q){ vec4 c = PIC(tex, q); return frown > .01 ? mix(c, PIC(sadT, q), frown) : c; }
float tooth(vec2 q){ vec2 k = pow(abs(q - teeth.xy) / teeth.zw, vec2(4.)); return 1. - smoothstep(.75, 1.25, k.x + k.y); }
void main(){
  float lipIn = 0., lipD = 0., lipG = 0., lipS = 0.; vec2 t = uv, t2 = uv;                                  // t: resting picture, t2: open-mouth picture
  // mouth: stretch or close it under the top lip
  float show = 0.;                                        // how much of the open mouth is drawn
  if (mouth.z > 0.) {
    float u = (uv.x - mouth.x) / (mouth.z * 1.55), g = max(0., 1. - u*u), h = mouth.w, v = abs(uv.x - mouth.x) / mouth.z;
    if (altMix >= 0.) {                                    // only the lips, teeth and tongue move; the face under them stays still
      float k = wide < 0. ? 1. - wide * .55 : 1. - wide * .10, line = mouth.y + sag * max(0., 1. - v*v) - rise * pow(min(1.3, v), 4.) + curve * (u*u*2.4 - .2) * smoothstep(0., .45, g) * h * .5, line2 = mouth.y + sag * max(0., 1. - v*v*k*k) - rise * pow(min(1.3, v * k), 4.), Y = uv.y - line;
      t2 = vec2(mouth.x + (uv.x - mouth.x) * k, line2 + (Y > 0. ? Y / open : Y / mix(1., open, .55))); show = altMix * step(v * k, 1.6) * step(abs(t2.y - mouth.y), h * 1.7);
      float w = Y + h * .4; if (w > 0. && Y < h * 1.9) t.y -= curve * (u*u*2.4 - .2) * smoothstep(0., .45, g) * smoothstep(-h*.4, h*.2, Y) * (1. - smoothstep(h*.9, h*1.9, Y)) * h * .5;
    } else {                                               // this picture has its own open mouth
      float my = mouth.y - rise * pow(min(1.15, v), 4.), Y = uv.y - my, H = h * 1.9;
      if (Y > 0. && Y < H) { float s = mix(1., open, smoothstep(.02, .62, g)); t.y = my + (Y < h*s ? Y / s : h + (Y - h*s) * (H - h) / (H - h*s)); }
    }
  }
  // sad lips open by themselves: everything under the lip line moves down with the jaw, the teeth stay where they are
  if (lip.z > 0. && jaw > .0008) {
    float s = (uv.x - lip.x) / (lip.z * (1. + .10 * wide)), k0 = mix(.66, 1., smoothstep(.004, .020, jaw)), g = jaw * pow(max(0., 1. - s*s / (k0*k0)), .55), c0 = lip.y + lip.w * min(1.6, s*s), d = uv.y - c0, H = .062;
    lipD = d; lipG = g; lipS = s;
    if (d > 0. && d < H) { lipIn = smoothstep(0., .0018, d) * smoothstep(0., .0022, g - d); t.y = c0 + max(0., d - g) * H / (H - g); }
  }
  for (int i = 0; i < 2; i++) if (eye[i].z > 0.) {
    vec2 q = (uv - eye[i].xy) / eye[i].zw; float d = dot(q, q);
    if (d < 1.) { t -= gaze * (1. - d); t2 -= gaze * (1. - d); }
  }
  vec4 c = PIC(tex, t);
  if (sad > .01) c = mix(c, PIC(sadT, t), mix(sad, frown, smoothstep(mouth.y - .035, mouth.y - .015, uv.y)));   // worried eyes and eyebrows
  if (show > 0.) { vec4 o = LIPS(alt, t2) * show * c.a; c = vec4(o.rgb + c.rgb * (1. - o.a), c.a); }
  if (lipG > .0008 && lipD > -.004) {
    if (teeth.z > 0. && lipD > 0.) { vec2 w = (t - teeth.xy) / (teeth.zw * vec2(1.35, 1.3)); float k = (1. - smoothstep(.45, 1.1, dot(w, w))) * smoothstep(.0008, .004, lipG); vec4 l = skin(vec2(teeth.x - teeth.z * 1.7, t.y + .012)), r = skin(vec2(teeth.x + teeth.z * 1.7, t.y + .012)); c = mix(c, mix(l, r, clamp(w.x * .5 + .5, 0., 1.)), k); }      // the jaw has no second row of teeth
    float q = lipD / max(lipG, .0001); vec3 in1 = mix(vec3(.24, .055, .07), vec3(.45, .12, .13), q); float tg = smoothstep(.05, -.18, length(vec2(lipS * 1.25, (q - 1.15) * 1.25)) - .72);
    in1 = mix(in1, vec3(.87, .46, .45), tg); c.rgb = mix(c.rgb, in1, lipIn); float rim = (1. - smoothstep(0., .0030, abs(lipD - lipG))) * smoothstep(1., .8, abs(lipS)); c.rgb = mix(c.rgb, vec3(.80, .50, .47), rim * .55);
    if (teeth.z > 0.) { float cut = mix(.022, max(.0030, jaw * .48), smoothstep(.0008, .0045, jaw)); c = mix(c, skin(uv), tooth(uv) * step(0., lipD) * (1. - smoothstep(cut - .0010, cut + .0010, lipD))); }      /* a little open = only the top of the teeth shows */
  }
  if (mud > .01) { vec4 d = texture2D(mudT, uv) * smoothstep(0., 1., mud * 1.4) * c.a * smoothstep(mudTop, mudTop + .03, uv.y); c = c * (1. - d.a) + d; }
  // eyelids: fur from the faceless picture comes down over the eye, with a dark lash line on its edge
  if (lid > .01) for (int i = 0; i < 2; i++) if (eye[i].z > 0.) {
    vec2 q = (uv - eye[i].xy) / (eye[i].zw * vec2(1.15, 1.18)), k = pow(abs(q), vec2(2.5)); float d = pow(k.x + k.y, .4);
    float arc = sqrt(max(0., 1. - q.x*q.x)), y = arc * mix(-1.02, mix(.52, -.30, smile), lid);
    float cover = (1. - smoothstep(.95, 1.07 + .05 * smile, d)) * max(smoothstep(.05, -.05, q.y - y), smoothstep(.62, .92, lid));
    vec3 fur = texture2D(blank, baseEye[i] + (uv - eye[i].xy)).rgb * tint[i];
    fur *= 1. - .07 * smoothstep(.5, 0., abs(q.y - y)) * (1. - smile);
    c.rgb = mix(c.rgb, fur * c.a, cover);
    float w = .085 * (1. - .55 * q.x*q.x), line = smoothstep(w + .05, w - .03, abs(q.y - y)) * (1. - smoothstep(.90, .99, abs(q.x))) * smoothstep(.06, .22, lid);
    c.rgb = mix(c.rgb, vec3(.24, .15, .13) * c.a, line * .95);
  }
  for (int i = 0; i < 3; i++) if (accA[i].y > .5) {
    vec2 q = uv - acc[i].xy; float cs = cos(accA[i].x), sn = sin(accA[i].x); q = vec2(cs * q.x + sn * q.y, -sn * q.x + cs * q.y) / acc[i].zw * .5 + .5;
    if (q.x > .01 && q.x < .99 && q.y > .01 && q.y < .99) { vec4 w = texture2D(accT, vec2((q.x + float(i)) / 3., q.y)); if (i == 2) w *= smoothstep(1., 1.05, length((uv - headC) / neckR)); c = c * (1. - w.a) + w; }
  }
  // the light of the room: its colour over the whole body, the floor's colour from below, a bright rim on the side of the window and a soft shade on the other
  if (litRim.a > 0. && c.a > .01) {
    vec2 o = litDir * .016; float edge = 0.; for (int i = 1; i < 9; i++) edge += (1. - texture2D(tex, t + o * .22 * float(i)).a) / 8.; edge *= edge; float away = texture2D(tex, t - o * 2.6).a, far = texture2D(tex, t - o * 1.3).a;
    c.rgb *= litMul * mix(vec3(1.), litFloor, smoothstep(.62, .95, uv.y) * .75) * (1. + .09 * dot(uv - vec2(.5, .6), litDir) * 2.);
    c.rgb *= 1. - .10 * (2. - away - far) * .5 * c.a; c.rgb += litRim.rgb * litRim.a * edge * c.a; c.rgb = min(c.rgb, vec3(c.a));
  }
  gl_FragColor = c * alpha;
}`;

const soft = (v, lim) => lim * Math.tanh(v / lim);          // no move may go past its limit, so she never loses her shape
function Pet(canvas, { info, load, face }) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: true, preserveDrawingBuffer: !!window.PET_TEST });
  gl.getExtension('OES_standard_derivatives'); gl.getExtension('EXT_shader_texture_lod');
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  const U = new Proxy({}, { get: (o, k) => o[k] ?? (o[k] = gl.getUniformLocation(pr, k)) });
  const N = 64, v = [], ix = [];
  for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) v.push(x / N, y / N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * (N + 1) + x; ix.push(i, i + 1, i + N + 1, i + 1, i + N + 2, i + N + 1); }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'a'), 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(U.tex, 0); gl.uniform1i(U.alt, 1); gl.uniform1i(U.blank, 2); gl.uniform1i(U.sadT, 4); gl.uniform1i(U.mudT, 5); gl.uniform1i(U.accT, 6);
  // what the pet wears: three pictures side by side in one texture (head, eyes, neck)
  const accTex = gl.createTexture(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, accTex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); let worn = null;

  const tex = {}, pending = {};
  const need = (n) => tex[n] ? Promise.resolve(tex[n]) : pending[n] ??= load(n).then(bmp => {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    return tex[n] = t;
  });

  // springs: value follows target with a little overshoot, which is what makes the motion feel soft
  const SP = { headR: [90, 11], turnX: [70, 13], turnY: [70, 13], headY: [90, 12], armL: [120, 11], armR: [120, 11], tail: [160, 9], bend: [80, 9], rot: [90, 11],
    sq: [230, 13], earL: [75, 6.5], earR: [70, 6], gazeX: [260, 30], gazeY: [260, 30], lid: [520, 44], smile: [300, 34], mouth: [2600, 92], curve: [120, 20], x: [60, 15], wide: [1200, 62], sad: [14, 8], droop: [18, 7], fat: [7, 6], mud: [9, 6] };
  const to = {}, val = {}, vel = {};
  for (const k in SP) to[k] = val[k] = vel[k] = 0;
  const me = { to, val, vel, info, x: 0, y: 0, vy: 0, flip: 1, breathe: 1, breathRate: 1.9, name: null, need, talking: false, onland: null, gl };
  let dart = 1, dx = 0, dy = 0; let cur = null, old = null, mixT = 1, mixD = .14, blink = 0, nextBlink = 1.5;

  me.pose = async (n, d = .14) => {
    const as = n; n = me.suit?.(n) || n; if (cur === n) { me.name = as; return; }      // suit: the same pose in today's clothes
    const p = info[n]; await Promise.all([need(n), p.alt && need(p.alt), p.shut && need(p.shut), p.talk && need(p.talk), p.sad && need(p.sad), p.mud && need('mud'), need('blank')]);
    old = cur; cur = n; me.name = as; mixT = old ? 0 : 1; mixD = d;
  };
  me.wear = (list, pics) => {                            // list: for head, eyes, neck the place and size in the normal picture, or null
    const c = document.createElement('canvas'); c.width = 768; c.height = 256; const g = c.getContext('2d'); pics.forEach((p, i) => p && g.drawImage(p, i * 256, 0, 256, 256));
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, accTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); worn = list.some(Boolean) ? list : null;
  };
  me.blink = () => { blink = .0001; };
  me.jump = (power = 1) => new Promise(r => { to.sq = -.13 * power; setTimeout(() => { to.sq = 0; vel.sq = 2.2 * power; me.vy = 1.05 * Math.sqrt(power); me.onland = r; }, 120); });

  function step(dt, t) {
    for (const k in SP) { const [K, C] = SP[k]; vel[k] += ((to[k] - val[k]) * K - vel[k] * C) * dt; val[k] += vel[k] * dt; }
    // ears lag behind the head and the jump
    vel.earL += (-vel.headR * 3.2 - me.vy * 2.2 - vel.x * 6) * dt; vel.earR += (-vel.headR * 3.2 + me.vy * 2.2 - vel.x * 6) * dt;
    if (me.vy || me.y > 0) { me.y += me.vy * dt; me.vy -= 4.6 * dt; if (me.y <= 0) { me.y = 0; me.vy = 0; vel.sq = -2.3; const f = me.onland; me.onland = null; f && f(); } }
    if (blink) { blink += dt; if (blink > .17) blink = 0; }
    else if ((nextBlink -= dt) < 0) { nextBlink = Math.random() < .18 ? .22 : 1.8 + Math.random() * 3.6; if (info[cur]?.blink !== false) blink = .0001; }
    mixT = Math.min(1, mixT + dt / mixD); beat += ((me.beat || 0) - beat) * Math.min(1, dt * 9);
    // arms and tail follow the body a moment later, like something soft
    vel.armL += vel.bend * dt * 5; vel.armR += vel.bend * dt * 5; vel.tail -= (vel.bend * 7 + vel.x * 10) * dt;
    if ((dart -= dt) < 0) { dart = .7 + Math.random() * 1.9; dx = (Math.random() - .5) * .16; dy = (Math.random() - .5) * .10; }      // eyes never stand quite still
  }
  let beat = 0;
  function draw(n, a, t) {
    const p = info[n], b = p.bones, k = p.soft ?? 1;
    const fr = p.sad && p.lip ? Math.max(0, Math.min(1, (val.sad - .42) / .16)) : 0, lp = p.lip && (!p.sad || fr > .5);   // the smile becomes a sad mouth
    const own = p.shut && me.talking, alt = p.alt || own;        // own: an open-mouth picture that closes its lips while it talks
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex[own ? p.shut : n]);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex[own ? p.talk : p.alt || n]);
    if (p.sad) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tex[p.sad]); } gl.uniform1f(U.sad, p.sad ? Math.max(0, Math.min(1, val.sad)) : 0);
    if (p.mud) { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, tex.mud); } gl.uniform1f(U.mud, p.mud ? Math.max(0, Math.min(1, val.mud)) : 0); gl.uniform1f(U.mudTop, p.mud === 1 ? -1 : .63);
    const stands = b[0] !== null, dr = p.sad ? val.droop : 0; gl.uniform1f(U.fat, stands ? val.fat : 0);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.blank);
    const N = (f, p) => (Math.sin(t * f + p) + Math.sin(t * f * 1.618 + p * 2.3) * .6 + Math.sin(t * f * .53 + p * .7) * .8) / 1.6, live = me.breathe * (p.soft ?? 1); const idle = N(1.1, 0) * .04, idle2 = N(.9, 1) * .04;      /* never the same twice: three waves that do not meet */
    const am = p.arm ?? .32, sq = soft(val.sq, .07);
    const ang = [soft(val.earL, .4) + idle - dr * .5, soft(val.earR, .4) + idle2 + dr * .34, soft(val.armL, am) + (Math.sin(t * me.breathRate - .5) * .03 + N(.8, 3) * .062) * live, soft(val.armR, am) - (Math.sin(t * me.breathRate - .5) * .03 + N(.7, 5) * .062) * live, val.tail + N(1.5, 2) * .10];
    gl.uniform4fv(U['bone'], b.flatMap(q => q ? q.slice(0, 4) : [0, 0, 0, 0]));
    gl.uniform2fv(U['boneP'], b.flatMap((q, i) => q ? [q[4], ang[i] * (q[5] ?? 1)] : [0, 0]));
    const br = Math.sin(t * me.breathRate) * me.breathe;
    gl.uniform3f(U.neck, p.neck[0], p.neck[1], 1);
    gl.uniform2f(U.turn, (val.turnX + N(.62, 4) * .26 * live) * .017 * k, (val.turnY + N(.5, 6) * .20 * live) * .014 * k); gl.uniform2f(U.headOff, val.turnX * .004 * k + N(.62, 4) * .0020 * live, val.headY * .02 - Math.sin(t * me.breathRate - .6) * me.breathe * .0026 + beat * .0045);
    gl.uniform1f(U.headR, (val.headR + N(.66, 1) * .036 * live + beat * .012 * Math.sin(t * 1.7)) * k); gl.uniform1f(U.breath, br * .026);
    gl.uniform1f(U.bend, soft(val.bend, .45) * .7 + N(.52, 2) * .095 * live); gl.uniform1f(U.rot, val.rot); gl.uniform1f(U.kick, me.kick || 0); gl.uniform1f(U.tip, me.tip || 0); gl.uniform4fv(U.leg, p.leg || [.8, .93, .45, .55]);
    gl.uniform2f(U.belly, p.belly?.[0] ?? .5, p.belly?.[1] ?? .74);
    gl.uniform2f(U.stretch, 1 - sq * .75, 1 + sq + br * .004); gl.uniform1f(U.flip, me.flip);
    const W = canvas.width, H = canvas.height, s = me.size * H;
    gl.uniform2f(U.scale, s / W, s / H); gl.uniform2f(U.at, me.cx + val.x * s / W, me.floor - me.y * s / H);
    gl.uniform1f(U.alpha, a);
    const wearing = worn && !me.bare && worn.map((w, i) => w && (!me.fits || me.fits(i, cur)) ? w : null);
    if (wearing && wearing.some(Boolean)) {                              // it follows the eyes of each picture: place, size and tilt of the head
      const E = face.eye, ex = (E[0] + E[2]) / 2, ey = (E[1] + E[3]) / 2, [hx, hy, hs, ht] = p.head, cs = Math.cos(ht) * hs, sn = Math.sin(ht) * hs;
      gl.uniform4fv(U['acc'], wearing.flatMap((w, i) => { if (!w) return [0, 0, 1, 1]; const tu = face.turned?.[cur], x = w[0] - ex + (tu ? tu[i] : 0), y = w[1] - ey; return [hx + cs * x - sn * y, hy + sn * x + cs * y, w[2] * hs * (tu && i ? .9 : 1), w[3] * hs]; })); gl.uniform2fv(U['accA'], wearing.flatMap(w => [ht, w ? 1 : 0])); const hr = face.head || [.022, .185, .142]; gl.uniform2f(U.headC, hx, hy + hr[0]); gl.uniform2f(U.neckR, hr[1], hr[2]);
    } else gl.uniform2fv(U['accA'], [0, 0, 0, 0, 0, 0]);
    const L = me.light; gl.uniform4fv(U.litRim, L ? [L.rim[0], L.rim[1], L.rim[2], Math.max(.001, L.rim[3] * (1 - .9 * (me.dim || 0)))] : [0, 0, 0, 0]); if (L) { gl.uniform3fv(U.litMul, L.mul); gl.uniform3fv(U.litFloor, L.floor); gl.uniform2f(U.litDir, L.dir[0] * me.flip, L.dir[1]); }
    const e = p.eyes || [], q = [...(e[0] || [0, 0, 0, 0]), ...(e[1] || [0, 0, 0, 0])];
    gl.uniform4fv(U['eye'], p.blink === false ? new Array(8).fill(0) : q);
    gl.uniform2fv(U['baseEye'], face.eye); gl.uniform1f(U.headW, face.headW); gl.uniform3fv(U['tint'], (p.tint?.length === 2 ? p.tint : [[1, 1, 1], [1, 1, 1]]).flat());
    const bl = blink ? Math.min(1, Math.sin(blink / .17 * Math.PI) * 1.5) : 0;
    gl.uniform1f(U.lid, Math.max(0, Math.min(1, Math.max(val.lid, bl)))); gl.uniform1f(U.smile, val.smile);
    gl.uniform2f(U.gaze, (val.gazeX + dx * me.breathe) * .0085, (val.gazeY + dy * me.breathe) * .007);
    const m = p.mouth, o = Math.max(0, Math.min(1.15, val.mouth)) * (face.jaw || 1);
    gl.uniform4f(U.mouth, ...(m ? [(m[0] + m[2]) / 2, m[1], (m[2] - m[0]) / 2, m[3] - m[1]] : [0, 0, 0, 0]));
    gl.uniform1f(U.frown, fr); gl.uniform4fv(U.lip, lp ? p.lip.slice(0, 4) : [0, 0, 0, 0]); gl.uniform4fv(U.teeth, lp ? p.lip.slice(4) : [0, 0, 0, 0]); gl.uniform1f(U.jaw, lp ? .030 * Math.max(0, o) : 0);
    gl.uniform1f(U.rise, p.rise || 0); gl.uniform1f(U.sag, m ? (face.sag || 0) * (m[3] - m[1]) : 0); gl.uniform1f(U.open, alt ? .12 + .96 * o : me.talking ? .42 + .75 * o : 1);
    gl.uniform1f(U.altMix, lp ? 0 : alt ? Math.min(1, o * 18) : -1); gl.uniform1f(U.wide, me.talking ? Math.max(-1, Math.min(1, val.wide - .85 * Math.max(0, 1 - o / .7))) : 0);      // a little open = a small mouth, not a wide grin
    gl.uniform1f(U.curve, p.sad ? val.curve * (1 - fr) : 0);   // only the smiling face is bent into a sad one
    gl.drawElements(gl.TRIANGLES, ix.length, gl.UNSIGNED_SHORT, 0);
  }
  me.size = .96; me.floor = .9; me.cx = .5;
  me.render = (dt, t) => {
    for (let left = Math.min(dt, .1); left > 0; left -= .008) step(Math.min(left, .008), t);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (!cur) return;
    if (mixT < 1 && old) { draw(old, mixT < .6 ? 1 : (1 - mixT) / .4, t); draw(cur, Math.min(1, mixT / .6), t); } else draw(cur, 1, t);
  };
  return me;
}
