import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { SARCASM_MODES } from '../shared/sarcasm';
import type { SarcasmMode } from '../shared/types';
import { use3DCapability } from './capability';
import { createStardustField, createStudioEnvironment, startPacedLoop } from './glRuntime';

interface SarcasmCoreCanvasProps {
  activeMode: SarcasmMode;
  onSelectMode: (mode: SarcasmMode) => void;
  reducedMotion?: boolean;
  lowPower3d?: boolean;
  className?: string;
}

const MODE_ORDER: SarcasmMode[] = ['off', 'playful', 'dry', 'sarcastic', 'chaotic'];

const MODE_SPECS: Record<
  SarcasmMode,
  { color: string; accent: string; speed: number; pulse: number; scale: number }
> = {
  off: { color: '#60a5fa', accent: '#93c5fd', speed: 0.35, pulse: 0.03, scale: 0.94 },
  playful: { color: '#22d3ee', accent: '#67e8f9', speed: 0.72, pulse: 0.06, scale: 1.0 },
  dry: { color: '#94a3b8', accent: '#cbd5e1', speed: 0.22, pulse: 0.015, scale: 0.96 },
  sarcastic: { color: '#8b5cf6', accent: '#c4b5fd', speed: 1.15, pulse: 0.09, scale: 1.06 },
  chaotic: { color: '#f472b6', accent: '#f59e0b', speed: 1.9, pulse: 0.14, scale: 1.14 },
};

