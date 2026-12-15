/**
 * ============================================================================
 * CÁPSULA 2027 — LÓGICA PRINCIPAL + FRASCO ULTRA TRANSPARENTE + LISTÓN EN TAPA
 * ============================================================================
 */

// 1. URL de tu Google Apps Script implementado como Web App
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbym7B34nULSksjmhaKVeDfsVWlek23IIfdIZ6UQTAe8k07VFFlfP-R70WRWqg0nHQNn/exec';

// 2. Configura aquí tus datos de donación
const DONATION_CONFIG = {
  titular: 'Jonathan Manuel Cortes Corona',
  banco: 'BBVA México',
  clabe: '4152 3141 2556 2903', // Tarjeta de débito BBVA (16 dígitos)
  paypalUrl: '', // Ej. 'https://paypal.me/tuusuario'
  mercadoPagoUrl: '', // Ej. 'https://link.mercadopago.com.mx/tuusuario'
};

// Fecha oficial de apertura: 1 de enero de 2027 a las 00:00:00 (hora local)
const DEFAULT_UNLOCK_ISO = '2027-01-01T00:00:00';

// Estado global de la aplicación
const state = {
  capsuleId: null,
  capsule: null,
  selectedTheme: 'crema',
  selectedJarStyle: 'ribbon', // ribbon | seal | minimal
  selectedCategory: 'Agradecimiento',
  selectedColor: '#fda4af',
  selectedFinish: 'g', // g: brillante, p: perlado, m: mate, x: metálico
  selectedPattern: 's', // s: liso, r: franjas, d: lunares, b: degradado, t: estrellas, w: espiral, h: corazón
  selectedExtra: 'n', // n: normal, l: grande, a: con aro, u: luminosa
  selectedPhotoBase64: '',
  storyJpegFile: null,
  storyDataUrl: '',
  countdownTimer: null,
  lang: localStorage.getItem('c2027_lang') || 'es',
  soundEnabled: localStorage.getItem('c2027_sound') !== 'off',
  isDemoMode: APPS_SCRIPT_URL === 'PEGA_AQUI_TU_URL' || !APPS_SCRIPT_URL.startsWith('http'),
};

const FINISH_LABELS = { g: 'Brillante', p: 'Perlado', m: 'Mate', x: 'Metálico' };
const PATTERN_LABELS = { s: 'Liso', r: 'Franjas', d: 'Lunares', b: 'Degradado', t: 'Estrellas', w: 'Espiral', h: 'Corazón' };
const EXTRA_LABELS = { n: 'Normal', l: 'Grande', a: 'Con aro', u: 'Luminosa' };

const $ = (id) => document.getElementById(id);

// ============================================================================
// UTILIDADES DE PERSONALIZACIÓN DE ESFERAS (Alto contraste + Vista Previa)
// ============================================================================
function parseBallStyle(rawColor) {
  const parts = String(rawColor || '#fda4af').split('|');
  const hex = /^#[0-9a-fA-F]{6}$/.test(parts[0]) ? parts[0] : '#fda4af';
  return {
    color: hex,
    finish: parts[1] || 'g',
    pattern: parts[2] || 's',
    extra: parts[3] || 'n',
  };
}

function encodeBallStyle() {
  return `${state.selectedColor}|${state.selectedFinish}|${state.selectedPattern}|${state.selectedExtra}`;
}

function enrichBallHex(hex) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  hsl.s = Math.min(1, hsl.s * 1.28 + 0.06);
  hsl.l = Math.max(0.28, Math.min(0.72, hsl.l * 0.84));
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return '#' + c.getHexString();
}

function adjustHexBrightness(hex, factor) {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.max(0, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((num & 255) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawStarShape(ctx, cx, cy, spikes, outerR, innerR) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.closePath();
  ctx.fill();
}

function drawHeartShape(ctx, cx, cy, size) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.35);
  ctx.bezierCurveTo(cx - size, cy - size * 0.35, cx - size * 0.55, cy - size * 1.05, cx, cy - size * 0.45);
  ctx.bezierCurveTo(cx + size * 0.55, cy - size * 1.05, cx + size, cy - size * 0.35, cx, cy + size * 0.35);
  ctx.closePath();
  ctx.fill();
}

function createBallPatternCanvas(hex, pattern) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const darkTone = adjustHexBrightness(hex, 0.58);

  if (pattern === 'b') {
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, hex);
    grad.addColorStop(1, darkTone);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);
  } else {
    ctx.fillStyle = hex;
    ctx.fillRect(0, 0, 256, 128);
  }

  if (pattern === 'r') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
    for (let x = -128; x < 384; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 18, 0);
      ctx.lineTo(x + 146, 128);
      ctx.lineTo(x + 128, 128);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'd') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (let y = 20; y < 128; y += 38) {
      const offset = (Math.floor(y / 38) % 2) * 20;
      for (let x = 20 + offset; x < 256; x += 40) {
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pattern === 't') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    const coords = [
      [34, 34, 13], [98, 28, 10], [164, 40, 14], [224, 30, 11],
      [62, 88, 13], [130, 84, 11], [198, 92, 13], [244, 72, 9],
    ];
    coords.forEach(([x, y, r]) => drawStarShape(ctx, x, y, 5, r, r * 0.44));
  } else if (pattern === 'w') {
    ctx.fillStyle = darkTone;
    for (let x = -64; x < 320; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 45, 42, x - 25, 86, x + 24, 128);
      ctx.lineTo(x + 48, 128);
      ctx.bezierCurveTo(x - 1, 86, x + 69, 42, x + 24, 0);
      ctx.closePath();
      ctx.fill();
    }
  } else if (pattern === 'h') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    const hearts = [
      [42, 44, 18], [128, 44, 18], [214, 44, 18],
      [85, 92, 16], [171, 92, 16],
    ];
    hearts.forEach(([x, y, s]) => drawHeartShape(ctx, x, y, s));
  }

  return canvas;
}

function buildBallMaterial(style) {
  const richColor = enrichBallHex(style.color);
  const texCanvas = createBallPatternCanvas(richColor, style.pattern);
  const texture = new THREE.CanvasTexture(texCanvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  if (typeof THREE.sRGBEncoding !== 'undefined') {
    texture.encoding = THREE.sRGBEncoding;
  }

  const opts = {
    map: texture,
    roughness: 0.16,
    metalness: 0.04,
    clearcoat: 0.92,
    clearcoatRoughness: 0.08,
  };

  if (style.finish === 'm') {
    opts.roughness = 0.82;
    opts.metalness = 0.02;
    opts.clearcoat = 0.04;
  } else if (style.finish === 'p') {
    opts.roughness = 0.2;
    opts.metalness = 0.22;
    opts.clearcoat = 1.0;
    opts.clearcoatRoughness = 0.04;
    opts.emissive = new THREE.Color(style.color);
    opts.emissiveIntensity = 0.16;
  } else if (style.finish === 'x') {
    opts.roughness = 0.22;
    opts.metalness = 0.68;
    opts.clearcoat = 0.88;
    opts.clearcoatRoughness = 0.08;
  }

  if (style.extra === 'u') {
    opts.emissive = new THREE.Color(style.color);
    opts.emissiveIntensity = 0.34;
  }

  return new THREE.MeshPhysicalMaterial(opts);
}

function updateSpherePreview() {
  const canvas = $('spherePreviewCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  const r = state.selectedExtra === 'l' ? 40 : 35;

  if (state.selectedExtra === 'u') {
    const glow = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r + 10);
    glow.addColorStop(0, state.selectedColor);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  const patternCanvas = createBallPatternCanvas(state.selectedColor, state.selectedPattern);
  ctx.drawImage(patternCanvas, 0, 0, 128, 128, cx - r, cy - r, r * 2, r * 2);

  const shade = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.35, r * 0.1, cx, cy, r);
  if (state.selectedFinish === 'm') {
    shade.addColorStop(0, 'rgba(255,255,255,0.2)');
    shade.addColorStop(0.65, 'rgba(0,0,0,0)');
    shade.addColorStop(1, 'rgba(15,23,42,0.28)');
  } else if (state.selectedFinish === 'x') {
    shade.addColorStop(0, 'rgba(255,255,255,0.85)');
    shade.addColorStop(0.35, 'rgba(255,255,255,0.12)');
    shade.addColorStop(0.8, 'rgba(15,23,42,0.35)');
    shade.addColorStop(1, 'rgba(255,255,255,0.25)');
  } else if (state.selectedFinish === 'p') {
    shade.addColorStop(0, 'rgba(255,255,255,0.75)');
    shade.addColorStop(0.45, 'rgba(240,249,255,0.15)');
    shade.addColorStop(1, 'rgba(165,243,252,0.28)');
  } else {
    shade.addColorStop(0, 'rgba(255,255,255,0.72)');
    shade.addColorStop(0.3, 'rgba(255,255,255,0.08)');
    shade.addColorStop(1, 'rgba(15,23,42,0.22)');
  }
  ctx.fillStyle = shade;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  if (state.selectedFinish !== 'm') {
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.32, cy - r * 0.36, r * 0.22, r * 0.12, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.fill();
  }
  ctx.restore();

  if (state.selectedExtra === 'a') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-0.32);
    ctx.beginPath();
    ctx.ellipse(0, 0, r + 9, 10, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
  }

  $('sphereStyleLabel').textContent = `${FINISH_LABELS[state.selectedFinish]} • ${PATTERN_LABELS[state.selectedPattern]} • ${EXTRA_LABELS[state.selectedExtra]}`;
  canvas.classList.remove('pop');
  void canvas.offsetWidth;
  canvas.classList.add('pop');
}

// ============================================================================
// MOTOR 3D DE LA CÁPSULA (Frasco cristal + Listón amarrado en la tapa)
// ============================================================================
const capsule3D = {
  initialized: false,
  scene: null,
  camera: null,
  renderer: null,
  capsuleGroup: null,
  lidGroup: null,
  ribbonGroup: null,
  ribbonBandMesh: null,
  ribbonBowGroup: null,
  ribbonFabricMat: null,
  ribbonTailL: null,
  ribbonTailR: null,
  sealMesh: null,
  capButton: null,
  topMesh: null,
  shadowMesh: null,
  haloRing: null,
  sparkles: null,
  sparklesBasePos: null,
  balls: [],
  ballRadius: 0.25,
  jarInnerRadius: 1.07,
  jarFloorY: -1.06,
  jarCeilingY: 0.94,
  ribbonBaseY: 1.28,

  // Físicas del listón amarrado en la tapa
  ribbonPhysics: {
    y: 1.28,
    vy: 0,
    rotY: 0,
    vRotY: 0,
    tiltX: 0,
    vTiltX: 0,
    tiltZ: 0,
    vTiltZ: 0,
    bowSwing: 0,
    vBowSwing: 0,
    tailAngleL: 0,
    vTailL: 0,
    tailAngleR: 0,
    vTailR: 0,
  },

  dropAnim: {
    active: false,
    phase: 'idle',
    timer: 0,
    ballObj: null,
    jarDip: 0,
  },

  raycaster: typeof THREE !== 'undefined' ? new THREE.Raycaster() : null,
  pointerNDC: new THREE.Vector2(),
  dragPlane: typeof THREE !== 'undefined' ? new THREE.Plane(new THREE.Vector3(0, 0, 1), 0) : null,
  dragTargetPoint: typeof THREE !== 'undefined' ? new THREE.Vector3() : null,

  mode: 'idle',
  draggedBall: null,
  downPos: { x: 0, y: 0 },
  prevPointer: { x: 0, y: 0 },
  hasMoved: false,
  rotVelocity: { x: 0, y: 0 },
  clock: typeof THREE !== 'undefined' ? new THREE.Clock() : null,
  elapsed: 0,
  animFrameId: null,
  motionEnabled: false,
  tiltGravity: { x: 0, y: -0.003, z: 0 },
  lastShakeAt: 0,
};

const RIBBON_PALETTES = {
  crema: {
    fabricHex: 0x6ee7b7,
    bg: '#ecfdf5',
    band: '#a7f3d0',
    border: '#10b981',
    text: '#064e3b',
    shadow: 'rgba(255, 255, 255, 0.95)',
  },
  lavanda: {
    fabricHex: 0xc4b5fd,
    bg: '#f5f3ff',
    band: '#ddd6fe',
    border: '#7c3aed',
    text: '#3b0764',
    shadow: 'rgba(255, 255, 255, 0.95)',
  },
  durazno: {
    fabricHex: 0xfda4af,
    bg: '#fff1f2',
    band: '#fecdd3',
    border: '#f43f5e',
    text: '#881337',
    shadow: 'rgba(255, 255, 255, 0.95)',
  },
};

