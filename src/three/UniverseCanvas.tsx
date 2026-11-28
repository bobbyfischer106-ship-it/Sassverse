import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Community } from '../shared/types';
import { use3DCapability } from './capability';
import { createStudioEnvironment, startPacedLoop } from './glRuntime';

interface UniverseCanvasProps {
  communities: Community[];
  selectedCommunityId?: string | null;
  onSelectCommunity?: (community: Community) => void;
  reducedMotion?: boolean;
  lowPower3d?: boolean;
  compact?: boolean;
  className?: string;
}

// Pre-allocated module-scope scratch objects to avoid per-frame allocations
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _vec3 = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

function createPlanetSurfaceTexture(primaryHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, primaryHex);
    grad.addColorStop(0.55, accentHex);
    grad.addColorStop(1, '#121226');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    // Subtle atmospheric bands and surface grain
    for (let y = 0; y < 256; y += 10) {
      ctx.fillStyle = y % 20 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(5,5,10,0.12)';
      ctx.fillRect(0, y, 512, 5);
    }
    for (let i = 0; i < 45; i++) {
      const cx = ((i * 97) % 512);
      const cy = ((i * 53) % 256);
      const r = 6 + (i % 14);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(10,10,20,0.14)';
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function UniverseCanvas({
  communities,
  selectedCommunityId,
  onSelectCommunity,
  reducedMotion = false,
  lowPower3d = false,
  compact = false,
  className = '',
}: UniverseCanvasProps) {
  const capability = use3DCapability(reducedMotion, lowPower3d);
  const [force2D, setForce2D] = useState(false);
  const [autoOrbit, setAutoOrbit] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(compact);
  const [hoveredCommunity, setHoveredCommunity] = useState<Community | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const resetCameraRef = useRef<(() => void) | null>(null);
  const autoOrbitRef = useRef(autoOrbit);
  autoOrbitRef.current = autoOrbit;

  const onSelectRef = useRef(onSelectCommunity);
  onSelectRef.current = onSelectCommunity;

  const selectedIdRef = useRef(selectedCommunityId);
  selectedIdRef.current = selectedCommunityId;

  const show2D = force2D || !capability.shouldUse3D || contextLost;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (show2D) return;
    const container = containerRef.current;
    if (!container) return;

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    const isSoft = capability.isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoft,
      alpha: false,
      powerPreference: isSoft ? 'low-power' : 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoft ? 1 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#05050a');
    scene.fog = new THREE.FogExp2(0x05050a, 0.019);

    const studioEnv = createStudioEnvironment(renderer, scene, 0.65);

    const getFovForWidth = (w: number) => (w < 640 ? 54 : 44);
    const camera = new THREE.PerspectiveCamera(getFovForWidth(width), width / height, 0.1, 140);
    const defaultCamPos = new THREE.Vector3(0, compact ? 11.5 : 13.5, compact ? 22 : 26);
    camera.position.copy(defaultCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoft;
    controls.dampingFactor = 0.06;
    controls.minDistance = 8;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.minPolarAngle = Math.PI * 0.14;
    controls.enablePan = false;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.target.set(0, 0, 0);

    resetCameraRef.current = () => {
      camera.position.copy(defaultCamPos);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    // Lighting: warm directional key + cool sky/ground fill
    const keyLight = new THREE.DirectionalLight('#fff2e0', 2.4);
    keyLight.position.set(14, 18, 12);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#93c5fd', '#1a1033', 0.85);
    scene.add(hemiLight);

    const coreLight = new THREE.PointLight('#8b5cf6', 18, 36, 1.5);
    coreLight.position.set(0, 0, 0);
    scene.add(coreLight);

    // Track disposables
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    // 1. SASSVERSE Central Core (Composite 5-part Group)
    const coreGroup = new THREE.Group();
    const coreGeo = new THREE.IcosahedronGeometry(2.1, 2);
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#5b21b6',
      emissive: '#7c3aed',
      emissiveIntensity: 0.75,
      metalness: 0.55,
      roughness: 0.25,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreGroup.add(coreMesh);

    const cageGeo = new THREE.IcosahedronGeometry(2.45, 1);
    const cageMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#22d3ee',
      emissiveIntensity: 0.35,
      wireframe: true,
      transparent: true,
      opacity: 0.35,
    });
    coreGroup.add(new THREE.Mesh(cageGeo, cageMat));

    const coreRing1Geo = new THREE.TorusGeometry(3.2, 0.055, 12, 72);
    const coreRing1Mat = new THREE.MeshStandardMaterial({
      color: '#a78bfa',
      metalness: 0.8,
      roughness: 0.22,
    });
    const coreRing1 = new THREE.Mesh(coreRing1Geo, coreRing1Mat);
    coreRing1.rotation.x = Math.PI * 0.38;
    coreGroup.add(coreRing1);

    const coreRing2Geo = new THREE.TorusGeometry(3.7, 0.04, 12, 72);
    const coreRing2Mat = new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      metalness: 0.75,
      roughness: 0.25,
    });
    const coreRing2 = new THREE.Mesh(coreRing2Geo, coreRing2Mat);
    coreRing2.rotation.y = Math.PI * 0.42;
    coreRing2.rotation.x = -Math.PI * 0.22;
    coreGroup.add(coreRing2);

    scene.add(coreGroup);
    geometries.push(coreGeo, cageGeo, coreRing1Geo, coreRing2Geo);
    materials.push(coreMat, cageMat, coreRing1Mat, coreRing2Mat);

    // 2. Instanced Stardust
    const starCount = isSoft ? 160 : 520;
    const starGeo = new THREE.OctahedronGeometry(0.065, 0);
    const starMat = new THREE.MeshBasicMaterial({ color: '#c4b5fd', transparent: true, opacity: 0.65 });
    const stars = new THREE.InstancedMesh(starGeo, starMat, starCount);
    for (let i = 0; i < starCount; i++) {
      const radius = 14 + ((i * 73) % 34);
      const theta = i * 2.39996;
      const y = (((i * 29) % 100) / 100 - 0.5) * 18;
      _vec3.set(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
      _euler.set(i * 0.3, i * 0.5, 0);
      _quat.setFromEuler(_euler);
      const s = 0.5 + ((i * 17) % 10) / 10;
      _scale.set(s, s, s);
      _mat4.compose(_vec3, _quat, _scale);
      stars.setMatrixAt(i, _mat4);
    }
    stars.instanceMatrix.needsUpdate = true;
    stars.computeBoundingSphere();
    scene.add(stars);
    geometries.push(starGeo);
    materials.push(starMat);

    // 3. Community Planets (Each a 4-part composite Group on Raycast Layer 1)
    interface PlanetHandle {
      community: Community;
      pivot: THREE.Group;
      planetGroup: THREE.Group;
      ring: THREE.Mesh;
      moon: THREE.Mesh;
      hitMesh: THREE.Mesh;
      angleOffset: number;
    }

    const planetHandles: PlanetHandle[] = [];
    const pickTargets: THREE.Object3D[] = [];

    communities.forEach((comm, idx) => {
      const orbitRadius = comm.orbit_radius || 5.4 + idx * 2.5;
      const planetSize = comm.planet_size || 0.95;

      // Orbit path ring
      const trackGeo = new THREE.RingGeometry(orbitRadius - 0.025, orbitRadius + 0.025, 96);
      const trackMat = new THREE.MeshBasicMaterial({
        color: '#8b5cf6',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.16,
      });
      const trackMesh = new THREE.Mesh(trackGeo, trackMat);
      trackMesh.rotation.x = Math.PI / 2;
      scene.add(trackMesh);
      geometries.push(trackGeo);
      materials.push(trackMat);

      const pivot = new THREE.Group();
      const angleOffset = idx * 1.38 + 0.4;
      pivot.rotation.y = angleOffset;
      scene.add(pivot);

      const planetGroup = new THREE.Group();
      planetGroup.position.set(orbitRadius, ((idx % 3) - 1) * 0.45, 0);
      pivot.add(planetGroup);

      // Textured planet sphere
      const tex = createPlanetSurfaceTexture(comm.planet_color, comm.accent_color);
      tex.anisotropy = maxAnisotropy;
      textures.push(tex);

      const sphereGeo = new THREE.SphereGeometry(planetSize, 28, 20);
      const sphereMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.55,
        metalness: 0.18,
      });
      const sphereMesh = new THREE.Mesh(sphereGeo, sphereMat);
      sphereMesh.layers.enable(1);
      sphereMesh.userData.community = comm;
      planetGroup.add(sphereMesh);
      pickTargets.push(sphereMesh);

      // Atmosphere glow shell
      const atmoGeo = new THREE.SphereGeometry(planetSize * 1.12, 20, 16);
      const atmoMat = new THREE.MeshBasicMaterial({
        color: comm.accent_color,
        transparent: true,
        opacity: 0.14,
      });
      planetGroup.add(new THREE.Mesh(atmoGeo, atmoMat));

      // Equatorial ring
      const ringGeo = new THREE.TorusGeometry(planetSize * 1.52, 0.045, 10, 48);
      const ringMat = new THREE.MeshStandardMaterial({
        color: comm.accent_color,
        metalness: 0.72,
        roughness: 0.25,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI * 0.42;
      ringMesh.rotation.y = idx * 0.4;
      planetGroup.add(ringMesh);

      // Orbiting moonlet
      const moonGeo = new THREE.SphereGeometry(planetSize * 0.22, 12, 10);
      const moonMat = new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        roughness: 0.65,
        metalness: 0.2,
      });
      const moonMesh = new THREE.Mesh(moonGeo, moonMat);
      moonMesh.position.set(planetSize * 1.9, 0.2, 0);
      planetGroup.add(moonMesh);

      geometries.push(sphereGeo, atmoGeo, ringGeo, moonGeo);
      materials.push(sphereMat, atmoMat, ringMat, moonMat);

      planetHandles.push({
        community: comm,
        pivot,
        planetGroup,
        ring: ringMesh,
        moon: moonMesh,
        hitMesh: sphereMesh,
        angleOffset,
      });
    });

    // Layer-1 Raycasting (throttled on pointer move + immediate on click)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let lastRaycastAt = 0;
    let pointerDownPos = { x: 0, y: 0 };

    const updatePointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - lastRaycastAt < 24) return;
      lastRaycastAt = now;
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickTargets, false);
      const hitComm = (hits[0]?.object?.userData?.community as Community | undefined) ?? null;
      setHoveredCommunity(hitComm);
      renderer.domElement.style.cursor = hitComm ? 'pointer' : 'grab';
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 12) return;
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickTargets, false);
      const hitComm = hits[0]?.object?.userData?.community as Community | undefined;
      if (hitComm && onSelectRef.current) {
        onSelectRef.current(hitComm);
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // ResizeObserver for crisp responsive sizing + mobile portrait FOV
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(260, entry.contentRect.width);
        const h = Math.max(220, entry.contentRect.height);
        camera.fov = getFovForWidth(w);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Paced animation loop with delta clamp + software WebGL frame pacing
    const stopLoop = startPacedLoop(renderer, isSoft, (dt, elapsed) => {
      if (autoOrbitRef.current) {
        coreGroup.rotation.y += dt * 0.28;
        coreRing1.rotation.z += dt * 0.35;
        coreRing2.rotation.z -= dt * 0.25;
      }

      stars.rotation.y += dt * 0.015;

      for (let i = 0; i < planetHandles.length; i++) {
        const ph = planetHandles[i];
        const isSelected = selectedIdRef.current === ph.community.id;
        if (autoOrbitRef.current) {
          ph.pivot.rotation.y += dt * (ph.community.orbit_speed || 0.08);
          ph.hitMesh.rotation.y += dt * 0.32;
          ph.moon.position.x = Math.cos(elapsed * 1.4 + i) * (ph.community.planet_size * 1.85);
          ph.moon.position.z = Math.sin(elapsed * 1.4 + i) * (ph.community.planet_size * 1.85);
        }
        const targetScale = isSelected ? 1.24 : 1.0;
        const damped = THREE.MathUtils.damp(ph.planetGroup.scale.x, targetScale, 6, dt);
        ph.planetGroup.scale.setScalar(damped);
      }

      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      studioEnv.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [communities, show2D, capability.isSoftwareGl, compact]);

  if (show2D) {
    return (
      <div
        className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#080812] p-6 ${className}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
              2D ORBITAL MAP
            </p>
            <h3 className="mt-1 font-display text-lg font-semibold text-white">
              Community Orbits ({communities.length})
            </h3>
          </div>
          {capability.shouldUse3D && !contextLost && (
            <button
              type="button"
              onClick={() => setForce2D(false)}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/10"
            >
              Switch to 3D Universe
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {communities.map((comm) => {
            const selected = selectedCommunityId === comm.id;
            return (
              <button
                key={comm.id}
                type="button"
                onClick={() => onSelectCommunity?.(comm)}
                className={`group flex flex-col justify-between rounded-xl border p-4 text-left transition ${
                  selected
                    ? 'border-[#8b5cf6] bg-[#8b5cf6]/15'
                    : 'border-white/10 bg-[#11111e] hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="h-7 w-7 shrink-0 rounded-full border border-white/20"
                    style={{
                      background: `radial-gradient(circle at 30% 30%, ${comm.accent_color}, ${comm.planet_color})`,
                    }}
                  />
                  <span className="font-mono-num text-xs text-[#a1a1ba]">
                    {comm.member_count} members · {comm.online_count} online
                  </span>
                </div>
                <div className="mt-3">
                  <p className="font-display text-base font-semibold text-white">{comm.name}</p>
                  <p className="mt-1 line-clamp-2 text-xs text-[#a1a1ba]">{comm.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#05050a] ${className}`}
    >
      <div ref={containerRef} className="h-full w-full min-h-[280px] touch-none" />

      {/* Lightweight hovered planet readout — solid dark surface, no backdrop-filter over WebGL */}
      {hoveredCommunity && (
        <div className="pointer-events-none absolute top-3 right-3 left-3 max-w-xs rounded-xl border border-white/15 bg-[#0b0b14]/95 px-3.5 py-2.5 shadow-xl sm:top-4 sm:right-auto sm:left-4">
          <div className="flex items-center gap-2">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: hoveredCommunity.planet_color }}
            />
            <p className="font-display text-sm font-semibold text-white">
              {hoveredCommunity.name}
            </p>
          </div>
          <p className="mt-1 text-xs text-[#a1a1ba]">{hoveredCommunity.tagline}</p>
          <p className="mt-1.5 font-mono-num text-[11px] text-[#22d3ee]">
            {hoveredCommunity.member_count} members · Tap to inspect orbit
          </p>
        </div>
      )}

      {/* Collapsible bottom dock */}
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex items-end justify-between gap-2 sm:right-4 sm:bottom-4 sm:left-4">
        {dockCollapsed ? (
          <button
            type="button"
            onClick={() => setDockCollapsed(false)}
            className="pointer-events-auto min-h-[40px] rounded-lg border border-white/15 bg-[#0b0b14]/95 px-3 py-1.5 text-xs font-medium text-[#f4f4f8] hover:border-white/30"
          >
            Controls (H)
          </button>
        ) : (
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-white/12 bg-[#0b0b14]/95 p-1.5 sm:gap-2 sm:px-3 sm:py-2">
            <button
              type="button"
              onClick={() => setAutoOrbit((v) => !v)}
              className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-medium transition sm:min-h-0 sm:rounded-md ${
                autoOrbit ? 'bg-[#8b5cf6] text-white' : 'bg-white/5 text-[#a1a1ba] hover:text-white'
              }`}
            >
              {autoOrbit ? 'Orbiting' : 'Paused'}
            </button>
            <button
              type="button"
              onClick={() => resetCameraRef.current?.()}
              className="min-h-[38px] rounded-lg bg-white/5 px-2.5 py-1 text-xs font-medium text-[#f4f4f8] hover:bg-white/10 sm:min-h-0 sm:rounded-md"
            >
              Reset View
            </button>
            <button
              type="button"
              onClick={() => setForce2D(true)}
              className="min-h-[38px] rounded-lg bg-white/5 px-2.5 py-1 text-xs font-medium text-[#f4f4f8] hover:bg-white/10 sm:min-h-0 sm:rounded-md"
            >
              2D Map
            </button>
            <button
              type="button"
              onClick={() => setDockCollapsed(true)}
              className="min-h-[38px] rounded-lg px-2.5 py-1 text-xs text-[#a1a1ba] hover:text-white sm:min-h-0 sm:rounded-md"
              title="Hide controls (H)"
            >
              Hide
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
