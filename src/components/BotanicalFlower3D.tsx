import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface BotanicalFlower3DProps {
  scrollProgressRef: React.MutableRefObject<number>;
  fallbackImageSrc: string;
}

function createPetalTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep midnight obsidian velvet gradient with warm champagne-gold tips
    const grad = ctx.createLinearGradient(0, 512, 0, 0);
    grad.addColorStop(0, '#07080c');
    grad.addColorStop(0.5, '#0f1119');
    grad.addColorStop(0.84, '#1e1b20');
    grad.addColorStop(1, '#d4af70');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Delicate champagne-gold botanical veins
    ctx.strokeStyle = 'rgba(245, 215, 142, 0.52)';
    ctx.lineWidth = 1.5;
    for (let i = -4; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(128 + i * 4, 500);
      ctx.quadraticCurveTo(128 + i * 20, 260, 128 + i * 24, 28);
      ctx.stroke();
    }

    // Subtle rim shimmer
    const rim = ctx.createRadialGradient(128, 70, 8, 128, 220, 210);
    rim.addColorStop(0, 'rgba(245, 215, 142, 0.2)');
    rim.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, 256, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPetalGeometry(length: number, width: number, cupDepth: number): THREE.BufferGeometry {
  const segU = 12;
  const segV = 18;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV; // 0 (base) -> 1 (tip)
    // Lotus petal profile: narrow base, wide belly at v=0.58, tapered pointed tip
    const profileWidth = Math.sin(Math.pow(v, 0.72) * Math.PI) * width;
    // Gentle forward arch and upward curl
    const archY = v * length;
    const curveZ = Math.sin(v * Math.PI * 0.85) * (length * 0.24) - Math.pow(v, 2.2) * (length * 0.12);

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU; // 0 -> 1
      const centeredU = (u - 0.5) * 2; // -1 -> 1
      const x = centeredU * profileWidth * 0.5;
      const cup = (1 - centeredU * centeredU) * cupDepth * Math.sin(v * Math.PI);
      const y = archY;
      const z = curveZ - cup;

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = (iv + 1) * (segU + 1) + iu;
      const d = c + 1;
      indices.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function BotanicalFlower3D({ scrollProgressRef, fallbackImageSrc }: BotanicalFlower3DProps) {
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
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setUseStaticFallback(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x08090d, 0.042);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 640;
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 1.85, 6.1);
    camera.lookAt(0, 0.35, 0);

    // 3-point Warm/Cool Studio Lighting
    const hemiLight = new THREE.HemisphereLight(0x8aa2d6, 0x0b0c12, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf5d78e, 2.3);
    keyLight.position.set(3.5, 5.2, 4.0);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xd4af70, 3.2, 16);
    rimLight.position.set(-3.2, 2.4, -2.5);
    scene.add(rimLight);

    const coreGlowLight = new THREE.PointLight(0xf5d78e, 1.8, 7);
    coreGlowLight.position.set(0, 1.1, 0.5);
    scene.add(coreGlowLight);

    // Procedural textures & PBR materials
    const petalTex = createPetalTexture();
    petalTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const petalMat = new THREE.MeshPhysicalMaterial({
      map: petalTex,
      color: 0xc9c2b8,
      roughness: 0.34,
      metalness: 0.28,
      clearcoat: 0.55,
      clearcoatRoughness: 0.26,
      sheen: 0.85,
      sheenColor: new THREE.Color(0xd4af70),
      sheenRoughness: 0.45,
      emissive: 0x161108,
      emissiveIntensity: 0.25,
      side: THREE.DoubleSide,
    });

    const goldMetalMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4af70,
      metalness: 0.92,
      roughness: 0.18,
      clearcoat: 0.6,
      emissive: 0x3b2a10,
      emissiveIntensity: 0.35,
    });

    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x1e202b,
      metalness: 0.55,
      roughness: 0.48,
    });

    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xd4af70,
      metalness: 0.9,
      roughness: 0.22,
      transparent: true,
      opacity: 0.48,
    });

    // Composite Botanical Flower Group
    const flowerRoot = new THREE.Group();
    scene.add(flowerRoot);

    // 1. Stem & Calyx Base (LatheGeometry)
    const stemPoints = [
      new THREE.Vector2(0.08, -2.2),
      new THREE.Vector2(0.09, -0.7),
      new THREE.Vector2(0.16, -0.18),
      new THREE.Vector2(0.32, 0.02),
      new THREE.Vector2(0.15, 0.08),
    ];
    const stemGeo = new THREE.LatheGeometry(stemPoints, 24);
    const stemMesh = new THREE.Mesh(stemGeo, stemMat);
    flowerRoot.add(stemMesh);

    // 2. Sculpted Golden Receptacle (Seed Pod)
    const podPoints = [
      new THREE.Vector2(0.01, 0.02),
      new THREE.Vector2(0.22, 0.12),
      new THREE.Vector2(0.34, 0.34),
      new THREE.Vector2(0.30, 0.44),
      new THREE.Vector2(0.01, 0.46),
    ];
    const podGeo = new THREE.LatheGeometry(podPoints, 24);
    const podMesh = new THREE.Mesh(podGeo, goldMetalMat);
    flowerRoot.add(podMesh);

    // 3. Three Concentric Whorls of Sculpted Lotus Petals
    const innerPetalGeo = createPetalGeometry(1.18, 0.56, 0.14);
    const midPetalGeo = createPetalGeometry(1.48, 0.72, 0.18);
    const outerPetalGeo = createPetalGeometry(1.75, 0.86, 0.22);

    interface PetalNode {
      pivot: THREE.Group;
      baseTilt: number;
      phase: number;
    }
    const petals: PetalNode[] = [];

    const addWhorl = (count: number, geo: THREE.BufferGeometry, radius: number, baseTilt: number, yOffset: number, phaseOffset: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + phaseOffset;
        const ringHolder = new THREE.Group();
        ringHolder.rotation.y = angle;

        const pivot = new THREE.Group();
        pivot.position.set(0, yOffset, radius);
        pivot.rotation.x = baseTilt;

        const mesh = new THREE.Mesh(geo, petalMat);
        pivot.add(mesh);
        ringHolder.add(pivot);
        flowerRoot.add(ringHolder);
        petals.push({ pivot, baseTilt, phase: i * 0.7 + phaseOffset });
      }
    };

    addWhorl(6, innerPetalGeo, 0.26, 0.42, 0.14, 0.15);
    addWhorl(8, midPetalGeo, 0.34, 0.74, 0.08, 0.52);
    addWhorl(10, outerPetalGeo, 0.40, 1.06, 0.02, 0.0);

    // 4. Stamen Filaments (InstancedMesh)
    const stamenCount = 36;
    const stamenGeo = new THREE.CylinderGeometry(0.008, 0.014, 0.46, 6);
    stamenGeo.translate(0, 0.23, 0);
    const stamenInst = new THREE.InstancedMesh(stamenGeo, goldMetalMat, stamenCount);
    const _dummy = new THREE.Object3D();
    for (let i = 0; i < stamenCount; i++) {
      const a = (i / stamenCount) * Math.PI * 2;
      const r = 0.28 + (i % 2) * 0.07;
      _dummy.position.set(Math.cos(a) * r, 0.18, Math.sin(a) * r);
      _dummy.rotation.set(0, -a, -0.35 - (i % 3) * 0.06);
      _dummy.scale.setScalar(0.9 + (i % 3) * 0.1);
      _dummy.updateMatrix();
      stamenInst.setMatrixAt(i, _dummy.matrix);
    }
    stamenInst.computeBoundingSphere();
    flowerRoot.add(stamenInst);

    // 5. Futuristic AI Orbital Rings (tilted clear of horizontal slice)
    const orbitGroup = new THREE.Group();
    const torusGeo1 = new THREE.TorusGeometry(2.2, 0.01, 10, 96);
    const torusGeo2 = new THREE.TorusGeometry(2.58, 0.008, 10, 96);
    const orbit1 = new THREE.Mesh(torusGeo1, ringMat);
    orbit1.rotation.x = Math.PI * 0.26;
    orbit1.rotation.z = 0.28;
    const orbit2 = new THREE.Mesh(torusGeo2, ringMat);
    orbit2.rotation.x = -Math.PI * 0.24;
    orbit2.rotation.y = Math.PI * 0.28;
    orbitGroup.add(orbit1, orbit2);
    orbitGroup.position.y = 0.32;
    scene.add(orbitGroup);

    // 6. Floating Golden Pollen / Particle Field (InstancedMesh)
    const particleCount = 64;
    const particleGeo = new THREE.OctahedronGeometry(0.026, 0);
    const particleMat = new THREE.MeshBasicMaterial({
      color: 0xf5d78e,
      transparent: true,
      opacity: 0.72,
    });
    const particlesInst = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
    const particleSeeds = Array.from({ length: particleCount }, (_, i) => ({
      radius: 1.1 + ((i * 37) % 100) / 36,
      speed: 0.16 + ((i * 19) % 100) / 350,
      angle: (i / particleCount) * Math.PI * 2,
      yBase: -0.7 + ((i * 53) % 100) / 35,
      scale: 0.55 + ((i * 29) % 100) / 140,
    }));
    particlesInst.frustumCulled = false;
    scene.add(particlesInst);

    // Pre-compile shaders on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Pointer parallax (stored in ref, never causes React re-render)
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
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 640;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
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

      // Gentle botanical bloom & scroll-linked rotation
      flowerRoot.rotation.y = elapsed * 0.14 + smoothScroll * Math.PI * 1.4 + smoothMouseX * 0.25;
      flowerRoot.rotation.x = 0.08 + smoothMouseY * 0.1 + smoothScroll * 0.18;
      flowerRoot.position.y = Math.sin(elapsed * 0.9) * 0.06;

      // Natural petal breathing + scroll bloom
      const bloomAmount = 0.06 * Math.sin(elapsed * 0.7) + smoothScroll * 0.22;
      for (let i = 0; i < petals.length; i++) {
        const p = petals[i];
        p.pivot.rotation.x = p.baseTilt + bloomAmount + Math.sin(elapsed * 1.1 + p.phase) * 0.025;
      }

      // Orbital rings react cleanly to scroll
      orbitGroup.rotation.z = elapsed * 0.08 + smoothScroll * 0.8;
      orbitGroup.rotation.y = -elapsed * 0.06;
      const ringScale = 0.88 + smoothScroll * 0.25;
      orbitGroup.scale.setScalar(ringScale);

      // Update floating golden pollen
      for (let i = 0; i < particleCount; i++) {
        const s = particleSeeds[i];
        const a = s.angle + elapsed * s.speed;
        const y = s.yBase + Math.sin(elapsed * 0.8 + i) * 0.22;
        _dummy.position.set(Math.cos(a) * s.radius, y, Math.sin(a) * s.radius);
        _dummy.rotation.set(elapsed * 0.4 + i, elapsed * 0.3, 0);
        _dummy.scale.setScalar(s.scale);
        _dummy.updateMatrix();
        particlesInst.setMatrixAt(i, _dummy.matrix);
      }
      particlesInst.instanceMatrix.needsUpdate = true;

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
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      innerPetalGeo.dispose();
      midPetalGeo.dispose();
      outerPetalGeo.dispose();
      stemGeo.dispose();
      podGeo.dispose();
      stamenGeo.dispose();
      torusGeo1.dispose();
      torusGeo2.dispose();
      particleGeo.dispose();
      petalTex.dispose();
      envTex.dispose();
      petalMat.dispose();
      goldMetalMat.dispose();
      stemMat.dispose();
      ringMat.dispose();
      particleMat.dispose();
      renderer.dispose();
    };
  }, [scrollProgressRef]);

  if (useStaticFallback) {
    return (
      <div
        data-testid="botanical-3d-fallback"
        className="w-full h-full flex items-center justify-center relative"
      >
        <img
          src={fallbackImageSrc}
          alt="Midnight obsidian and champagne gold botanical lotus"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain max-h-[560px] rounded-2xl opacity-90"
        />
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="botanical-3d-canvas"
      aria-label="Interactive 3D golden botanical flower sculpture"
      className="w-full h-full min-h-[360px] sm:min-h-[460px] lg:min-h-[560px]"
    />
  );
}