function createSparkleTexture() {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.4, 'rgba(186, 230, 253, 0.85)');
  g.addColorStop(1, 'rgba(186, 230, 253, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

function createNameRibbonTexture(ownerName, theme, renderer) {
  const c = document.createElement('canvas');
  c.width = 2048;
  c.height = 256;
  const ctx = c.getContext('2d');

  const pal = RIBBON_PALETTES[theme] || RIBBON_PALETTES.crema;

  const bgGrad = ctx.createLinearGradient(0, 0, 0, 256);
  bgGrad.addColorStop(0, pal.band);
  bgGrad.addColorStop(0.5, pal.bg);
  bgGrad.addColorStop(1, pal.band);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 2048, 256);

  ctx.fillStyle = pal.border;
  ctx.fillRect(0, 0, 2048, 20);
  ctx.fillRect(0, 236, 2048, 20);

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 26, 2048, 5);
  ctx.fillRect(0, 225, 2048, 5);

  const rawName = String(ownerName || 'Cápsula').trim();
  const label = `${rawName.toUpperCase()}  •  2027`;

  let fontSize = 86;
  ctx.font = `800 ${fontSize}px Outfit, sans-serif`;
  while (ctx.measureText(label).width > 860 && fontSize > 44) {
    fontSize -= 4;
    ctx.font = `800 ${fontSize}px Outfit, sans-serif`;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  [512, 1536].forEach((x) => {
    ctx.save();
    ctx.shadowColor = pal.shadow;
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeText(label, x, 130);
    ctx.fillStyle = pal.text;
    ctx.fillText(label, x, 130);
    ctx.restore();
  });

  const tex = new THREE.CanvasTexture(c);
  if (typeof THREE.sRGBEncoding !== 'undefined') {
    tex.encoding = THREE.sRGBEncoding;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  if (renderer && renderer.capabilities) {
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  }
  tex.needsUpdate = true;
  return tex;
}

function createRibbonTailGeometry() {
  // Forma de cinta colgante con corte en V en la punta
  const shape = new THREE.Shape();
  shape.moveTo(-0.048, 0);
  shape.lineTo(0.048, 0);
  shape.lineTo(0.058, -0.36);
  shape.lineTo(0, -0.29);
  shape.lineTo(-0.058, -0.36);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.004,
    bevelThickness: 0.004,
  });
  geo.translate(0, 0, -0.007);
  return geo;
}

function init3DCapsule() {
  if (capsule3D.initialized || typeof THREE === 'undefined') return;

  const wrapper = $('capsule3dWrapper');
  const canvas = $('capsule3dCanvas');
  const width = wrapper.clientWidth || 320;
  const height = wrapper.clientHeight || 330;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
  camera.position.set(0, 0.45, 6.6);
  camera.lookAt(0, 0.05, 0);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  if (typeof THREE.sRGBEncoding !== 'undefined') {
    renderer.outputEncoding = THREE.sRGBEncoding;
  }

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.75);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 0.95);
  keyLight.position.set(4, 7, 6);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
  rimLight.position.set(-5, 3, -4);
  scene.add(rimLight);

  const bottomLight = new THREE.PointLight(0xe0f2fe, 0.35, 10);
  bottomLight.position.set(0, -2.2, 2.8);
  scene.add(bottomLight);

  const shadowGeo = new THREE.CircleGeometry(1.45, 48);
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.18 });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = -1.48;
  scene.add(shadowMesh);

  const haloGeo = new THREE.TorusGeometry(1.28, 0.018, 12, 64);
  const haloMat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.38 });
  const haloRing = new THREE.Mesh(haloGeo, haloMat);
  haloRing.rotation.x = Math.PI / 2;
  haloRing.position.y = -1.44;
  scene.add(haloRing);

  const capsuleGroup = new THREE.Group();
  scene.add(capsuleGroup);

  const jarPoints = [
    new THREE.Vector2(0.01, -1.24),
    new THREE.Vector2(1.06, -1.24),
    new THREE.Vector2(1.18, -1.12),
    new THREE.Vector2(1.20, 0.72),
    new THREE.Vector2(1.15, 0.92),
    new THREE.Vector2(1.02, 1.10),
    new THREE.Vector2(1.04, 1.20),
  ];
  const glassGeo = new THREE.LatheGeometry(jarPoints, 56);
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.07,
    roughness: 0.02,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 0.95,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  const glassBody = new THREE.Mesh(glassGeo, glassMat);
  glassBody.renderOrder = 2;
  capsuleGroup.add(glassBody);

  const edgeRingMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.36,
    roughness: 0.1,
    metalness: 0.15,
  });

  const bottomRim = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.02, 16, 64), edgeRingMat);
  bottomRim.rotation.x = Math.PI / 2;
  bottomRim.position.y = -1.16;
  capsuleGroup.add(bottomRim);

  const shoulderRim = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.015, 16, 64), edgeRingMat);
  shoulderRim.rotation.x = Math.PI / 2;
  shoulderRim.position.y = 0.80;
  capsuleGroup.add(shoulderRim);

  const baseGeo = new THREE.CylinderGeometry(1.14, 1.06, 0.12, 48);
  const baseMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.24,
    roughness: 0.06,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const baseMesh = new THREE.Mesh(baseGeo, baseMat);
  baseMesh.position.y = -1.21;
  capsuleGroup.add(baseMesh);

  // Tapa del frasco
  const lidGroup = new THREE.Group();
  capsuleGroup.add(lidGroup);

  const topGeo = new THREE.CylinderGeometry(1.02, 1.08, 0.28, 48);
  const topMat = new THREE.MeshStandardMaterial({
    color: 0xa7f3d0,
    roughness: 0.28,
    metalness: 0.08,
  });
  const topMesh = new THREE.Mesh(topGeo, topMat);
  topMesh.position.y = 1.28;
  lidGroup.add(topMesh);

  const sealMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.22, metalness: 0.58 });
  const sealMesh = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.032, 16, 64), sealMat);
  sealMesh.rotation.x = Math.PI / 2;
  sealMesh.position.y = 1.15;
  lidGroup.add(sealMesh);

  const capButton = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.08, 36), sealMat);
  capButton.position.y = 1.44;
  lidGroup.add(capButton);

  // Listón amarrado alrededor de la tapa (dentro de lidGroup para subir con la tapa)
  const ribbonGroup = new THREE.Group();
  ribbonGroup.position.y = capsule3D.ribbonBaseY;
  lidGroup.add(ribbonGroup);

  const ribbonGeo = new THREE.CylinderGeometry(1.068, 1.102, 0.175, 64, 1, true);
  ribbonGeo.rotateY(-Math.PI / 2);

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.03,
    emissive: 0xffffff,
    emissiveIntensity: 0.12,
    side: THREE.DoubleSide,
  });
  const ribbonBandMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
  ribbonBandMesh.renderOrder = 3;
  ribbonGroup.add(ribbonBandMesh);

  // Material de tela del mismo listón para el nudo, lazadas y colitas
  const ribbonFabricMat = new THREE.MeshStandardMaterial({
    color: 0x6ee7b7,
    roughness: 0.46,
    metalness: 0.05,
  });

  // Bordes con volumen para que la cinta abrace la tapa como tela real
  const bandEdgeTop = new THREE.Mesh(new THREE.TorusGeometry(1.072, 0.012, 10, 64), ribbonFabricMat);
  bandEdgeTop.rotation.x = Math.PI / 2;
  bandEdgeTop.position.y = 0.084;
  const bandEdgeBot = new THREE.Mesh(new THREE.TorusGeometry(1.102, 0.012, 10, 64), ribbonFabricMat);
  bandEdgeBot.rotation.x = Math.PI / 2;
  bandEdgeBot.position.y = -0.084;
  ribbonGroup.add(bandEdgeTop, bandEdgeBot);

  // Nudo amarrado en ángulo frontal-lateral para que se vea el amarre y también el nombre
  const ribbonBowGroup = new THREE.Group();
  ribbonBowGroup.position.set(0.77, 0, 0.77);
  ribbonBowGroup.rotation.y = Math.PI / 4;

  // Anillos cruzados del nudo apretado abrazando el listón
  const knotCoreGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.13, 18);
  const knotCore = new THREE.Mesh(knotCoreGeo, ribbonFabricMat);
  knotCore.rotation.z = Math.PI / 2;
  knotCore.scale.set(1, 0.85, 0.72);

  const knotWrapL = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.026, 12, 24), ribbonFabricMat);
  knotWrapL.rotation.y = 0.35;
  knotWrapL.rotation.x = 0.42;
  knotWrapL.position.set(-0.012, 0.005, 0.006);

  const knotWrapR = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.026, 12, 24), ribbonFabricMat);
  knotWrapR.rotation.y = -0.35;
  knotWrapR.rotation.x = -0.42;
  knotWrapR.position.set(0.012, -0.005, 0.006);

  // Lazadas del moño aplastadas como tela doblada
  const loopGeo = new THREE.TorusGeometry(0.125, 0.036, 14, 28);
  const loopL = new THREE.Mesh(loopGeo, ribbonFabricMat);
  loopL.position.set(-0.145, 0.038, 0.012);
  loopL.rotation.z = 0.44;
  loopL.rotation.y = -0.22;
  loopL.scale.set(1.18, 0.82, 0.45);

  const loopR = new THREE.Mesh(loopGeo, ribbonFabricMat);
  loopR.position.set(0.145, 0.038, 0.012);
  loopR.rotation.z = -0.44;
  loopR.rotation.y = 0.22;
  loopR.scale.set(1.18, 0.82, 0.45);

  // Colitas del listón con corte en V colgando desde el nudo con física propia
  const tailGeo = createRibbonTailGeometry();

  const ribbonTailL = new THREE.Mesh(tailGeo, ribbonFabricMat);
  ribbonTailL.position.set(-0.042, -0.04, 0.028);
  ribbonTailL.rotation.z = -0.26;
  ribbonTailL.rotation.y = -0.14;

  const ribbonTailR = new THREE.Mesh(tailGeo, ribbonFabricMat);
  ribbonTailR.position.set(0.042, -0.04, 0.028);
  ribbonTailR.rotation.z = 0.26;
  ribbonTailR.rotation.y = 0.14;

  ribbonBowGroup.add(knotCore, knotWrapL, knotWrapR, loopL, loopR, ribbonTailL, ribbonTailR);
  ribbonGroup.add(ribbonBowGroup);

  const sparkleCount = 26;
  const sparkleGeo = new THREE.BufferGeometry();
  const positions = new Float32Array(sparkleCount * 3);
  const basePos = [];
  for (let i = 0; i < sparkleCount; i++) {
    const angle = (i / sparkleCount) * Math.PI * 2 + Math.random() * 0.5;
    const rad = 1.45 + Math.random() * 0.65;
    const y = -1.1 + Math.random() * 2.6;
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    basePos.push({ x, y, z, speed: 0.8 + Math.random() * 1.2, phase: Math.random() * Math.PI * 2 });
  }
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const sparkleMat = new THREE.PointsMaterial({
    size: 0.14,
    map: createSparkleTexture(),
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const sparkles = new THREE.Points(sparkleGeo, sparkleMat);
  scene.add(sparkles);

  const getClientPos = (e) => {
    const t = e.touches ? e.touches[0] : (e.changedTouches ? e.changedTouches[0] : e);
    return { x: t.clientX, y: t.clientY };
  };

  const updateNDC = (pos) => {
    const rect = canvas.getBoundingClientRect();
    capsule3D.pointerNDC.x = ((pos.x - rect.left) / rect.width) * 2 - 1;
    capsule3D.pointerNDC.y = -((pos.y - rect.top) / rect.height) * 2 + 1;
  };

  const onDown = (e) => {
    const pos = getClientPos(e);
    capsule3D.downPos = pos;
    capsule3D.prevPointer = pos;
    capsule3D.hasMoved = false;

    updateNDC(pos);
    capsule3D.raycaster.setFromCamera(capsule3D.pointerNDC, camera);

    const ballMeshes = capsule3D.balls.map((b) => b.mesh);
    const hits = capsule3D.raycaster.intersectObjects(ballMeshes, false);

    if (hits.length > 0) {
      const hitMesh = hits[0].object;
      const ballObj = capsule3D.balls.find((b) => b.mesh === hitMesh);
      if (ballObj) {
        capsule3D.mode = 'dragBall';
        capsule3D.draggedBall = ballObj;
        ballObj.pulse = 1.18;

        const worldPos = new THREE.Vector3();
        hitMesh.getWorldPosition(worldPos);
        const camDir = new THREE.Vector3();
        camera.getWorldDirection(camDir);
        capsule3D.dragPlane.setFromNormalAndCoplanarPoint(camDir.negate(), worldPos);
        return;
      }
    }

    capsule3D.mode = 'rotateJar';
  };

  const onMove = (e) => {
    if (capsule3D.mode === 'idle') return;
    const pos = getClientPos(e);
    const dx = pos.x - capsule3D.prevPointer.x;
    const dy = pos.y - capsule3D.prevPointer.y;

    const totalDist = Math.hypot(pos.x - capsule3D.downPos.x, pos.y - capsule3D.downPos.y);
    if (totalDist > 6) capsule3D.hasMoved = true;

    if (capsule3D.mode === 'dragBall' && capsule3D.draggedBall) {
      updateNDC(pos);
      capsule3D.raycaster.setFromCamera(capsule3D.pointerNDC, camera);
      if (capsule3D.raycaster.ray.intersectPlane(capsule3D.dragPlane, capsule3D.dragTargetPoint)) {
        const localTarget = capsuleGroup.worldToLocal(capsule3D.dragTargetPoint.clone());
        const b = capsule3D.draggedBall;

        const R = b.radius;
        const maxR = capsule3D.jarInnerRadius - R;
        const r = Math.hypot(localTarget.x, localTarget.z);
        if (r > maxR) {
          localTarget.x = (localTarget.x / r) * maxR;
          localTarget.z = (localTarget.z / r) * maxR;
        }
        localTarget.y = Math.max(capsule3D.jarFloorY + R, Math.min(capsule3D.jarCeilingY - R, localTarget.y));

        b.vel.set(
          (localTarget.x - b.mesh.position.x) * 0.45,
          (localTarget.y - b.mesh.position.y) * 0.45,
          (localTarget.z - b.mesh.position.z) * 0.45
        );
        b.mesh.position.copy(localTarget);
      }
    } else if (capsule3D.mode === 'rotateJar') {
      capsule3D.rotVelocity.y = dx * 0.009;
      capsule3D.rotVelocity.x = dy * 0.0065;

      capsuleGroup.rotation.y += capsule3D.rotVelocity.y;
      capsuleGroup.rotation.x = Math.max(-0.55, Math.min(0.55, capsuleGroup.rotation.x + capsule3D.rotVelocity.x));

      const rp = capsule3D.ribbonPhysics;
      rp.vRotY -= capsule3D.rotVelocity.y * 0.45;
      rp.vTiltX -= capsule3D.rotVelocity.x * 0.35;
      rp.vBowSwing -= capsule3D.rotVelocity.y * 1.15;
      rp.vTailL -= capsule3D.rotVelocity.y * 1.75;
      rp.vTailR -= capsule3D.rotVelocity.y * 1.55;

      capsule3D.balls.forEach((b) => {
        const p = b.mesh.position;
        b.vel.x += capsule3D.rotVelocity.y * p.z * 0.14;
        b.vel.z -= capsule3D.rotVelocity.y * p.x * 0.14;
        b.vel.y -= capsule3D.rotVelocity.x * p.z * 0.1;
      });
    }

    capsule3D.prevPointer = pos;
  };

  const onUp = () => {
    if (capsule3D.mode === 'dragBall' && capsule3D.draggedBall && !capsule3D.hasMoved) {
      capsule3D.draggedBall.pulse = 1.28;
      openInspectBallModal(capsule3D.draggedBall.meta);
    }
    capsule3D.mode = 'idle';
    capsule3D.draggedBall = null;
  };

  wrapper.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);

  wrapper.addEventListener('touchstart', onDown, { passive: true });
  wrapper.addEventListener('touchmove', onMove, { passive: true });
  window.addEventListener('touchend', onUp);

  window.addEventListener('resize', () => {
    if (!capsule3D.initialized) return;
    const w = wrapper.clientWidth || 320;
    const h = wrapper.clientHeight || 330;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  capsule3D.scene = scene;
  capsule3D.camera = camera;
  capsule3D.renderer = renderer;
  capsule3D.capsuleGroup = capsuleGroup;
  capsule3D.lidGroup = lidGroup;
  capsule3D.ribbonGroup = ribbonGroup;
  capsule3D.ribbonBandMesh = ribbonBandMesh;
  capsule3D.ribbonBowGroup = ribbonBowGroup;
  capsule3D.ribbonFabricMat = ribbonFabricMat;
  capsule3D.ribbonTailL = ribbonTailL;
  capsule3D.ribbonTailR = ribbonTailR;
  capsule3D.sealMesh = sealMesh;
  capsule3D.capButton = capButton;
  capsule3D.topMesh = topMesh;
  capsule3D.shadowMesh = shadowMesh;
  capsule3D.haloRing = haloRing;
  capsule3D.sparkles = sparkles;
  capsule3D.sparklesBasePos = basePos;
  capsule3D.initialized = true;
  autoEnableMotionIfNoPrompt();

  animate3D();
}

function createBallObject(item, serverMsg, data, position, inPhysics = true) {
  const style = parseBallStyle(item.color);
  const R = style.extra === 'l' ? 0.29 : 0.24;
  const sphereGeo = new THREE.SphereGeometry(R, 32, 32);

  const meta = {
    color: style.color,
    finish: style.finish,
    pattern: style.pattern,
    extra: style.extra,
    categoria: (serverMsg && serverMsg.categoria) || item.categoria || 'Recuerdo',
    autor: (serverMsg && serverMsg.autor) || null,
    mensaje: (serverMsg && serverMsg.mensaje) || null,
    foto: (serverMsg && serverMsg.foto) || '',
    desbloqueada: Boolean(data.desbloqueada),
    esDueno: Boolean(data.es_dueno),
    id_mensaje: serverMsg ? serverMsg.id_mensaje : null,
    token_borrado: null,
  };

  const misTokens = getSentMessageTokens(state.capsuleId);
  if (serverMsg) {
    const myLocalMsg = misTokens.find((t) => t.id_mensaje === serverMsg.id_mensaje);
    if (myLocalMsg) meta.token_borrado = myLocalMsg.token_borrado;
  }

  const mat = buildBallMaterial(style);
  const mesh = new THREE.Mesh(sphereGeo, mat);
  mesh.position.copy(position);
  mesh.rotation.y = Math.random() * Math.PI * 2;
  mesh.renderOrder = 1;

  if (style.extra === 'a') {
    const ringGeo = new THREE.TorusGeometry(R + 0.055, 0.016, 12, 36);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.65 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2.3;
    ring.rotation.y = 0.25;
    mesh.add(ring);
  }

  capsule3D.capsuleGroup.add(mesh);

  return {
    mesh,
    radius: R,
    meta,
    pulse: inPhysics ? 0.5 : 0.2,
    inPhysics,
    enteredJar: position.y <= capsule3D.jarCeilingY - R,
    vel: new THREE.Vector3(
      (Math.random() - 0.5) * 0.008,
      inPhysics ? -0.006 : 0,
      (Math.random() - 0.5) * 0.008
    ),
  };
}

function triggerNewBallDropAnimation(item, serverMsg, data) {
  if (!capsule3D.initialized) return;
  const startPos = new THREE.Vector3(0, 2.35, 0);
  const ballObj = createBallObject(item, serverMsg, data, startPos, false);
  capsule3D.balls.push(ballObj);

  capsule3D.dropAnim = {
    active: true,
    phase: 'opening',
    timer: 0,
    ballObj,
    jarDip: 0,
  };
}

function shake3DJar() {
  playGlassClink(0.95);
  if (!capsule3D.initialized) return;
  const dir = Math.random() > 0.5 ? 1 : -1;
  capsule3D.rotVelocity.y += dir * 0.14;

  const rp = capsule3D.ribbonPhysics;
  rp.vy += 0.032;
  rp.vRotY -= dir * 0.18;
  rp.vTiltZ += (Math.random() - 0.5) * 0.08;
  rp.vTiltX += (Math.random() - 0.5) * 0.08;
  rp.vBowSwing -= dir * 0.38;
  rp.vTailL += (Math.random() - 0.5) * 0.55;
  rp.vTailR += (Math.random() - 0.5) * 0.55;

  capsule3D.balls.forEach((b) => {
    if (!b.inPhysics) return;
    b.vel.x += (Math.random() - 0.5) * 0.16;
    b.vel.y += 0.09 + Math.random() * 0.12;
    b.vel.z += (Math.random() - 0.5) * 0.16;
    b.pulse = 1.15;
  });
}



// ============================================================================
// SONIDO SINTÉTICO SUAVE (WEB AUDIO API) & IDIOMA ES / EN
// ============================================================================
let audioCtx = null;
let lastClinkTime = 0;

function getAudioContext() {
  if (!state.soundEnabled) return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playGlassClink(intensity = 0.5) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const nowMs = Date.now();
  if (nowMs - lastClinkTime < 130) return;
  lastClinkTime = nowMs;

  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1150 + Math.random() * 550, t);
  const vol = Math.min(0.055, Math.max(0.012, intensity * 0.045));
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.085);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.09);
}

