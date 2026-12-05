import * as THREE from './three.mjs';
import { GLTFLoader, RoomEnvironment } from './three.mjs';

const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const damp = (current, target, lambda, dt) =>
  current + (target - current) * (1 - Math.exp(-lambda * dt));

const CHARACTER_SPECS = [
  { name: 'character-star',    phase: 0.0, desktopX: -3.62, desktopY: -0.06, desktopZ: -0.14, mobileX: -1.72, mobileY:  0.86, mobileZ: -0.05, baseScale: 0.94, tiltZ: 0.04 },
  { name: 'character-moon',    phase: 1.3, desktopX: -1.88, desktopY:  0.00, desktopZ:  0.06, mobileX: -0.04, mobileY:  0.94, mobileZ:  0.10, baseScale: 0.96, tiltZ: 0.00 },
  { name: 'character-crystal', phase: 2.6, desktopX:  0.00, desktopY: -0.06, desktopZ:  0.22, mobileX:  1.70, mobileY:  0.86, mobileZ: -0.05, baseScale: 0.95, tiltZ: 0.00 },
  { name: 'character-heart',   phase: 3.9, desktopX:  1.80, desktopY: -0.04, desktopZ:  0.06, mobileX: -0.94, mobileY: -0.92, mobileZ:  0.08, baseScale: 0.96, tiltZ: -0.03 },
  { name: 'character-flame',   phase: 5.1, desktopX:  3.58, desktopY:  0.02, desktopZ: -0.12, mobileX:  0.94, mobileY: -0.88, mobileZ: -0.05, baseScale: 0.95, tiltZ: -0.04 },
];

