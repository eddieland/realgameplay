// The Baron's farm at golden hour: a causeway of honey tiles through giant vegetables, up to his keep.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { G, toy } from './mat.ts'
import { Pool } from './props.ts'
import { box, cap, ell, mixc, sculpt, ss, torus, type Part, type Prim, type V } from './sdf.ts'
import { painted } from './text.ts'

const rnd = (i: number, k = 1) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }
const clean = (g: THREE.BufferGeometry) => { g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); return g }
const both = (f: (s: 1 | -1) => Prim[]): Prim[] => [...f(1), ...f(-1)]

export const ground = (x: number, z: number) => {
  const a = Math.abs(x)
  return -0.42 + ss(5, 24, a) * (2.6 + 2.2 * Math.sin(z * 0.075 + (x > 0 ? 1 : 3)) + 0.9 * Math.sin(z * 0.17 + x * 0.1)) + ss(24, 60, a) * 7
}

const veg = {
  tree: () => clean(sculpt([
    { k: 0.12, cell: 0.17, color: (_x, y) => mixc(0x9acb3a, 0xe4f58a, ss(0, 1, y)), rough: 0.5, sss: 0.7, clear: 0.3, prims: [cap(0, [0, -0.2, 0], [0, 0.9, 0], 0.26, 0.2), cap(0, [0, 0.6, 0], [0.5, 1.25, 0.1], 0.17, 0.15), cap(0, [0, 0.6, 0], [-0.5, 1.2, -0.05], 0.17, 0.15), cap(0, [0, 0.6, 0], [0.05, 1.2, -0.45], 0.16, 0.15)] },
    { k: 0.1, cell: 0.13, color: (x, y, z, n) => mixc(0x0c7a34, 0x4fd83a, 0.35 + 0.45 * n[1] + 0.25 * ss(1.2, 2.3, y) + 0.05 * Math.sin(x * 30 + z * 23)), rough: 0.55, sss: 0.5, clear: 0.25,
      disp: (x, y, z) => -0.05 * Math.abs(Math.sin(x * 13) * Math.sin(y * 13 + 1) * Math.sin(z * 13 + 2)),
      prims: [ell(0, [0, 1.85, 0], [0.55, 0.5, 0.55]), ell(0, [0.55, 1.5, 0.12], [0.42, 0.36, 0.42]), ell(0, [-0.55, 1.45, 0], [0.42, 0.36, 0.42]), ell(0, [0.05, 1.45, -0.5], [0.4, 0.36, 0.4]), ell(0, [0.02, 1.42, 0.45], [0.42, 0.34, 0.38])] },
  ], { ao: 0.6, lod: 1.25 })),
  pumpkin: () => clean(sculpt([
    { k: 0.05, cell: 0.12, color: (x, y, z) => mixc(0xe04a00, 0xffa51e, ss(0, 0.8, y) * 0.7 + 0.3 * Math.abs(Math.cos(Math.atan2(z, x) * 4))), rough: 0.25, sss: 0.4, clear: 0.9, prims: Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 6.283; return ell(0, [Math.cos(a) * 0.3, 0.38, Math.sin(a) * 0.3], [0.32, 0.4, 0.32]) }) },
    { k: 0.05, cell: 0.08, color: 0x4a9a2a, rough: 0.5, prims: [cap(0, [0, 0.7, 0], [0.04, 0.9, 0.02], 0.09, 0.06), cap(0, [0.04, 0.9, 0.02], [0.16, 1.0, 0.04], 0.06, 0.05)] },
  ], { ao: 0.4 })),
  carrot: () => clean(sculpt([
    { k: 0.05, cell: 0.11, color: (_x, y) => mixc(0xff5a0a, 0xff9d2e, ss(-0.1, 0.6, y)), rough: 0.3, sss: 0.5, clear: 0.7, disp: (_x, y) => 0.012 * Math.sin(y * 24), prims: [cap(0, [0, -0.3, 0], [0, 0.42, 0], 0.2, 0.3)] },
    { k: 0.05, cell: 0.1, color: (_x, y) => mixc(0x14903a, 0xaef03e, ss(0.6, 1.7, y)), rough: 0.45, sss: 0.6, clear: 0.4, prims: [[0, 1.5, 0], [0.35, 1.35, 0.1], [-0.35, 1.3, -0.05], [0.08, 1.2, 0.35], [-0.1, 1.25, -0.35]].flatMap(([x, y, z]) => [cap(0, [0, 0.6, 0], [x! * 0.7, y! * 0.9, z! * 0.7], 0.05, 0.06), ell(0, [x!, y!, z!], [0.14, 0.26, 0.14])]) },
  ], { ao: 0.3, lod: 1.25 })),
  cabbage: () => clean(sculpt([
    { k: 0.03, cell: 0.115, color: (x, y, z) => mixc(0x1f9c4a, 0xd4f76a, ss(0.1, 0.75, y) * 0.8 + 0.2 * Math.sin(Math.atan2(z, x) * 14)), rough: 0.4, sss: 0.7, clear: 0.5, prims: [ell(0, [0, 0.4, 0], [0.36, 0.34, 0.36]), ...Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * 6.283; return ell(0, [Math.cos(a) * 0.38, 0.28, Math.sin(a) * 0.38], [0.09, 0.32, 0.3], [0, -a, 0.6], { k: 0.02 }) })] },
  ], { ao: 0.35, lod: 1.2 })),
}