function playSealChime() {
  const ctx = getAudioContext();
  if (!ctx) return;
  [523.25, 659.25, 783.99].forEach((freq, idx) => {
    const t = ctx.currentTime + idx * 0.07;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.045, t);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.25);
  });
}

function updateSoundButtonUI() {
  const onIcon = $('iconSoundOn');
  const offIcon = $('iconSoundOff');
  if (onIcon && offIcon) {
    onIcon.classList.toggle('hidden', !state.soundEnabled);
    offIcon.classList.toggle('hidden', state.soundEnabled);
  }
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  localStorage.setItem('c2027_sound', state.soundEnabled ? 'on' : 'off');
  updateSoundButtonUI();
  if (state.soundEnabled) {
    playGlassClink(0.8);
    showToast(state.lang === 'en' ? 'Sound enabled' : 'Sonido activado');
  } else {
    showToast(state.lang === 'en' ? 'Sound muted' : 'Sonido silenciado');
  }
}

const I18N_UI = {
  es: {
    myCapsule: 'Mi cápsula',
    shakeJar: 'Agitar frasco',
    sealMemory: 'Sellar un recuerdo',
    createYours: 'Crea el tuyo',
    deleteMyMemory: 'Borrar mi recuerdo',
    shareLink: 'Compartir enlace',
    storyCard: 'Tarjeta Story',
    hint3d: 'Toca o arrastra una pelotita, o gira el frasco',
    days: 'Días',
    hours: 'Horas',
    min: 'Min',
    seg: 'Seg',
    helpTitle: '¿Cómo funciona?',
    help1Title: '1. Sella recuerdos secretos',
    help1Text: 'Elige un agradecimiento, anécdota o reto, personaliza tu esfera 3D y adjunta una foto si quieres.',
    help2Title: '2. Privacidad hasta Año Nuevo',
    help2Text: 'Nadie puede leer los mensajes ni ver las fotos antes del 1 de enero de 2027 a medianoche.',
    help3Title: '3. ¿Abriste tu cápsula en otro navegador?',
    help3Text: 'Si no ves tus botones de dueño, entra a Mi cápsula arriba a la derecha con el ID de tu enlace y tu código secreto.',
  },
  en: {
    myCapsule: 'My capsule',
    shakeJar: 'Shake jar',
    sealMemory: 'Seal a memory',
    createYours: 'Create yours',
    deleteMyMemory: 'Delete my memory',
    shareLink: 'Share link',
    storyCard: 'Story Card',
    hint3d: 'Tap or drag a sphere, or rotate the jar',
    days: 'Days',
    hours: 'Hours',
    min: 'Min',
    seg: 'Sec',
    helpTitle: 'How does it work?',
    help1Title: '1. Seal secret memories',
    help1Text: 'Pick a thank-you note, story, or dare, customize your 3D sphere, and optionally attach a photo.',
    help2Title: '2. Private until New Year',
    help2Text: 'Nobody can read messages or view photos before January 1, 2027 at midnight.',
    help3Title: '3. Opened in a different browser?',
    help3Text: 'If you do not see your owner buttons, tap My capsule at the top right with your link ID and secret code.',
  },
};

function applyLanguage(lang) {
  state.lang = lang === 'en' ? 'en' : 'es';
  localStorage.setItem('c2027_lang', state.lang);
  const t = I18N_UI[state.lang];

  if ($('btnToggleLang')) $('btnToggleLang').textContent = state.lang.toUpperCase();
  if ($('btnOpenOwnerLogin')) $('btnOpenOwnerLogin').textContent = t.myCapsule;
  if ($('btnShakeJar')) $('btnShakeJar').textContent = t.shakeJar;
  if ($('btnLeaveMessage')) $('btnLeaveMessage').textContent = t.sealMemory;
  if ($('linkCreateOwn')) $('linkCreateOwn').textContent = t.createYours;
  if ($('btnVisitorDeleteLast')) $('btnVisitorDeleteLast').textContent = t.deleteMyMemory;
  if ($('btnShareCapsule')) $('btnShareCapsule').textContent = t.shareLink;
  if ($('btnDownloadStoryCard')) $('btnDownloadStoryCard').textContent = t.storyCard;

  const hintEl = document.querySelector('.capsule-3d-hint');
  if (hintEl) hintEl.textContent = t.hint3d;

  const cdLabels = document.querySelectorAll('.cd-lbl');
  if (cdLabels.length === 4) {
    cdLabels[0].textContent = t.days;
    cdLabels[1].textContent = t.hours;
    cdLabels[2].textContent = t.min;
    cdLabels[3].textContent = t.seg;
  }

  if ($('helpModalTitle')) $('helpModalTitle').textContent = t.helpTitle;
  if ($('helpItem1Title')) $('helpItem1Title').textContent = t.help1Title;
  if ($('helpItem1Text')) $('helpItem1Text').textContent = t.help1Text;
  if ($('helpItem2Title')) $('helpItem2Title').textContent = t.help2Title;
  if ($('helpItem2Text')) $('helpItem2Text').textContent = t.help2Text;
  if ($('helpItem3Title')) $('helpItem3Title').textContent = t.help3Title;
  if ($('helpItem3Text')) $('helpItem3Text').textContent = t.help3Text;

  updateMotionButtonUI();
}

