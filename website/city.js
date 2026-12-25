import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
export function cityView(host) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 100);
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  host.append(renderer.domElement);
  const controls = new OrbitControls(cam, renderer.domElement);
  controls.enablePan = controls.enableZoom = false;
  controls.maxPolarAngle = 1.25;
  controls.minPolarAngle = 0.2;
  controls.target.set(0, 1, 0);
  const labels = [0, 1].map(() => {
    const el = document.createElement("span");
    el.className = "pin";
    host.append(el);
    return el;
  });
  const draw = () => {
    renderer.render(scene, cam);
    for (const el of labels)
      if (el.point) {
        const p = el.point.clone().project(cam);
        const half = el.offsetWidth / 2;
        el.style.left =
          Math.max(
            half,
            Math.min(
              host.clientWidth - half,
              ((1 + p.x) * host.clientWidth) / 2,
            ),
          ) + "px";
        el.style.top =
          Math.max(el.offsetHeight, ((1 - p.y) * host.clientHeight) / 2) + "px";
      }
  };
  controls.addEventListener("change", draw);
  function reset() {
    cam.position.set(6, 20, 23);
    controls.update();
    draw();
  }
  reset();
  new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight,
      r = w / h;
    cam.right = Math.max(10, 6.2 * r);
    cam.left = -cam.right;
    cam.top = cam.right / r;
    cam.bottom = -cam.top;
    cam.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    draw();
  }).observe(host);
  const sun = new T.DirectionalLight(0xffedce, 2.5);
  sun.position.set(-8, 16, 6);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 14,
    bottom: -14,
  });
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.normalBias = 0.025;
  scene.add(sun, new T.HemisphereLight(0xfffcf3, 0xc2e6ed, 1.85));
  const materials = new Map();
  function mat(c) {
    if (!materials.has(c))
      materials.set(c, new T.MeshStandardMaterial({ color: c }));
    return materials.get(c);
  }
  let group, van, curve, ring;
  function part(geo, c, x, y, z) {
    const m = new T.Mesh(geo, mat(c));
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    return m;
  }
  const box = (x, y, z, w, h, d, c) =>
    part(new T.BoxGeometry(w, h, d), c, x, y + h / 2, z);
  const cyl = (x, y, z, r, h, c, top = r) =>
    part(new T.CylinderGeometry(top, r, h, 32), c, x, y + h / 2, z);
  const ball = (x, y, z, r, c) =>
    part(new T.SphereGeometry(r, 12, 10), c, x, y, z);
  const cream = 0xffedce,
    white = 0xfff9ef,
    glass = 0x456487,
    navy = 0x152b55,
    road = 0x74817e;
  function tower(x, z, w, h, c) {
    box(x, 0, z, w, h, w, c);
    for (let y = 0.22; y < h - 0.08; y += 0.26)
      box(x, y, z, w + 0.03, 0.065, w + 0.03, white);
    box(x, h, z, w * 0.68, 0.14, w * 0.68, cream);
  }
  function palm(x, z) {
    cyl(x, 0, z, 0.045, 0.68, 0x975b36, 0.033);
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3;
      const leaf = ball(
        x + 0.14 * Math.cos(a),
        0.68,
        z + 0.14 * Math.sin(a),
        0.12,
        j % 2 ? 0x488456 : 0x709441,
      );
      leaf.scale.set(2, 0.42, 0.72);
      leaf.rotation.order = "YXZ";
      leaf.rotation.y = -a;
      leaf.rotation.z = j % 2 ? 0.4 : -0.18;
    }
  }
  function move(p) {
    const v = curve.getPointAt(p),
      d = curve.getTangentAt(p);
    van.position.copy(v);
    van.rotation.y = -Math.atan2(d.z, d.x);
    ring.position.y = 1.75 + 0.12 * Math.sin(p * 30);
    draw();
  }
  function build(city, path, source, target) {
    if (group) {
      scene.remove(group);
      group.traverse((o) => o.geometry?.dispose());
    }
    group = new T.Group();
    scene.add(group);
    cyl(0, -0.7, 0, 8.7, 0.6, 0x355d91).scale.z = 0.78;
    cyl(0, -0.42, -0.4, 8, 0.42, 0xe5d5b5).scale.z = 0.68;
    for (let x of [-5, -2, 1, 4]) box(x, 0.01, 0, 0.68, 0.02, 6.8, road);
    const stops = [-1.8, 0, 1.8, 3.3];
    for (let z of stops) {
      box(0, 0.01, z, 13.7, 0.022, 0.68, road);
      for (let x = -6.5; x < 6.6; x += 0.45)
        box(x, 0.034, z, 0.21, 0.01, 0.024, cream);
    }
    const offset = city ? 1 : 0;
    for (let x = -5; x <= 4; x += 1.5) {
      if (Math.abs(x - offset) < 1.55) continue;
      tower(x, -3, 0.9, 1.4 + Math.abs(Math.cos(3 * x + city)) * 2.1, glass);
      tower(x + 0.69, -3.6, 0.52, 1.8, cream);
    }
    if (!city) {
      for (let i = 0; i < 13; i++) {
        const w = 1.35 - i * 0.098;
        cyl(0, i * 0.47, -3, w * 0.5, 0.48, glass);
        cyl(0, i * 0.47, -3, w * 0.52, 0.055, white);
        for (let j = 0; j < 3; j++)
          cyl(
            0.38 * w * Math.cos(j * 2.094),
            i * 0.47,
            -3 + 0.38 * w * Math.sin(j * 2.094),
            w * 0.26,
            0.47,
            0x9eb5ba,
          );
      }
      cyl(0, 6, -3, 0.07, 1.25, white, 0.008);
    } else {
      for (let i = 0; i < 4; i++) {
        const x = 0.12 + i * 0.68,
          h = [3.6, 4.85, 4.35, 3.25][i];
        for (let j = 0; j < 25; j++)
          cyl(
            x + j * j * 0.0006,
            (j * h) / 25,
            -3 + (i % 2) * 0.35,
            0.34,
            h / 25,
            j % 4 ? glass : white,
            0.33,
          );
      }
      // Grand Mosque courtyard
      box(-3.5, 0, 2.99, 2.25, 0.55, 1.18, white);
      for (let x of [-4.2, -3.5, -2.8])
        ball(x, 0.55, 3, x === -3.5 ? 0.49 : 0.3, white);
      for (let x of [-4.55, -2.45])
        for (let z of [2.5, 3.5]) {
          cyl(x, 0, z, 0.1, 1.55, white, 0.06);
          cyl(x, 1.55, z, 0.09, 0.23, 0xc59532, 0.002);
        }
    }
    for (let x of [-3.5, -0.5, 2.5])
      for (let z of [-0.9, 0.9]) {
        box(x, 0, z, 2.13, 0.09, 0.95, 0xaec580);
        tower(
          x - 0.53,
          z,
          0.65,
          0.65 + Math.abs(Math.sin(x + z + city)),
          cream,
        );
        tower(x + 0.13, z, 0.52, 0.63, glass);
        palm(x + 0.73, z);
      }
    for (let i = 0; i < 12; i++) {
      const a = 0.4 + i * 0.202;
      palm(Math.cos(a) * 7, 0.1 + Math.sin(a) * 4.1);
    }
    if (!city)
      for (let x of [-4, -3.25, -2.5]) tower(x, 2.8, 0.62, 1.37, white);
    for (let i = 0; i < stops.length; i++) {
      const z = stops[i];
      if (i === 2) {
        box(5.35, 0, z, 0.84, 0.74, 0.85, 0xbf633e);
        box(5.35, 0.74, z, 0.95, 0.12, 1, path === i ? navy : cream);
        for (let row of [6, 6.27, 6.54]) box(row, 0, z, 0.18, 0.22, 1.1, 0x60934c);
        continue;
      }
      box(5.65, 0, z, 1.55, 0.8, 1, cream);
      box(5.65, 0.8, z, 1.68, 0.15, 1.1, i === path ? navy : white);
      box(5.65, 0.01, z + 0.51, 0.65, 0.59, 0.05, glass);
    }
    tower(-6.13, 0, 1.2, 2.17, navy);
    const dest = stops[path],
      turn = city ? 1 : -2;
    labels[0].point = new T.Vector3(-6.13, 2.6, 0);
    labels[1].point = new T.Vector3(5.65, 2.25, dest);
    labels[0].textContent = source;
    labels[1].textContent = target;
    const points = [
      [-5, 0],
      [turn - 0.4, 0],
      ...(dest
        ? [
            [turn, 0.32 * Math.sign(dest)],
            [turn, dest * 0.8],
            [turn + 0.38, dest],
          ]
        : []),
      [4.7, dest],
    ];
    curve = new T.CatmullRomCurve3(
      points.map(([x, z]) => new T.Vector3(x, 0.1, z)),
    );
    part(new T.TubeGeometry(curve, 96, 0.085, 10), 0xff9705, 0, 0, 0);
    // Batch static geometry by finish.
    const sets = new Map();
    for (const m of group.children) {
      m.updateMatrix();
      const geometry = m.geometry.index
        ? m.geometry.toNonIndexed()
        : m.geometry;
      geometry.applyMatrix4(m.matrix);
      if (!sets.has(m.material)) sets.set(m.material, []);
      sets.get(m.material).push(geometry);
    }
    group.clear();
    for (const [material, list] of sets) {
      const m = new T.Mesh(mergeGeometries(list), material);
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
    ring = part(
      new T.TorusGeometry(0.26, 0.095, 10, 30),
      navy,
      5.65,
      1.75,
      dest,
    );
    cyl(5.65, 1.06, dest, 0.02, 0.5, navy, 0.16);
    const base = group;
    van = group = new T.Group();
    base.add(van);
    box(-0.16, 0.11, 0, 0.87, 0.58, 0.58, white);
    box(0.44, 0.11, 0, 0.35, 0.47, 0.56, navy);
    box(0.47, 0.36, 0, 0.32, 0.19, 0.57, 0x162848);
    box(-0.16, 0.26, 0, 0.88, 0.13, 0.6, navy);
    for (let x of [-0.39, 0.4])
      for (let z of [-0.28, 0.28]) ball(x, 0.11, z, 0.13, 0x162927);
    group = base;
    move(0);
  }
  return { build, move, reset };
}
