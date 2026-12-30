// 造形の道具: 面取り箱・断面押し出し・輪切り積み・まとめて1つの形にする Builder
import { THREE } from './core.js';
const M4 = new THREE.Matrix4(), N3 = new THREE.Matrix3(), Eu = new THREE.Euler(), Qn = new THREE.Quaternion(), P = new THREE.Vector3(), SC = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
export class Builder {
  constructor() { this.m = new Map(); }
  bucket(mat) { let k = this.m.get(mat); if (!k) this.m.set(mat, k = { p: [], n: [], u: [], c: null }); return k; }
  // 形を置く。UV は向きごとの投影（メートル単位）。keepUV なら元のUV
  put(g, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, o = {}) {
    const k = this.bucket(mat); if (g.index) g = g.toNonIndexed(); const gp = g.attributes.position, gn = g.attributes.normal, gu = g.attributes.uv; Eu.set(rx, ry, rz, 'YXZ'); M4.compose(P.set(x, y, z), Qn.setFromEuler(Eu), SC.set(sx, sy, sz)); if (o.m) M4.premultiply(o.m); N3.getNormalMatrix(M4);
    const ou = o.u ?? Math.abs(x * .37 + z * .73) % 1, ov = o.v ?? Math.abs(y * .51 + z * .29) % 1, flip = M4.determinant() < 0;
    for (let i = 0; i < gp.count; i += 3) {
      const id = flip ? [0, 2, 1] : [0, 1, 2]; a.fromBufferAttribute(gp, i); b.fromBufferAttribute(gp, i + 1); c.fromBufferAttribute(gp, i + 2); n.copy(b).sub(a).cross(c.sub(a)); const ax = Math.abs(n.x * sy * sz), ay = Math.abs(n.y * sx * sz), az = Math.abs(n.z * sx * sy), d = ay >= ax && ay >= az ? 1 : ax > az ? 0 : 2;
      for (const j of id) {
        a.fromBufferAttribute(gp, i + j); if (o.keepUV) k.u.push(gu.getX(i + j) * (o.us ?? 1) + (o.uo ?? 0), gu.getY(i + j) * (o.vs ?? 1) + (o.vo ?? 0)); else { const px = a.x * sx, py = a.y * sy, pz = a.z * sz; d === 0 ? k.u.push(pz + ou, py + ov) : d === 1 ? k.u.push(px + ou, pz + ov) : k.u.push(px + ou, py + ov); }
        b.copy(a).applyMatrix4(M4); k.p.push(b.x, b.y, b.z); n.fromBufferAttribute(gn, i + j).applyMatrix3(N3).normalize(); k.n.push(n.x, n.y, n.z);
      }
    } return this;
  }
  box(mat, w, h, d, x, y, z, rx, ry, rz, bev, o) { return this.put(bev === 0 ? BX : bbox(w, h, d, bev), mat, x, y, z, rx, ry, rz, ...(bev === 0 ? [w, h, d] : [1, 1, 1]), o); }
  cyl(mat, r1, r2, h, x, y, z, rx, ry, rz, seg = 14, o) { return this.put(new THREE.CylinderGeometry(r1, r2, h, seg), mat, x, y, z, rx, ry, rz, 1, 1, 1, o); }
  geos() { const out = []; for (const [mat, k] of this.m) { if (!k.p.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(k.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(k.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(k.u, 2)); g.computeBoundingSphere(); out.push([mat, g]); } return out; }
  build(shadow = true) { const G = new THREE.Group(); for (const [mat, g] of this.geos()) { const m = new THREE.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; G.add(m); } return G; }
}
const BX = new THREE.BoxGeometry(1, 1, 1), bc = new Map();
export function bbox(w, h, d, v) { // 面取り箱（面は平ら、角だけ斜め）
  v = Math.min(v ?? Math.min(w, h, d) * .14, Math.min(w, h, d) * .48); const key = [w, h, d, v].map(x => x.toFixed(4)).join(); if (bc.has(key)) return bc.get(key);
  const X = w / 2, Y = h / 2, Z = d / 2, p = [], N = [], quad = (q, nn) => { const f = [0, 1, 2, 0, 2, 3]; a.fromArray(q[0]); b.fromArray(q[1]); c.fromArray(q[2]); n.copy(b).sub(a).cross(P.copy(c).sub(a)); if (n.x * nn[0] + n.y * nn[1] + n.z * nn[2] < 0) q = [q[0], q[3], q[2], q[1]]; for (const i of f) { p.push(...q[i]); N.push(...nn); } };
  for (const s of [-1, 1]) { quad([[s * X, -Y + v, -Z + v], [s * X, Y - v, -Z + v], [s * X, Y - v, Z - v], [s * X, -Y + v, Z - v]], [s, 0, 0]); quad([[-X + v, s * Y, -Z + v], [X - v, s * Y, -Z + v], [X - v, s * Y, Z - v], [-X + v, s * Y, Z - v]], [0, s, 0]); quad([[-X + v, -Y + v, s * Z], [X - v, -Y + v, s * Z], [X - v, Y - v, s * Z], [-X + v, Y - v, s * Z]], [0, 0, s]); }
  const q = Math.SQRT1_2, t = 1 / Math.sqrt(3); for (const s of [-1, 1]) for (const r of [-1, 1]) { quad([[s * X, r * (Y - v), -Z + v], [s * (X - v), r * Y, -Z + v], [s * (X - v), r * Y, Z - v], [s * X, r * (Y - v), Z - v]], [s * q, r * q, 0]); quad([[s * X, -Y + v, r * (Z - v)], [s * (X - v), -Y + v, r * Z], [s * (X - v), Y - v, r * Z], [s * X, Y - v, r * (Z - v)]], [s * q, 0, r * q]); quad([[-X + v, s * Y, r * (Z - v)], [-X + v, s * (Y - v), r * Z], [X - v, s * (Y - v), r * Z], [X - v, s * Y, r * (Z - v)]], [0, s * q, r * q]); for (const e of [-1, 1]) { const T = [[s * X, r * (Y - v), e * (Z - v)], [s * (X - v), r * Y, e * (Z - v)], [s * (X - v), r * (Y - v), e * Z]]; if (s * r * e < 0) T.reverse(); for (const k of T) { p.push(...k); N.push(s * t, r * t, e * t); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); bc.set(key, g); return g;
}
// 横から見た輪郭 [[z,y],...] を幅 w で押し出す。前は -Z
export function prof(pts, w, bev = .003, seg = 1) { const s = new THREE.Shape(pts.map(q => new THREE.Vector2(-q[0], q[1]))); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(.0005, w - bev * 2), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: seg, curveSegments: 8 }); g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(Math.PI / 2); return g; }
// 輪切りの積み重ね。rings: {p:[x,y,z], rx, rz, e(角ばり 2=楕円), w:[骨A,骨B,割合]}、方向は -Y へ
export function loft(rings, seg = 14, o = {}) {
  const pos = [], uv = [], si = [], sw = [], idx = []; let v = 0; const R = rings.length;
  rings.forEach((r, i) => { if (i) v += Math.hypot(...r.p.map((q, k) => q - rings[i - 1].p[k])); for (let j = 0; j <= seg; j++) { const t = j / seg * Math.PI * 2, cs = Math.cos(t), sn = Math.sin(t), e = 2 / (r.e ?? 2), wr = 1 + (r.f ?? 0) * (Math.sin(t * 3 + i * 2.1) * .5 + Math.sin(t * 5 - i * 1.3) * .5); pos.push(r.p[0] + Math.sign(cs) * Math.abs(cs) ** e * r.rx * wr, r.p[1] + (r.ty ?? 0) * sn, r.p[2] + Math.sign(sn) * Math.abs(sn) ** e * r.rz * wr); uv.push(j / seg * (r.rx + r.rz) * 3.1, v + (o.v ?? 0)); const w = r.w ?? [0, 0, 0]; si.push(w[0], w[1], 0, 0); sw.push(1 - w[2], w[2], 0, 0); } });
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < seg; j++) { const A = i * (seg + 1) + j, B = A + seg + 1; idx.push(A, A + 1, B, B, A + 1, B + 1); }
  const cap = (i, top) => { const r = rings[i], k = pos.length / 3; pos.push(...r.p); uv.push(0, 0); const w = r.w ?? [0, 0, 0]; si.push(w[0], w[1], 0, 0); sw.push(1 - w[2], w[2], 0, 0); for (let j = 0; j < seg; j++) { const A = i * (seg + 1) + j; top ? idx.push(k, A + 1, A) : idx.push(k, A, A + 1); } }; if (o.cap !== false) { cap(0, true); cap(R - 1, false); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.setIndex(idx); g.computeVertexNormals();
  const nn = g.attributes.normal; for (let i = 0; i < R; i++) { const A = i * (seg + 1), B = A + seg, x = nn.getX(A) + nn.getX(B), y = nn.getY(A) + nn.getY(B), z = nn.getZ(A) + nn.getZ(B), l = Math.hypot(x, y, z) || 1; nn.setXYZ(A, x / l, y / l, z / l); nn.setXYZ(B, x / l, y / l, z / l); } return g;
}