// ============================================================================
// SENSORES DEL CELULAR: INCLINACIÓN (GRAVEDAD) Y AGITADO FÍSICO
// ============================================================================
function handleDeviceOrientation(e) {
  if (!capsule3D.motionEnabled) return;
  if (e.gamma === null || e.beta === null) return;

  const gammaRad = (Math.max(-85, Math.min(85, e.gamma)) * Math.PI) / 180;
  const betaRad = (e.beta * Math.PI) / 180;

  // Gravedad en X según inclinación izquierda/derecha, y en Y/Z según inclinación adelante/atrás
  const strength = 0.0048;
  capsule3D.tiltGravity.x = Math.sin(gammaRad) * strength;
  capsule3D.tiltGravity.y = -Math.sin(betaRad) * strength;
  capsule3D.tiltGravity.z = Math.cos(betaRad) * strength * 0.55;

  // El listón de la tapa también siente la inclinación lateral
  const rp = capsule3D.ribbonPhysics;
  rp.vTiltZ += (capsule3D.tiltGravity.x * 1.4 - rp.tiltZ) * 0.05;
  rp.vTailL += capsule3D.tiltGravity.x * 0.8;
  rp.vTailR += capsule3D.tiltGravity.x * 0.8;
}

function handleDeviceMotion(e) {
  if (!capsule3D.motionEnabled || !capsule3D.initialized) return;

  const acc = e.acceleration && e.acceleration.x !== null ? e.acceleration : e.accelerationIncludingGravity;
  if (!acc || acc.x === null) return;

  const isPure = e.acceleration && e.acceleration.x !== null;
  const mag = Math.hypot(acc.x || 0, acc.y || 0, acc.z || 0);
  const threshold = isPure ? 12 : 21;

  const now = Date.now();
  if (mag > threshold && now - capsule3D.lastShakeAt > 420) {
    capsule3D.lastShakeAt = now;
    const power = Math.min(1.8, (mag - threshold) / 12 + 0.75);

    capsule3D.balls.forEach((b) => {
      if (!b.inPhysics) return;
      b.vel.x += ((acc.x || 0) * 0.006 + (Math.random() - 0.5) * 0.12) * power;
      b.vel.y += (0.07 + Math.random() * 0.09) * power;
      b.vel.z += ((acc.z || 0) * 0.005 + (Math.random() - 0.5) * 0.12) * power;
      b.pulse = 1.12;
    });

    const rp = capsule3D.ribbonPhysics;
    rp.vy += 0.024 * power;
    rp.vBowSwing += (Math.random() - 0.5) * 0.35 * power;
    rp.vTailL += (Math.random() - 0.5) * 0.5 * power;
    rp.vTailR += (Math.random() - 0.5) * 0.5 * power;
  }
}

function startMotionListeners() {
  if (capsule3D.motionEnabled) return;
  capsule3D.motionEnabled = true;
  window.addEventListener('deviceorientation', handleDeviceOrientation);
  window.addEventListener('devicemotion', handleDeviceMotion);
  updateMotionButtonUI();
}

function stopMotionListeners() {
  capsule3D.motionEnabled = false;
  capsule3D.tiltGravity = { x: 0, y: -0.003, z: 0 };
  window.removeEventListener('deviceorientation', handleDeviceOrientation);
  window.removeEventListener('devicemotion', handleDeviceMotion);
  updateMotionButtonUI();
}

function updateMotionButtonUI() {
  const btn = $('btnEnableMotion');
  if (!btn) return;
  const prefix = state.lang === 'en' ? 'Tilt' : 'Inclinación';
  btn.textContent = capsule3D.motionEnabled ? `${prefix}: ON` : `${prefix}: OFF`;
  btn.classList.toggle('active', capsule3D.motionEnabled);
}

async function toggleDeviceMotion() {
  if (capsule3D.motionEnabled) {
    stopMotionListeners();
    showToast('Sensor de inclinación desactivado');
    return;
  }

  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      const res = await DeviceOrientationEvent.requestPermission();
      if (res !== 'granted') {
        showToast('Permiso de movimiento denegado en Safari');
        return;
      }
    }
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      await DeviceMotionEvent.requestPermission();
    }
    startMotionListeners();
    showToast('Inclina o agita tu celular para mover las esferas');
  } catch (err) {
    showToast('Tu navegador no permite acceso al sensor de movimiento');
  }
}

function autoEnableMotionIfNoPrompt() {
  const needsPrompt =
    (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') ||
    (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function');

  if (!needsPrompt && typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
    startMotionListeners();
  }
}

function sync3DObjects(data, theme = 'crema', jarStyle = 'ribbon', options = {}) {
  init3DCapsule();
  if (!capsule3D.initialized) return;

  const lidColors = { crema: 0xa7f3d0, lavanda: 0xc4b5fd, durazno: 0xfecdd3 };
  if (capsule3D.topMesh) {
    capsule3D.topMesh.material.color.setHex(lidColors[theme] || 0xa7f3d0);
  }

  if (capsule3D.ribbonFabricMat) {
    const pal = RIBBON_PALETTES[theme] || RIBBON_PALETTES.crema;
    capsule3D.ribbonFabricMat.color.setHex(pal.fabricHex);
  }

  if (capsule3D.ribbonGroup && capsule3D.ribbonBandMesh) {
    const showRibbon = jarStyle === 'ribbon';
    capsule3D.ribbonGroup.visible = showRibbon;
    if (showRibbon) {
      capsule3D.ribbonBandMesh.material.map = createNameRibbonTexture(data.nombre_dueno, theme, capsule3D.renderer);
      capsule3D.ribbonBandMesh.material.needsUpdate = true;
    }
  }
  if (capsule3D.sealMesh && capsule3D.capButton) {
    const showSeal = jarStyle !== 'minimal';
    capsule3D.sealMesh.visible = showSeal;
    capsule3D.capButton.visible = showSeal;
  }

  const esferas = data.esferas || [];
  const mensajesServidor = data.mensajes || [];

  if (options.animateNewBall && capsule3D.balls.length > 0 && esferas.length > 0) {
    const lastIdx = esferas.length - 1;
    triggerNewBallDropAnimation(esferas[lastIdx], mensajesServidor[lastIdx] || null, data);
    return;
  }

  capsule3D.balls.forEach((b) => capsule3D.capsuleGroup.remove(b.mesh));
  capsule3D.balls = [];

  esferas.slice(0, 32).forEach((item, idx) => {
    const angle = idx * 2.39996;
    const dist = Math.min(0.66, 0.18 + (idx % 4) * 0.16);
    const pos = new THREE.Vector3(
      Math.cos(angle) * dist,
      -0.78 + Math.floor(idx / 5) * 0.36,
      Math.sin(angle) * dist
    );
    const ballObj = createBallObject(item, mensajesServidor[idx] || null, data, pos, true);
    capsule3D.balls.push(ballObj);
  });
}

function animate3D() {
  capsule3D.animFrameId = requestAnimationFrame(animate3D);
  if (!capsule3D.capsuleGroup) return;

  const dt = capsule3D.clock ? Math.min(capsule3D.clock.getDelta(), 0.05) : 0.016;
  capsule3D.elapsed += dt;
  const t = capsule3D.elapsed;

  const da = capsule3D.dropAnim;
  if (da.active && capsule3D.lidGroup && da.ballObj) {
    da.timer += dt;
    if (da.phase === 'opening') {
      const p = Math.min(1, da.timer / 0.42);
      const ease = 1 - Math.pow(1 - p, 3);
      capsule3D.lidGroup.position.y = ease * 0.78;
      capsule3D.lidGroup.rotation.z = -ease * 0.38;
      da.ballObj.mesh.position.y = 2.35 - ease * 0.25;
      capsule3D.ribbonPhysics.vTailL += 0.025;
      capsule3D.ribbonPhysics.vTailR -= 0.025;
      if (p >= 1) {
        da.phase = 'dropping';
        da.timer = 0;
        da.ballObj.inPhysics = true;
        da.ballObj.vel.set((Math.random() - 0.5) * 0.015, -0.045, (Math.random() - 0.5) * 0.015);
      }
    } else if (da.phase === 'dropping') {
      if (da.ballObj.mesh.position.y <= 0.72 || da.timer > 0.7) {
        da.phase = 'closing';
        da.timer = 0;
      }
    } else if (da.phase === 'closing') {
      const p = Math.min(1, da.timer / 0.38);
      const ease = 1 - Math.pow(1 - p, 3);
      capsule3D.lidGroup.position.y = (1 - ease) * 0.78;
      capsule3D.lidGroup.rotation.z = -(1 - ease) * 0.38;
      if (p >= 1) {
        capsule3D.lidGroup.position.y = 0;
        capsule3D.lidGroup.rotation.z = 0;
        da.active = false;
        da.phase = 'idle';
        da.jarDip = -0.055;
        capsule3D.ribbonPhysics.vy -= 0.025;
        capsule3D.ribbonPhysics.vTailL -= 0.22;
        capsule3D.ribbonPhysics.vTailR += 0.22;
      }
    }
  }

  da.jarDip *= 0.84;

  const bob = Math.sin(t * 1.6) * 0.035 + da.jarDip;
  capsule3D.capsuleGroup.position.y = bob;
  if (capsule3D.shadowMesh) {
    const s = 1 - bob * 0.8;
    capsule3D.shadowMesh.scale.set(s, s, 1);
  }
  if (capsule3D.haloRing) {
    const hs = 1 + Math.sin(t * 2.2) * 0.03;
    capsule3D.haloRing.scale.set(hs, hs, 1);
  }

  if (capsule3D.sparkles && capsule3D.sparklesBasePos) {
    const posAttr = capsule3D.sparkles.geometry.attributes.position;
    for (let i = 0; i < capsule3D.sparklesBasePos.length; i++) {
      const bp = capsule3D.sparklesBasePos[i];
      posAttr.setY(i, bp.y + Math.sin(t * bp.speed + bp.phase) * 0.12);
    }
    posAttr.needsUpdate = true;
    capsule3D.sparkles.rotation.y = t * 0.08;
  }

  if (capsule3D.mode !== 'rotateJar') {
    capsule3D.capsuleGroup.rotation.y += capsule3D.rotVelocity.y + 0.002;
    capsule3D.capsuleGroup.rotation.x += capsule3D.rotVelocity.x;
    capsule3D.rotVelocity.x *= 0.9;
    capsule3D.rotVelocity.y *= 0.92;
    capsule3D.capsuleGroup.rotation.x *= 0.94;
  }

  // Físicas del listón amarrado en la tapa, nudo, moño y colitas colgantes
  if (capsule3D.ribbonGroup && capsule3D.ribbonGroup.visible) {
    const rp = capsule3D.ribbonPhysics;
    const targetY = capsule3D.ribbonBaseY - Math.cos(t * 1.6) * 0.008;

    rp.vy += (targetY - rp.y) * 0.18;
    rp.vy *= 0.84;
    rp.y = Math.max(1.22, Math.min(1.34, rp.y + rp.vy));

    rp.vRotY += -rp.rotY * 0.12;
    rp.vRotY *= 0.86;
    rp.rotY += rp.vRotY;

    rp.vTiltX += -rp.tiltX * 0.16;
    rp.vTiltX *= 0.84;
    rp.tiltX = Math.max(-0.08, Math.min(0.08, rp.tiltX + rp.vTiltX));

    rp.vTiltZ += -rp.tiltZ * 0.16;
    rp.vTiltZ *= 0.84;
    rp.tiltZ = Math.max(-0.08, Math.min(0.08, rp.tiltZ + rp.vTiltZ));

    capsule3D.ribbonGroup.position.y = rp.y;
    capsule3D.ribbonGroup.rotation.y = rp.rotY;
    capsule3D.ribbonGroup.rotation.x = rp.tiltX;
    capsule3D.ribbonGroup.rotation.z = rp.tiltZ;

    if (capsule3D.ribbonBowGroup) {
      rp.vBowSwing += -rp.bowSwing * 0.12;
      rp.vBowSwing *= 0.88;
      rp.bowSwing += rp.vBowSwing;
      capsule3D.ribbonBowGroup.rotation.z = rp.bowSwing * 0.38;
    }

    if (capsule3D.ribbonTailL && capsule3D.ribbonTailR) {
      const restL = -0.26 + Math.sin(t * 2.1) * 0.035;
      const restR = 0.26 - Math.sin(t * 2.1 + 0.5) * 0.035;

      rp.vTailL += (restL - rp.tailAngleL) * 0.12;
      rp.vTailL *= 0.88;
      rp.tailAngleL += rp.vTailL;

      rp.vTailR += (restR - rp.tailAngleR) * 0.12;
      rp.vTailR *= 0.88;
      rp.tailAngleR += rp.vTailR;

      capsule3D.ribbonTailL.rotation.z = rp.tailAngleL;
      capsule3D.ribbonTailR.rotation.z = rp.tailAngleR;
      capsule3D.ribbonTailL.rotation.x = Math.max(-0.45, Math.min(0.45, -rp.vy * 6 + rp.tiltX * 1.5));
      capsule3D.ribbonTailR.rotation.x = Math.max(-0.45, Math.min(0.45, -rp.vy * 5.2 + rp.tiltX * 1.3));
    }
  }

  const balls = capsule3D.balls;
  const tiltX = capsule3D.capsuleGroup.rotation.x;
  let gx = 0;
  let gy = -0.003 * Math.cos(tiltX);
  let gz = 0.003 * Math.sin(tiltX);

  if (capsule3D.motionEnabled) {
    gx = capsule3D.tiltGravity.x;
    gy = capsule3D.tiltGravity.y;
    gz = capsule3D.tiltGravity.z + 0.002 * Math.sin(tiltX);
  }

  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    const R = b.radius;
    const maxR = capsule3D.jarInnerRadius - R;
    const floorY = capsule3D.jarFloorY + R;
    const ceilingY = capsule3D.jarCeilingY - R;

    if (b.pulse !== undefined) {
      b.pulse += (1 - b.pulse) * 0.16;
      b.mesh.scale.setScalar(b.pulse);
    }

    if (!b.inPhysics || b === capsule3D.draggedBall) continue;

    const p = b.mesh.position;

    b.vel.x += gx;
    b.vel.y += gy;
    b.vel.z += gz;

    p.add(b.vel);
    b.vel.multiplyScalar(0.965);

    b.mesh.rotation.x += b.vel.z * 2.2;
    b.mesh.rotation.z -= b.vel.x * 2.2;

    if (p.y <= ceilingY) {
      b.enteredJar = true;
    }

    if (p.y < floorY) {
      p.y = floorY;
      b.vel.y *= -0.35;
      b.vel.x *= 0.9;
      b.vel.z *= 0.9;
    }

    if (b.enteredJar && p.y > ceilingY) {
      p.y = ceilingY;
      b.vel.y *= -0.4;
    }

    const distXZ = Math.sqrt(p.x * p.x + p.z * p.z);
    if (distXZ > maxR) {
      const nx = p.x / distXZ;
      const nz = p.z / distXZ;
      p.x = nx * maxR;
      p.z = nz * maxR;
      const dot = b.vel.x * nx + b.vel.z * nz;
      if (dot > 0) {
        b.vel.x -= 1.35 * dot * nx;
        b.vel.z -= 1.35 * dot * nz;
      }
    }
  }

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i];
        const b = balls[j];
        if (!a.inPhysics || !b.inPhysics) continue;

        const minDist = a.radius + b.radius;
        const minDistSq = minDist * minDist;

        const dx = b.mesh.position.x - a.mesh.position.x;
        const dy = b.mesh.position.y - a.mesh.position.y;
        const dz = b.mesh.position.z - a.mesh.position.z;
        const dSq = dx * dx + dy * dy + dz * dz;

        if (dSq > 0.00001 && dSq < minDistSq) {
          const d = Math.sqrt(dSq);
          const overlap = minDist - d;
          const nx = dx / d;
          const ny = dy / d;
          const nz = dz / d;

          const aDragged = a === capsule3D.draggedBall;
          const bDragged = b === capsule3D.draggedBall;

          if (aDragged) {
            b.mesh.position.x += nx * overlap;
            b.mesh.position.y += ny * overlap;
            b.mesh.position.z += nz * overlap;
          } else if (bDragged) {
            a.mesh.position.x -= nx * overlap;
            a.mesh.position.y -= ny * overlap;
            a.mesh.position.z -= nz * overlap;
          } else {
            const half = overlap * 0.5;
            a.mesh.position.x -= nx * half;
            a.mesh.position.y -= ny * half;
            a.mesh.position.z -= nz * half;
            b.mesh.position.x += nx * half;
            b.mesh.position.y += ny * half;
            b.mesh.position.z += nz * half;
          }

          const rvx = b.vel.x - a.vel.x;
          const rvy = b.vel.y - a.vel.y;
          const rvz = b.vel.z - a.vel.z;
          const velAlongNormal = rvx * nx + rvy * ny + rvz * nz;

          if (velAlongNormal < 0) {
            if (velAlongNormal < -0.025) playGlassClink(Math.min(1, Math.abs(velAlongNormal) * 12));
            const impulse = -(1 + 0.38) * velAlongNormal * 0.5;
            if (!aDragged) {
              a.vel.x -= impulse * nx;
              a.vel.y -= impulse * ny;
              a.vel.z -= impulse * nz;
            }
            if (!bDragged) {
              b.vel.x += impulse * nx;
              b.vel.y += impulse * ny;
              b.vel.z += impulse * nz;
            }
          }
        }
      }
    }
  }

  capsule3D.renderer.render(capsule3D.scene, capsule3D.camera);
}


