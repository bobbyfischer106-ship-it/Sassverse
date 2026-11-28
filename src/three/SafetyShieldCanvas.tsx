import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { use3DCapability } from './capability';
import { createStardustField, createStudioEnvironment, startPacedLoop } from './glRuntime';

export type SafetyPillarId = 'sessions' | 'blocks' | 'sanitization' | 'moderation';

export interface SafetyPillarSpec {
  id: SafetyPillarId;
  title: string;
  summary: string;
  color: string;
}

export const SAFETY_PILLARS: SafetyPillarSpec[] = [
  {
    id: 'sessions',
    title: 'In-Memory Sessions & Membership',
    summary:
      'Bearer session tokens stay in memory rather than localStorage, and every room, search query, and attachment checks server membership.',
    color: '#22d3ee',
  },
  {
    id: 'blocks',
    title: 'Bidirectional User Blocks',
    summary:
      'Blocking works in both directions to immediately hide direct chats, reject new messages, and filter peer discovery.',
    color: '#8b5cf6',
  },
  {
    id: 'sanitization',
    title: 'Attachment & Link Sanitization',
    summary:
      'File uploads enforce an explicit MIME allowlist and 5 MB limit, while chat link extraction rejects javascript: and data: URIs.',
    color: '#60a5fa',
  },
  {
    id: 'moderation',
    title: 'Moderation & Audit Portal',
    summary:
      'Platform moderator portals verify roles server-side (403 for standard members) and log every report resolution to an immutable audit trail.',
    color: '#34d399',
  },
];

interface SafetyShieldCanvasProps {
  activePillar: SafetyPillarId;
  onSelectPillar: (id: SafetyPillarId) => void;
  reducedMotion?: boolean;
  lowPower3d?: boolean;
  className?: string;
}

