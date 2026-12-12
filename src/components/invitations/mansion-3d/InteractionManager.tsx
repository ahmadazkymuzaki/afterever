"use client";

import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { MansionRoomId } from "@/lib/invitations/types";

export type InteractionObjectType =
  | "door"
  | "photo-frame"
  | "couple-portrait"
  | "timeline-node"
  | "wedding-stage"
  | "countdown"
  | "rsvp-desk"
  | "gift-box"
  | "guestbook";

export type ModalPanelTarget =
  | { type: "couple" }
  | { type: "gallery"; index: number }
  | { type: "story"; chapterIndex: number }
  | { type: "events"; focusCountdown?: boolean }
  | { type: "rsvp" }
  | { type: "guestbook" }
  | { type: "gift" };

export interface InteractiveObjectDescriptor {
  id: string;
  name: string;
  interactionType: InteractionObjectType;
  roomId: MansionRoomId;
  tooltip: string;
  actionLabel: string;
  maxDistance: number;
  condition?: () => boolean;
  panelTarget?: ModalPanelTarget;
  onInteract: () => void;
}

export interface ActiveHoverTarget {
  id: string;
  name: string;
  interactionType: InteractionObjectType;
  tooltip: string;
  actionLabel: string;
  distance: number;
}

interface InteractionContextValue {
  registerMesh: (
    object3d: THREE.Object3D,
    descriptor: InteractiveObjectDescriptor
  ) => () => void;
}

const InteractionContext = createContext<InteractionContextValue | null>(null);

interface InteractionManagerProviderProps {
  enabled: boolean;
  children: ReactNode;
  onHoverTargetChange: (target: ActiveHoverTarget | null) => void;
  onRegisterTriggerAction: (fn: () => void) => void;
}

const CENTER_NDC = new THREE.Vector2(0, 0);

export function InteractionManager({
  enabled,
  children,
  onHoverTargetChange,
  onRegisterTriggerAction,
}: InteractionManagerProviderProps) {
  const { camera } = useThree();
  const raycasterRef = useRef(new THREE.Raycaster());
  const targetsByMeshRef = useRef(new Map<THREE.Object3D, InteractiveObjectDescriptor>());
  const activeDescriptorRef = useRef<InteractiveObjectDescriptor | null>(null);
  const lastBroadcastIdRef = useRef<string | null>(null);
  const frameCounterRef = useRef(0);

  const registerMesh = useCallback(
    (object3d: THREE.Object3D, descriptor: InteractiveObjectDescriptor) => {
      targetsByMeshRef.current.set(object3d, descriptor);
      return () => {
        targetsByMeshRef.current.delete(object3d);
        if (activeDescriptorRef.current?.id === descriptor.id) {
          activeDescriptorRef.current = null;
          lastBroadcastIdRef.current = null;
          onHoverTargetChange(null);
        }
      };
    },
    [onHoverTargetChange]
  );

  const triggerActiveTarget = useCallback(() => {
    const desc = activeDescriptorRef.current;
    if (!desc) return;
    if (desc.condition && !desc.condition()) return;
    desc.onInteract();
  }, []);

  useEffect(() => {
    onRegisterTriggerAction(triggerActiveTarget);
  }, [onRegisterTriggerAction, triggerActiveTarget]);

  // Press E or Enter when aiming at interactive target
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!enabled) return;
      const tag = document.activeElement?.tagName.toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "KeyE" || e.code === "Enter") {
        if (activeDescriptorRef.current) {
          e.preventDefault();
          triggerActiveTarget();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled, triggerActiveTarget]);

  // Center-screen reticle raycast throttled every 3 frames for smooth mobile performance
  useFrame(() => {
    if (!enabled) {
      if (lastBroadcastIdRef.current !== null) {
        lastBroadcastIdRef.current = null;
        activeDescriptorRef.current = null;
        onHoverTargetChange(null);
      }
      return;
    }

    frameCounterRef.current = (frameCounterRef.current + 1) % 3;
    if (frameCounterRef.current !== 0) return;

    const entries = Array.from(targetsByMeshRef.current.entries());
    if (entries.length === 0) return;

    const raycaster = raycasterRef.current;
    raycaster.setFromCamera(CENTER_NDC, camera);
    raycaster.far = 11.5;

    const roots = entries.map(([obj]) => obj);
    const hits = raycaster.intersectObjects(roots, true);

    let matchedDesc: InteractiveObjectDescriptor | null = null;
    let matchedDist = Infinity;

    for (const hit of hits) {
      let cur: THREE.Object3D | null = hit.object;
      while (cur) {
        const desc = targetsByMeshRef.current.get(cur);
        if (desc) {
          if (hit.distance <= desc.maxDistance && (!desc.condition || desc.condition())) {
            matchedDesc = desc;
            matchedDist = hit.distance;
          }
          break;
        }
        cur = cur.parent;
      }
      if (matchedDesc) break;
    }

    if (matchedDesc) {
      activeDescriptorRef.current = matchedDesc;
      if (lastBroadcastIdRef.current !== matchedDesc.id) {
        lastBroadcastIdRef.current = matchedDesc.id;
        onHoverTargetChange({
          id: matchedDesc.id,
          name: matchedDesc.name,
          interactionType: matchedDesc.interactionType,
          tooltip: matchedDesc.tooltip,
          actionLabel: matchedDesc.actionLabel,
          distance: Number(matchedDist.toFixed(1)),
        });
      }
    } else {
      activeDescriptorRef.current = null;
      if (lastBroadcastIdRef.current !== null) {
        lastBroadcastIdRef.current = null;
        onHoverTargetChange(null);
      }
    }
  });

  const ctxValue = useMemo<InteractionContextValue>(() => ({ registerMesh }), [registerMesh]);

  return <InteractionContext.Provider value={ctxValue}>{children}</InteractionContext.Provider>;
}

interface InteractivePropProps extends InteractiveObjectDescriptor {
  position: [number, number, number];
  rotation?: [number, number, number];
  children: ReactNode;
}

export function InteractiveProp({
  id,
  name,
  interactionType,
  roomId,
  tooltip,
  actionLabel,
  maxDistance,
  condition,
  panelTarget,
  onInteract,
  position,
  rotation = [0, 0, 0],
  children,
}: InteractivePropProps) {
  const ctx = useContext(InteractionContext);
  const groupRef = useRef<THREE.Group | null>(null);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const node = groupRef.current;
    if (!ctx || !node) return;
    return ctx.registerMesh(node, {
      id,
      name,
      interactionType,
      roomId,
      tooltip,
      actionLabel,
      maxDistance,
      condition,
      panelTarget,
      onInteract,
    });
  }, [
    ctx,
    id,
    name,
    interactionType,
    roomId,
    tooltip,
    actionLabel,
    maxDistance,
    condition,
    panelTarget,
    onInteract,
  ]);

  return (
    <group
      ref={groupRef}
      position={position}
      rotation={rotation}
      onPointerDown={(e) => {
        pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (pointerDownPosRef.current) {
          const moved = Math.hypot(
            e.clientX - pointerDownPosRef.current.x,
            e.clientY - pointerDownPosRef.current.y
          );
          // Ignore accidental trigger at the end of camera drag
          if (moved > 9) return;
        }
        if (e.distance <= maxDistance + 2.5 && (!condition || condition())) {
          onInteract();
        }
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        if (typeof document !== "undefined") {
          document.body.style.cursor = "pointer";
        }
      }}
      onPointerOut={() => {
        if (typeof document !== "undefined") {
          document.body.style.cursor = "auto";
        }
      }}
    >
      {children}
    </group>
  );
}