// ============================================================================
// VISTA PREVIA 3D EN TIEMPO REAL (PANTALLA DE CREACIÓN)
// ============================================================================
const THEME_DISPLAY_NAMES = {
  crema: 'Salvia',
  lavanda: 'Lavanda',
  durazno: 'Durazno',
};

const JAR_STYLE_DISPLAY_NAMES = {
  ribbon: 'Listón con tu nombre',
  seal: 'Sello dorado',
  minimal: 'Minimalista',
};

const preview3D = {
  initialized: false,
  active: false,
  scene: null,
  camera: null,
  renderer: null,
  group: null,
  topMesh: null,
  sealMesh: null,
  capButton: null,
  ribbonGroup: null,
  ribbonBandMesh: null,
  ribbonFabricMat: null,
  isDragging: false,
  prevX: 0,
  prevY: 0,
  rotVelX: 0,
  rotVelY: 0,
  animId: null,
  clock: typeof THREE !== 'undefined' ? new THREE.Clock() : null,
  elapsed: 0,
};

function initCreatePreview3D() {
  const wrapper = $('createPreviewWrapper');
  const canvas = $('createPreviewCanvas');
  if (!wrapper || !canvas || typeof THREE === 'undefined') return;
  if (preview3D.initialized) {
    updateCreatePreview3D();
    return;
  }

  const width = wrapper.clientWidth || 320;
  const height = wrapper.clientHeight || 225;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
  camera.position.set(0, 0.55, 6.2);
  camera.lookAt(0, 0.12, 0);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  if (typeof THREE.sRGBEncoding !== 'undefined') {
    renderer.outputEncoding = THREE.sRGBEncoding;
  }

  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 0.78));
  const keyLight = new THREE.DirectionalLight(0xffffff, 0.95);
  keyLight.position.set(4, 7, 6);
  scene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
  rimLight.position.set(-5, 3, -4);
  scene.add(rimLight);

  const group = new THREE.Group();
  scene.add(group);

  // Cuerpo de cristal
  const jarPoints = [
    new THREE.Vector2(0.01, -1.24),
    new THREE.Vector2(1.06, -1.24),
    new THREE.Vector2(1.18, -1.12),
    new THREE.Vector2(1.20, 0.72),
    new THREE.Vector2(1.15, 0.92),
    new THREE.Vector2(1.02, 1.10),
    new THREE.Vector2(1.04, 1.20),
  ];
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.08,
    roughness: 0.02,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 0.95,
    side: THREE.FrontSide,
    depthWrite: false,
  });
  const glassBody = new THREE.Mesh(new THREE.LatheGeometry(jarPoints, 48), glassMat);
  glassBody.renderOrder = 2;
  group.add(glassBody);

  const edgeRingMat = new THREE.MeshStandardMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.36,
    roughness: 0.1,
    metalness: 0.15,
  });
  const bottomRim = new THREE.Mesh(new THREE.TorusGeometry(1.14, 0.02, 14, 56), edgeRingMat);
  bottomRim.rotation.x = Math.PI / 2;
  bottomRim.position.y = -1.16;
  group.add(bottomRim);

  // Tapa
  const topMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02, 1.08, 0.28, 48),
    new THREE.MeshStandardMaterial({ color: 0xa7f3d0, roughness: 0.28, metalness: 0.08 })
  );
  topMesh.position.y = 1.28;
  group.add(topMesh);

  const sealMat = new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.22, metalness: 0.58 });
  const sealMesh = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.032, 14, 56), sealMat);
  sealMesh.rotation.x = Math.PI / 2;
  sealMesh.position.y = 1.15;
  group.add(sealMesh);

  const capButton = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.08, 32), sealMat);
  capButton.position.y = 1.44;
  group.add(capButton);

  // Listón con nudo en la tapa
  const ribbonGroup = new THREE.Group();
  ribbonGroup.position.y = 1.28;
  group.add(ribbonGroup);

  const ribbonGeo = new THREE.CylinderGeometry(1.068, 1.102, 0.175, 56, 1, true);
  ribbonGeo.rotateY(-Math.PI / 2);
  const ribbonBandMesh = new THREE.Mesh(
    ribbonGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.58,
      metalness: 0.03,
      emissive: 0xffffff,
      emissiveIntensity: 0.12,
      side: THREE.DoubleSide,
    })
  );
  ribbonBandMesh.renderOrder = 3;
  ribbonGroup.add(ribbonBandMesh);

  const ribbonFabricMat = new THREE.MeshStandardMaterial({
    color: 0x6ee7b7,
    roughness: 0.46,
    metalness: 0.05,
  });

  const bandEdgeTop = new THREE.Mesh(new THREE.TorusGeometry(1.072, 0.012, 10, 56), ribbonFabricMat);
  bandEdgeTop.rotation.x = Math.PI / 2;
  bandEdgeTop.position.y = 0.084;
  const bandEdgeBot = new THREE.Mesh(new THREE.TorusGeometry(1.102, 0.012, 10, 56), ribbonFabricMat);
  bandEdgeBot.rotation.x = Math.PI / 2;
  bandEdgeBot.position.y = -0.084;
  ribbonGroup.add(bandEdgeTop, bandEdgeBot);

  const ribbonBowGroup = new THREE.Group();
  ribbonBowGroup.position.set(0.77, 0, 0.77);
  ribbonBowGroup.rotation.y = Math.PI / 4;

  const knotCore = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.13, 16), ribbonFabricMat);
  knotCore.rotation.z = Math.PI / 2;
  knotCore.scale.set(1, 0.85, 0.72);

  const loopGeo = new THREE.TorusGeometry(0.125, 0.036, 12, 24);
  const loopL = new THREE.Mesh(loopGeo, ribbonFabricMat);
  loopL.position.set(-0.145, 0.038, 0.012);
  loopL.rotation.z = 0.44;
  loopL.scale.set(1.18, 0.82, 0.45);

  const loopR = new THREE.Mesh(loopGeo, ribbonFabricMat);
  loopR.position.set(0.145, 0.038, 0.012);
  loopR.rotation.z = -0.44;
  loopR.scale.set(1.18, 0.82, 0.45);

  const tailGeo = createRibbonTailGeometry();
  const tailL = new THREE.Mesh(tailGeo, ribbonFabricMat);
  tailL.position.set(-0.042, -0.04, 0.028);
  tailL.rotation.z = -0.26;

  const tailR = new THREE.Mesh(tailGeo, ribbonFabricMat);
  tailR.position.set(0.042, -0.04, 0.028);
  tailR.rotation.z = 0.26;

  ribbonBowGroup.add(knotCore, loopL, loopR, tailL, tailR);
  ribbonGroup.add(ribbonBowGroup);

  // Esferas de muestra dentro del frasco
  const sampleStyles = [
    { color: '#fda4af', finish: 'g', pattern: 'd', extra: 'n', pos: [-0.45, -0.88, 0.3] },
    { color: '#86efac', finish: 'p', pattern: 's', extra: 'n', pos: [0.38, -0.86, 0.35] },
    { color: '#93c5fd', finish: 'g', pattern: 'r', extra: 'n', pos: [0.02, -0.90, -0.35] },
    { color: '#fde047', finish: 'm', pattern: 't', extra: 'n', pos: [-0.15, -0.52, 0.1] },
    { color: '#c4b5fd', finish: 'x', pattern: 's', extra: 'a', pos: [0.46, -0.48, -0.1] },
  ];
  sampleStyles.forEach((s) => {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 24), buildBallMaterial(s));
    ball.position.set(s.pos[0], s.pos[1], s.pos[2]);
    ball.renderOrder = 1;
    if (s.extra === 'a') {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.295, 0.016, 10, 32),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.65 })
      );
      ring.rotation.x = Math.PI / 2.3;
      ball.add(ring);
    }
    group.add(ball);
  });

  // Interacción para girar el preview
  const getPos = (e) => {
    const t = e.touches ? e.touches[0] : e;
    return { x: t.clientX, y: t.clientY };
  };
  const onDown = (e) => {
    const p = getPos(e);
    preview3D.isDragging = true;
    preview3D.prevX = p.x;
    preview3D.prevY = p.y;
  };
  const onMove = (e) => {
    if (!preview3D.isDragging) return;
    const p = getPos(e);
    const dx = p.x - preview3D.prevX;
    const dy = p.y - preview3D.prevY;
    preview3D.rotVelY = dx * 0.01;
    preview3D.rotVelX = dy * 0.007;
    group.rotation.y += preview3D.rotVelY;
    group.rotation.x = Math.max(-0.45, Math.min(0.45, group.rotation.x + preview3D.rotVelX));
    preview3D.prevX = p.x;
    preview3D.prevY = p.y;
  };
  const onUp = () => {
    preview3D.isDragging = false;
  };

  wrapper.addEventListener('mousedown', onDown);
  window.addEventListener('mousemove', onMove);
  window.addEventListener('mouseup', onUp);
  wrapper.addEventListener('touchstart', onDown, { passive: true });
  wrapper.addEventListener('touchmove', onMove, { passive: true });
  window.addEventListener('touchend', onUp);

  window.addEventListener('resize', () => {
    if (!preview3D.initialized || !preview3D.active) return;
    const w = wrapper.clientWidth || 320;
    const h = wrapper.clientHeight || 225;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });

  preview3D.scene = scene;
  preview3D.camera = camera;
  preview3D.renderer = renderer;
  preview3D.group = group;
  preview3D.topMesh = topMesh;
  preview3D.sealMesh = sealMesh;
  preview3D.capButton = capButton;
  preview3D.ribbonGroup = ribbonGroup;
  preview3D.ribbonBandMesh = ribbonBandMesh;
  preview3D.ribbonFabricMat = ribbonFabricMat;
  preview3D.initialized = true;

  updateCreatePreview3D();
  animateCreatePreview3D();
}