export function SarcasmCoreCanvas({
  activeMode,
  onSelectMode,
  reducedMotion = false,
  lowPower3d = false,
  className = '',
}: SarcasmCoreCanvasProps) {
  const capability = use3DCapability(reducedMotion, lowPower3d);
  const [force2D, setForce2D] = useState(false);
  const [spinning, setSpinning] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hoveredMode, setHoveredMode] = useState<SarcasmMode | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const resetRef = useRef<(() => void) | null>(null);
  const activeModeRef = useRef(activeMode);
  activeModeRef.current = activeMode;
  const spinningRef = useRef(spinning);
  spinningRef.current = spinning;
  const onSelectRef = useRef(onSelectMode);
  onSelectRef.current = onSelectMode;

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
    scene.fog = new THREE.FogExp2(0x05050a, 0.032);
    const studioEnv = createStudioEnvironment(renderer, scene, 0.78);

    const getFovForWidth = (w: number) => (w < 640 ? 54 : 42);
    const camera = new THREE.PerspectiveCamera(getFovForWidth(width), width / height, 0.1, 100);
    const defaultPos = new THREE.Vector3(0, 3.6, 10.5);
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
    controls.maxPolarAngle = Math.PI * 0.65;
    controls.minPolarAngle = Math.PI * 0.2;

    resetRef.current = () => {
      camera.position.copy(defaultPos);
      controls.target.set(0, 0, 0);
      controls.update();
    };

    const keyLight = new THREE.DirectionalLight('#fff2e0', 2.4);
    keyLight.position.set(8, 12, 9);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight('#93c5fd', '#1a1033', 0.85);
    scene.add(hemiLight);

    const reactorLight = new THREE.PointLight('#8b5cf6', 14, 24, 1.5);
    scene.add(reactorLight);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    // 8-Part Composite 3D Sarcasm Reactor Group
    const reactorGroup = new THREE.Group();
    scene.add(reactorGroup);

    const coreGeo = new THREE.IcosahedronGeometry(1.35, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#8b5cf6',
      emissive: '#8b5cf6',
      emissiveIntensity: 0.75,
      metalness: 0.4,
      roughness: 0.22,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    reactorGroup.add(coreMesh);

    const shellGeo = new THREE.IcosahedronGeometry(1.7, 0);
    const shellMat = new THREE.MeshStandardMaterial({
      color: '#c4b5fd',
      emissive: '#8b5cf6',
      emissiveIntensity: 0.3,
      wireframe: true,
      transparent: true,
      opacity: 0.42,
    });
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    reactorGroup.add(shellMesh);

    const ringGeo1 = new THREE.TorusGeometry(2.35, 0.065, 14, 64);
    const ringMat1 = new THREE.MeshStandardMaterial({
      color: '#c4b5fd',
      metalness: 0.88,
      roughness: 0.16,
    });
    const ring1 = new THREE.Mesh(ringGeo1, ringMat1);
    ring1.rotation.x = Math.PI * 0.35;
    reactorGroup.add(ring1);

    const ringGeo2 = new THREE.TorusGeometry(2.85, 0.055, 14, 64);
    const ringMat2 = new THREE.MeshStandardMaterial({
      color: '#60a5fa',
      metalness: 0.82,
      roughness: 0.24,
    });
    const ring2 = new THREE.Mesh(ringGeo2, ringMat2);
    ring2.rotation.y = Math.PI * 0.4;
    reactorGroup.add(ring2);

    const ringGeo3 = new THREE.TorusGeometry(3.35, 0.04, 12, 72);
    const ringMat3 = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      metalness: 0.78,
      roughness: 0.28,
    });
    const ring3 = new THREE.Mesh(ringGeo3, ringMat3);
    ring3.rotation.x = -Math.PI * 0.28;
    reactorGroup.add(ring3);

    geometries.push(coreGeo, shellGeo, ringGeo1, ringGeo2, ringGeo3);
    materials.push(coreMat, shellMat, ringMat1, ringMat2, ringMat3);

    // 5 Interactive 3D Tone Beacon Satellites on Layer 1
    const beaconHandles: Array<{
      mode: SarcasmMode;
      group: THREE.Group;
      mesh: THREE.Mesh;
      ring: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      baseAngle: number;
    }> = [];
    const pickables: THREE.Object3D[] = [];

    MODE_ORDER.forEach((mode, idx) => {
      const spec = MODE_SPECS[mode];
      const angle = (idx / MODE_ORDER.length) * Math.PI * 2 - Math.PI / 2;
      const bGroup = new THREE.Group();
      bGroup.position.set(Math.cos(angle) * 4.5, ((idx % 2) - 0.5) * 0.7, Math.sin(angle) * 4.5);
      scene.add(bGroup);

      const bGeo = new THREE.OctahedronGeometry(0.42, 0);
      const bMat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.45,
        metalness: 0.55,
        roughness: 0.25,
      });
      const bMesh = new THREE.Mesh(bGeo, bMat);
      bMesh.layers.enable(1);
      bMesh.userData.mode = mode;
      bGroup.add(bMesh);
      pickables.push(bMesh);

      const haloGeo = new THREE.TorusGeometry(0.64, 0.03, 10, 32);
      const haloMat = new THREE.MeshStandardMaterial({
        color: spec.accent,
        metalness: 0.8,
        roughness: 0.2,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = Math.PI / 2;
      bGroup.add(halo);

      geometries.push(bGeo, haloGeo);
      materials.push(bMat, haloMat);
      beaconHandles.push({ mode, group: bGroup, mesh: bMesh, ring: halo, mat: bMat, baseAngle: angle });
    });

    const stardust = createStardustField(isSoft ? 120 : 340, 7, 22, '#c4b5fd');
    scene.add(stardust.mesh);
    geometries.push(stardust.geometry);
    materials.push(stardust.material);

    // Layer-1 Raycasting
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
      const mode = (hits[0]?.object?.userData?.mode as SarcasmMode | undefined) ?? null;
      setHoveredMode(mode);
      renderer.domElement.style.cursor = mode ? 'pointer' : 'grab';
    };

    const onDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 12) return;
      updatePointer(e.clientX, e.clientY);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickables, false);
      const mode = hits[0]?.object?.userData?.mode as SarcasmMode | undefined;
      if (mode) onSelectRef.current(mode);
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

    const targetColor = new THREE.Color();
    const accentColor = new THREE.Color();
    let currentSpeed = 1.0;

    const stopLoop = startPacedLoop(renderer, isSoft, (dt, elapsed) => {
      const spec = MODE_SPECS[activeModeRef.current];
      targetColor.set(spec.color);
      accentColor.set(spec.accent);

      coreMat.color.lerp(targetColor, 1 - Math.exp(-5 * dt));
      coreMat.emissive.lerp(targetColor, 1 - Math.exp(-5 * dt));
      shellMat.color.lerp(accentColor, 1 - Math.exp(-5 * dt));
      ringMat1.color.lerp(accentColor, 1 - Math.exp(-5 * dt));
      reactorLight.color.lerp(targetColor, 1 - Math.exp(-5 * dt));

      currentSpeed = THREE.MathUtils.damp(currentSpeed, spinningRef.current ? spec.speed : 0, 4, dt);
      const targetScale = spec.scale + Math.sin(elapsed * (2 + spec.speed * 2)) * spec.pulse;
      const dampedScale = THREE.MathUtils.damp(reactorGroup.scale.x, targetScale, 6, dt);
      reactorGroup.scale.setScalar(dampedScale);

      coreMesh.rotation.y += dt * 0.6 * currentSpeed;
      shellMesh.rotation.y -= dt * 0.4 * currentSpeed;
      ring1.rotation.z += dt * 0.9 * currentSpeed;
      ring2.rotation.x += dt * 0.7 * currentSpeed;
      ring3.rotation.y -= dt * 0.55 * currentSpeed;

      beaconHandles.forEach((b, idx) => {
        const isSelected = b.mode === activeModeRef.current;
        const s = THREE.MathUtils.damp(b.group.scale.x, isSelected ? 1.42 : 0.92, 6, dt);
        b.group.scale.setScalar(s);
        b.mesh.rotation.y += dt * (isSelected ? 1.8 : 0.6);
        b.ring.rotation.z += dt * (isSelected ? 1.4 : 0.4);
        b.mat.emissiveIntensity = isSelected ? 0.95 : 0.35;
        b.group.position.y = Math.sin(elapsed * 1.4 + idx) * 0.35;
      });

      stardust.mesh.rotation.y += dt * 0.04;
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

  if (show2D) {
    return (
      <div className={`rounded-2xl border border-white/10 bg-[#080812] p-6 ${className}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono-num text-xs uppercase tracking-[0.2em] text-[#8b5cf6]">
              2D CALIBRATION SCHEMATIC
            </p>
            <h3 className="mt-1 font-display text-lg font-semibold text-white">
              Sarcasm Mode Resonance Array
            </h3>
          </div>
          {capability.shouldUse3D && !contextLost && (
            <button
              type="button"
              onClick={() => setForce2D(false)}
              className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white"
            >
              Switch to 3D Reactor
            </button>
          )}
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-5">
          {MODE_ORDER.map((m) => {
            const active = m === activeMode;
            const spec = MODE_SPECS[m];
            return (
              <button
                key={m}
                type="button"
                onClick={() => onSelectMode(m)}
                className={`rounded-xl border p-4 text-left transition ${
                  active ? 'border-[#8b5cf6] bg-[#8b5cf6]/15' : 'border-white/10 bg-[#11111e]'
                }`}
              >
                <span
                  className="block h-4 w-4 rounded-full"
                  style={{ backgroundColor: spec.color }}
                />
                <p className="mt-3 font-display text-sm font-bold text-white">
                  {SARCASM_MODES[m].label}
                </p>
                <p className="mt-1 text-xs text-[#a1a1ba]">{SARCASM_MODES[m].tagline}</p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#05050a] ${className}`}>
      <div ref={containerRef} className="h-full w-full min-h-[280px] touch-none" />

      <div className="pointer-events-none absolute top-3 right-3 left-3 max-w-xs rounded-xl border border-white/12 bg-[#0b0b14]/95 px-3.5 py-2.5 sm:top-4 sm:right-auto sm:left-4">
        <p className="font-mono-num text-[11px] uppercase tracking-wider text-[#22d3ee]">
          {hoveredMode
            ? `Tap node: ${SARCASM_MODES[hoveredMode].label}`
            : `Active Resonance · ${SARCASM_MODES[activeMode].label}`}
        </p>
        <p className="mt-0.5 text-xs text-[#a1a1ba]">{SARCASM_MODES[activeMode].tagline}</p>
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
              onClick={() => setSpinning((v) => !v)}
              className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-medium sm:min-h-0 sm:rounded-md ${
                spinning ? 'bg-[#8b5cf6] text-white' : 'bg-white/5 text-[#a1a1ba]'
              }`}
            >
              {spinning ? 'Reactor Active' : 'Paused'}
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
