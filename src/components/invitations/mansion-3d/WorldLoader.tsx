"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  mansionAssetManager,
  type MansionModelId,
} from "@/lib/invitations/experience-3d/AssetManager";
import type { MansionRoomId } from "@/lib/invitations/types";

interface GlbModelInstanceProps {
  modelId: MansionModelId;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
}

export function GlbModelInstance({
  modelId,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
}: GlbModelInstanceProps) {
  const [group, setGroup] = useState<THREE.Group | null>(null);

  useEffect(() => {
    let mounted = true;
    void mansionAssetManager.loadModel(modelId).then((cloned) => {
      if (mounted) {
        setGroup(cloned);
      }
    });
    return () => {
      mounted = false;
    };
  }, [modelId]);

  if (!group) return null;
  return <primitive object={group} position={position} rotation={rotation} scale={scale} />;
}

export interface InstancedBoxSpec {
  position: [number, number, number];
  scale?: [number, number, number];
}

interface InstancedColumnsProps {
  specs: InstancedBoxSpec[];
  color?: string;
}

/**
 * Single-draw-call InstancedMesh for repeated classical colonnade pillars across the mansion.
 */
export function InstancedMansionColumns({ specs, color = "#F6F0E4" }: InstancedColumnsProps) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const geom = useMemo(() => new THREE.CylinderGeometry(0.24, 0.28, 4.4, 14), []);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.28,
        metalness: 0.05,
      }),
    [color]
  );

  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dummy = new THREE.Object3D();
    specs.forEach((s, idx) => {
      dummy.position.set(s.position[0], s.position[1], s.position[2]);
      if (s.scale) dummy.scale.set(...s.scale);
      else dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(idx, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [specs]);

  useEffect(() => {
    return () => {
      geom.dispose();
      mat.dispose();
    };
  }, [geom, mat]);

  if (specs.length === 0) return null;
  return (
    <instancedMesh
      ref={meshRef}
      args={[geom, mat, specs.length]}
      frustumCulled
      castShadow
      receiveShadow
    />
  );
}

/**
 * Single-draw-call InstancedMesh for warm golden garden & entrance pathway lanterns.
 */
export function InstancedGardenLanterns({
  positions,
  accentColor = "#FFE4A3",
}: {
  positions: Array<[number, number, number]>;
  accentColor?: string;
}) {
  const postRef = useRef<THREE.InstancedMesh | null>(null);
  const glowRef = useRef<THREE.InstancedMesh | null>(null);

  const postGeom = useMemo(() => new THREE.CylinderGeometry(0.05, 0.08, 1.35, 8), []);
  const postMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#8B6C37", metalness: 0.78, roughness: 0.3 }),
    []
  );
  const glowGeom = useMemo(() => new THREE.SphereGeometry(0.16, 10, 8), []);
  const glowMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#FFF7DF",
        emissive: accentColor,
        emissiveIntensity: 1.35,
        roughness: 0.2,
      }),
    [accentColor]
  );

  useEffect(() => {
    const dummy = new THREE.Object3D();
    if (postRef.current) {
      positions.forEach(([x, y, z], i) => {
        dummy.position.set(x, y + 0.675, z);
        dummy.updateMatrix();
        postRef.current!.setMatrixAt(i, dummy.matrix);
      });
      postRef.current.instanceMatrix.needsUpdate = true;
    }
    if (glowRef.current) {
      positions.forEach(([x, y, z], i) => {
        dummy.position.set(x, y + 1.45, z);
        dummy.updateMatrix();
        glowRef.current!.setMatrixAt(i, dummy.matrix);
      });
      glowRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [positions]);

  useEffect(() => {
    return () => {
      postGeom.dispose();
      postMat.dispose();
      glowGeom.dispose();
      glowMat.dispose();
    };
  }, [postGeom, postMat, glowGeom, glowMat]);

  if (positions.length === 0) return null;
  return (
    <group>
      <instancedMesh ref={postRef} args={[postGeom, postMat, positions.length]} frustumCulled />
      <instancedMesh ref={glowRef} args={[glowGeom, glowMat, positions.length]} frustumCulled />
    </group>
  );
}

interface WorldLoaderProps {
  currentRoom: MansionRoomId;
}

/**
 * Triggers selective background preloading for rooms adjacent to the player's current room.
 */
export function WorldLoader({ currentRoom }: WorldLoaderProps) {
  useEffect(() => {
    mansionAssetManager.preloadRoomAndNeighbors(currentRoom);
  }, [currentRoom]);

  return null;
}
