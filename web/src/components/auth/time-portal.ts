/*
 * "Portal do Tempo" — cena 3D das telas de acesso (Three.js).
 * Um anel de vidro iridescente marca a hora real; cartões de agendamento orbitam em volta,
 * numa poeira de partículas. Reage ao mouse e ao formulário (eventos "ts:scene"):
 *   focus · type · error · success (a câmera mergulha no anel antes de entrar).
 * Sem WebGL ou com "reduzir movimento", quem chama mostra o fundo em CSS no lugar.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

import type { SceneEvent } from "./time-portal-events";

const CARDS = [
  { t: "09:00", s: "Corte + barba", n: "Lucas M.", c: "#e0821e" },
  { t: "10:30", s: "Escova + hidratação", n: "Ana P.", c: "#e0457b" },
  { t: "11:15", s: "Limpeza de pele", n: "Paula C.", c: "#0fa39a" },
  { t: "✓", s: "Confirmado pelo WhatsApp", n: "Rafael S.", c: "#18a058" },
  { t: "R$ 70", s: "Recebido · PIX", n: "Caixa do dia", c: "#0e9f8e" },
  { t: "🎂", s: "Aniversário hoje", n: "Diego C.", c: "#e07a9a" },
  { t: "14:00", s: "Degradê navalhado", n: "Bruno A.", c: "#2f7fd1" },
  { t: "+12%", s: "Ocupação da semana", n: "Relatórios", c: "#ff8a65" },
];

/** Cartão "de vidro" desenhado em canvas (vira textura). */
function cardTexture(card: (typeof CARDS)[number]) {
  const w = 640;
  const h = 200;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  const r = 44;
  const path = () => {
    g.beginPath();
    g.moveTo(r, 0);
    g.arcTo(w, 0, w, h, r);
    g.arcTo(w, h, 0, h, r);
    g.arcTo(0, h, 0, 0, r);
    g.arcTo(0, 0, w, 0, r);
    g.closePath();
  };
  path();
  const bg = g.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "rgba(255,255,255,0.92)");
  bg.addColorStop(1, "rgba(255,255,255,0.72)");
  g.fillStyle = bg;
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = "rgba(255,255,255,1)";
  g.stroke();
  // faixa da cor do serviço
  g.save();
  path();
  g.clip();
  g.fillStyle = card.c;
  g.fillRect(0, 0, 14, h);
  g.restore();
  // selo com horário/ícone
  g.fillStyle = card.c;
  g.beginPath();
  g.arc(104, h / 2, 54, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `800 ${card.t.length > 3 ? 30 : 40}px -apple-system, "SF Pro Display", "Segoe UI", sans-serif`;
  g.fillText(card.t, 104, h / 2 + 2);
  g.textAlign = "left";
  g.fillStyle = "#17262a";
  g.font = '700 40px -apple-system, "SF Pro Display", "Segoe UI", sans-serif';
  g.fillText(card.s.length > 22 ? `${card.s.slice(0, 21)}…` : card.s, 186, 78);
  g.fillStyle = "rgba(23,38,42,0.55)";
  g.font = '500 32px -apple-system, "SF Pro Text", "Segoe UI", sans-serif';
  g.fillText(card.n, 186, 132);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function glowTexture() {
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}

/** Céu do fundo: nebulosa violeta com ruído (evita faixas no degradê). */
function skyTexture(mobile: boolean) {
  const w = 1024;
  const h = 640;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d")!;
  g.fillStyle = "#f8f6f2";
  g.fillRect(0, 0, w, h);
  const blob = (x: number, y: number, r: number, c: string) => {
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    grd.addColorStop(0, c);
    grd.addColorStop(1, "rgba(248,246,242,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  };
  const cx = mobile ? 0.5 : 0.3;
  const cy = mobile ? 0.22 : 0.45;
  blob(w * cx, h * cy, w * 0.4, "rgba(176,236,225,0.95)");
  blob(w * (cx + 0.14), h * (cy + 0.32), w * 0.32, "rgba(255,214,196,0.7)");
  blob(w * 0.86, h * 0.92, w * 0.38, "rgba(255,222,206,0.8)");
  blob(w * 0.92, h * 0.04, w * 0.3, "rgba(204,232,255,0.85)");
  const img = g.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 4;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const ease = (k: number) => 1 - Math.pow(1 - k, 3);
const easeIn = (k: number) => k * k * k;

export function mountTimePortal(canvas: HTMLCanvasElement, opts: { reduced: boolean; onSuccessDone?: () => void; layout?: "auth" | "hero" }) {
  // "hero": relógio centralizado no próprio canvas, fundo transparente (página inicial)
  const hero = opts.layout === "hero";
  const mobile = window.matchMedia("(max-width: 900px)").matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 1.75));
  renderer.setClearColor(0xf8f6f2, hero ? 0 : 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;

  const scene = new THREE.Scene();
  // fundo opaco: o vidro do anel precisa de algo atrás para refratar
  const sky = hero ? null : skyTexture(mobile);
  if (sky) scene.background = sky;
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  const baseZ = mobile ? 15 : 12.5;
  camera.position.set(0, 0, baseZ);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  // Posição do relógio: à esquerda no desktop (o formulário fica à direita), em cima no celular
  const world = new THREE.Group();
  world.position.set(mobile ? 0 : -3.3, mobile ? 2.3 : 0.1, 0);
  world.scale.setScalar(mobile ? 0.72 : 1);
  scene.add(world);
  const tilt = new THREE.Group();
  world.add(tilt);

  // ---------- Luzes ----------
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8efe9, 1.4));
  const l1 = new THREE.PointLight(0x34c3ae, 22, 30, 2);
  const l2 = new THREE.PointLight(0x7cc4f5, 18, 30, 2);
  const l3 = new THREE.PointLight(0xffa98a, 18, 30, 2);
  scene.add(l1, l2, l3);

  // ---------- Anel de vidro ----------
  const ringMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0.05,
    roughness: 0.04,
    transmission: 1,
    thickness: 1.1,
    attenuationColor: new THREE.Color(0x9fe3d6),
    attenuationDistance: 2.4,
    dispersion: 3,
    ior: 1.45,
    iridescence: 1,
    iridescenceIOR: 1.35,
    iridescenceThicknessRange: [180, 820],
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.26, mobile ? 48 : 96, mobile ? 140 : 260), ringMat);
  tilt.add(ring);

  const innerMat = new THREE.MeshBasicMaterial({ color: 0x0e9f8e, transparent: true, opacity: 0.85 });
  const inner = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.02, 12, 200), innerMat);
  tilt.add(inner);
  const outerGlow = new THREE.Mesh(new THREE.TorusGeometry(3.95, 0.008, 8, 200), new THREE.MeshBasicMaterial({ color: 0x7cc4f5, transparent: true, opacity: 0.7 }));
  tilt.add(outerGlow);

  // ---------- Marcas das horas ----------
  const tickMat = new THREE.MeshStandardMaterial({ color: 0x0e7f73, emissive: 0x0e9f8e, emissiveIntensity: 0.25, roughness: 0.35 });
  const minorMat = new THREE.MeshStandardMaterial({ color: 0x9db3b0, emissive: 0x9db3b0, emissiveIntensity: 0.1, roughness: 0.4, transparent: true, opacity: 0.85 });
  const ticks = new THREE.Group();
  const trailColor = new THREE.Color(0xff7a59);
  const minorMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    const mm = major ? tickMat : minorMat.clone();
    if (!major) minorMats[i] = mm as THREE.MeshStandardMaterial;
    const m = new THREE.Mesh(new THREE.BoxGeometry(major ? 0.07 : 0.03, major ? 0.32 : 0.14, 0.05), mm);
    const a = (i / 60) * Math.PI * 2;
    const r = major ? 2.3 : 2.38;
    m.position.set(Math.sin(a) * r, Math.cos(a) * r, 0);
    m.rotation.z = -a;
    ticks.add(m);
  }
  tilt.add(ticks);

  // ---------- Ponteiros (hora real) ----------
  const handMat = new THREE.MeshPhysicalMaterial({ color: 0x24403f, metalness: 0.6, roughness: 0.25, clearcoat: 1 });
  const hourHand = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 1.15, 6, 16), handMat);
  hourHand.geometry.translate(0, 0.62, 0);
  const minHand = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 1.75, 6, 16), handMat);
  minHand.geometry.translate(0, 0.92, 0);
  const secMat = new THREE.MeshBasicMaterial({ color: 0xff7a59 });
  const secHand = new THREE.Mesh(new THREE.CapsuleGeometry(0.018, 2.0, 4, 8), secMat);
  secHand.geometry.translate(0, 0.8, 0);
  hourHand.position.z = 0.06;
  minHand.position.z = 0.12;
  secHand.position.z = 0.18;
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.16, 32, 32), new THREE.MeshPhysicalMaterial({ color: 0xff7a59, metalness: 0.3, roughness: 0.2, clearcoat: 1 }));
  hub.position.z = 0.2;
  tilt.add(hourHand, minHand, secHand, hub);

  // brilho atrás do centro
  const glowTex = glowTexture();
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false }));
  core.scale.setScalar(6.5);
  core.position.z = -0.6;
  tilt.add(core);

  // onda de choque (erro = vermelha, sucesso = branca)
  const waveMat = new THREE.MeshBasicMaterial({ color: 0x34c3ae, transparent: true, opacity: 0, depthWrite: false });
  const wave = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.05, 8, 160), waveMat);
  tilt.add(wave);
  const wv = { k: 1 };

  // ---------- Cartões em órbita ----------
  const cards = CARDS.slice(0, mobile ? 5 : CARDS.length).map((c, i) => {
    const mat = new THREE.MeshBasicMaterial({ map: cardTexture(c), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.7), mat);
    world.add(mesh);
    return {
      mesh,
      mat,
      radius: 4.25 + (i % 3) * 0.42,
      speed: 0.075 + (i % 4) * 0.018,
      phase: (i / CARDS.length) * Math.PI * 2,
      tiltX: 0.55 + (i % 3) * 0.18,
      tiltZ: (i % 2 ? 1 : -1) * (0.18 + (i % 3) * 0.08),
      bob: Math.random() * Math.PI * 2,
    };
  });

  // ---------- Poeira de partículas ----------
  const N = mobile ? 900 : 2200;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const palette = [new THREE.Color(0x34c3ae), new THREE.Color(0x0e9f8e), new THREE.Color(0x7cc4f5), new THREE.Color(0xff9f7f), new THREE.Color(0xffc9b5)];
  for (let i = 0; i < N; i++) {
    const r = 6 + Math.pow(Math.random(), 0.6) * 26;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = r * Math.sin(ph) * Math.sin(th) * 0.6;
    pos[i * 3 + 2] = r * Math.cos(ph) - 6;
    const c = palette[i % palette.length];
    col.set([c.r, c.g, c.b], i * 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  dustGeo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  const dustMat = new THREE.PointsMaterial({ size: 0.07, map: glowTex, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, sizeAttenuation: true });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  // ---------- Estado e interação ----------
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  const st = { focus: 0, focusT: 0, pulse: 0, error: 0, success: -1, speed: 1, warp: 0 };
  const onMove = (e: PointerEvent) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1;
  };
  const onScene = (e: Event) => {
    const d = (e as CustomEvent<SceneEvent>).detail;
    if (d === "focus") st.focusT = 1;
    if (d === "blur") st.focusT = 0;
    if (d === "type") st.pulse = 1;
    if (d === "error") {
      st.error = 1;
      wv.k = 0;
      waveMat.color.set(0xff4d6d);
    }
    if (d === "success" && st.success < 0) {
      st.success = 0;
      wv.k = 0;
      waveMat.color.set(0x34c3ae);
    }
  };
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("ts:scene", onScene);

  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);

    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // encaixa o relógio na área livre: metade esquerda (desktop) ou faixa de cima (celular)
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * baseZ;
    const halfW = halfH * camera.aspect;
    if (hero) {
      // cabe o anel + órbita dos cartões dentro do canvas
      const s = Math.min((halfW * 0.92) / 5.4, (halfH * 0.86) / 4.4, 1.1);
      world.scale.setScalar(s);
      world.position.set(0, 0, 0);
    } else if (w > 960) {
      const colW = halfW * 1.1; // a coluna do texto ocupa ~55% da largura
      const s = Math.min((colW * 0.4) / 3.2, (halfH * 0.56) / 3.2, 1);
      world.scale.setScalar(s);
      world.position.set(-halfW + colW / 2 + 0.1, halfH * 0.2, 0);
    } else {
      const s = Math.min((halfW * 0.6) / 3.2, (halfH * 0.3) / 3.2);
      world.scale.setScalar(s);
      world.position.set(0, halfH - 3.2 * s - halfH * 0.2, 0);
    }
  };
  resize();
  window.addEventListener("resize", resize);
  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);

  const clock = new THREE.Timer();
  const errColor = new THREE.Color(0xff4d6d);
  const baseInner = new THREE.Color(0x0e9f8e);
  let raf = 0;
  let visible = true;
  // só desenha quando o canvas está na tela (página inicial rola)
  let onScreen = true;
  const io = new IntersectionObserver(([e]) => {
    const was = onScreen;
    onScreen = e.isIntersecting;
    if (onScreen && !was && visible && !opts.reduced) loop();
  });
  io.observe(canvas);
  let doneCalled = false;
  const onVis = () => {
    visible = document.visibilityState === "visible";
    if (visible && !opts.reduced) loop();
  };
  document.addEventListener("visibilitychange", onVis);

  // entrada: o anel nasce pequeno e gira até o lugar
  let intro = opts.reduced ? 1 : 0;

  function frame() {
    clock.update();
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.getElapsed();
    intro = Math.min(1, intro + dt * 0.6);
    const ie = ease(intro);

    mouse.x += (mouse.tx - mouse.x) * 0.05;
    mouse.y += (mouse.ty - mouse.y) * 0.05;
    st.focus += (st.focusT - st.focus) * 0.06;
    st.pulse *= 0.9;
    st.error *= 0.93;

    // hora real nos ponteiros
    const now = new Date();
    const s = now.getSeconds() + now.getMilliseconds() / 1000;
    const m = now.getMinutes() + s / 60;
    const h = (now.getHours() % 12) + m / 60;
    const spin = st.success >= 0 ? easeIn(Math.min(1, st.success)) * 40 : 0;
    secHand.rotation.z = -(s / 60) * Math.PI * 2 - spin * 3;
    minHand.rotation.z = -(m / 60) * Math.PI * 2 - spin;
    hourHand.rotation.z = -(h / 12) * Math.PI * 2 - spin * 0.25;

    // anel: inclinação pelo mouse, de frente quando o formulário está em foco
    const shake = st.error > 0.05 ? Math.sin(t * 60) * 0.06 * st.error : 0;
    tilt.rotation.x = (1 - ie) * 1.2 + mouse.y * 0.25 * (1 - st.focus * 0.6) + Math.sin(t * 0.4) * 0.06 * (1 - st.focus);
    tilt.rotation.y = mouse.x * 0.35 * (1 - st.focus * 0.6) + Math.sin(t * 0.3) * 0.1 * (1 - st.focus) + shake;
    tilt.rotation.z = (1 - ie) * -1.4;
    const sc = (0.6 + 0.4 * ie) * (1 + st.pulse * 0.035);
    tilt.scale.setScalar(sc);
    ring.rotation.z = t * 0.05;
    outerGlow.rotation.z = -t * 0.08;

    // rastro dos segundos: as marcas acendem atrás do ponteiro
    for (let i = 1; i < 60; i++) {
      const mm = minorMats[i];
      if (!mm) continue;
      const behind = (s - i + 60) % 60; // segundos desde que o ponteiro passou
      const k = behind < 12 ? 1 - behind / 12 : 0;
      mm.color.copy(new THREE.Color(0x9db3b0)).lerp(trailColor, k);
      mm.emissive.copy(new THREE.Color(0x9db3b0)).lerp(trailColor, k);
      mm.emissiveIntensity = 0.1 + k * 0.9;
    }
    if (wv.k < 1) {
      wv.k = Math.min(1, wv.k + dt * 1.1);
      wave.scale.setScalar(1 + ease(wv.k) * 0.9);
      waveMat.opacity = (1 - wv.k) * 0.9;
    }

    innerMat.color.copy(baseInner).lerp(errColor, st.error);
    tickMat.emissive.copy(new THREE.Color(0x0e9f8e)).lerp(errColor, st.error);
    tickMat.emissiveIntensity = 0.25 + st.pulse * 0.9;
    (core.material as THREE.SpriteMaterial).opacity = 0.55 + st.pulse * 0.3 + st.focus * 0.15;

    // luzes orbitando (fazem o vidro furta-cor "andar")
    l1.position.set(Math.cos(t * 0.5) * 7, Math.sin(t * 0.7) * 4, 5);
    l2.position.set(Math.cos(t * 0.4 + 2) * 7, Math.sin(t * 0.5 + 1) * 4, 4);
    l3.position.set(Math.cos(t * 0.6 + 4) * 6, -3, 6);

    // cartões: mais devagar com o formulário em foco
    st.speed += ((1 - st.focus * 0.65) - st.speed) * 0.05;
    for (const c of cards) {
      c.phase += dt * c.speed * st.speed * (st.success >= 0 ? 6 : 1);
      const flyOut = st.success >= 0 ? 1 + easeIn(Math.min(1, st.success)) * 6 : 1;
      const r = c.radius * flyOut * (0.4 + 0.6 * ie);
      const x = Math.cos(c.phase) * r;
      const z = Math.sin(c.phase) * r;
      const y = Math.sin(c.phase * 2 + c.bob) * 0.35;
      const v = new THREE.Vector3(x, y, z);
      v.applyEuler(new THREE.Euler(c.tiltX - 0.55, 0, c.tiltZ));
      c.mesh.position.copy(v);
      c.mesh.lookAt(camera.position);
      // atrás do anel fica mais apagado (profundidade)
      c.mat.opacity = (0.35 + 0.65 * THREE.MathUtils.clamp((v.z + 5) / 8, 0, 1)) * ie * (st.success >= 0 ? Math.max(0, 1 - st.success) : 1);
    }

    // poeira gira devagar; no sucesso vira "dobra" para dentro do portal
    dust.rotation.y = t * 0.01 + mouse.x * 0.05;
    dust.rotation.x = mouse.y * 0.03;
    dustMat.size = 0.07 + st.warp * 0.25;

    // sucesso: câmera mergulha no anel
    if (st.success >= 0) {
      st.success += dt * 0.85;
      const k = easeIn(Math.min(1, st.success));
      st.warp = k;
      camera.position.x = THREE.MathUtils.lerp(0, world.position.x, k);
      camera.position.y = THREE.MathUtils.lerp(0, world.position.y, k);
      camera.position.z = THREE.MathUtils.lerp(baseZ, 0.4, k);
      camera.lookAt(world.position.x * k, world.position.y * k, -10);
      if (st.success >= 1.05 && !doneCalled) {
        doneCalled = true;
        opts.onSuccessDone?.();
      }
    } else {
      camera.position.x += (mouse.x * 0.35 - camera.position.x) * 0.04;
      camera.position.y += (-mouse.y * 0.25 - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);
    }

    renderer.render(scene, camera);
  }

  function loop() {
    cancelAnimationFrame(raf);
    const tick = () => {
      if (!visible || !onScreen) return;
      frame();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }

  if (opts.reduced) {
    // sem animação: um quadro parado (e atualiza o relógio a cada 30s)
    frame();
    const iv = window.setInterval(frame, 30_000);
    const onResize = () => frame();
    window.addEventListener("resize", onResize);
    return () => {
      window.clearInterval(iv);
      window.removeEventListener("resize", onResize);
      cleanup();
    };
  }
  loop();
  return cleanup;

  function cleanup() {
    cancelAnimationFrame(raf);
    clock.dispose();
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("ts:scene", onScene);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", onVis);
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => {
        (x as THREE.MeshBasicMaterial).map?.dispose();
        x.dispose();
      });
    });
    sky?.dispose();
    io.disconnect();
    ro.disconnect();
    envTex.dispose();
    pmrem.dispose();
    renderer.dispose();
  }
}