function updateCreatePreview3D() {
  const theme = state.selectedTheme || 'crema';
  const jarStyle = state.selectedJarStyle || 'ribbon';
  const ownerInput = $('inputOwnerName');
  const rawName = ownerInput ? ownerInput.value.trim() : '';
  const displayName = rawName || 'Tu nombre';

  const metaEl = $('createPreviewMeta');
  if (metaEl) {
    metaEl.textContent = `${THEME_DISPLAY_NAMES[theme] || 'Salvia'} • ${JAR_STYLE_DISPLAY_NAMES[jarStyle] || 'Listón'}`;
  }

  if (!preview3D.initialized) return;

  const lidColors = { crema: 0xa7f3d0, lavanda: 0xc4b5fd, durazno: 0xfecdd3 };
  preview3D.topMesh.material.color.setHex(lidColors[theme] || 0xa7f3d0);

  const pal = RIBBON_PALETTES[theme] || RIBBON_PALETTES.crema;
  preview3D.ribbonFabricMat.color.setHex(pal.fabricHex);

  const showRibbon = jarStyle === 'ribbon';
  preview3D.ribbonGroup.visible = showRibbon;
  if (showRibbon) {
    preview3D.ribbonBandMesh.material.map = createNameRibbonTexture(displayName, theme, preview3D.renderer);
    preview3D.ribbonBandMesh.material.needsUpdate = true;
  }

  const showSeal = jarStyle !== 'minimal';
  preview3D.sealMesh.visible = showSeal;
  preview3D.capButton.visible = showSeal;
}

function animateCreatePreview3D() {
  if (!preview3D.active) {
    preview3D.animId = null;
    return;
  }
  preview3D.animId = requestAnimationFrame(animateCreatePreview3D);
  if (!preview3D.group) return;

  const dt = preview3D.clock ? Math.min(preview3D.clock.getDelta(), 0.05) : 0.016;
  preview3D.elapsed += dt;
  preview3D.group.position.y = Math.sin(preview3D.elapsed * 1.7) * 0.03;

  if (!preview3D.isDragging) {
    preview3D.group.rotation.y += preview3D.rotVelY + 0.0045;
    preview3D.group.rotation.x += preview3D.rotVelX;
    preview3D.rotVelX *= 0.9;
    preview3D.rotVelY *= 0.92;
    preview3D.group.rotation.x *= 0.94;
  }

  preview3D.renderer.render(preview3D.scene, preview3D.camera);
}

function setCreatePreviewActive(active) {
  preview3D.active = active;
  if (active) {
    initCreatePreview3D();
    if (!preview3D.animId && preview3D.initialized) {
      animateCreatePreview3D();
    }
  } else if (preview3D.animId) {
    cancelAnimationFrame(preview3D.animId);
    preview3D.animId = null;
  }
}

// ============================================================================
// MODAL DE INSPECCIÓN AL TOCAR UNA PELOTITA
// ============================================================================
function openInspectBallModal(meta) {
  if (!meta) return;

  $('inspectColorDot').style.background = meta.color;
  $('inspectCategory').textContent = meta.categoria;

  if (meta.autor) {
    $('inspectAuthorName').textContent = `De ${meta.autor}`;
  } else {
    $('inspectAuthorName').textContent = 'Recuerdo sellado';
  }

  const photoEl = $('inspectPhotoImg');
  if (photoEl) {
    if (meta.desbloqueada && meta.foto) {
      photoEl.src = meta.foto;
      photoEl.classList.remove('hidden');
    } else {
      photoEl.src = '';
      photoEl.classList.add('hidden');
    }
  }

  if (meta.desbloqueada && meta.esDueno && meta.mensaje) {
    $('inspectMessageText').textContent = meta.mensaje;
    $('inspectMessageText').classList.remove('locked');
  } else if (meta.esDueno) {
    $('inspectMessageText').textContent = 'Mensaje sellado hasta el 1 de enero de 2027 a medianoche.';
    $('inspectMessageText').classList.add('locked');
  } else if (meta.desbloqueada) {
    $('inspectMessageText').textContent = 'Solo el dueño de la cápsula puede leer este recuerdo.';
    $('inspectMessageText').classList.add('locked');
  } else {
    $('inspectMessageText').textContent = 'Este recuerdo es secreto hasta el 1 de enero de 2027.';
    $('inspectMessageText').classList.add('locked');
  }

  const deleteWrap = $('inspectDeleteWrap');
  if (meta.token_borrado && !meta.desbloqueada) {
    deleteWrap.classList.remove('hidden');
    $('btnInspectDelete').onclick = async () => {
      closeModal('modalInspectBall');
      await handleDeleteMessage(meta.id_mensaje, meta.token_borrado);
    };
  } else {
    deleteWrap.classList.add('hidden');
  }

  openModal('modalInspectBall');
}

// ============================================================================
// INICIALIZACIÓN & GESTIÓN DE CÁPSULAS GUARDADAS EN LOCALSTORAGE
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  if (state.isDemoMode) {
    $('demoModeNotice').classList.remove('hidden');
  }

  initDonationSection();
  bindEvents();
  updateSoundButtonUI();
  applyLanguage(state.lang);
  updateSpherePreview();
  refreshSavedCapsulesUI();
  routeFromUrl();
});

function initDonationSection() {
  $('donateBankName').textContent = DONATION_CONFIG.banco;
  $('donateOwnerName').textContent = `Titular: ${DONATION_CONFIG.titular}`;
  $('donateClabeNumber').textContent = DONATION_CONFIG.clabe;

  if (DONATION_CONFIG.paypalUrl) {
    $('linkPaypal').href = DONATION_CONFIG.paypalUrl;
    $('linkPaypal').classList.remove('hidden');
  }
  if (DONATION_CONFIG.mercadoPagoUrl) {
    $('linkMercadoPago').href = DONATION_CONFIG.mercadoPagoUrl;
    $('linkMercadoPago').classList.remove('hidden');
  }
}

function routeFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const capsuleId = params.get('c');

  if (capsuleId) {
    state.capsuleId = capsuleId.trim();
    showView('viewCapsule');
    loadCapsule(state.capsuleId);
  } else {
    applyTheme('crema');
    showView('viewCreate');
    refreshSavedCapsulesUI();
  }
}

function showView(viewId) {
  document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
  $(viewId).classList.add('active');
  setCreatePreviewActive(viewId === 'viewCreate');
  const donationCard = document.querySelector('.donation-card');
  if (donationCard && viewId === 'viewCreate') {
    donationCard.classList.remove('hidden');
  }
}

function parseCapsuleTheme(rawTema) {
  const parts = String(rawTema || 'crema').split('|');
  const map = {
    midnight: 'crema',
    aurora: 'lavanda',
    rose: 'durazno',
    crema: 'crema',
    lavanda: 'lavanda',
    durazno: 'durazno',
  };
  return {
    theme: map[parts[0]] || 'crema',
    jarStyle: parts[1] || 'ribbon',
  };
}

function applyTheme(rawTema) {
  const parsed = parseCapsuleTheme(rawTema);
  document.body.classList.remove('theme-crema', 'theme-lavanda', 'theme-durazno');
  document.body.classList.add(`theme-${parsed.theme}`);
  return parsed;
}

// ==========================================================================
// EVENTOS DE INTERFAZ
// ==========================================================================
function bindEvents() {
  if ($('inputOwnerName')) {
    $('inputOwnerName').addEventListener('input', () => {
      updateCreatePreview3D();
    });
  }

  $('themeSelector').addEventListener('click', (e) => {
    const btn = e.target.closest('.theme-chip');
    if (!btn) return;
    document.querySelectorAll('.theme-chip').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    state.selectedTheme = btn.dataset.theme;
    applyTheme(state.selectedTheme);
    updateCreatePreview3D();
  });

  if ($('jarStyleSelector')) {
    $('jarStyleSelector').addEventListener('click', (e) => {
      const btn = e.target.closest('.mini-chip');
      if (!btn) return;
      document.querySelectorAll('#jarStyleSelector .mini-chip').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      state.selectedJarStyle = btn.dataset.jar;
      updateCreatePreview3D();
    });
  }

  $('formCreateCapsule').addEventListener('submit', handleCreateCapsule);
  $('btnLeaveMessage').addEventListener('click', () => {
    updateSpherePreview();
    openModal('modalLeaveMsg');
  });

  if ($('btnGoSavedCapsule')) {
    $('btnGoSavedCapsule').addEventListener('click', () => {
      const primary = getPrimarySavedCapsule();
      if (primary) navigateToCapsule(primary.id);
    });
  }

  if ($('btnEnableMotion')) {
    $('btnEnableMotion').addEventListener('click', (e) => {
      e.stopPropagation();
      toggleDeviceMotion();
    });
  }

  if ($('btnShakeJar')) {
    $('btnShakeJar').addEventListener('click', (e) => {
      e.stopPropagation();
      shake3DJar();
    });
  }

  if ($('btnVisitorDeleteLast')) {
    $('btnVisitorDeleteLast').addEventListener('click', async () => {
      const sent = getSentMessageTokens(state.capsuleId);
      if (!sent.length) return;
      const last = sent[sent.length - 1];
      if (!confirm('¿Seguro que quieres borrar tu recuerdo de esta cápsula?')) return;
      await handleDeleteMessage(last.id_mensaje, last.token_borrado);
    });
  }

  $('categorySelector').addEventListener('click', (e) => {
    const btn = e.target.closest('.cat-chip');
    if (!btn) return;
    document.querySelectorAll('.cat-chip').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    state.selectedCategory = btn.dataset.cat;
  });

  $('orbColorSelector').addEventListener('click', (e) => {
    const dot = e.target.closest('.color-dot[data-color]');
    if (!dot) return;
    document.querySelectorAll('.color-dot').forEach((d) => d.classList.remove('active'));
    dot.classList.add('active');
    state.selectedColor = dot.dataset.color;
    updateSpherePreview();
  });

  $('inputCustomColor').addEventListener('input', (e) => {
    document.querySelectorAll('.color-dot').forEach((d) => d.classList.remove('active'));
    e.target.closest('.color-picker-dot').classList.add('active');
    state.selectedColor = e.target.value;
    updateSpherePreview();
  });

  $('finishSelector').addEventListener('click', (e) => {
    const btn = e.target.closest('.mini-chip');
    if (!btn) return;
    document.querySelectorAll('#finishSelector .mini-chip').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    state.selectedFinish = btn.dataset.finish;
    updateSpherePreview();
  });

  $('patternSelector').addEventListener('click', (e) => {
    const btn = e.target.closest('.mini-chip');
    if (!btn) return;
    document.querySelectorAll('#patternSelector .mini-chip').forEach((c) => c.classList.remove('active'));
    btn.classList.add('active');
    state.selectedPattern = btn.dataset.pattern;
    updateSpherePreview();
  });

  if ($('extraSelector')) {
    $('extraSelector').addEventListener('click', (e) => {
      const btn = e.target.closest('.mini-chip');
      if (!btn) return;
      document.querySelectorAll('#extraSelector .mini-chip').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      state.selectedExtra = btn.dataset.extra;
      updateSpherePreview();
    });
  }

  $('inputMsgText').addEventListener('input', (e) => {
    $('charCount').textContent = e.target.value.length;
  });

  if ($('inputMsgPhoto')) {
    $('inputMsgPhoto').addEventListener('change', handlePhotoSelected);
  }
  if ($('btnRemovePhoto')) {
    $('btnRemovePhoto').addEventListener('click', clearSelectedPhoto);
  }
  if ($('btnCopyShareLink')) {
    $('btnCopyShareLink').addEventListener('click', () => {
      const shareUrl = `${window.location.origin}${window.location.pathname}?c=${state.capsuleId}`;
      copyText(shareUrl, 'Enlace copiado al portapapeles');
    });
  }
  if ($('btnNativeShareLink')) {
    $('btnNativeShareLink').addEventListener('click', handleNativeShareLinkOnly);
  }
  if ($('btnShareWhatsAppStatus')) {
    $('btnShareWhatsAppStatus').addEventListener('click', () => handleShareStoryToApp(true));
  }
  if ($('btnShareIgStory')) {
    $('btnShareIgStory').addEventListener('click', () => handleShareStoryToApp(false));
  }
  if ($('btnZoomStoryThumb')) {
    $('btnZoomStoryThumb').addEventListener('click', () => {
      if (state.storyDataUrl) {
        const w = window.open();
        if (w) {
          w.document.write(`<img src="${state.storyDataUrl}" style="max-width:100%;display:block;margin:0 auto;" />`);
        }
      }
    });
  }
  if ($('btnCopyStoryCaption')) {
    $('btnCopyStoryCaption').addEventListener('click', () => {
      const shareUrl = `${window.location.origin}${window.location.pathname}?c=${state.capsuleId}`;
      copyText(
        `Déjame un recuerdo en mi cápsula, la abro el 1 de enero. ${shareUrl}`,
        'Texto y enlace copiados para pegar en tu estado'
      );
    });
  }

  $('formLeaveMessage').addEventListener('submit', handleLeaveMessage);

  $('btnCopySecretCode').addEventListener('click', () => {
    copyText($('createdSecretCode').textContent, 'Código secreto copiado');
  });

  $('btnGoToCreatedCapsule').addEventListener('click', () => {
    closeModal('modalCreatedSuccess');
    navigateToCapsule(state.capsuleId);
  });

  $('btnShareCapsule').addEventListener('click', handleGenerateStoryCard);
  $('btnDownloadStoryCard').addEventListener('click', handleGenerateStoryCard);

  $('btnOpenOwnerLogin').addEventListener('click', () => {
    const primary = getPrimarySavedCapsule();
    if (primary && state.capsuleId !== primary.id) {
      navigateToCapsule(primary.id);
      return;
    }
    refreshSavedCapsulesUI();
    if (state.capsuleId) {
      $('inputLoginCapsuleId').value = state.capsuleId;
    }
    openModal('modalOwnerLogin');
  });

  $('formOwnerLogin').addEventListener('submit', handleOwnerLogin);

  if ($('btnHelp')) {
    $('btnHelp').addEventListener('click', () => {
      playGlassClink(0.4);
      openModal('modalHelp');
    });
  }
  if ($('btnToggleLang')) {
    $('btnToggleLang').addEventListener('click', () => {
      playGlassClink(0.4);
      applyLanguage(state.lang === 'es' ? 'en' : 'es');
    });
  }
  if ($('btnToggleSound')) {
    $('btnToggleSound').addEventListener('click', toggleSound);
  }
  $('btnOpenDonation').addEventListener('click', () => openModal('modalDonation'));
  $('btnCopyClabe').addEventListener('click', () => {
    const cleanClabe = DONATION_CONFIG.clabe.replace(/\s+/g, '');
    copyText(cleanClabe, 'Número de tarjeta copiado al portapapeles');
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal(backdrop.id);
    });
  });
}

