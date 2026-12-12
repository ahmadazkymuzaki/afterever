"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mansionAssetManager } from "@/lib/invitations/experience-3d/AssetManager";
import { mansionAudioManager } from "@/lib/invitations/experience-3d/AudioManager";
import {
  adaptInvitationTo3DWorld,
  type RsvpWishItem3D,
} from "@/lib/invitations/experience-3d/InvitationDataAdapter";
import {
  AdaptiveFpsMonitor,
  getQualityProfile,
  resolveInitialQualityPreset,
  subscribeDocumentVisibility,
  type ResolvedQualityTier,
} from "@/lib/invitations/experience-3d/PerformanceManager";
import {
  ROYAL_WEDDING_MANSION_PORTALS,
  ROYAL_WEDDING_MANSION_ROOMS,
} from "@/lib/invitations/experience-3d/RoomNavigation";
import type {
  GraphicsQualityPreset,
  InvitationRenderData,
  MansionRoomId,
  PersonalizedGuestInfo,
  StudioCustomization,
} from "@/lib/invitations/types";
import {
  CameraTransition,
  type CameraTransitionRequest,
} from "./CameraTransition";
import {
  FirstPersonController,
  type JoystickVector,
  type LookDeltaAccumulator,
} from "./FirstPersonController";
import {
  InteractionManager,
  type ActiveHoverTarget,
  type ModalPanelTarget,
} from "./InteractionManager";
import { InvitationUI } from "./InvitationUI";
import { SceneManager } from "./SceneManager";
import { WorldLoader } from "./WorldLoader";

export interface ExperienceEngineProps {
  data: InvitationRenderData;
  studioConfig: StudioCustomization;
  personalizedGuest?: PersonalizedGuestInfo | null;
  mode?: "demo" | "preview" | "live";
  contained?: boolean;
  onRequest2dFallback: (reason?: string) => void;
}

function FpsAutoScaler({
  preferredQuality,
  currentTier,
  onDowngrade,
}: {
  preferredQuality: GraphicsQualityPreset;
  currentTier: ResolvedQualityTier;
  onDowngrade: (next: ResolvedQualityTier) => void;
}) {
  const monitorRef = useRef(new AdaptiveFpsMonitor());

  useEffect(() => {
    monitorRef.current.reset();
  }, [preferredQuality]);

  useFrame((_, delta) => {
    if (preferredQuality !== "auto") return;
    const recommendation = monitorRef.current.recordFrame(delta, currentTier);
    if (recommendation) {
      onDowngrade(recommendation);
    }
  });

  return null;
}

