/* photo morph on GPU: tiles are uploaded once, each frame only changes "p" */
const VS = `
attribute vec2 c; attribute vec4 a, b; attribute vec3 e;
uniform float p, side; uniform vec2 res;
varying vec2 uv; varying float al;

const float TURNS = 2.2;   // helix ke ghumav
const float SPIN = 14.0;   // ghoomne ki speed
const float RUNGS = 22.0;  // DNA ki seedhiyan

void main() {
  float r1 = fract(abs(e.y) * 0.7313);
  float r2 = fract(abs(e.z) * 0.9177);

  // upar wali photo ka neeche wala hissa pehle pour hota hai
  float delay = (1.0 - a.y / res.y) * 0.35 + e.x * 0.33;
  float m = clamp((p - delay) / 0.55, 0.0, 1.0);
  float w = smoothstep(0.0, 0.3, m) * (1.0 - smoothstep(0.7, 1.0, m));
  vec4 box = mix(a, b, smoothstep(0.2, 0.8, m));

  float yn = clamp(smoothstep(0.1, 0.9, m) + (r2 - 0.5) * 0.25, 0.0, 1.0);
  float rung = step(0.8, r1);
  yn = mix(yn, floor(yn * RUNGS + 0.5) / RUNGS, rung);
  float k = mix(1.0, fract(r2 * 7.0) * 2.0 - 1.0, rung);

  float ang = yn * TURNS * 6.2832 + p * SPIN + step(0.0, e.y) * 3.14159;
  float radius = res.x * mix(0.36, 0.13, yn); // upar chauda, neeche patla
  float z = sin(ang) * k;                     // aage / peeche

  vec2 helix = vec2(res.x * 0.5 + cos(ang) * radius * k + (r2 - 0.5) * res.x * 0.02,
                    res.y * mix(0.1, 0.9, yn) + z * res.y * 0.012);
  vec2 center = mix(box.xy + box.zw * 0.5, helix, w);
  center += vec2(cos(ang), sin(ang) * 0.4) * res.x * 0.6 * w * (1.0 - w); // bhanwar

  float size = mix(1.0, 0.8 + 0.35 * z, w);
  vec2 pos = center + (c - 0.5) * box.zw * size;

  vec4 src = side < 0.5 ? a : b;
  uv = (src.xy + c * src.zw) / res;
  al = (side < 0.5 ? 1.0 - m : m) * mix(1.0, 0.75 + 0.3 * z, w);
  gl_Position = vec4(pos.x / res.x * 2.0 - 1.0, 1.0 - pos.y / res.y * 2.0, 0.0, 1.0);
}`;
const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D t;
varying vec2 uv; varying float al;
void main() { gl_FragColor = vec4(texture2D(t, uv).rgb * al, 1.0); }`;

export function makeMorph(under) {
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:fixed;left:0;top:0;z-index:6;display:none;pointer-events:none;background:#000';
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false });
  if (!gl) return null;

  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  document.body.appendChild(cv);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  const STRIDE = 13;
  let off = 0;
  for (const [name, size] of [['c', 2], ['a', 4], ['b', 4], ['e', 3]]) {
    const loc = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, STRIDE * 4, off * 4);
    off += size;
  }

  const uP = gl.getUniformLocation(prog, 'p');
  const uSide = gl.getUniformLocation(prog, 'side');
  const uRes = gl.getUniformLocation(prog, 'res');
  const max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const tex = [gl.createTexture(), gl.createTexture()];
  let count = 0, lost = false;
  cv.addEventListener('webglcontextlost', () => { lost = true; cv.style.display = 'none'; });

  function upload(i, canvas, k) {
    let src = canvas;
    if (k < 1) {
      src = document.createElement('canvas');
      src.width = cv.width; src.height = cv.height;
      src.getContext('2d').drawImage(canvas, 0, 0, src.width, src.height);
    }
    gl.bindTexture(gl.TEXTURE_2D, tex[i]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  return {
    set(A, B, tiles, W, H) {
      const k = Math.min(1, max / W, max / H);
      cv.width = Math.floor(W * k); cv.height = Math.floor(H * k);
      const box = (L, t) => {
        const x = L.rx + Math.floor(t.i * L.rw), y = L.ry + Math.floor(t.j * L.rh);
        return [x, y, L.rx + Math.floor((t.i + t.u) * L.rw + 1e-6) - x, L.ry + Math.floor((t.j + t.v) * L.rh + 1e-6) - y];
      };
      const data = new Float32Array(tiles.length * 6 * STRIDE);
      let n = 0;
      for (const t of tiles) {
        const a = box(A, t), b = box(B, t);
        for (const [cx, cy] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) {
          data.set([cx, cy, ...a, ...b, t.d, t.ox, t.oy], n);
          n += STRIDE;
        }
      }
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      count = tiles.length * 6;
      upload(0, A.base, k);
      upload(1, B.base, k);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.uniform2f(uRes, W, H);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
    },
    draw(p) {
      if (lost || !count) return false;
      const s = cv.style;
      s.display = 'block';
      s.width = under.style.width; s.height = under.style.height;
      s.transformOrigin = '0 0'; s.transform = under.style.transform;
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(uP, p);
      for (let i = 0; i < 2; i++) {
        gl.bindTexture(gl.TEXTURE_2D, tex[i]);
        gl.uniform1f(uSide, i);
        gl.drawArrays(gl.TRIANGLES, 0, count);
      }
      return true;
    },
    hide() { cv.style.display = 'none'; },
  };
}