export async function mount(element, { src, reducedMotion = false } = {}) {
  const prefersReduced = () =>
    Boolean(reducedMotion && matchMedia('(prefers-reduced-motion: reduce)').matches) ||
    matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch {
    element.setAttribute('data-scene-state', 'unavailable');
    return { progress() {}, destroy() {} };
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const canvas = renderer.domElement;
  canvas.className = 'hero-3d-canvas';
  canvas.setAttribute('aria-label', 'Five interactive 3D studio characters');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;';
  element.replaceChildren(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

  // Environment IBL for crisp metallic and glass specular highlights
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTarget = pmrem.fromScene(roomEnv, 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.72;
  roomEnv.dispose();

  // Studio Three-Point + Cursor Interactive Lighting
  const hemiLight = new THREE.HemisphereLight('#dce8ff', '#1e1b29', 0.7);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight('#fff8ef', 1.85);
  keyLight.position.set(3.5, 5.5, 7.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#7ea8ff', 0.95);
  rimLight.position.set(-5.0, 3.0, -4.5);
  scene.add(rimLight);

  const underFill = new THREE.DirectionalLight('#ffb8d9', 0.45);
  underFill.position.set(2.0, -4.0, 4.0);
  scene.add(underFill);

  const cursorLight = new THREE.PointLight('#ffffff', 2.4, 10.5, 1.5);
  cursorLight.position.set(0, 0.4, 3.2);
  scene.add(cursorLight);

  // Root troupe container for scroll choreography
  const troupe = new THREE.Group();
  scene.add(troupe);

  // Load GLB models
  const loader = new GLTFLoader();
  let gltf;
  try {
    gltf = await loader.loadAsync(src || '/media/characters.glb');
  } catch (err) {
    renderer.dispose();
    envTarget.dispose();
    pmrem.dispose();
    element.setAttribute('data-scene-state', 'unavailable');
    return { progress() {}, destroy() {} };
  }

  const loadedRoot = gltf.scene;
  const characters = [];
  let moonCharm = null;
  let crystalNeonMat = null;
  let flameBodyMat = null;

  for (const spec of CHARACTER_SPECS) {
    const obj = loadedRoot.getObjectByName(spec.name);
    if (!obj) continue;

    // Wrap each character in an interactive pivot group
    const pivot = new THREE.Group();
    pivot.name = `${spec.name}-pivot`;
    obj.position.set(0, 0, 0);
    pivot.add(obj);
    troupe.add(pivot);

    if (spec.name === 'character-moon') {
      moonCharm = obj.getObjectByName('moon-hat-charm') || null;
    }
    if (spec.name === 'character-crystal') {
      const trim = obj.getObjectByName('crystal-neon-trim');
      if (trim?.material) crystalNeonMat = trim.material;
    }
    if (spec.name === 'character-flame') {
      const fMesh = obj.getObjectByName('flame-mesh');
      if (fMesh?.material) flameBodyMat = fMesh.material;
    }

    characters.push({
      spec,
      pivot,
      meshRoot: obj,
      posX: spec.desktopX,
      posY: spec.desktopY,
      posZ: spec.desktopZ,
      rotX: 0,
      rotY: 0,
      rotZ: spec.tiltZ,
      scale: spec.baseScale,
      hover: 0,
      impulse: 0,
      impulseVel: 0,
      spin: 0,
      charmAngle: 0,
      charmVel: 0,
    });
  }

  // Interaction & animation state
  const ac = new AbortController();
  const { signal } = ac;
  const raycaster = new THREE.Raycaster();
  const pointerNDC = new THREE.Vector2(0, 0);
  const cursorWorld = new THREE.Vector3(0, 0, 1.8);

  let width = 1;
  let height = 1;
  let aspect = 1.8;
  let compactFormation = false;
  let scrollRatio = 0;

  let targetNX = 0;
  let targetNY = 0;
  let smoothNX = 0;
  let smoothNY = 0;
  let pointerActive = false;
  let pointerInContainer = false;
  let lastPointerMove = 0;
  let hoveredIndex = -1;

  let isVisible = true;
  let rafId = 0;
  let lastTime = performance.now();
  let elapsed = 0;
  let destroyed = false;

  function updateLayout() {
    const rect = element.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    aspect = width / height;
    compactFormation = aspect < 1.25;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);

    camera.aspect = aspect;
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const tanHalf = Math.tan(vFov / 2);

    const targetW = compactFormation ? 5.45 : 10.0;
    const targetH = compactFormation ? 3.85 : 3.2;
    const distH = (targetW / 2) / (tanHalf * aspect);
    const distV = (targetH / 2) / tanHalf;
    camera.position.z = Math.max(distH, distV) + 0.35;
    camera.updateProjectionMatrix();
  }

  function updatePointerFromEvent(clientX, clientY) {
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
    pointerInContainer = nx >= -1 && nx <= 1 && ny >= -1 && ny <= 1;
    targetNX = clamp(nx, -1.35, 1.35);
    targetNY = clamp(ny, -1.35, 1.35);
    pointerActive = true;
    lastPointerMove = performance.now();
  }

  window.addEventListener('pointermove', (e) => {
    updatePointerFromEvent(e.clientX, e.clientY);
  }, { passive: true, signal });

  element.addEventListener('pointerleave', () => {
    pointerInContainer = false;
    hoveredIndex = -1;
  }, { passive: true, signal });

  window.addEventListener('blur', () => {
    pointerInContainer = false;
    pointerActive = false;
    hoveredIndex = -1;
    targetNX = 0;
    targetNY = 0;
  }, { signal });

  element.addEventListener('pointerdown', (e) => {
    updatePointerFromEvent(e.clientX, e.clientY);
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerNDC.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -(((e.clientY - rect.top) / rect.height) * 2 - 1)
    );
    raycaster.setFromCamera(pointerNDC, camera);

    let hitIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < characters.length; i++) {
      const c = characters[i];
      const d = raycaster.ray.distanceToPoint(c.pivot.position);
      if (d < 1.15 && d < bestDist) {
        bestDist = d;
        hitIdx = i;
      }
    }
    if (hitIdx >= 0) {
      characters.forEach((c, idx) => {
        const distIdx = Math.abs(idx - hitIdx);
        if (idx === hitIdx) {
          c.impulseVel += 6.2;
          c.spin += (idx % 2 === 0 ? 1 : -1) * Math.PI * 2;
        } else {
          c.impulseVel += Math.max(0.8, 3.2 - distIdx * 0.9);
        }
      });
    }
  }, { passive: true, signal });

  const resizeObserver = new ResizeObserver(() => {
    updateLayout();
    renderFrame(0);
  });
  resizeObserver.observe(element);

  const intersectionObserver = new IntersectionObserver((entries) => {
    isVisible = entries[0]?.isIntersecting ?? true;
    if (isVisible && !rafId && !destroyed && !document.hidden) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }, { threshold: 0.02 });
  intersectionObserver.observe(element);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && isVisible && !rafId && !destroyed) {
      lastTime = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }, { signal });

  function renderFrame(dt) {
    const reduced = prefersReduced();
    if (!reduced) elapsed += dt;

    // Ease pointer back gently to center if cursor left window or has been idle for a bit
    const idleMs = performance.now() - lastPointerMove;
    const goalNX = pointerActive && (pointerInContainer || idleMs < 2400) ? targetNX : targetNX * 0.35;
    const goalNY = pointerActive && (pointerInContainer || idleMs < 2400) ? targetNY : targetNY * 0.35;

    smoothNX = damp(smoothNX, goalNX, 8.5, dt || 0.016);
    smoothNY = damp(smoothNY, goalNY, 8.5, dt || 0.016);

    // Subtle camera parallax with mouse
    const camParallaxX = reduced ? 0 : smoothNX * 0.42;
    const camParallaxY = reduced ? 0 : smoothNY * 0.24 - scrollRatio * 0.45;
    camera.position.x = damp(camera.position.x, camParallaxX, 7.0, dt || 0.016);
    camera.position.y = damp(camera.position.y, camParallaxY, 7.0, dt || 0.016);
    camera.lookAt(0, -scrollRatio * 0.15, 0);

    // Project normalized cursor coordinates onto front plane (z = 1.65)
    const vFov = THREE.MathUtils.degToRad(camera.fov);
    const planeDist = Math.max(1, camera.position.z - 1.65);
    const halfH = Math.tan(vFov / 2) * planeDist;
    const halfW = halfH * aspect;
    cursorWorld.set(smoothNX * halfW, smoothNY * halfH, 1.65);

    // Cursor light tracks mouse smoothly across the stage
    cursorLight.position.x = damp(cursorLight.position.x, cursorWorld.x * 0.85, 10, dt || 0.016);
    cursorLight.position.y = damp(cursorLight.position.y, cursorWorld.y * 0.85 + 0.35, 10, dt || 0.016);

    // Find closest hovered character when pointer is inside the container
    hoveredIndex = -1;
    if (pointerInContainer) {
      pointerNDC.set(clamp(targetNX, -1, 1), clamp(targetNY, -1, 1));
      raycaster.setFromCamera(pointerNDC, camera);
      let minRayDist = Infinity;
      for (let i = 0; i < characters.length; i++) {
        const d = raycaster.ray.distanceToPoint(characters[i].pivot.position);
        if (d < 1.08 && d < minRayDist) {
          minRayDist = d;
          hoveredIndex = i;
        }
      }
    }

    // Update each of the 5 characters independently
    for (let i = 0; i < characters.length; i++) {
      const c = characters[i];
      const { spec } = c;
      const isHovered = i === hoveredIndex;
      c.hover = damp(c.hover, isHovered ? 1 : 0, 9.5, dt || 0.016);

      // Spring impulse on click
      const springForce = -c.impulse * 95 - c.impulseVel * 11;
      c.impulseVel += springForce * (dt || 0.016);
      c.impulse += c.impulseVel * (dt || 0.016);
      c.spin = damp(c.spin, 0, 6.2, dt || 0.016);

      // Base position (desktop vs mobile)
      const baseX = compactFormation ? spec.mobileX : spec.desktopX;
      const baseY = compactFormation ? spec.mobileY : spec.desktopY;
      const baseZ = compactFormation ? spec.mobileZ : spec.desktopZ;

      // Subtle neighbor empathy shift when hovering one character
      let neighborPushX = 0;
      if (hoveredIndex >= 0 && hoveredIndex !== i && !compactFormation) {
        neighborPushX = Math.sign(i - hoveredIndex) * 0.14 * characters[hoveredIndex].hover;
      }

      // Idle float + mouse lean + hover pop
      const floatY = reduced ? 0 : Math.sin(elapsed * 1.55 + spec.phase) * 0.075;
      const idleRockZ = reduced ? 0 : Math.sin(elapsed * 1.05 + spec.phase * 1.3) * 0.032;

      const dx = cursorWorld.x - baseX;
      const dy = cursorWorld.y - baseY;

      // Individual gaze tracking toward the cursor
      const gazeWeight = pointerActive ? 1.0 : 0.25;
      const targetRotY = reduced ? 0 : clamp(Math.atan2(dx, 2.75) * 0.62 * gazeWeight, -0.56, 0.56) + c.spin;
      const targetRotX = reduced ? 0 : clamp(-Math.atan2(dy, 2.75) * 0.48 * gazeWeight, -0.40, 0.40);
      const targetRotZ =
        spec.tiltZ +
        idleRockZ +
        (reduced ? 0 : clamp(-dx * 0.025 * gazeWeight, -0.10, 0.10)) +
        (isHovered ? Math.sin(elapsed * 5.2) * 0.065 : 0);

      const prevPosX = c.posX;
      c.posX = damp(c.posX, baseX + neighborPushX + (reduced ? 0 : smoothNX * 0.08 * (1 + i * 0.04)), 8.0, dt || 0.016);
      c.posY = damp(c.posY, baseY + floatY + c.hover * 0.16 + Math.max(0, c.impulse * 0.14) + (reduced ? 0 : smoothNY * 0.06), 8.5, dt || 0.016);
      c.posZ = damp(c.posZ, baseZ + c.hover * 0.45 + Math.max(0, c.impulse * 0.18), 8.5, dt || 0.016);

      c.rotX = damp(c.rotX, targetRotX, 9.0, dt || 0.016);
      c.rotY = damp(c.rotY, targetRotY, 9.0, dt || 0.016);
      c.rotZ = damp(c.rotZ, targetRotZ, 8.0, dt || 0.016);

      // Character-specific hover flair
      let extraScale = c.hover * 0.10 + Math.max(-0.04, c.impulse * 0.04);
      if (spec.name === 'character-heart' && !reduced) {
        const beat = Math.pow(Math.max(0, Math.sin(elapsed * 4.5)), 8) * (0.022 + c.hover * 0.045);
        extraScale += beat;
      }
      c.scale = damp(c.scale, spec.baseScale + extraScale, 10.0, dt || 0.016);

      c.pivot.position.set(c.posX, c.posY, c.posZ);
      c.pivot.rotation.set(c.rotX, c.rotY, c.rotZ);
      c.pivot.scale.setScalar(c.scale);

      // Secondary pendulum physics on Moon's wizard hat dangling star charm
      if (spec.name === 'character-moon' && moonCharm && !reduced) {
        const accel = (c.posX - prevPosX) * -18.0 - c.rotZ * 1.4;
        const charmForce = -c.charmAngle * 24 - c.charmVel * 4.2 + accel;
        c.charmVel += charmForce * (dt || 0.016);
        c.charmAngle = clamp(c.charmAngle + c.charmVel * (dt || 0.016), -0.65, 0.65);
        moonCharm.rotation.z = 0.18 + c.charmAngle;
        moonCharm.rotation.x = clamp(c.rotX * 0.6, -0.35, 0.35);
      }

      // Subtle glowing pulse on Crystal's neon visor/trim when active
      if (spec.name === 'character-crystal' && crystalNeonMat && !reduced) {
        crystalNeonMat.emissiveIntensity = 1.55 + Math.sin(elapsed * 2.8) * 0.18 + c.hover * 0.75;
      }

      // Subtle warm pulse on Flame
      if (spec.name === 'character-flame' && flameBodyMat && !reduced) {
        flameBodyMat.emissiveIntensity = 0.09 + Math.sin(elapsed * 5.4) * 0.03 + c.hover * 0.14;
      }
    }

    troupe.position.y = -scrollRatio * 0.45;
    renderer.render(scene, camera);
  }

  function tick(now) {
    if (destroyed) return;
    if (!isVisible || document.hidden) {
      rafId = 0;
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    renderFrame(dt);
    rafId = requestAnimationFrame(tick);
  }

  updateLayout();
  renderFrame(0.016);
  rafId = requestAnimationFrame(tick);

  return {
    progress(ratio) {
      scrollRatio = clamp(Number(ratio) || 0, 0, 1);
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(rafId);
      ac.abort();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      scene.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose?.();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m?.dispose?.());
          else obj.material?.dispose?.();
        }
      });
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
