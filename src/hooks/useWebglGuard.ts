/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback } from 'react';
import type * as THREE from 'three';

export function useWebglGuard() {
  const [glError, setGlError] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [retryCount, setRetryCount] = useState<number>(0);

  const handleRetry = useCallback(() => {
    setGlError(null);
    setContextLost(false);
    setRetryCount((c) => c + 1);
  }, []);

  const attachContextListeners = useCallback((renderer: THREE.WebGLRenderer) => {
    const canvas = renderer.domElement;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      setRetryCount((c) => c + 1);
    };

    canvas.addEventListener('webglcontextlost', onContextLost, false);
    canvas.addEventListener('webglcontextrestored', onContextRestored, false);

    return () => {
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
    };
  }, []);

  return {
    glError,
    setGlError,
    contextLost,
    retryCount,
    handleRetry,
    attachContextListeners,
  };
}
