import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface UnitySculpture3DProps {
  scrollProgressRef: React.MutableRefObject<number>;
  fallbackImageSrc: string;
}

function createObsidianMarbleTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 320);
    grad.addColorStop(0, '#191b24');
    grad.addColorStop(0.65, '#0d0f16');
    grad.addColorStop(1, '#07080c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Fine gold mineral veining across dark obsidian stone
    ctx.strokeStyle = 'rgba(212, 175, 112, 0.24)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      const startY = (i * 41) % 512;
      ctx.moveTo(0, startY);
      ctx.bezierCurveTo(
        160,
        (startY + (i % 2 === 0 ? 55 : -45)) % 512,
        340,
        (startY + (i % 3 === 0 ? -70 : 60)) % 512,
        512,
        (startY + 25) % 512,
      );
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function UnitySculpture3D({
  scrollProgressRef,
  fallbackImageSrc,
}: UnitySculpture3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [useStaticFallback, setUseStaticFallback] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setUseStaticFallback(true);
      return;
    }

    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setUseStaticFallback(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 640);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.maxWidth = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setUseStaticFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x08090d, 0.04);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 640;
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 1.05, 6.2);
    camera.lookAt(0, 0.15, 0);

    // 3-point warm gold & deep midnight lighting
    const hemiLight = new THREE.HemisphereLight(0x8aa2d6, 0x0b0c12, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf5d78e, 2.4);
    keyLight.position.set(3.8, 5.0, 4.2);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xd4af70, 3.0, 16);
    rimLight.position.set(-3.4, 2.2, -2.8);
    scene.add(rimLight);

    const coreLight = new THREE.PointLight(0xf5d78e, 2.1, 8);
    coreLight.position.set(0, 0.25, 0.6);
    scene.add(coreLight);

    // PBR Materials matching Obsidian & Champagne Gold system
    const marbleTex = createObsidianMarbleTexture();
    marbleTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const obsidianMat = new THREE.MeshPhysicalMaterial({
      map: marbleTex,
      color: 0x181a24,
      roughness: 0.28,
      metalness: 0.45,
      clearcoat: 0.65,
      clearcoatRoughness: 0.22,
    });

    const goldMetalMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4af70,
      metalness: 0.92,
      roughness: 0.2,
      clearcoat: 0.55,
      emissive: 0x3b2a10,
      emissiveIntensity: 0.32,
    });

    const brightGoldMat = new THREE.MeshStandardMaterial({
      color: 0xf5d78e,
      metalness: 0.85,
      roughness: 0.16,
      emissive: 0x6b4e1b,
      emissiveIntensity: 0.48,
    });

    const archGoldMat = new THREE.MeshStandardMaterial({
      color: 0xd4af70,
      metalness: 0.88,
      roughness: 0.24,
      transparent: true,
      opacity: 0.72,
    });

    const unityRoot = new THREE.Group();
    unityRoot.position.y = 0.22;
    scene.add(unityRoot);

    // 1. Central Obsidian Monument Pedestal (LatheGeometry)
    const pedestalPoints = [
      new THREE.Vector2(0.01, -2.55),
      new THREE.Vector2(0.85, -2.55),
      new THREE.Vector2(0.78, -2.25),
      new THREE.Vector2(0.45, -1.98),
      new THREE.Vector2(0.24, -1.78),
      new THREE.Vector2(0.14, -1.35),
      new THREE.Vector2(0.06, -1.25),
    ];
    const pedestalGeo = new THREE.LatheGeometry(pedestalPoints, 32);
    const pedestalMesh = new THREE.Mesh(pedestalGeo, obsidianMat);
    unityRoot.add(pedestalMesh);

    const collarGeo = new THREE.TorusGeometry(0.46, 0.022, 12, 48);
    collarGeo.rotateX(Math.PI / 2);
    collarGeo.translate(0, -1.96, 0);
    const collarMesh = new THREE.Mesh(collarGeo, goldMetalMat);
    unityRoot.add(collarMesh);

    // 2. Central Citizen Unity Core Globe (Obsidian Core + Golden Axis Crown)
    const coreSphereGeo = new THREE.SphereGeometry(0.42, 32, 32);
    const coreSphereMesh = new THREE.Mesh(coreSphereGeo, obsidianMat);
    unityRoot.add(coreSphereMesh);

    const coreHaloGeo = new THREE.TorusGeometry(0.5, 0.016, 12, 64);
    const coreHaloMesh = new THREE.Mesh(coreHaloGeo, brightGoldMat);
    unityRoot.add(coreHaloMesh);

    // 3. 24-Spoke Unity Wheel (Ashoka-inspired Civic Harmony Mandala)
    const wheelGroup = new THREE.Group();
    const wheelRimGeo = new THREE.TorusGeometry(1.46, 0.045, 16, 96);
    const wheelRimMesh = new THREE.Mesh(wheelRimGeo, goldMetalMat);
    wheelGroup.add(wheelRimMesh);

    const wheelInnerRimGeo = new THREE.TorusGeometry(1.34, 0.014, 10, 80);
    const wheelInnerRimMesh = new THREE.Mesh(wheelInnerRimGeo, obsidianMat);
    wheelGroup.add(wheelInnerRimMesh);

    const spokeCount = 24;
    const spokeGeo = new THREE.CylinderGeometry(0.012, 0.024, 0.92, 8);
    spokeGeo.translate(0, 0.92 / 2 + 0.48, 0);
    const spokesInst = new THREE.InstancedMesh(spokeGeo, goldMetalMat, spokeCount);

    const pearlGeo = new THREE.SphereGeometry(0.032, 10, 10);
    const pearlsInst = new THREE.InstancedMesh(pearlGeo, brightGoldMat, spokeCount);

    const _dummy = new THREE.Object3D();
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      _dummy.position.set(0, 0, 0);
      _dummy.rotation.set(0, 0, a);
      _dummy.scale.setScalar(1);
      _dummy.updateMatrix();
      spokesInst.setMatrixAt(i, _dummy.matrix);

      const pearlAngle = a + Math.PI / spokeCount;
      _dummy.position.set(Math.cos(pearlAngle) * 1.4, Math.sin(pearlAngle) * 1.4, 0);
      _dummy.rotation.set(0, 0, 0);
      _dummy.updateMatrix();
      pearlsInst.setMatrixAt(i, _dummy.matrix);
    }
    spokesInst.computeBoundingSphere();
    pearlsInst.computeBoundingSphere();
    wheelGroup.add(spokesInst, pearlsInst);
    unityRoot.add(wheelGroup);

    // 4. Three Interlocking Obsidian-Gold Unity Arches (Diverse Regions Converging)
    const archGroup = new THREE.Group();
    const archGeo1 = new THREE.TorusGeometry(1.88, 0.022, 12, 96);
    const archGeo2 = new THREE.TorusGeometry(2.14, 0.016, 12, 96);
    const archGeo3 = new THREE.TorusGeometry(2.38, 0.012, 10, 96);

    const arch1 = new THREE.Mesh(archGeo1, archGoldMat);
    arch1.rotation.set(Math.PI * 0.28, Math.PI * 0.16, 0.2);

    const arch2 = new THREE.Mesh(archGeo2, archGoldMat);
    arch2.rotation.set(-Math.PI * 0.24, Math.PI * 0.34, -0.18);

    const arch3 = new THREE.Mesh(archGeo3, obsidianMat);
    arch3.rotation.set(Math.PI * 0.42, -Math.PI * 0.18, 0.3);

    archGroup.add(arch1, arch2, arch3);
    unityRoot.add(archGroup);

    // 5. Twelve Orbital Beacons (Representing 12 Indian Languages in Harmony)
    const beaconCount = 12;
    const beaconGeo = new THREE.OctahedronGeometry(0.055, 0);
    const beaconsInst = new THREE.InstancedMesh(beaconGeo, brightGoldMat, beaconCount);
    beaconsInst.frustumCulled = false;
    unityRoot.add(beaconsInst);

    // 6. Floating Ambient Golden Sparks
    const sparkCount = 48;
    const sparkGeo = new THREE.OctahedronGeometry(0.022, 0);
    const sparkMat = new THREE.MeshBasicMaterial({
      color: 0xf5d78e,
      transparent: true,
      opacity: 0.65,
    });
    const sparksInst = new THREE.InstancedMesh(sparkGeo, sparkMat, sparkCount);
    const sparkSeeds = Array.from({ length: sparkCount }, (_, i) => ({
      radius: 1.55 + ((i * 37) % 100) / 40,
      speed: 0.14 + ((i * 19) % 100) / 380,
      angle: (i / sparkCount) * Math.PI * 2,
      yBase: -1.1 + ((i * 53) % 100) / 38,
      scale: 0.5 + ((i * 29) % 100) / 140,
    }));
    sparksInst.frustumCulled = false;
    scene.add(sparksInst);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const pointer = { x: 0, y: 0 };
    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      pointer.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
    resizeObserver?.observe(container);
    window.addEventListener('resize', onResize);

    let frameId = 0;
    let disposed = false;
    const startTime = performance.now();
    let lastTime = startTime;
    let smoothScroll = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      smoothScroll = THREE.MathUtils.damp(smoothScroll, scrollProgressRef.current, 4.5, dt);
      smoothMouseX = THREE.MathUtils.damp(smoothMouseX, pointer.x, 4.0, dt);
      smoothMouseY = THREE.MathUtils.damp(smoothMouseY, pointer.y, 4.0, dt);

      // Calm sculptural rotation + scroll reactivity
      unityRoot.rotation.y = smoothMouseX * 0.28 + Math.sin(elapsed * 0.35) * 0.14 + smoothScroll * Math.PI * 0.9;
      unityRoot.rotation.x = smoothMouseY * 0.1 + smoothScroll * 0.14;
      unityRoot.position.y = 0.22 + Math.sin(elapsed * 0.8) * 0.045;

      // Central wheel turns steadily like a timepiece of unity
      wheelGroup.rotation.z = -elapsed * 0.18 - smoothScroll * 1.2;
      coreHaloMesh.rotation.x = elapsed * 0.35;
      coreHaloMesh.rotation.y = elapsed * 0.25;

      // Unity arches weave smoothly
      archGroup.rotation.y = elapsed * 0.12 + smoothScroll * 0.6;
      archGroup.rotation.z = Math.sin(elapsed * 0.4) * 0.08;

      // 12 language beacons orbit gracefully around the central ring
      for (let i = 0; i < beaconCount; i++) {
        const a = (i / beaconCount) * Math.PI * 2 + elapsed * 0.22;
        const r = 1.9;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r * 0.45 + Math.sin(elapsed * 1.1 + i) * 0.08;
        const z = Math.sin(a) * r * 0.88;
        _dummy.position.set(x, y, z);
        _dummy.rotation.set(elapsed * 0.6 + i, elapsed * 0.5, 0);
        _dummy.scale.setScalar(0.85 + 0.22 * Math.sin(elapsed * 1.6 + i * 0.6));
        _dummy.updateMatrix();
        beaconsInst.setMatrixAt(i, _dummy.matrix);
      }
      beaconsInst.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < sparkCount; i++) {
        const s = sparkSeeds[i];
        const a = s.angle + elapsed * s.speed;
        const y = s.yBase + Math.sin(elapsed * 0.7 + i) * 0.2;
        _dummy.position.set(Math.cos(a) * s.radius, y, Math.sin(a) * s.radius);
        _dummy.rotation.set(elapsed * 0.4 + i, elapsed * 0.3, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        sparksInst.setMatrixAt(i, _dummy.matrix);
      }
      sparksInst.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      pedestalGeo.dispose();
      collarGeo.dispose();
      coreSphereGeo.dispose();
      coreHaloGeo.dispose();
      wheelRimGeo.dispose();
      wheelInnerRimGeo.dispose();
      spokeGeo.dispose();
      pearlGeo.dispose();
      archGeo1.dispose();
      archGeo2.dispose();
      archGeo3.dispose();
      beaconGeo.dispose();
      sparkGeo.dispose();
      marbleTex.dispose();
      envTex.dispose();
      obsidianMat.dispose();
      goldMetalMat.dispose();
      brightGoldMat.dispose();
      archGoldMat.dispose();
      sparkMat.dispose();
      renderer.dispose();
    };
  }, [scrollProgressRef]);

  if (useStaticFallback) {
    return (
      <div
        data-testid="unity-3d-fallback"
        className="w-full h-full flex items-center justify-center relative"
      >
        <img
          src={fallbackImageSrc}
          alt="Midnight obsidian and champagne gold emblem symbolizing Indian unity"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover max-h-[560px] rounded-2xl opacity-95"
        />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="unity-3d-canvas"
      aria-label="Interactive 3D obsidian and champagne gold Indian unity sculpture"
      className="w-full h-full min-h-[360px] sm:min-h-[460px] lg:min-h-[560px]"
    />
  );
}