export function ExperienceEngine({
  data,
  studioConfig,
  personalizedGuest,
  mode = "live",
  contained = false,
  onRequest2dFallback,
}: ExperienceEngineProps) {
  const adapted = useMemo(
    () => adaptInvitationTo3DWorld(data, studioConfig, personalizedGuest, mode),
    [data, studioConfig, personalizedGuest, mode]
  );

  const [stage, setStage] = useState<"cover" | "loading" | "exploring">("cover");
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadLabel, setLoadLabel] = useState("Memuat Royal Wedding Mansion...");
  const [currentRoom, setCurrentRoom] = useState<MansionRoomId>(adapted.startRoom);
  const [activePanel, setActivePanel] = useState<ModalPanelTarget | null>(null);
  const [hoverTarget, setHoverTarget] = useState<ActiveHoverTarget | null>(null);
  const [quickNavOpen, setQuickNavOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [showHints, setShowHints] = useState(adapted.experience3d.showControlHints);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);

  const [preferredQuality, setPreferredQuality] = useState<GraphicsQualityPreset>(
    adapted.experience3d.defaultQuality
  );
  const [qualityTier, setQualityTier] = useState<ResolvedQualityTier>(() =>
    resolveInitialQualityPreset(adapted.experience3d.defaultQuality)
  );
  const [lookSensitivity, setLookSensitivity] = useState(
    adapted.experience3d.lookSensitivity
  );
  const [walkSpeed, setWalkSpeed] = useState(adapted.experience3d.walkSpeedMultiplier);
  const [wishes, setWishes] = useState<RsvpWishItem3D[]>(adapted.initialWishes);

  const [openPortalIds, setOpenPortalIds] = useState<Set<string>>(
    () =>
      new Set(
        ROYAL_WEDDING_MANSION_PORTALS.filter((p) => p.id !== "door-entrance-lobby").map(
          (p) => p.id
        )
      )
  );

  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionReq, setTransitionReq] = useState<CameraTransitionRequest | null>(null);
  const [syncedPose, setSyncedPose] = useState<{
    position: [number, number, number];
    yawPitch: [number, number];
    key: number;
  } | null>(null);

  const canvasDomRef = useRef<HTMLCanvasElement | null>(null);
  const joystickRef = useRef<JoystickVector>({ x: 0, y: 0 });
  const lookDeltaRef = useRef<LookDeltaAccumulator>({ yaw: 0, pitch: 0 });
  const triggerInteractFnRef = useRef<() => void>(() => {});
  const transitionKeyRef = useRef(0);

  const enabledRoomSet = useMemo(() => new Set(adapted.activeRooms), [adapted.activeRooms]);
  const qualityProfile = useMemo(() => getQualityProfile(qualityTier), [qualityTier]);
  const isReducedMotion =
    studioConfig.reducedMotion === "always" ||
    (studioConfig.reducedMotion === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    setWishes(adapted.initialWishes);
  }, [adapted.initialWishes]);

  // Configure background audio cleanly
  useEffect(() => {
    mansionAudioManager.configure(adapted.music.enabled ? adapted.music.url : null, {
      volume: adapted.music.volume,
      loop: adapted.music.loop,
      onStateChange: (playing, muted) => {
        setMusicPlaying(playing);
        setMusicMuted(muted);
      },
    });
    return () => {
      mansionAudioManager.stop();
      mansionAssetManager.disposeAll();
    };
  }, [adapted.music.enabled, adapted.music.url, adapted.music.volume, adapted.music.loop]);

  // Tab visibility throttling for battery/performance & audio
  useEffect(() => {
    return subscribeDocumentVisibility((visible) => {
      setTabVisible(visible);
      mansionAudioManager.handleVisibilityChange(visible);
    });
  }, []);

  const jumpToRoom = useCallback(
    (roomId: MansionRoomId, immediate = false) => {
      const def = ROYAL_WEDDING_MANSION_ROOMS[roomId];
      if (!def) return;
      transitionKeyRef.current += 1;
      setTransitionReq({
        key: transitionKeyRef.current,
        position: def.spawnPosition,
        lookAt: def.lookAtTarget,
        immediate,
      });
      setQuickNavOpen(false);
      setSettingsOpen(false);
      setMenuOpen(false);
    },
    []
  );

  const handleOpenInvitation = useCallback(async () => {
    setStage("loading");
    if (adapted.music.enabled && adapted.music.autoplayAfterOpen) {
      void mansionAudioManager.playOnUserGesture(adapted.music.startSeconds);
    }

    await mansionAssetManager.preloadCoreAssets((percent, label) => {
      setLoadProgress(percent);
      setLoadLabel(label);
    });

    jumpToRoom(adapted.startRoom, true);
    setStage("exploring");
  }, [
    adapted.music.enabled,
    adapted.music.autoplayAfterOpen,
    adapted.music.startSeconds,
    adapted.startRoom,
    jumpToRoom,
  ]);

  const handleTogglePortal = useCallback((portalId: string) => {
    setOpenPortalIds((prev) => {
      const next = new Set(prev);
      next.add(portalId);
      return next;
    });
  }, []);

  const handleTransitionComplete = useCallback(
    (finalPos: [number, number, number], yawPitch: [number, number]) => {
      setSyncedPose((prev) => ({
        position: finalPos,
        yawPitch,
        key: (prev?.key ?? 0) + 1,
      }));
    },
    []
  );

  const handleChangeQuality = useCallback((preset: GraphicsQualityPreset) => {
    setPreferredQuality(preset);
    setQualityTier(resolveInitialQualityPreset(preset));
  }, []);

  const handleRequestPointerLock = useCallback(() => {
    canvasDomRef.current?.requestPointerLock?.();
  }, []);

  const controlsDisabled =
    stage !== "exploring" || Boolean(activePanel) || menuOpen || quickNavOpen || settingsOpen;

  const initialRoomDef = ROYAL_WEDDING_MANSION_ROOMS[adapted.startRoom];

  return (
    <div
      className={
        contained
          ? "relative h-[560px] w-full overflow-hidden rounded-2xl bg-[#FAF6EE]"
          : "relative h-[100dvh] w-full overflow-hidden bg-[#FAF6EE]"
      }
    >
      {/* SSR & Accessibility Title Anchor */}
      <span className="sr-only">
        Royal Wedding Mansion 3D — {adapted.coupleTitle}
      </span>

      <Canvas
        shadows={qualityProfile.shadows}
        dpr={qualityProfile.dpr}
        frameloop={tabVisible && stage !== "cover" ? "always" : "never"}
        camera={{
          fov: 62,
          near: 0.15,
          far: 120,
          position: initialRoomDef.spawnPosition,
        }}
        gl={{
          antialias: qualityProfile.antialias,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => {
          canvasDomRef.current = gl.domElement;
          gl.domElement.addEventListener("webglcontextlost", (e) => {
            e.preventDefault();
            onRequest2dFallback("WebGL context lost");
          });
        }}
      >
        <FpsAutoScaler
          preferredQuality={preferredQuality}
          currentTier={qualityTier}
          onDowngrade={(next) => setQualityTier(next)}
        />

        <WorldLoader currentRoom={currentRoom} />

        <InteractionManager
          enabled={!controlsDisabled}
          onHoverTargetChange={setHoverTarget}
          onRegisterTriggerAction={(fn) => {
            triggerInteractFnRef.current = fn;
          }}
        >
          <SceneManager
            adapted={adapted}
            qualityProfile={qualityProfile}
            openPortalIds={openPortalIds}
            enabledRooms={enabledRoomSet}
            onTogglePortal={handleTogglePortal}
            onEnterRoomViaPortal={(room) => jumpToRoom(room, false)}
            onOpenPanel={setActivePanel}
          />
        </InteractionManager>

        <CameraTransition
          request={transitionReq}
          reducedMotion={Boolean(isReducedMotion)}
          onTransitionStateChange={setIsTransitioning}
          onTransitionComplete={handleTransitionComplete}
        />

        <FirstPersonController
          disabled={controlsDisabled}
          isTransitioning={isTransitioning}
          syncedPose={syncedPose}
          enabledRooms={enabledRoomSet}
          openPortalIds={openPortalIds}
          walkSpeedMultiplier={walkSpeed}
          lookSensitivity={lookSensitivity}
          enableAmbientAnimations={adapted.experience3d.enableAmbientAnimations}
          reducedMotion={Boolean(isReducedMotion)}
          joystickRef={joystickRef}
          lookDeltaRef={lookDeltaRef}
          onRoomChange={setCurrentRoom}
          onRequestEscapeMenu={() => {
            if (activePanel) {
              setActivePanel(null);
            } else if (quickNavOpen || settingsOpen) {
              setQuickNavOpen(false);
              setSettingsOpen(false);
            } else {
              setMenuOpen((v) => !v);
            }
          }}
          onPointerLockChange={setPointerLocked}
        />
      </Canvas>

      <InvitationUI
        adapted={adapted}
        contained={contained}
        stage={stage}
        loadProgress={loadProgress}
        loadLabel={loadLabel}
        currentRoom={currentRoom}
        activePanel={activePanel}
        hoverTarget={hoverTarget}
        menuOpen={menuOpen}
        quickNavOpen={quickNavOpen}
        settingsOpen={settingsOpen}
        showHints={showHints}
        musicPlaying={musicPlaying}
        musicMuted={musicMuted}
        pointerLocked={pointerLocked}
        qualityTier={qualityTier}
        preferredQuality={preferredQuality}
        lookSensitivity={lookSensitivity}
        walkSpeed={walkSpeed}
        wishes={wishes}
        joystickRef={joystickRef}
        lookDeltaRef={lookDeltaRef}
        onOpenInvitation={() => void handleOpenInvitation()}
        onFallback2D={() => {
          mansionAudioManager.stop();
          onRequest2dFallback("manual");
        }}
        onDismissHints={() => setShowHints(false)}
        onJumpToRoom={(room) => jumpToRoom(room, false)}
        onSetActivePanel={setActivePanel}
        onSetQuickNavOpen={setQuickNavOpen}
        onSetSettingsOpen={setSettingsOpen}
        onSetMenuOpen={setMenuOpen}
        onToggleMusic={() => {
          if (musicPlaying) {
            mansionAudioManager.toggleMute();
          } else {
            void mansionAudioManager.togglePlay();
          }
        }}
        onTriggerInteract={() => triggerInteractFnRef.current()}
        onRequestPointerLock={handleRequestPointerLock}
        onChangeQuality={handleChangeQuality}
        onChangeLookSensitivity={setLookSensitivity}
        onChangeWalkSpeed={setWalkSpeed}
        onAddWish={(w) => setWishes((prev) => [w, ...prev])}
      />
    </div>
  );
}