function keep(): THREE.BufferGeometry {
  const root = (c: V, r: number, cone = 1): Prim[] => [ell(0, c, [r, r * 0.92, r]), cap(0, [c[0], c[1] + r * 0.6, c[2]], [c[0], c[1] + r * 1.15 * cone, c[2]], r * 0.45, r * 0.16)]
  const towers: [V, number, number][] = [[[0, 3.1, 0], 1.15, 0.72], [[-1.75, 2.1, 0.3], 0.78, 0.46], [[1.8, 2.35, 0.2], 0.82, 0.48], [[-0.95, 1.5, 0.9], 0.5, 0.32], [[1.0, 1.4, 0.95], 0.48, 0.3]]
  const parts: Part[] = [
    { k: 0.15, cell: 0.11, color: (_x, y) => mixc(0xffe2a6, 0xf0a868, ss(2.4, 0, y)), rough: 0.5, clear: 0.3, prims: [...towers.map(([c, , r]) => cap(0, [c[0], -0.5, c[2]], [c[0], c[1], c[2]], r * 1.25, r)), box(0, [0, 0.4, 0.1], [2.3, 0.9, 0.5], 0.1)] },
    { k: 0.12, cell: 0.1, color: (x, y, z) => { const t = towers.reduce((a, b) => (Math.hypot(x - a[0][0], y - a[0][1], z - a[0][2]) / a[1] < Math.hypot(x - b[0][0], y - b[0][1], z - b[0][2]) / b[1] ? a : b)); return mixc(0xffc07a, 0xa01ad0, ss(-0.55, 0.15, (y - t[0][1]) / t[1])) }, rough: 0.3, sss: 0.3, clear: 0.8, prims: towers.flatMap(([c, r]) => root(c, r)) },
    { k: 0.05, cell: 0.085, color: (_x, y) => mixc(0x159a3e, 0xa6f03e, ss(2, 5.4, y)), rough: 0.5, clear: 0.3, prims: towers.flatMap(([c, r]) => [-0.6, 0, 0.6].map((t) => cap(0, [c[0], c[1] + r * 1.1, c[2]], [c[0] + t * r * 1.2, c[1] + r * (2.1 - Math.abs(t) * 0.6), c[2]], r * 0.12, r * 0.2))) },
    { k: 0.02, cell: 0.07, color: 0x5a1a10, rough: 0.6, prims: [cap(0, [0, 0, 0.72], [0, 0.75, 0.72], 0.42, 0.42), ...towers.map(([c, r]) => cap(0, [c[0], c[1] - r * 1.15, c[2] + r * 0.62], [c[0], c[1] - r * 0.95, c[2] + r * 0.62], 0.13, 0.13))] },
    { k: 0.02, cell: 0.07, color: 0xffb400, rough: 0.2, metal: 0.5, clear: 1, prims: [torus(0, [0, 0.75, 1.0], 0.46, 0.07, [Math.PI / 2, 0, 0]), torus(0, [0, 2.2, 0], 0.86, 0.09)] },
  ]
  return clean(sculpt(parts, { ao: 0.7, lod: 1.6 }))
}

