import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _vec3 = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();

export function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  intensity = 0.72,
): { dispose: () => void } {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = intensity;
  return {
    dispose: () => {
      envTarget.dispose();
      pmrem.dispose();
    },
  };
}

export function createStardustField(
  count: number,
  minRadius: number,
  maxRadius: number,
  colorHex: string,
): {
  mesh: THREE.InstancedMesh;
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
} {
  const geometry = new THREE.OctahedronGeometry(0.06, 0);
  const material = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.65,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  const span = Math.max(1, maxRadius - minRadius);

  for (let i = 0; i < count; i++) {
    const r = minRadius + ((i * 73) % Math.round(span * 10)) / 10;
    const theta = i * 2.39996;
    const y = (((i * 29) % 100) / 100 - 0.5) * 14;
    _vec3.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
    _euler.set(i * 0.3, i * 0.5, 0);
    _quat.setFromEuler(_euler);
    const s = 0.5 + ((i * 17) % 10) / 10;
    _scale.set(s, s, s);
    _mat4.compose(_vec3, _quat, _scale);
    mesh.setMatrixAt(i, _mat4);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return { mesh, geometry, material };
}

export function startPacedLoop(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  onFrame: (dt: number, elapsed: number) => void,
): () => void {
  let disposed = false;
  let frameId = 0;
  let timerId = 0;
  let last = performance.now();
  let elapsed = 0;

  const afterDraw = (cb: () => void) => {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      timerId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        timerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        timerId = window.setTimeout(cb, 80);
      }
    };
    timerId = window.setTimeout(poll, 5);
  };

  const tick = () => {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    elapsed += dt;
    onFrame(dt, elapsed);
    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }
  };

  frameId = requestAnimationFrame(tick);

  return () => {
    disposed = true;
    cancelAnimationFrame(frameId);
    window.clearTimeout(timerId);
  };
}
