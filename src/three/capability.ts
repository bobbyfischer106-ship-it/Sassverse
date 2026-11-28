import { useEffect, useState } from 'react';

export interface CapabilityState {
  webglSupported: boolean;
  isSoftwareGl: boolean;
  prefersReducedMotion: boolean;
  shouldUse3D: boolean;
}

let cachedProbe: { webglSupported: boolean; isSoftwareGl: boolean } | null = null;

export function probeWebGLCapability(): { webglSupported: boolean; isSoftwareGl: boolean } {
  if (cachedProbe) return cachedProbe;
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { webglSupported: false, isSoftwareGl: true };
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (canvas.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) {
      cachedProbe = { webglSupported: false, isSoftwareGl: true };
      return cachedProbe;
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    cachedProbe = { webglSupported: true, isSoftwareGl };
    return cachedProbe;
  } catch {
    cachedProbe = { webglSupported: false, isSoftwareGl: true };
    return cachedProbe;
  }
}

export function use3DCapability(userReducedMotion = false, userLowPower3d = false): CapabilityState {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const probe = probeWebGLCapability();
  const effectiveReduced = prefersReducedMotion || userReducedMotion;
  const shouldUse3D = probe.webglSupported && !effectiveReduced && !userLowPower3d;

  return {
    webglSupported: probe.webglSupported,
    isSoftwareGl: probe.isSoftwareGl,
    prefersReducedMotion: effectiveReduced,
    shouldUse3D,
  };
}
