"use client";

import type { MutableRefObject } from "react";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  PLAYER_EYE_HEIGHT,
  PLAYER_RADIUS,
  clampPlayerMovement,
  resolveCurrentRoom,
} from "@/lib/invitations/experience-3d/RoomNavigation";
import type { MansionRoomId } from "@/lib/invitations/types";

export interface JoystickVector {
  x: number;
  y: number;
}

export interface LookDeltaAccumulator {
  yaw: number;
  pitch: number;
}

interface FirstPersonControllerProps {
  disabled: boolean;
  isTransitioning: boolean;
  syncedPose: { position: [number, number, number]; yawPitch: [number, number]; key: number } | null;
  enabledRooms: Set<MansionRoomId>;
  openPortalIds: Set<string>;
  walkSpeedMultiplier: number;
  lookSensitivity: number;
  enableAmbientAnimations: boolean;
  reducedMotion: boolean;
  joystickRef: MutableRefObject<JoystickVector>;
  lookDeltaRef: MutableRefObject<LookDeltaAccumulator>;
  onRoomChange: (roomId: MansionRoomId) => void;
  onRequestEscapeMenu: () => void;
  onPointerLockChange?: (locked: boolean) => void;
}

function isEditableElementFocused(): boolean {
  if (typeof document === "undefined") return false;
  const el = document.activeElement;
  if (!el) return false;
  const tag = el.tagName.toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return (el as HTMLElement).isContentEditable;
}

