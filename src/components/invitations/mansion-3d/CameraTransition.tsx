"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

export interface CameraTransitionRequest {
  key: number;
  position: [number, number, number];
  lookAt: [number, number, number];
  immediate?: boolean;
}

interface CameraTransitionProps {
  request: CameraTransitionRequest | null;
  reducedMotion?: boolean;
  onTransitionStateChange?: (active: boolean) => void;
  onTransitionComplete?: (
    finalPos: [number, number, number],
    eulerYXZ: [number, number]
  ) => void;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function CameraTransition({
  request,
  reducedMotion = false,
  onTransitionStateChange,
  onTransitionComplete,
}: CameraTransitionProps) {
  const { camera } = useThree();
  const animRef = useRef<{
    active: boolean;
    elapsed: number;
    duration: number;
    startPos: THREE.Vector3;
    endPos: THREE.Vector3;
    startQuat: THREE.Quaternion;
    endQuat: THREE.Quaternion;
  } | null>(null);

  useEffect(() => {
    if (!request) return;

    const endPos = new THREE.Vector3(...request.position);
    const dummyCam = new THREE.PerspectiveCamera();
    dummyCam.position.copy(endPos);
    dummyCam.lookAt(new THREE.Vector3(...request.lookAt));
    const endQuat = dummyCam.quaternion.clone();

    if (request.immediate || reducedMotion) {
      camera.position.copy(endPos);
      camera.quaternion.copy(endQuat);
      const euler = new THREE.Euler().setFromQuaternion(endQuat, "YXZ");
      animRef.current = null;
      onTransitionStateChange?.(false);
      onTransitionComplete?.(request.position, [euler.y, euler.x]);
      return;
    }

    animRef.current = {
      active: true,
      elapsed: 0,
      duration: 0.85,
      startPos: camera.position.clone(),
      endPos,
      startQuat: camera.quaternion.clone(),
      endQuat,
    };
    onTransitionStateChange?.(true);
  }, [request, reducedMotion, camera, onTransitionStateChange, onTransitionComplete]);

  useFrame((_, delta) => {
    const anim = animRef.current;
    if (!anim || !anim.active) return;

    anim.elapsed += Math.min(delta, 0.08);
    const rawT = Math.min(1, anim.elapsed / anim.duration);
    const eased = easeInOutCubic(rawT);

    camera.position.lerpVectors(anim.startPos, anim.endPos, eased);
    camera.quaternion.slerpQuaternions(anim.startQuat, anim.endQuat, eased);

    if (rawT >= 1) {
      anim.active = false;
      animRef.current = null;
      const euler = new THREE.Euler().setFromQuaternion(anim.endQuat, "YXZ");
      onTransitionStateChange?.(false);
      onTransitionComplete?.(
        [anim.endPos.x, anim.endPos.y, anim.endPos.z],
        [euler.y, euler.x]
      );
    }
  });

  return null;
}
