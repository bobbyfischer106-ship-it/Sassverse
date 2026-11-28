import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Community } from '../shared/types';
import { use3DCapability } from './capability';
import { createStardustField, createStudioEnvironment, startPacedLoop } from './glRuntime';

interface CommunitiesGalaxyCanvasProps {
  communities: Community[];
  activeCategory: string;
  selectedCommunityId?: string | null;
  onSelectCommunity: (community: Community) => void;
  reducedMotion?: boolean;
  lowPower3d?: boolean;
  className?: string;
}

function createArchipelagoTexture(primaryHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(200, 110, 20, 256, 128, 280);
    grad.addColorStop(0, accentHex);
    grad.addColorStop(0.55, primaryHex);
    grad.addColorStop(1, '#090914');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    for (let y = 32; y < 256; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(160, y - 16, 340, y + 16, 512, y);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function CommunitiesGalaxyCanvas({
  communities,
  activeCategory,
  selectedCommunityId,
  onSelectCommunity,
  reducedMotion = false,
  lowPower3d = false,
  className = '',
}: CommunitiesGalaxyCanvasProps) {
  const capability = use3DCapability(reducedMotion, lowPower3d);
  const [force2D, setForce2D] = useState(false);
  const [drifting, setDrifting] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hovered, setHovered] = useState<Community | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const resetRef = useRef<(() => void) | null>(null);
  const categoryRef = useRef(activeCategory);
  categoryRef.current = activeCategory;
  const selectedRef = useRef(selectedCommunityId);
  selectedRef.current = selectedCommunityId;
  const driftingRef = useRef(drifting);
  driftingRef.current = drifting;
  const onSelectRef = useRef(onSelectCommunity);
  onSelectRef.current = onSelectCommunity;

  const show2D = force2D || !capability.shouldUse3D || contextLost;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        setDockCollapsed((p) => !p);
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
    const height = Math.max(280, container.clientHeight);
    const isSoft = capability.isSoftwareGl;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoft,
      powerPreference: isSoft ? 'low-power' : 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoft ? 1 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onRestored = () => setContextLost(false);
    renderer.domElement.addEventListener('webglcontextlost', onLost);
    renderer.domElement.addEventListener('webglcontextrestored', onRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#05050a');
    scene.fog = new THREE.FogExp2(0x05050a, 0.022);
    const studioEnv = createStudioEnvironment(renderer, scene, 0.72);

    const getFovForWidth = (w: number) => (w < 640 ? 56 : 45);
    const camera = new THREE.PerspectiveCamera(getFovForWidth(width), width / height, 0.1, 120);
    const defaultPos = new THREE.Vector3(0, 8.5, 19);
    camera.position.copy(defaultPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoft;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.minDistance = 8;
    controls.maxDistance = 34;

    resetRef.current = () => {
      camera.position.copy(defaultPos);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    const keyLight = new THREE.DirectionalLight('#fff2e0', 2.3);
    keyLight.position.set(12, 16, 10);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#93c5fd', '#1a1033', 0.85);
    scene.add(hemiLight);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];
    const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

    const constellationGroup = new THREE.Group();
    scene.add(constellationGroup);

    const nodes: Array<{
      community: Community;
      group: THREE.Group;
      planet: THREE.Mesh;
      ring: THREE.Mesh;
      satellites: THREE.Group;
      basePos: THREE.Vector3;
    }> = [];
    const pickables: THREE.Object3D[] = [];
    const linePoints: THREE.Vector3[] = [];

    const total = Math.max(1, communities.length);
    communities.forEach((comm, idx) => {
      const angle = (idx / total) * Math.PI * 2;
      const spread = 6.8 + (idx % 2) * 2.2;
      const basePos = new THREE.Vector3(
        Math.cos(angle) * spread,
        Math.sin(idx * 1.7) * 1.9,
        Math.sin(angle) * spread,
      );

      const group = new THREE.Group();
      group.position.copy(basePos);
      constellationGroup.add(group);

      const tex = createArchipelagoTexture(comm.planet_color, comm.accent_color);
      tex.anisotropy = maxAnisotropy;
      textures.push(tex);

      const size = Math.max(0.85, comm.planet_size * 1.05);
      const pGeo = new THREE.SphereGeometry(size, 26, 20);
      const pMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.48,
        metalness: 0.22,
      });
      const planet = new THREE.Mesh(pGeo, pMat);
      planet.layers.enable(1);
      planet.userData.community = comm;
      group.add(planet);
      pickables.push(planet);

      const atmoGeo = new THREE.SphereGeometry(size * 1.14, 18, 14);
      const atmoMat = new THREE.MeshBasicMaterial({
        color: comm.accent_color,
        transparent: true,
        opacity: 0.14,
      });
      group.add(new THREE.Mesh(atmoGeo, atmoMat));

      const ringGeo = new THREE.TorusGeometry(size * 1.5, 0.045, 10, 48);
      const ringMat = new THREE.MeshStandardMaterial({
        color: comm.accent_color,
        metalness: 0.78,
        roughness: 0.22,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.4;
      ring.rotation.y = idx * 0.5;
      group.add(ring);

      const satellites = new THREE.Group();
      const satCount = Math.min(5, Math.max(2, comm.member_count));
      const satGeo = new THREE.OctahedronGeometry(0.14, 0);
      const satMat = new THREE.MeshStandardMaterial({
        color: '#f4f4f8',
        emissive: comm.accent_color,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.6,
      });
      geometries.push(satGeo);
      materials.push(satMat);

      for (let s = 0; s < satCount; s++) {
        const sa = (s / satCount) * Math.PI * 2;
        const sm = new THREE.Mesh(satGeo, satMat);
        sm.position.set(Math.cos(sa) * (size * 1.95), Math.sin(sa * 2) * 0.28, Math.sin(sa) * (size * 1.95));
        satellites.add(sm);
      }
      group.add(satellites);

      geometries.push(pGeo, atmoGeo, ringGeo);
      materials.push(pMat, atmoMat, ringMat);
      nodes.push({ community: comm, group, planet, ring, satellites, basePos });
    });

    // Connect community archipelago nodes with crisp cosmic filaments
    if (nodes.length > 1) {
      for (let i = 0; i < nodes.length; i++) {
        const next = nodes[(i + 1) % nodes.length];
        linePoints.push(nodes[i].basePos, next.basePos);
        if (nodes.length > 3 && i + 2 < nodes.length) {
          linePoints.push(nodes[i].basePos, nodes[i + 2].basePos);
        }
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(linePoints);
      const lineMat = new THREE.LineBasicMaterial({
        color: '#8b5cf6',
        transparent: true,
        opacity: 0.24,
      });
      constellationGroup.add(new THREE.LineSegments(lineGeo, lineMat));
      geometries.push(lineGeo);
      materials.push(lineMat);
    }

    const stardust = createStardustField(isSoft ? 140 : 420, 12, 34, '#60a5fa');
    scene.add(stardust.mesh);
    geometries.push(stardust.geometry);
    materials.push(stardust.material);

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointer = new THREE.Vector2();
    let lastCast = 0;
    let downPos = { x: 0, y: 0 };

    const updatePointer = (cx: number, cy: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((cx - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((cy - rect.top) / rect.height) * 2 + 1;
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const now = performance.now();
      if (now - lastCast < 24) return;
      lastCast = now;
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      const comm = (hits[0]?.object?.userData?.community as Community | undefined) ?? null;
      setHovered(comm);
      renderer.domElement.style.cursor = comm ? 'pointer' : 'grab';
    };

    const onDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 12) return;
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      const comm = hits[0]?.object?.userData?.community as Community | undefined;
      if (comm) onSelectRef.current(comm);
    };

    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);

    const resizeObs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(260, entry.contentRect.width);
        const h = Math.max(240, entry.contentRect.height);
        camera.fov = getFovForWidth(w);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObs.observe(container);

    const stopLoop = startPacedLoop(renderer, isSoft, (dt, elapsed) => {
      if (driftingRef.current) {
        constellationGroup.rotation.y += dt * 0.08;
      }

      nodes.forEach((n, idx) => {
        const matchesCat =
          categoryRef.current === 'All' || n.community.category === categoryRef.current;
        const isSelected = selectedRef.current === n.community.id;
        const targetScale = isSelected ? 1.32 : matchesCat ? 1.0 : 0.62;
        const s = THREE.MathUtils.damp(n.group.scale.x, targetScale, 6, dt);
        n.group.scale.setScalar(s);
        n.planet.rotation.y += dt * 0.35;
        n.satellites.rotation.y += dt * 0.7;
        n.group.position.y = n.basePos.y + Math.sin(elapsed * 1.1 + idx) * 0.22;
      });

      stardust.mesh.rotation.y -= dt * 0.02;
      controls.update();
      renderer.render(scene, camera);
    });

    return () => {
      stopLoop();
      resizeObs.disconnect();
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('webglcontextlost', onLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onRestored);
      controls.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      studioEnv.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [communities, show2D, capability.isSoftwareGl]);

  if (show2D) {
    return (
      <div className={`rounded-2xl border border-white/10 bg-[#080812] p-6 ${className}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
              2D CONSTELLATION MAP
            </p>
            <h3 className="mt-1 font-display text-lg font-semibold text-white">
              Community Archipelago ({communities.length})
            </h3>
          </div>
          {capability.shouldUse3D && !contextLost && (
            <button
              type="button"
              onClick={() => setForce2D(false)}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white"
            >
              Switch to 3D Galaxy
            </button>
          )}
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {communities
            .filter((c) => activeCategory === 'All' || c.category === activeCategory)
            .map((comm) => (
              <button
                key={comm.id}
                type="button"
                onClick={() => onSelectCommunity(comm)}
                className={`rounded-xl border p-4 text-left ${
                  selectedCommunityId === comm.id
                    ? 'border-[#8b5cf6] bg-[#8b5cf6]/15'
                    : 'border-white/10 bg-[#11111e]'
                }`}
              >
                <p className="font-mono-num text-[11px] uppercase text-[#22d3ee]">{comm.category}</p>
                <p className="mt-1 font-display text-base font-bold text-white">{comm.name}</p>
                <p className="mt-1 text-xs text-[#a1a1ba]">{comm.tagline}</p>
              </button>
            ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#05050a] ${className}`}>
      <div ref={containerRef} className="h-full w-full min-h-[280px] touch-none" />

      {hovered && (
        <div className="pointer-events-none absolute top-3 right-3 left-3 max-w-xs rounded-xl border border-white/15 bg-[#0b0b14]/95 px-3.5 py-2.5 sm:top-4 sm:right-auto sm:left-4">
          <p className="font-mono-num text-[11px] uppercase text-[#22d3ee]">{hovered.category}</p>
          <p className="font-display text-sm font-semibold text-white">{hovered.name}</p>
          <p className="mt-0.5 text-xs text-[#a1a1ba]">{hovered.member_count} members</p>
        </div>
      )}

      <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex items-end justify-between sm:right-4 sm:bottom-4 sm:left-4">
        {dockCollapsed ? (
          <button
            type="button"
            onClick={() => setDockCollapsed(false)}
            className="pointer-events-auto min-h-[40px] rounded-lg border border-white/15 bg-[#0b0b14]/95 px-3 py-1.5 text-xs font-medium text-white"
          >
            Controls (H)
          </button>
        ) : (
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-xl border border-white/12 bg-[#0b0b14]/95 p-1.5 sm:gap-2 sm:px-3 sm:py-2">
            <button
              type="button"
              onClick={() => setDrifting((v) => !v)}
              className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-medium sm:min-h-0 sm:rounded-md ${
                drifting ? 'bg-[#8b5cf6] text-white' : 'bg-white/5 text-[#a1a1ba]'
              }`}
            >
              {drifting ? 'Drifting' : 'Paused'}
            </button>
            <button
              type="button"
              onClick={() => resetRef.current?.()}
              className="min-h-[38px] rounded-lg bg-white/5 px-2.5 py-1 text-xs font-medium text-white sm:min-h-0 sm:rounded-md"
            >
              Reset View
            </button>
            <button
              type="button"
              onClick={() => setForce2D(true)}
              className="min-h-[38px] rounded-lg bg-white/5 px-2.5 py-1 text-xs font-medium text-white sm:min-h-0 sm:rounded-md"
            >
              2D Map
            </button>
            <button
              type="button"
              onClick={() => setDockCollapsed(true)}
              className="min-h-[38px] rounded-lg px-2.5 py-1 text-xs text-[#a1a1ba] hover:text-white sm:min-h-0 sm:rounded-md"
            >
              Hide
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
