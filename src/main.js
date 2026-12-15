import * as THREE from 'three';
import { languages } from './languages.js';
import './style.css';

const WORD_COUNT = 22186;
const ATLAS_COLS = 9;
const ATLAS_ROWS = 13;
const CELL_WIDTH = 256;
const CELL_HEIGHT = 96;

const canvas = document.querySelector('#scene');
const loading = document.querySelector('#loading');
const warning = document.querySelector('#webgl-warning');
const phraseElement = document.querySelector('#phrase');
const languageElement = document.querySelector('#language');
const pauseButton = document.querySelector('#pause-button');
const detailButton = document.querySelector('#detail-button');
const zoomInButton = document.querySelector('#zoom-in-button');
const zoomOutButton = document.querySelector('#zoom-out-button');
const resetButton = document.querySelector('#reset-button');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (error) {
  warning.hidden = false;
  loading.classList.add('done');
  console.error('WebGL could not be initialized:', error);
}

if (renderer) initialiseExperience();

function initialiseExperience() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x07060a, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x07060a, 0.018);

  const isNarrowScreen = window.innerWidth < 650;
  const camera = new THREE.PerspectiveCamera(isNarrowScreen ? 58 : 39, window.innerWidth / window.innerHeight, 0.1, 80);
  const defaultCameraZ = isNarrowScreen ? 10.2 : 9.2;
  camera.position.set(0, 0.2, defaultCameraZ);
  camera.lookAt(0, -0.28, 0);

  const rose = new THREE.Group();
  rose.position.y = 0.45;
  scene.add(rose);

  scene.add(new THREE.AmbientLight(0xffffff, 1.08));
  const keyLight = new THREE.PointLight(0xff92c5, 2.8, 16);
  keyLight.position.set(-3.4, 4.2, 5.5);
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0xff4f9f, 2.0, 13);
  rimLight.position.set(3.8, 1.2, -3.5);
  scene.add(rimLight);
  const leafLight = new THREE.PointLight(0x4ad69a, 1.1, 8);
  leafLight.position.set(-2.4, -2.1, 2.4);
  scene.add(leafLight);

  const cardData = [];
  const tempMatrix = new THREE.Matrix4();
  const tempQuaternion = new THREE.Quaternion();
  const tempScale = new THREE.Vector3();
  const tempColor = new THREE.Color();

  const rand = (min, max) => min + Math.random() * (max - min);

  function rotatePetalPoint(localX, localY, localZ, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return new THREE.Vector3(localX * c - localZ * s, localY, localX * s + localZ * c);
  }

  // Parametric rose petal: a cupped surface with a curled, ruffled edge.
  function petalPoint(layer, angle, u, v) {
    const t = THREE.MathUtils.clamp(u, 0.002, 0.998);
    const across = THREE.MathUtils.clamp(v, -1, 1);
    const edge = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.72);
    const ripple = 1 + 0.075 * Math.sin(t * 29 + layer.phase) + 0.035 * Math.sin(t * 53 + layer.phase * 1.7);
    const halfWidth = layer.width * edge * ripple;
    const radial = layer.root + t * layer.length;
    const side = across * halfWidth;
    const curl = layer.curl * Math.pow(Math.abs(across), 2.1) * edge;
    const folded = 0.045 * Math.sin(t * 19 + layer.phase) * (0.35 + Math.abs(across));
    const y = layer.baseY + layer.lift * Math.sin(Math.PI * t) - layer.drop * t * t + curl + folded;
    return rotatePetalPoint(radial, y, side, angle);
  }

  function makePetalGeometry(layer, angle) {
    const rows = 32;
    const columns = 18;
    const positions = [];
    const indices = [];
    for (let row = 0; row <= rows; row++) {
      const u = row / rows;
      for (let col = 0; col <= columns; col++) {
        const v = -1 + (2 * col) / columns;
        const p = petalPoint(layer, angle, u, v);
        positions.push(p.x, p.y, p.z);
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const a = row * (columns + 1) + col;
        const b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }

  function surfaceFrame(pointFunction, u, v, epsilon = 0.003) {
    const center = pointFunction(u, v);
    const beforeU = pointFunction(Math.max(0.002, u - epsilon), v);
    const afterU = pointFunction(Math.min(0.998, u + epsilon), v);
    const beforeV = pointFunction(u, Math.max(-0.98, v - epsilon));
    const afterV = pointFunction(u, Math.min(0.98, v + epsilon));
    const xAxis = afterU.sub(beforeU).normalize();
    const vTangent = afterV.sub(beforeV).normalize();
    const zAxis = vTangent.clone().cross(xAxis).normalize();
    const yAxis = zAxis.clone().cross(xAxis).normalize();
    const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
    return {
      position: center.addScaledVector(zAxis, 0.018),
      quaternion: new THREE.Quaternion().setFromRotationMatrix(basis),
    };
  }

  function addWordCard(position, quaternion, width, height, color, languageIndex, depth = 1) {
    cardData.push({
      position: position.clone(),
      quaternion: quaternion.clone(),
      scale: new THREE.Vector3(width, height, depth),
      color: color.clone(),
      languageIndex,
    });
  }

  const petalLayers = [
    { petals: 8, cardsPerPetal: 1200, length: 2.28, width: 0.76, root: 0.05, baseY: 0.12, lift: 0.44, drop: 0.56, curl: 0.32, phase: 0.3, tone: '#e95c9b', opacity: 0.17, ring: 'outer' },
    { petals: 8, cardsPerPetal: 900, length: 1.82, width: 0.66, root: 0.03, baseY: 0.34, lift: 0.56, drop: 0.22, curl: 0.30, phase: 1.7, tone: '#f27caf', opacity: 0.19, ring: 'middle' },
    { petals: 6, cardsPerPetal: 800, length: 1.31, width: 0.54, root: 0.015, baseY: 0.46, lift: 0.67, drop: -0.04, curl: 0.27, phase: 2.9, tone: '#ff9bc8', opacity: 0.22, ring: 'inner' },
  ];

  // Physical petal meshes sit behind the typographic surface to create depth and volume.
  for (let layerIndex = 0; layerIndex < petalLayers.length; layerIndex++) {
    const layer = petalLayers[layerIndex];
    for (let petalIndex = 0; petalIndex < layer.petals; petalIndex++) {
      const angle = (petalIndex / layer.petals) * Math.PI * 2 + layerIndex * 0.31 + rand(-0.09, 0.09);
      const petalGeometry = makePetalGeometry(layer, angle);
      const petalMaterial = new THREE.MeshPhysicalMaterial({
        color: layer.tone,
        roughness: 0.62,
        metalness: 0.0,
        emissive: new THREE.Color(layer.tone),
        emissiveIntensity: 0.22,
        clearcoat: 0.35,
        clearcoatRoughness: 0.7,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: Math.min(layer.opacity, 0.085),
        depthWrite: false,
      });
      const petal = new THREE.Mesh(petalGeometry, petalMaterial);
      petal.renderOrder = 1 + layerIndex;
      rose.add(petal);

      const pointOnPetal = (u, v) => petalPoint(layer, angle, u, v);
      for (let index = 0; index < layer.cardsPerPetal; index++) {
        const u = rand(0.035, 0.965);
        const v = rand(-0.97, 0.97);
        const frame = surfaceFrame(pointOnPetal, u, v);
        const shade = rand(0.72, 1.12);
        const pink = new THREE.Color(layer.tone).multiplyScalar(shade);
        const languageIndex = Math.floor(Math.random() * languages.length);
        addWordCard(frame.position, frame.quaternion, rand(0.34, 0.49), rand(0.095, 0.135), pink, languageIndex);
      }
    }
  }

  // Curved green stem with a subtle bevelled, organic surface.
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.02, 0.03, 0),
    new THREE.Vector3(0.07, -0.78, 0.015),
    new THREE.Vector3(-0.10, -1.65, 0.02),
    new THREE.Vector3(-0.02, -2.55, 0.015),
    new THREE.Vector3(0.08, -3.16, 0),
  ]);
  const stem = new THREE.Mesh(
    new THREE.TubeGeometry(stemCurve, 96, 0.058, 12, false),
    new THREE.MeshStandardMaterial({ color: '#146b4a', roughness: 0.67, metalness: 0.02 })
  );
  rose.add(stem);

  // Leaf ribbons are also curved surfaces, with text cards following their contours.
  function leafPoint(side, u, v) {
    const t = THREE.MathUtils.clamp(u, 0.002, 0.998);
    const across = THREE.MathUtils.clamp(v, -1, 1);
    const halfWidth = 0.49 * Math.pow(Math.sin(Math.PI * t), 0.88);
    const x = side * (0.02 + 1.22 * t);
    const y = -1.51 - 0.36 * t + 0.19 * Math.sin(Math.PI * t) + across * halfWidth * 0.18;
    const z = 0.10 + across * halfWidth * 0.76 + 0.05 * Math.sin(Math.PI * t);
    return new THREE.Vector3(x, y, z);
  }

  const leafMaterial = new THREE.MeshStandardMaterial({
    color: '#176a49', roughness: 0.58, metalness: 0.015, side: THREE.DoubleSide,
    transparent: true, opacity: 0.78, depthWrite: false,
  });
  for (const side of [-1, 1]) {
    const rows = 26;
    const columns = 14;
    const positions = [];
    const indices = [];
    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col <= columns; col++) {
        const p = leafPoint(side, row / rows, -1 + (2 * col) / columns);
        positions.push(p.x, p.y, p.z);
      }
    }
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < columns; col++) {
        const a = row * (columns + 1) + col;
        const b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    rose.add(new THREE.Mesh(geometry, leafMaterial));

    const pointOnLeaf = (u, v) => leafPoint(side, u, v);
    for (let index = 0; index < 118; index++) {
      const u = rand(0.06, 0.94);
      const v = rand(-0.92, 0.92);
      const frame = surfaceFrame(pointOnLeaf, u, v);
      const green = new THREE.Color('#9af0b6').multiplyScalar(rand(0.55, 0.95));
      addWordCard(frame.position, frame.quaternion, rand(0.26, 0.36), rand(0.07, 0.095), green, Math.floor(Math.random() * languages.length));
    }
  }

  // A few fine green text strands run along the stem, facing the viewer.
  for (let index = 0; index < 350; index++) {
    const t = rand(0.06, 0.98);
    const point = stemCurve.getPoint(t);
    const position = new THREE.Vector3(point.x + rand(-0.035, 0.035), point.y, point.z + 0.064);
    const quaternion = new THREE.Quaternion();
    const green = new THREE.Color('#8ce5a7').multiplyScalar(rand(0.5, 0.86));
    addWordCard(position, quaternion, rand(0.20, 0.29), rand(0.055, 0.075), green, Math.floor(Math.random() * languages.length));
  }

  // Atlas: every card uses its own language cell while sharing one GPU texture.
  function makeLanguageAtlas() {
    const atlasCanvas = document.createElement('canvas');
    atlasCanvas.width = ATLAS_COLS * CELL_WIDTH;
    atlasCanvas.height = ATLAS_ROWS * CELL_HEIGHT;
    const context = atlasCanvas.getContext('2d', { alpha: true });
    context.clearRect(0, 0, atlasCanvas.width, atlasCanvas.height);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = '#fffafd';
    for (let index = 0; index < languages.length; index++) {
      const [language, phrase] = languages[index];
      const column = index % ATLAS_COLS;
      const row = Math.floor(index / ATLAS_COLS);
      const x = column * CELL_WIDTH;
      const y = row * CELL_HEIGHT;
      context.save();
      context.beginPath();
      context.rect(x + 4, y + 3, CELL_WIDTH - 8, CELL_HEIGHT - 6);
      context.clip();
      context.shadowColor = '#ff8ac4';
      context.shadowBlur = 18;
      context.font = 'italic 43px Georgia, serif';
      const direction = /Arabic|Hebrew|Persian|Urdu|Kurdish|Pashto|Uyghur/.test(language) ? 'rtl' : 'ltr';
      context.direction = direction;
      context.fillText(phrase, x + CELL_WIDTH / 2, y + CELL_HEIGHT / 2, CELL_WIDTH - 22);
      context.restore();
    }
    const texture = new THREE.CanvasTexture(atlasCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.generateMipmaps = true;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
    return texture;
  }

  const atlas = makeLanguageAtlas();
  const languageIndices = new Float32Array(cardData.length);
  const wordGeometry = new THREE.PlaneGeometry(1, 1);
  for (let index = 0; index < cardData.length; index++) languageIndices[index] = cardData[index].languageIndex;
  wordGeometry.setAttribute('aAtlasIndex', new THREE.InstancedBufferAttribute(languageIndices, 1));

  const wordMaterial = new THREE.MeshBasicMaterial({
    map: atlas,
    color: 0xffffff,
    vertexColors: true,
    transparent: true,
    alphaTest: 0.07,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  wordMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uAtlasGrid = { value: new THREE.Vector2(ATLAS_COLS, ATLAS_ROWS) };
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nattribute float aAtlasIndex;\nuniform vec2 uAtlasGrid;'
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <uv_vertex>',
      `#include <uv_vertex>
       float atlasColumn = mod(aAtlasIndex, uAtlasGrid.x);
       float atlasRow = floor(aAtlasIndex / uAtlasGrid.x);
       vec2 innerUv = uv * 0.90 + vec2(0.05);
       vMapUv = vec2(
         (atlasColumn + innerUv.x) / uAtlasGrid.x,
         (uAtlasGrid.y - 1.0 - atlasRow + innerUv.y) / uAtlasGrid.y
       );`
    );
  };
  wordMaterial.customProgramCacheKey = () => 'language-of-love-atlas-v2';

  const wordMesh = new THREE.InstancedMesh(wordGeometry, wordMaterial, cardData.length);
  wordMesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  for (let index = 0; index < cardData.length; index++) {
    const card = cardData[index];
    tempScale.copy(card.scale);
    tempMatrix.compose(card.position, card.quaternion, tempScale);
    wordMesh.setMatrixAt(index, tempMatrix);
    wordMesh.setColorAt(index, card.color);
  }
  wordMesh.instanceMatrix.needsUpdate = true;
  if (wordMesh.instanceColor) wordMesh.instanceColor.needsUpdate = true;
  wordMesh.frustumCulled = false;
  wordMesh.renderOrder = 8;
  wordMesh.userData.languageIndices = languageIndices;
  rose.add(wordMesh);

  // A subtle centre bud gives the inner petals a recognisable rose core.
  const bud = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 20, 16),
    new THREE.MeshPhysicalMaterial({ color: '#d94c8c', roughness: 0.42, clearcoat: 0.9, metalness: 0.02 })
  );
  bud.position.set(0, 0.72, 0.01);
  rose.add(bud);

  // Fine floating pollen-like points add depth without competing with the words.
  const dustPositions = new Float32Array(1150 * 3);
  const dustColors = new Float32Array(1150 * 3);
  for (let index = 0; index < 1150; index++) {
    const radius = rand(2.7, 6.8);
    const angle = Math.random() * Math.PI * 2;
    dustPositions[index * 3] = Math.cos(angle) * radius;
    dustPositions[index * 3 + 1] = rand(-3.6, 3.2);
    dustPositions[index * 3 + 2] = Math.sin(angle) * radius * 0.65;
    const color = new THREE.Color(Math.random() > 0.55 ? '#c86d9f' : '#7f667e');
    dustColors[index * 3] = color.r;
    dustColors[index * 3 + 1] = color.g;
    dustColors[index * 3 + 2] = color.b;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeometry.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
  const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({ size: 0.018, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false }));
  scene.add(dust);

  // HUD language ticker.
  let languageIndex = 0;
  let hoverActive = false;
  function showLanguage(index) {
    const safeIndex = Math.floor(index + languages.length) % languages.length;
    const entry = languages[safeIndex];
    phraseElement.textContent = entry[1];
    languageElement.textContent = entry[0].toUpperCase();
  }
  showLanguage(0);
  const languageTimer = window.setInterval(() => {
    if (!hoverActive) {
      languageIndex = (languageIndex + 1) % languages.length;
      showLanguage(languageIndex);
    }
  }, 1850);

  // Drag controls, smooth camera zoom, and optional close-up mode.
  let dragging = false;
  let pointerX = 0;
  let pointerY = 0;
  let lastX = 0;
  let lastY = 0;
  let targetRotationY = 0;
  let targetRotationX = 0;
  let targetCameraZ = defaultCameraZ;
  let autoRotate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let focusMode = false;
  let lastRaycast = 0;
  const raycaster = new THREE.Raycaster();
  raycaster.params.Mesh.threshold = 0.08;
  const pointer = new THREE.Vector2();

  const activePointers = new Map();
  let pinchStartDistance = 0;
  let pinchStartZoom = defaultCameraZ;
  const pointerDistance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  canvas.addEventListener('pointerdown', (event) => {
    activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size === 1) {
      dragging = true;
      lastX = event.clientX;
      lastY = event.clientY;
    } else if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      pinchStartDistance = pointerDistance(pts[0], pts[1]);
      pinchStartZoom = targetCameraZ;
      dragging = false;
    }
    canvas.setPointerCapture(event.pointerId);
  });
  const clearPointer = (event) => {
    activePointers.delete(event.pointerId);
    dragging = activePointers.size === 1;
    if (activePointers.size < 2) pinchStartDistance = 0;
  };
  canvas.addEventListener('pointerup', clearPointer);
  canvas.addEventListener('pointercancel', clearPointer);
  canvas.addEventListener('pointermove', (event) => {
    if (activePointers.has(event.pointerId)) activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      const distance = pointerDistance(pts[0], pts[1]);
      if (pinchStartDistance > 0) {
        targetCameraZ = THREE.MathUtils.clamp(pinchStartZoom * pinchStartDistance / distance, 0.72, 28);
        focusMode = targetCameraZ < defaultCameraZ - 0.5;
        detailButton.textContent = focusMode ? 'WIDE VIEW' : 'FOCUS WORDS';
      }
      return;
    }
    pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
    pointerY = (event.clientY / window.innerHeight - 0.5) * 2;
    if (dragging) {
      targetRotationY += (event.clientX - lastX) * 0.006;
      targetRotationX += (event.clientY - lastY) * 0.003;
      lastX = event.clientX;
      lastY = event.clientY;
      return;
    }
    const now = performance.now();
    if (now - lastRaycast < 90) return;
    lastRaycast = now;
    pointer.set((event.clientX / window.innerWidth) * 2 - 1, -(event.clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const intersections = raycaster.intersectObject(wordMesh, false);
    if (intersections.length && Number.isInteger(intersections[0].instanceId)) {
      const instanceId = intersections[0].instanceId;
      showLanguage(languageIndices[instanceId]);
      hoverActive = true;
    } else {
      hoverActive = false;
    }
  });
  canvas.addEventListener('pointerleave', () => { hoverActive = false; });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    targetCameraZ = THREE.MathUtils.clamp(targetCameraZ * Math.exp(event.deltaY * 0.0012), 0.72, 28);
    focusMode = targetCameraZ < defaultCameraZ - 0.5;
    detailButton.textContent = focusMode ? 'WIDE VIEW' : 'FOCUS WORDS';
  }, { passive: false });

  zoomInButton.addEventListener('click', () => {
    targetCameraZ = Math.max(0.72, targetCameraZ * 0.72);
    focusMode = targetCameraZ < defaultCameraZ - 0.5;
    detailButton.textContent = focusMode ? 'WIDE VIEW' : 'FOCUS WORDS';
  });
  zoomOutButton.addEventListener('click', () => {
    targetCameraZ = Math.min(28, targetCameraZ / 0.72);
    focusMode = targetCameraZ < defaultCameraZ - 0.5;
    detailButton.textContent = focusMode ? 'WIDE VIEW' : 'FOCUS WORDS';
  });

  detailButton.addEventListener('click', () => {
    focusMode = !focusMode;
    targetCameraZ = focusMode ? 3.0 : defaultCameraZ;
    detailButton.textContent = focusMode ? 'WIDE VIEW' : 'FOCUS WORDS';
  });
  pauseButton.addEventListener('click', () => {
    autoRotate = !autoRotate;
    pauseButton.textContent = autoRotate ? 'PAUSE ROTATION' : 'RESUME ROTATION';
  });
  resetButton.addEventListener('click', () => {
    targetRotationX = 0;
    targetRotationY = 0;
    targetCameraZ = defaultCameraZ;
    focusMode = false;
    detailButton.textContent = 'FOCUS WORDS';
    autoRotate = true;
    pauseButton.textContent = 'PAUSE ROTATION';
  });

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();
    if (autoRotate && !dragging) targetRotationY += 0.00075;
    rose.rotation.y += (targetRotationY - rose.rotation.y) * 0.045;
    rose.rotation.x += (targetRotationX + pointerY * 0.055 - rose.rotation.x) * 0.025;
    rose.position.y = 0.45 + Math.sin(elapsed * 0.62) * 0.045;
    rose.rotation.z = Math.sin(elapsed * 0.32) * 0.012;
    dust.rotation.y = elapsed * 0.012;
    camera.position.x += (pointerX * 0.12 - camera.position.x) * 0.018;
    camera.position.z += (targetCameraZ - camera.position.z) * 0.045;
    camera.lookAt(0, -0.28, 0);
    renderer.render(scene, camera);
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(width, height);
  }
  window.addEventListener('resize', resize);

  // Keep the initial animation smooth even on a slower mobile device.
  requestAnimationFrame(() => loading.classList.add('done'));
  animate();

  // Useful for browser debugging, but no runtime API or server is required.
  window.languageOfLove = Object.freeze({
    wordCount: cardData.length,
    languageCount: languages.length,
    version: '2.1.0',
  });

  if (cardData.length !== WORD_COUNT) {
    console.warn(`Expected ${WORD_COUNT} word cards; created ${cardData.length}.`);
  }
  window.addEventListener('beforeunload', () => window.clearInterval(languageTimer), { once: true });
}