export function SafetyShieldCanvas({
  activePillar,
  onSelectPillar,
  reducedMotion = false,
  lowPower3d = false,
  className = '',
}: SafetyShieldCanvasProps) {
  const capability = use3DCapability(reducedMotion, lowPower3d);
  const [force2D, setForce2D] = useState(false);
  const [shieldActive, setShieldActive] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoveredPillar, setHoveredPillar] = useState<SafetyPillarSpec | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const resetRef = useRef<(() => void) | null>(null);
  const activeRef = useRef(activePillar);
  activeRef.current = activePillar;
  const shieldActiveRef = useRef(shieldActive);
  shieldActiveRef.current = shieldActive;
  const onSelectRef = useRef(onSelectPillar);
  onSelectRef.current = onSelectPillar;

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
    renderer.toneMappingExposure = 1.06;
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
    scene.fog = new THREE.FogExp2(0x05050a, 0.03);
    const studioEnv = createStudioEnvironment(renderer, scene, 0.78);

    const getFovForWidth = (w: number) => (w < 640 ? 54 : 42);
    const camera = new THREE.PerspectiveCamera(getFovForWidth(width), width / height, 0.1, 100);
    const defaultPos = new THREE.Vector3(0, 3.8, 10.6);
    camera.position.copy(defaultPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoft;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    controls.minDistance = 6;
    controls.maxDistance = 18;

    resetRef.current = () => {
      camera.position.copy(defaultPos);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    const keyLight = new THREE.DirectionalLight('#fff2e0', 2.3);
    keyLight.position.set(10, 14, 8);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#93c5fd', '#0d2626', 0.85);
    scene.add(hemiLight);

    const vaultLight = new THREE.PointLight('#22d3ee', 14, 24, 1.5);
    scene.add(vaultLight);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    // Composite 3D Trust Vault & Defense Shield Group
    const vaultGroup = new THREE.Group();
    scene.add(vaultGroup);

    const coreGeo = new THREE.CylinderGeometry(0.85, 0.85, 2.0, 6);
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#1e293b',
      metalness: 0.88,
      roughness: 0.2,
    });
    vaultGroup.add(new THREE.Mesh(coreGeo, coreMat));

    const beaconGeo = new THREE.OctahedronGeometry(0.65, 0);
    const beaconMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#22d3ee',
      emissiveIntensity: 0.85,
      metalness: 0.35,
      roughness: 0.18,
    });
    const beacon = new THREE.Mesh(beaconGeo, beaconMat);
    beacon.position.y = 1.45;
    vaultGroup.add(beacon);

    const domeGeo = new THREE.IcosahedronGeometry(2.45, 1);
    const domeMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#60a5fa',
      emissiveIntensity: 0.25,
      wireframe: true,
      transparent: true,
      opacity: 0.38,
    });
    const domeMesh = new THREE.Mesh(domeGeo, domeMat);
    vaultGroup.add(domeMesh);

    const shieldRingGeo = new THREE.TorusGeometry(2.9, 0.06, 12, 64);
    const shieldRingMat = new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      metalness: 0.82,
      roughness: 0.24,
    });
    const shieldRing = new THREE.Mesh(shieldRingGeo, shieldRingMat);
    shieldRing.rotation.x = Math.PI / 2;
    vaultGroup.add(shieldRing);

    geometries.push(coreGeo, beaconGeo, domeGeo, shieldRingGeo);
    materials.push(coreMat, beaconMat, domeMat, shieldRingMat);

    // 4 Clickable Orbital Guardrail Pillars on Raycast Layer 1
    const nodeHandles: Array<{
      spec: SafetyPillarSpec;
      group: THREE.Group;
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
    }> = [];
    const pickables: THREE.Object3D[] = [];

    SAFETY_PILLARS.forEach((spec, idx) => {
      const angle = (idx / SAFETY_PILLARS.length) * Math.PI * 2 + Math.PI / 4;
      const g = new THREE.Group();
      g.position.set(Math.cos(angle) * 4.2, 0, Math.sin(angle) * 4.2);
      scene.add(g);

      const nGeo = new THREE.BoxGeometry(0.75, 1.35, 0.75);
      const nMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.38,
        metalness: 0.55,
        roughness: 0.26,
      });
      const nMesh = new THREE.Mesh(nGeo, nMat);
      nMesh.layers.enable(1);
      nMesh.userData.pillar = spec;
      g.add(nMesh);
      pickables.push(nMesh);

      const capGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.14, 6);
      const capMat = new THREE.MeshStandardMaterial({
        color: '#e2e8f0',
        metalness: 0.86,
        roughness: 0.18,
      });
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = 0.82;
      g.add(cap);

      geometries.push(nGeo, capGeo);
      materials.push(nMat, capMat);
      nodeHandles.push({ spec, group: g, mesh: nMesh, mat: nMat });
    });

    const stardust = createStardustField(isSoft ? 120 : 320, 7, 22, '#60a5fa');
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
      const spec = (hits[0]?.object?.userData?.pillar as SafetyPillarSpec | undefined) ?? null;
      setHoveredPillar(spec);
      renderer.domElement.style.cursor = spec ? 'pointer' : 'grab';
    };

    const onDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 12) return;
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      const spec = hits[0]?.object?.userData?.pillar as SafetyPillarSpec | undefined;
      if (spec) onSelectRef.current(spec.id);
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

    const activeColor = new THREE.Color();

    const stopLoop = startPacedLoop(renderer, isSoft, (dt, elapsed) => {
      const selectedSpec = SAFETY_PILLARS.find((p) => p.id === activeRef.current) ?? SAFETY_PILLARS[0];
      activeColor.set(selectedSpec.color);
      beaconMat.color.lerp(activeColor, 1 - Math.exp(-5 * dt));
      beaconMat.emissive.lerp(activeColor, 1 - Math.exp(-5 * dt));
      vaultLight.color.lerp(activeColor, 1 - Math.exp(-5 * dt));

      const targetDomeScale = shieldActiveRef.current ? 1.0 : 0.72;
      const ds = THREE.MathUtils.damp(domeMesh.scale.x, targetDomeScale, 5, dt);
      domeMesh.scale.setScalar(ds);
      domeMesh.rotation.y += dt * 0.25;
      beacon.rotation.y += dt * 0.9;
      shieldRing.rotation.z += dt * 0.35;

      nodeHandles.forEach((n, idx) => {
        const selected = n.spec.id === activeRef.current;
        const sc = THREE.MathUtils.damp(n.group.scale.x, selected ? 1.28 : 0.95, 6, dt);
        n.group.scale.setScalar(sc);
        n.mesh.rotation.y += dt * (selected ? 0.9 : 0.25);
        n.mat.emissiveIntensity = selected ? 0.85 : 0.25;
        n.group.position.y = Math.sin(elapsed * 1.3 + idx) * 0.24;
      });

      stardust.mesh.rotation.y += dt * 0.03;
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
      studioEnv.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [show2D, capability.isSoftwareGl]);

  const currentSpec = SAFETY_PILLARS.find((p) => p.id === activePillar) ?? SAFETY_PILLARS[0];

  if (show2D) {
    return (
      <div className={`rounded-2xl border border-white/10 bg-[#080812] p-6 ${className}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#22d3ee]">
              2D SECURITY ARCHITECTURE
            </p>
            <h3 className="mt-1 font-display text-lg font-semibold text-white">
              Defense Guardrail Nodes
            </h3>
          </div>
          {capability.shouldUse3D && !contextLost && (
            <button
              type="button"
              onClick={() => setForce2D(false)}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white"
            >
              Switch to 3D Vault
            </button>
          )}
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {SAFETY_PILLARS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onSelectPillar(p.id)}
              className={`rounded-xl border p-4 text-left ${
                activePillar === p.id ? 'border-[#22d3ee] bg-[#22d3ee]/10' : 'border-white/10 bg-[#11111e]'
              }`}
            >
              <p className="font-display text-sm font-bold text-white">{p.title}</p>
              <p className="mt-1 text-xs text-[#a1a1ba]">{p.summary}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#05050a] ${className}`}>
      <div ref={containerRef} className="h-full w-full min-h-[280px] touch-none" />

      <div className="pointer-events-none absolute top-3 right-3 left-3 max-w-xs rounded-xl border border-white/15 bg-[#0b0b14]/95 px-3.5 py-2.5 sm:top-4 sm:right-auto sm:left-4">
        <p className="font-mono-num text-[11px] uppercase text-[#22d3ee]">
          {hoveredPillar ? hoveredPillar.title : currentSpec.title}
        </p>
        <p className="mt-0.5 line-clamp-2 text-xs text-[#a1a1ba] sm:line-clamp-none">
          {hoveredPillar ? hoveredPillar.summary : currentSpec.summary}
        </p>
      </div>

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
              onClick={() => setShieldActive((v) => !v)}
              className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-medium sm:min-h-0 sm:rounded-md ${
                shieldActive ? 'bg-[#22d3ee] font-semibold text-[#05050a]' : 'bg-white/5 text-[#a1a1ba]'
              }`}
            >
              {shieldActive ? 'Shield Expanded' : 'Shield Compact'}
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
              2D Schematic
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
