import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { AvatarConfig } from '../shared/types';
import { use3DCapability } from './capability';

interface AvatarCanvasProps {
  config: AvatarConfig;
  size?: number;
  interactive?: boolean;
  className?: string;
}

export function AvatarBadge({
  config,
  size = 40,
  className = '',
}: {
  config: AvatarConfig;
  size?: number;
  className?: string;
}) {
  return (
    <div
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 30% 25%, ${config.accentColor}, ${config.primaryColor} 68%, #090914)`,
      }}
      className={`relative flex shrink-0 items-center justify-center rounded-xl border border-white/15 shadow-sm ${className}`}
      aria-hidden="true"
    >
      <span className="font-display text-xs font-bold uppercase tracking-wider text-white/95">
        {config.archetype.slice(0, 2)}
      </span>
    </div>
  );
}

export function AvatarCanvas({
  config,
  size = 240,
  interactive = true,
  className = '',
}: AvatarCanvasProps) {
  const capability = use3DCapability(false, false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!capability.shouldUse3D) return;
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: !capability.isSoftwareGl,
      alpha: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, capability.isSoftwareGl ? 1 : 2));
    renderer.setSize(size, size);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.75;

    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
    camera.position.set(0, 0.4, 4.2);

    const key = new THREE.DirectionalLight('#fff3e4', 2.1);
    key.position.set(3, 5, 4);
    scene.add(key);

    const rim = new THREE.DirectionalLight(config.accentColor, 1.4);
    rim.position.set(-4, -2, -3);
    scene.add(rim);

    const group = new THREE.Group();
    scene.add(group);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];

    const mainMat = new THREE.MeshStandardMaterial({
      color: config.primaryColor,
      emissive: config.primaryColor,
      emissiveIntensity: 0.25 * config.glowIntensity,
      metalness: 0.45,
      roughness: 0.24,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: config.accentColor,
      emissive: config.accentColor,
      emissiveIntensity: 0.35 * config.glowIntensity,
      metalness: 0.72,
      roughness: 0.2,
    });
    materials.push(mainMat, accentMat);

    // Body archetype
    let bodyGeo: THREE.BufferGeometry;
    if (config.archetype === 'prism') {
      bodyGeo = new THREE.OctahedronGeometry(0.92, 0);
    } else if (config.archetype === 'crystal') {
      bodyGeo = new THREE.IcosahedronGeometry(0.92, 0);
    } else if (config.archetype === 'monolith') {
      bodyGeo = new THREE.BoxGeometry(1.05, 1.45, 0.78);
    } else if (config.archetype === 'saturn') {
      bodyGeo = new THREE.SphereGeometry(0.78, 28, 22);
    } else {
      bodyGeo = new THREE.SphereGeometry(0.86, 28, 22);
    }
    const bodyMesh = new THREE.Mesh(bodyGeo, mainMat);
    group.add(bodyMesh);
    geometries.push(bodyGeo);

    // Visor / Expressive band
    const visorGeo = new THREE.TorusGeometry(0.7, 0.075, 12, 36);
    const visorMesh = new THREE.Mesh(visorGeo, accentMat);
    visorMesh.rotation.x = Math.PI * 0.48;
    group.add(visorMesh);
    geometries.push(visorGeo);

    if (config.archetype === 'saturn') {
      const saturnRingGeo = new THREE.TorusGeometry(1.22, 0.06, 12, 48);
      const saturnRing = new THREE.Mesh(saturnRingGeo, accentMat);
      saturnRing.rotation.x = Math.PI * 0.38;
      saturnRing.rotation.y = 0.3;
      group.add(saturnRing);
      geometries.push(saturnRingGeo);
    }

    // Accessories
    const orbiters: THREE.Mesh[] = [];
    if (config.accessory === 'halo') {
      const haloGeo = new THREE.TorusGeometry(0.62, 0.045, 10, 40);
      const halo = new THREE.Mesh(haloGeo, accentMat);
      halo.position.y = 1.15;
      halo.rotation.x = Math.PI / 2;
      group.add(halo);
      geometries.push(haloGeo);
    } else if (config.accessory === 'crown') {
      for (let i = 0; i < 4; i++) {
        const spikeGeo = new THREE.ConeGeometry(0.14, 0.38, 6);
        const spike = new THREE.Mesh(spikeGeo, accentMat);
        const a = (i / 4) * Math.PI * 2;
        spike.position.set(Math.cos(a) * 0.42, 1.1, Math.sin(a) * 0.42);
        group.add(spike);
        geometries.push(spikeGeo);
      }
    } else if (config.accessory === 'wings') {
      const wingGeo = new THREE.BoxGeometry(0.75, 0.28, 0.08);
      const leftWing = new THREE.Mesh(wingGeo, accentMat);
      leftWing.position.set(-1.15, 0.15, -0.2);
      leftWing.rotation.z = 0.4;
      const rightWing = new THREE.Mesh(wingGeo, accentMat);
      rightWing.position.set(1.15, 0.15, -0.2);
      rightWing.rotation.z = -0.4;
      group.add(leftWing, rightWing);
      geometries.push(wingGeo);
    } else if (config.accessory === 'orbiters') {
      const orbGeo = new THREE.SphereGeometry(0.14, 12, 10);
      geometries.push(orbGeo);
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(orbGeo, accentMat);
        group.add(m);
        orbiters.push(m);
      }
    }

    let pointerRotY = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerRotY = nx * 0.85;
    };
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;
    let disposed = false;

    const tick = (now: number) => {
      if (disposed) return;
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;

      group.rotation.y += dt * 0.55;
      group.rotation.y = THREE.MathUtils.damp(group.rotation.y, group.rotation.y + pointerRotY * 0.02, 4, dt);
      group.position.y = Math.sin(elapsed * 2) * 0.08;

      orbiters.forEach((orb, idx) => {
        const a = elapsed * 2 + (idx * Math.PI * 2) / 3;
        orb.position.set(Math.cos(a) * 1.32, Math.sin(a * 1.5) * 0.35, Math.sin(a) * 1.32);
      });

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [config, size, interactive, capability.shouldUse3D, capability.isSoftwareGl]);

  if (!capability.shouldUse3D) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`flex max-w-full flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#0b0b14] ${className}`}
      >
        <AvatarBadge config={config} size={Math.round(size * 0.45)} />
        <p className="mt-3 font-mono-num text-xs uppercase tracking-wider text-[#a1a1ba]">
          {config.archetype} · {config.accessory}
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size }}
      className={`max-w-full overflow-hidden rounded-2xl border border-white/10 bg-[#090913] touch-pan-y ${className}`}
    />
  );
}