function navigateToCapsule(capsuleId) {
  state.capsuleId = capsuleId;
  window.history.pushState({}, '', `?c=${capsuleId}`);
  showView('viewCapsule');
  loadCapsule(capsuleId);
}

// ============================================================================
// LÓGICA DE DATOS (API GOOGLE APPS SCRIPT + FALLBACK LOCAL DEMO)
// ============================================================================
async function apiCall(action, payload = {}) {
  if (state.isDemoMode) {
    return demoBackend(action, payload);
  }

  const isGet = action === 'getCapsule';
  if (isGet) {
    const qs = new URLSearchParams({ action, ...payload }).toString();
    const res = await fetch(`${APPS_SCRIPT_URL}?${qs}`);
    return res.json();
  }

  const res = await fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, ...payload }),
  });
  return res.json();
}

async function handleCreateCapsule(e) {
  e.preventDefault();
  const nombre = $('inputOwnerName').value.trim();
  if (!nombre) return;

  const btn = $('btnCreateSubmit');
  btn.disabled = true;
  btn.textContent = 'Creando tu cápsula...';

  try {
    const data = await apiCall('createCapsule', {
      nombre_dueno: nombre,
      tema: `${state.selectedTheme}|${state.selectedJarStyle}`,
      fecha_desbloqueo: DEFAULT_UNLOCK_ISO,
    });

    if (!data.ok) throw new Error(data.error || 'No se pudo crear la cápsula');

    saveOwnerCodeLocal(data.id_capsula, data.codigo_dueno, nombre);
    state.capsuleId = data.id_capsula;

    $('createdSecretCode').textContent = data.codigo_dueno;
    openModal('modalCreatedSuccess');
  } catch (err) {
    showToast(`Error: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<span>Crear mi cápsula gratis</span><span class="btn-arrow">→</span>';
  }
}

function getCachedCapsuleLocal(capsuleId) {
  try {
    const raw = localStorage.getItem(`c2027_cache_${capsuleId}`);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function saveCachedCapsuleLocal(capsuleId, data) {
  try {
    localStorage.setItem(`c2027_cache_${capsuleId}`, JSON.stringify(data));
  } catch (_) {}
}

async function loadCapsule(capsuleId, options = {}) {
  const ownerCode = getOwnerCodeLocal(capsuleId) || '';
  const cached = !options.skipCache ? getCachedCapsuleLocal(capsuleId) : null;

  if (cached && cached.ok && !options.animateNewBall) {
    state.capsule = cached;
    renderCapsule(cached, options);
  }

  try {
    const data = await apiCall('getCapsule', {
      id_capsula: capsuleId,
      codigo_dueno: ownerCode,
    });

    if (!data.ok) {
      if (!cached) {
        showToast('No encontramos esa cápsula. Verifica el enlace.');
        showView('viewCreate');
      }
      return;
    }

    if (data.es_dueno && ownerCode) {
      saveOwnerCodeLocal(capsuleId, ownerCode, data.nombre_dueno);
    }

    const changed =
      !cached ||
      options.animateNewBall ||
      cached.total_mensajes !== data.total_mensajes ||
      cached.tema !== data.tema ||
      cached.nombre_dueno !== data.nombre_dueno ||
      cached.desbloqueada !== data.desbloqueada ||
      cached.es_dueno !== data.es_dueno;

    saveCachedCapsuleLocal(capsuleId, data);
    state.capsule = data;

    if (changed) {
      renderCapsule(data, options);
    }
  } catch (err) {
    if (!cached) {
      showToast('Error al cargar la cápsula.');
    }
  }
}

async function handleLeaveMessage(e) {
  e.preventDefault();
  const texto = $('inputMsgText').value.trim();
  const autor = $('inputMsgAuthor').value.trim();
  if (!texto || !autor) return;

  const btn = $('btnSendMsgSubmit');
  btn.disabled = true;
  btn.textContent = 'Sellando...';

  const encodedColor = encodeBallStyle();

  try {
    const res = await apiCall('addMessage', {
      id_capsula: state.capsuleId,
      autor,
      categoria: state.selectedCategory,
      color: encodedColor,
      mensaje: texto,
      foto: state.selectedPhotoBase64 || '',
    });

    if (!res.ok) throw new Error(res.error || 'No se pudo guardar');

    saveSentMessageToken(
      state.capsuleId,
      res.id_mensaje,
      res.token_borrado,
      autor,
      state.selectedCategory,
      encodedColor
    );

    $('formLeaveMessage').reset();
    $('charCount').textContent = '0';
    clearSelectedPhoto();
    closeModal('modalLeaveMsg');
    playSealChime();
    showToast('Tu recuerdo quedó sellado en la cápsula.');
    await loadCapsule(state.capsuleId, { animateNewBall: true });
  } catch (err) {
    showToast(`Error: ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Sellar en la cápsula';
  }
}

async function handleDeleteMessage(idMensaje, tokenBorrado) {
  try {
    const res = await apiCall('deleteMessage', {
      id_capsula: state.capsuleId,
      id_mensaje: idMensaje,
      token_borrado: tokenBorrado,
    });

    if (!res.ok) throw new Error(res.error || 'No se pudo borrar');

    removeSentMessageToken(state.capsuleId, idMensaje);
    showToast('Tu recuerdo fue eliminado.');
    await loadCapsule(state.capsuleId);
  } catch (err) {
    showToast(err.message);
  }
}

function handleOwnerLogin(e) {
  e.preventDefault();
  const id = $('inputLoginCapsuleId').value.trim();
  const code = $('inputLoginOwnerCode').value.trim().toUpperCase();
  if (!id || !code) return;

  saveOwnerCodeLocal(id, code);
  closeModal('modalOwnerLogin');
  navigateToCapsule(id);
}

// ============================================================================
// RENDERIZADO DE LA CÁPSULA
// ============================================================================
function renderCapsule(data, options = {}) {
  const { theme, jarStyle } = applyTheme(data.tema);
  const count = Number(data.total_mensajes || 0);

  $('capsuleTitle').textContent = `Cápsula de ${data.nombre_dueno}`;
  $('msgCountNumber').textContent = count;
  if ($('msgCountLabel')) {
    $('msgCountLabel').textContent = count === 1 ? 'recuerdo sellado' : 'recuerdos sellados';
  }

  const isUnlocked = Boolean(data.desbloqueada);
  const isOwner = Boolean(data.es_dueno);
  const sentTokens = getSentMessageTokens(state.capsuleId);

  $('ownerModeBadge').classList.toggle('hidden', !isOwner);
  if ($('ownerShareActions')) $('ownerShareActions').classList.toggle('hidden', !isOwner);
  if ($('linkCreateOwn')) $('linkCreateOwn').classList.toggle('hidden', isOwner);
  if ($('btnVisitorDeleteLast')) {
    $('btnVisitorDeleteLast').classList.toggle('hidden', isUnlocked || sentTokens.length === 0);
  }
  const donationCard = document.querySelector('.donation-card');
  if (donationCard) donationCard.classList.toggle('hidden', !isOwner);

  $('capsuleStatusBadge').textContent = isUnlocked
    ? 'Cápsula abierta'
    : 'Sellada hasta el 1 de enero';

  $('capsuleSubtitle').textContent = isUnlocked
    ? (isOwner
        ? 'Llegó el 2027. Toca cada pelotita para leer el recuerdo.'
        : `La cápsula de ${data.nombre_dueno} ya abrió. Solo el dueño puede leer los recuerdos.`)
    : `Deja un mensaje secreto para ${data.nombre_dueno}. Se abrirá en Año Nuevo.`;

  startCountdown(data.fecha_desbloqueo, isUnlocked);
  sync3DObjects(data, theme, jarStyle, options);
}

function startCountdown(targetIso, alreadyUnlocked) {
  if (state.countdownTimer) clearInterval(state.countdownTimer);

  const update = () => {
    const diff = new Date(targetIso).getTime() - Date.now();
    if (diff <= 0 || alreadyUnlocked) {
      $('cdDays').textContent = '00';
      $('cdHours').textContent = '00';
      $('cdMins').textContent = '00';
      $('cdSecs').textContent = '00';
      clearInterval(state.countdownTimer);
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    const secs = Math.floor((diff / 1000) % 60);

    $('cdDays').textContent = String(days).padStart(2, '0');
    $('cdHours').textContent = String(hours).padStart(2, '0');
    $('cdMins').textContent = String(mins).padStart(2, '0');
    $('cdSecs').textContent = String(secs).padStart(2, '0');
  };

  update();
  state.countdownTimer = setInterval(update, 1000);
}

// ============================================================================
// COMPARTIR & GENERADOR DE TARJETA PARA STORIES (ESTILO PASTEL CLARO)
// ============================================================================
async function handleNativeShareLinkOnly() {
  const shareUrl = `${window.location.origin}${window.location.pathname}?c=${state.capsuleId}`;
  const shareText = 'Déjame un recuerdo en mi cápsula, la abro el 1 de enero.';

  if (navigator.share) {
    try {
      await navigator.share({ title: 'Cápsula 2027', text: shareText, url: shareUrl });
      return;
    } catch (_) {}
  }
  copyText(shareUrl, 'Enlace copiado. Pégalo en WhatsApp o tus Stories');
}

function drawRoundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function buildStoryCardCanvas() {
  const canvas = $('storyCanvas');
  const ctx = canvas.getContext('2d');
  const { theme } = parseCapsuleTheme(state.capsule.tema);

  const bgPalettes = {
    crema: ['#fbfaf7', '#eef4ef', '#f7f1f2'],
    lavanda: ['#faf9ff', '#eef0ff', '#eef6ff'],
    durazno: ['#fffcf8', '#fff0f2', '#fef9eb'],
  };
  const pal = bgPalettes[theme] || bgPalettes.crema;

  const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(0.55, pal[1]);
  grad.addColorStop(1, pal[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1080, 1920);

  const diffDays = Math.max(
    0,
    Math.ceil((new Date(state.capsule.fecha_desbloqueo).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  );
  const daysText = state.capsule.desbloqueada
    ? 'Ya abierta'
    : diffDays === 1
      ? 'Falta 1 día'
      : `Faltan ${diffDays} días`;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#18202c';
  ctx.font = 'italic 46px Fraunces, Georgia, serif';
  ctx.fillText('Cápsula 2027', 96, 175);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(daysText, 984, 173);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#18202c';
  ctx.font = 'italic 104px Fraunces, Georgia, serif';
  ctx.fillText('La cápsula de', 96, 330);

  const ownerName = String(state.capsule.nombre_dueno || 'Cápsula').trim();
  let nameSize = 112;
  ctx.font = `italic ${nameSize}px Fraunces, Georgia, serif`;
  while (ctx.measureText(ownerName).width > 888 && nameSize > 64) {
    nameSize -= 4;
    ctx.font = `italic ${nameSize}px Fraunces, Georgia, serif`;
  }
  ctx.fillText(ownerName, 96, 450);

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(540, 1185, 340, 62, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.06)';
  ctx.stroke();
  ctx.restore();

  if (capsule3D.initialized && capsule3D.renderer && capsule3D.scene && capsule3D.camera) {
    capsule3D.renderer.render(capsule3D.scene, capsule3D.camera);
    const jarCanvas = capsule3D.renderer.domElement;
    const aspect = jarCanvas.width / Math.max(1, jarCanvas.height);
    const drawH = 740;
    const drawW = drawH * aspect;
    ctx.drawImage(jarCanvas, (1080 - drawW) / 2, 490, drawW, drawH);
  }

  const count = Number(state.capsule.total_mensajes || 0);
  const countLine =
    count === 0
      ? 'Todavía no hay recuerdos.'
      : count === 1
        ? '1 recuerdo sellado.'
        : `${count} recuerdos sellados.`;

  ctx.textAlign = 'left';
  ctx.fillStyle = '#18202c';
  ctx.font = '500 58px Fraunces, Georgia, serif';
  ctx.fillText(countLine, 96, 1345);

  ctx.font = 'italic 58px Fraunces, Georgia, serif';
  ctx.fillText('Se abre el 1 de enero.', 96, 1420);

  ctx.fillStyle = '#475569';
  ctx.font = '600 32px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Déjame uno aquí:', 96, 1525);

  const cleanHost = window.location.host || 'capsula2027.netlify.app';
  const cleanPath = window.location.pathname === '/' ? '' : window.location.pathname;
  const shortLink = `${cleanHost}${cleanPath}?c=${state.capsuleId}`;

  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  const linkWidth = Math.min(880, Math.max(460, ctx.measureText(shortLink).width + 92));

  ctx.save();
  drawRoundedRectPath(ctx, 96, 1555, linkWidth, 96, 48);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fill();
  ctx.setLineDash([12, 10]);
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(24, 32, 44, 0.35)';
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#18202c';
  ctx.font = '700 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(shortLink, 142, 1615);

  return { canvas, shortLink };
}

function handleGenerateStoryCard() {
  if (!state.capsule) return;
  const { canvas, shortLink } = buildStoryCardCanvas();

  if ($('shareShortUrlText')) {
    $('shareShortUrlText').textContent = shortLink;
  }

  // Exportar en JPEG (~250 KB) igual que Abeto para que el Share Sheet de iOS/Android sea instantáneo
  const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.9);
  state.storyDataUrl = jpegDataUrl;

  const previewImg = $('storyPreviewImg');
  if (previewImg) {
    previewImg.src = jpegDataUrl;
  }

  // Pre-generar el File en memoria para que navigator.share sea 100% síncrono al tocar el botón
  state.storyJpegFile = null;
  canvas.toBlob(
    (blob) => {
      if (blob) {
        state.storyJpegFile = new File([blob], 'capsula-historia.jpg', { type: 'image/jpeg' });
      }
    },
    'image/jpeg',
    0.9
  );

  openModal('modalStoryCard');
}

async function handleShareStoryToApp(includeCaptionForWhatsApp) {
  if (!state.capsule) return;

  if (!state.storyJpegFile) {
    const canvas = $('storyCanvas');
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
    if (blob) {
      state.storyJpegFile = new File([blob], 'capsula-historia.jpg', { type: 'image/jpeg' });
    }
  }

  const shareUrl = `${window.location.origin}${window.location.pathname}?c=${state.capsuleId}`;
  const captionText = `Déjame un recuerdo en mi cápsula, la abro el 1 de enero. ${shareUrl}`;

  if (state.storyJpegFile && navigator.share && (!navigator.canShare || navigator.canShare({ files: [state.storyJpegFile] }))) {
    try {
      const shareData = includeCaptionForWhatsApp
        ? { files: [state.storyJpegFile], text: captionText }
        : { files: [state.storyJpegFile] };
      await navigator.share(shareData);
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }

  const link = document.createElement('a');
  link.download = 'capsula-historia.jpg';
  link.href = state.storyDataUrl || $('storyCanvas').toDataURL('image/jpeg', 0.9);
  link.click();
  showToast('Imagen lista. Si estás en PC, descárgala o tómale captura');
}

function clearSelectedPhoto() {
  state.selectedPhotoBase64 = '';
  if ($('inputMsgPhoto')) $('inputMsgPhoto').value = '';
  if ($('photoFileName')) $('photoFileName').textContent = 'Sin foto seleccionada';
  if ($('btnRemovePhoto')) $('btnRemovePhoto').classList.add('hidden');
  if ($('photoPreviewWrap')) $('photoPreviewWrap').classList.add('hidden');
  if ($('photoPreviewImg')) $('photoPreviewImg').src = '';
}

function handlePhotoSelected(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (ev) => {
    const img = new Image();
    img.onload = () => {
      const compress = (maxSide, quality) => {
        let w = img.width;
        let h = img.height;
        if (w > maxSide || h > maxSide) {
          if (w >= h) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
        }
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        return c.toDataURL('image/jpeg', quality);
      };

      let dataUrl = compress(640, 0.7);
      if (dataUrl.length > 42000) dataUrl = compress(480, 0.58);
      if (dataUrl.length > 44000) dataUrl = compress(360, 0.5);

      state.selectedPhotoBase64 = dataUrl;
      if ($('photoFileName')) $('photoFileName').textContent = file.name;
      if ($('btnRemovePhoto')) $('btnRemovePhoto').classList.remove('hidden');
      if ($('photoPreviewImg')) $('photoPreviewImg').src = dataUrl;
      if ($('photoPreviewWrap')) $('photoPreviewWrap').classList.remove('hidden');
    };
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

// ============================================================================
// UTILIDADES & ALMACENAMIENTO LOCAL DE DUEÑOS
// ============================================================================
function openModal(id) { $(id).classList.add('open'); }
function closeModal(id) { $(id).classList.remove('open'); }

function showToast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  $('toastContainer').appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

function copyText(text, successMsg) {
  navigator.clipboard.writeText(text).then(() => showToast(successMsg));
}

function saveOwnerCodeLocal(id, code, nombre = '') {
  const map = JSON.parse(localStorage.getItem('c2027_owners') || '{}');
  map[id] = code;
  localStorage.setItem('c2027_owners', JSON.stringify(map));

  const metaList = JSON.parse(localStorage.getItem('c2027_owner_meta') || '[]').filter((item) => item.id !== id);
  metaList.unshift({ id, code, nombre: nombre || `Cápsula ${id}` });
  localStorage.setItem('c2027_owner_meta', JSON.stringify(metaList.slice(0, 6)));
  refreshSavedCapsulesUI();
}

function getOwnerCodeLocal(id) {
  const map = JSON.parse(localStorage.getItem('c2027_owners') || '{}');
  return map[id] || '';
}

function getSavedCapsulesList() {
  const metaList = JSON.parse(localStorage.getItem('c2027_owner_meta') || '[]');
  if (metaList.length > 0) return metaList;

  const map = JSON.parse(localStorage.getItem('c2027_owners') || '{}');
  return Object.keys(map).map((id) => ({ id, code: map[id], nombre: `Cápsula ${id}` }));
}

function getPrimarySavedCapsule() {
  const list = getSavedCapsulesList();
  return list.length > 0 ? list[0] : null;
}

function removeSavedCapsuleLocal(id) {
  const map = JSON.parse(localStorage.getItem('c2027_owners') || '{}');
  delete map[id];
  localStorage.setItem('c2027_owners', JSON.stringify(map));

  const metaList = JSON.parse(localStorage.getItem('c2027_owner_meta') || '[]').filter((item) => item.id !== id);
  localStorage.setItem('c2027_owner_meta', JSON.stringify(metaList));
  refreshSavedCapsulesUI();
}

function refreshSavedCapsulesUI() {
  const list = getSavedCapsulesList();
  const banner = $('savedCapsuleBanner');
  if (banner) {
    if (list.length > 0) {
      $('savedBannerTitle').textContent = list[0].nombre.startsWith('Cápsula')
        ? list[0].nombre
        : `Cápsula de ${list[0].nombre}`;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  const section = $('savedCapsulesSection');
  const container = $('savedCapsulesList');
  if (!section || !container) return;

  if (list.length === 0) {
    section.classList.add('hidden');
    container.innerHTML = '';
    return;
  }

  section.classList.remove('hidden');
  container.innerHTML = '';
  list.forEach((item) => {
    const row = document.createElement('div');
    row.className = 'saved-capsule-item';

    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'saved-capsule-open';
    const title = item.nombre.startsWith('Cápsula') ? item.nombre : `Cápsula de ${item.nombre}`;
    openBtn.innerHTML = `<strong>${title}</strong><span>ID: ${item.id} • Código: ${item.code}</span>`;
    openBtn.addEventListener('click', () => {
      closeModal('modalOwnerLogin');
      navigateToCapsule(item.id);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'btn-remove-saved';
    delBtn.title = 'Quitar de este dispositivo';
    delBtn.textContent = '✕';
    delBtn.addEventListener('click', () => removeSavedCapsuleLocal(item.id));

    row.append(openBtn, delBtn);
    container.appendChild(row);
  });
}

function saveSentMessageToken(capsuleId, idMensaje, token, autor, categoria, color) {
  const key = `c2027_sent_${capsuleId}`;
  const list = JSON.parse(localStorage.getItem(key) || '[]');
  list.push({ id_mensaje: idMensaje, token_borrado: token, autor, categoria, color });
  localStorage.setItem(key, JSON.stringify(list));
}

function getSentMessageTokens(capsuleId) {
  return JSON.parse(localStorage.getItem(`c2027_sent_${capsuleId}`) || '[]');
}

function removeSentMessageToken(capsuleId, idMensaje) {
  const key = `c2027_sent_${capsuleId}`;
  const list = getSentMessageTokens(capsuleId).filter((m) => m.id_mensaje !== idMensaje);
  localStorage.setItem(key, JSON.stringify(list));
}

// ============================================================================
// BACKEND SIMULADO PARA MODO DEMO (localStorage)
// ============================================================================
function demoBackend(action, payload) {
  const db = JSON.parse(localStorage.getItem('c2027_demo_db') || '{"capsules":{},"messages":[]}');
  const save = () => localStorage.setItem('c2027_demo_db', JSON.stringify(db));

  if (action === 'createCapsule') {
    const id = Math.random().toString(36).substring(2, 8);
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    db.capsules[id] = {
      id_capsula: id,
      nombre_dueno: payload.nombre_dueno,
      codigo_dueno: code,
      tema: payload.tema || 'crema|ribbon',
      fecha_desbloqueo: payload.fecha_desbloqueo || DEFAULT_UNLOCK_ISO,
    };
    save();
    return { ok: true, id_capsula: id, codigo_dueno: code };
  }

  if (action === 'getCapsule') {
    const cap = db.capsules[payload.id_capsula];
    if (!cap) return { ok: false, error: 'No encontrada' };
    const msgs = db.messages.filter((m) => m.id_capsula === cap.id_capsula);
    const esDueno = payload.codigo_dueno && payload.codigo_dueno === cap.codigo_dueno;
    const desbloqueada = Date.now() >= new Date(cap.fecha_desbloqueo).getTime();

    return {
      ok: true,
      id_capsula: cap.id_capsula,
      nombre_dueno: cap.nombre_dueno,
      tema: cap.tema,
      fecha_desbloqueo: cap.fecha_desbloqueo,
      desbloqueada,
      es_dueno: Boolean(esDueno),
      total_mensajes: msgs.length,
      esferas: msgs.map((m) => ({ color: m.color, categoria: m.categoria })),
      mensajes:
        esDueno
          ? msgs.map((m) => ({
              id_mensaje: m.id_mensaje,
              autor: m.autor,
              categoria: m.categoria,
              color: m.color,
              mensaje: (desbloqueada && esDueno) ? m.mensaje : null,
              foto: (desbloqueada && esDueno) ? (m.foto || '') : '',
            }))
          : [],
    };
  }

  if (action === 'addMessage') {
    const id_mensaje = `m_${Date.now()}`;
    const token_borrado = Math.random().toString(36).substring(2, 12);
    db.messages.push({
      id_mensaje,
      id_capsula: payload.id_capsula,
      autor: payload.autor,
      categoria: payload.categoria,
      color: payload.color,
      mensaje: payload.mensaje,
      foto: payload.foto || '',
      token_borrado,
      fecha_creacion: new Date().toISOString(),
    });
    save();
    return { ok: true, id_mensaje, token_borrado };
  }

  if (action === 'deleteMessage') {
    db.messages = db.messages.filter(
      (m) => !(m.id_mensaje === payload.id_mensaje && m.token_borrado === payload.token_borrado)
    );
    save();
    return { ok: true };
  }

  return { ok: false, error: 'Acción inválida' };
}