export function FirstPersonController({
  disabled,
  isTransitioning,
  syncedPose,
  enabledRooms,
  openPortalIds,
  walkSpeedMultiplier,
  lookSensitivity,
  enableAmbientAnimations,
  reducedMotion,
  joystickRef,
  lookDeltaRef,
  onRoomChange,
  onRequestEscapeMenu,
  onPointerLockChange,
}: FirstPersonControllerProps) {
  const { camera, gl } = useThree();
  const keysRef = useRef<Set<string>>(new Set());
  const yawRef = useRef(0);
  const pitchRef = useRef(0);
  const bobPhaseRef = useRef(0);
  const lastRoomRef = useRef<MansionRoomId>("grand-entrance");
  const dragStateRef = useRef<{ dragging: boolean; lastX: number; lastY: number }>({
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  // Sync camera orientation after teleport/transition
  useEffect(() => {
    if (!syncedPose) return;
    camera.position.set(...syncedPose.position);
    yawRef.current = syncedPose.yawPitch[0];
    pitchRef.current = syncedPose.yawPitch[1];
    const euler = new THREE.Euler(pitchRef.current, yawRef.current, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);
    const room = resolveCurrentRoom(syncedPose.position[0], syncedPose.position[2]);
    if (room !== lastRoomRef.current) {
      lastRoomRef.current = room;
      onRoomChange(room);
    }
  }, [syncedPose, camera, onRoomChange]);

  // Keyboard listeners
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (document.pointerLockElement === gl.domElement) {
          document.exitPointerLock?.();
        }
        onRequestEscapeMenu();
        return;
      }
      if (disabled || isEditableElementFocused()) return;
      keysRef.current.add(e.code);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => {
      keysRef.current.clear();
      dragStateRef.current.dragging = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [disabled, gl.domElement, onRequestEscapeMenu]);

  // Desktop mouse drag-to-look + optional Pointer Lock support
  useEffect(() => {
    const canvas = gl.domElement;

    const handlePointerLockChange = () => {
      onPointerLockChange?.(document.pointerLockElement === canvas);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (disabled || e.pointerType === "touch") return;
      if (document.pointerLockElement === canvas) return;
      dragStateRef.current = {
        dragging: true,
        lastX: e.clientX,
        lastY: e.clientY,
      };
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (disabled || isTransitioning) return;

      const sens = 0.0024 * lookSensitivity;
      if (document.pointerLockElement === canvas) {
        yawRef.current -= e.movementX * sens;
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current - e.movementY * sens,
          -1.15,
          1.15
        );
        return;
      }

      if (dragStateRef.current.dragging && e.pointerType !== "touch") {
        const dx = e.clientX - dragStateRef.current.lastX;
        const dy = e.clientY - dragStateRef.current.lastY;
        dragStateRef.current.lastX = e.clientX;
        dragStateRef.current.lastY = e.clientY;
        yawRef.current -= dx * sens * 1.15;
        pitchRef.current = THREE.MathUtils.clamp(
          pitchRef.current - dy * sens * 1.15,
          -1.15,
          1.15
        );
      }
    };

    const handlePointerUp = () => {
      dragStateRef.current.dragging = false;
    };

    document.addEventListener("pointerlockchange", handlePointerLockChange);
    canvas.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      document.removeEventListener("pointerlockchange", handlePointerLockChange);
      canvas.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [disabled, isTransitioning, gl.domElement, lookSensitivity, onPointerLockChange]);

  useFrame((_, delta) => {
    if (disabled || isTransitioning) {
      lookDeltaRef.current.yaw = 0;
      lookDeltaRef.current.pitch = 0;
      return;
    }

    const dt = Math.min(delta, 0.05);

    // Apply mobile touch look deltas
    if (lookDeltaRef.current.yaw !== 0 || lookDeltaRef.current.pitch !== 0) {
      const mobileSens = 0.0034 * lookSensitivity;
      yawRef.current -= lookDeltaRef.current.yaw * mobileSens;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current - lookDeltaRef.current.pitch * mobileSens,
        -1.15,
        1.15
      );
      lookDeltaRef.current.yaw = 0;
      lookDeltaRef.current.pitch = 0;
    }

    const euler = new THREE.Euler(pitchRef.current, yawRef.current, 0, "YXZ");
    camera.quaternion.setFromEuler(euler);

    // Compute planar movement vector from keyboard + virtual joystick
    let forwardInput = 0;
    let strafeInput = 0;
    const keys = keysRef.current;

    if (!isEditableElementFocused()) {
      if (keys.has("KeyW") || keys.has("ArrowUp")) forwardInput += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) forwardInput -= 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) strafeInput -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) strafeInput += 1;
    }

    const joy = joystickRef.current;
    if (Math.abs(joy.x) > 0.05 || Math.abs(joy.y) > 0.05) {
      strafeInput += joy.x;
      forwardInput += joy.y;
    }

    const len = Math.hypot(forwardInput, strafeInput);
    if (len > 0.01) {
      const normF = forwardInput / Math.max(1, len);
      const normS = strafeInput / Math.max(1, len);
      const sprinting = keys.has("ShiftLeft") || keys.has("ShiftRight");
      const speed = 4.1 * walkSpeedMultiplier * (sprinting ? 1.52 : 1);

      const forwardVec = new THREE.Vector3(
        -Math.sin(yawRef.current),
        0,
        -Math.cos(yawRef.current)
      );
      const rightVec = new THREE.Vector3(
        Math.cos(yawRef.current),
        0,
        -Math.sin(yawRef.current)
      );

      const moveVec = new THREE.Vector3()
        .addScaledVector(forwardVec, normF * speed * dt)
        .addScaledVector(rightVec, normS * speed * dt);

      const prevPos: [number, number, number] = [
        camera.position.x,
        PLAYER_EYE_HEIGHT,
        camera.position.z,
      ];
      const targetPos: [number, number, number] = [
        camera.position.x + moveVec.x,
        PLAYER_EYE_HEIGHT,
        camera.position.z + moveVec.z,
      ];

      const clamped = clampPlayerMovement(
        prevPos,
        targetPos,
        PLAYER_RADIUS,
        openPortalIds,
        enabledRooms
      );

      const movedDist = Math.hypot(clamped[0] - prevPos[0], clamped[2] - prevPos[2]);
      let eyeY = PLAYER_EYE_HEIGHT;
      if (movedDist > 0.001 && enableAmbientAnimations && !reducedMotion) {
        bobPhaseRef.current += dt * (sprinting ? 13 : 9.2);
        eyeY = PLAYER_EYE_HEIGHT + Math.sin(bobPhaseRef.current) * 0.028;
      }

      camera.position.set(clamped[0], eyeY, clamped[2]);

      const nextRoom = resolveCurrentRoom(clamped[0], clamped[2]);
      if (nextRoom !== lastRoomRef.current) {
        lastRoomRef.current = nextRoom;
        onRoomChange(nextRoom);
      }
    } else if (Math.abs(camera.position.y - PLAYER_EYE_HEIGHT) > 0.002) {
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, PLAYER_EYE_HEIGHT, 0.18);
    }
  });

  return null;
}