export function makeWorld(scene: THREE.Scene): { tick(t: number, cam: THREE.Camera): void } {
  // sky
  const sky = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: G.uTime, uSun: { value: new THREE.Vector3(0.28, 0.2, -1).normalize() } },
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position.z=gl_Position.w*.99999; }',
    fragmentShader: `varying vec3 p; uniform vec3 uSun; uniform float uTime;
      void main(){ vec3 d=normalize(p); float y=max(d.y,0.);
        vec3 top=vec3(.03,.30,.86), mid=vec3(.10,.66,.96), low=vec3(1.0,.80,.40), hot=vec3(1.0,.50,.42);
        vec3 c=mix(low,mid,smoothstep(.06,.30,y)); c=mix(c,top,smoothstep(.28,.85,y)); c=mix(hot,c,smoothstep(-.01,.11,y));
        float s=max(dot(d,uSun),0.); vec3 r=normalize(cross(uSun,vec3(0.,1.,0.))), u=cross(r,uSun);
        float a=atan(dot(d,u),dot(d,r)); float ray=smoothstep(.1,.9,.5+.5*sin(a*14.+uTime*.25));
        c+=vec3(1.,.82,.45)*(pow(s,7.)*.34*(.45+.75*ray)+pow(s,60.)*.7); c=mix(c,vec3(1.,.97,.80),smoothstep(.9962,.9972,s));
        gl_FragColor=vec4(c,1.); }`,
  }))
  sky.renderOrder = -10
  sky.frustumCulled = false
  scene.add(sky)

  // rolling fields, ploughed in rows that run to the horizon
  const nx = 120, nz = 96, pos: number[] = [], col: number[] = [], idx: number[] = []
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = (i / nx) * 2 - 1, x = Math.sign(u) * (Math.abs(u) * 14 + Math.abs(u) ** 3 * 56), z = 28 - (j / nz) ** 1.25 * 150
    const row = Math.sin(x * 2.6), near = 1 - ss(16, 30, Math.abs(x))
    pos.push(x, ground(x, z) + 0.13 * row * near * ss(2.6, 3.6, Math.abs(x)), z)
    const patch = Math.sin(z * 0.09 + (x > 0 ? 2 : 0)) * 0.5 + 0.5
    const c = mixc(0x2fae3a, 0xb4ec3c, 0.42 + 0.34 * row * near + 0.24 * patch + ss(10, 40, Math.abs(x)) * 0.12).clone()
    if (Math.abs(x) > 6) c.lerp(new THREE.Color(0xffc93c), ss(0.62, 0.9, Math.sin(z * 0.075 + (x > 0 ? 1 : 3.4)) * 0.5 + 0.5) * 0.75 * ss(6, 13, Math.abs(x)))
    col.push(c.r, c.g, c.b)
    if (i < nx && j < nz) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1; idx.push(a, d, b, b, d, d + 1) }
  }
  const gg = new THREE.BufferGeometry()
  gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); gg.setIndex(idx.map((_, i) => idx[i - (i % 3) + [0, 2, 1][i % 3]!]!))
  gg.computeVertexNormals()
  if (gg.getAttribute('normal').getY(500) < 0) { gg.setIndex(idx); gg.computeVertexNormals() }
  const field = new THREE.Mesh(gg, toy({ plain: { rough: 0.7, sss: 0.35 }, vertexColors: true, coat: false, env: 0.6, rim: 0.35 }))
  field.receiveShadow = true
  scene.add(field)

  // the causeway
  const L0 = 14, L1 = -84, T = 1.12
  const tiles = new Pool(new RoundedBoxGeometry(T * 0.965, 0.5, T * 0.965, 1, 0.075), toy({ plain: { rough: 0.32, clear: 0.6 }, env: 0.8, rim: 0.5 }), 4 * 90)
  for (let j = 0; L0 - j * T > L1; j++) for (let i = 0; i < 4; i++) tiles.put((i - 1.5) * T, -0.25 + (rnd(i + j * 4) - 0.5) * 0.035, L0 - j * T, 1, [0, 0, 0], (i + j) % 2 ? 0xffcf74 : 0xff9d55)
  tiles.end(); tiles.mesh.castShadow = false
  const curb = new Pool(new RoundedBoxGeometry(0.42, 0.62, 1.62, 2, 0.17), toy({ plain: { rough: 0.24, clear: 1 }, rim: 0.7 }), 130)
  for (let j = 0; L0 - j * 1.68 > L1; j++) for (const s of [1, -1]) curb.put(s * 2.48, -0.06, L0 - j * 1.68, 1, [0, 0, 0], j % 2 ? 0xfff3e0 : 0xff3f62)
  curb.end(); curb.mesh.castShadow = false
  scene.add(tiles.mesh, curb.mesh)

  // the crop, each on a painted pool of shade
  const under = new Pool(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: painted('glow'), color: 0x0b3a2a, transparent: true, opacity: 0.75, depthWrite: false }), 200, false)
  scene.add(under.mesh)
  const crop = (geo: THREE.BufferGeometry, n: number, f: (i: number) => [number, number, number] | null, r = 0.8) => {
    const p = new Pool(geo, toy({ rim: 0.8 }), n, false)
    for (let i = 0; i < n; i++) { const q = f(i); if (q) under.put(q[0] + 0.15 * q[2], ground(q[0], q[1]) + 0.1, q[1] - 0.15, [r * q[2], 1, r * q[2]]); if (q) p.put(q[0], ground(q[0], q[1]) - 0.05, q[1], q[2], [0, rnd(i, 9) * 6.28, (rnd(i, 4) - 0.5) * 0.16]) }
    p.end(); scene.add(p.mesh)
  }
  const side = (i: number) => (i % 2 ? 1 : -1)
  crop(veg.tree(), 46, (i) => [side(i) * (5.4 + rnd(i) * rnd(i, 5) * 17), 9 - i * 1.85 + rnd(i, 2) * 2, 1.15 + rnd(i, 3) * 0.95], 1.5)
  crop(veg.pumpkin(), 34, (i) => [side(i) * (3.55 + rnd(i, 7) * 1.3), 7 - i * 2.35 + rnd(i, 2), 0.75 + rnd(i, 3) * 0.6])
  crop(veg.carrot(), 48, (i) => [side(i >> 1) * (3.4 + rnd(i, 6) * 6), 8 - i * 1.7 + rnd(i, 1), 0.6 + rnd(i, 3) * 0.4])
  crop(veg.cabbage(), 48, (i) => [side(i) * (3.4 + rnd(i, 8) * 3.6), 8.8 - i * 1.62 + rnd(i, 5), 0.8 + rnd(i, 3) * 0.5])

  under.end()

  // the keep at the end of the road
  const k = new THREE.Mesh(keep(), toy({ rim: 1 }))
  k.position.set(-3.5, 1.5, -92); k.scale.setScalar(5.2)
  scene.add(k)

  // bunting in the Baron's colours
  const gs: THREE.BufferGeometry[] = []
  const paint = (g: THREE.BufferGeometry, c: number) => { const o = (g.index ? g.toNonIndexed() : g), n = o.getAttribute('position').count, q = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([q.r, q.g, q.b], i * 3); o.setAttribute('color', new THREE.BufferAttribute(a, 3)); o.deleteAttribute('uv'); return o }
  for (const z of [-8, -22, -36, -50]) {
    for (const s of [1, -1]) { gs.push(paint(new THREE.CapsuleGeometry(0.1, 5.4, 6, 12).translate(s * 2.95, 2.3, z), 0x7a2ad8), paint(new THREE.SphereGeometry(0.21, 18, 12).translate(s * 2.95, 5.2, z), 0xffb81a), paint(new THREE.CylinderGeometry(0.2, 0.26, 0.5, 16).translate(s * 2.95, 0, z), 0xffb81a)) }
    const at = (t: number) => new THREE.Vector3(-2.95 + 5.9 * t, 5 - 1.0 * (1 - (2 * t - 1) ** 2), z)
    gs.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.2, 0.4, 0.6, 0.8, 1].map(at)), 30, 0.03, 6), 0x3a1470))
    for (let i = 0; i < 9; i++) {
      const p = at((i + 0.7) / 9.4), sh = new THREE.Shape([new THREE.Vector2(-0.24, 0), new THREE.Vector2(0.24, 0), new THREE.Vector2(0, -0.55)])
      gs.push(paint(new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }).rotateX(0.12).rotateY((rnd(i, z) - 0.5) * 0.5).translate(p.x, p.y, p.z), [0xffc21a, 0xb42ad0, 0xff3f62][i % 3]!))
    }
  }
  const bunting = new THREE.Mesh(mergeGeometries(gs)!, toy({ plain: { rough: 0.35, clear: 0.7 }, vertexColors: true }))
  bunting.castShadow = true
  scene.add(bunting)

  // clouds
  const cg = clean(sculpt([{ k: 0.18, cell: 0.16, color: 0xffffff, rough: 0.9, sss: 0.9, prims: [ell(0, [0, 0, 0], [0.7, 0.42, 0.5]), ell(0, [0.62, -0.08, 0.05], [0.46, 0.32, 0.4]), ell(0, [-0.66, -0.1, 0], [0.5, 0.3, 0.42]), ell(0, [0.2, 0.32, 0], [0.45, 0.4, 0.42]), ell(0, [-0.3, 0.22, 0.05], [0.36, 0.32, 0.36]), ell(0, [1.05, -0.2, 0], [0.28, 0.18, 0.25])] }], { ao: 0.6 }))
  const cloud = new Pool(cg, toy({ rim: 0.8, coat: false }), 14, false)
  cloud.mesh.material = Object.assign(cloud.mesh.material, { fog: false })
  scene.add(cloud.mesh)

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: painted('glow'), color: 0xffd27a, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
  glow.position.set(26, 19, -95); glow.scale.setScalar(70)
  scene.add(glow)
  return {
    tick(t, cam) {
      sky.position.copy(cam.position)
      for (let i = 0; i < 14; i++) cloud.put(((rnd(i, 2) - 0.5) * 120 + t * 0.7 * (0.5 + rnd(i))) , 20 + rnd(i, 3) * 34, i < 10 ? -85 - rnd(i) * 30 : 40 + rnd(i) * 20, [6 + rnd(i, 4) * 7, 5 + rnd(i, 4) * 5, 5], [0, (rnd(i, 5) - 0.5) * 0.7, 0])
      cloud.end()
    },
  }
}
