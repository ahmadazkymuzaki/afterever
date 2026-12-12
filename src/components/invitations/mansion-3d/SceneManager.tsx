"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mansionAssetManager } from "@/lib/invitations/experience-3d/AssetManager";
import { mansionAudioManager } from "@/lib/invitations/experience-3d/AudioManager";
import type { Adapted3DWorldData } from "@/lib/invitations/experience-3d/InvitationDataAdapter";
import type { QualityProfile } from "@/lib/invitations/experience-3d/PerformanceManager";
import {
  ROYAL_WEDDING_MANSION_PORTALS,
  ROYAL_WEDDING_MANSION_ROOMS,
  type MansionDoorPortal,
} from "@/lib/invitations/experience-3d/RoomNavigation";
import type { MansionDecorPreset, MansionRoomId } from "@/lib/invitations/types";
import { InteractiveProp, type ModalPanelTarget } from "./InteractionManager";
import {
  GlbModelInstance,
  InstancedGardenLanterns,
  InstancedMansionColumns,
} from "./WorldLoader";

interface SceneManagerProps {
  adapted: Adapted3DWorldData;
  qualityProfile: QualityProfile;
  openPortalIds: Set<string>;
  enabledRooms: Set<MansionRoomId>;
  onTogglePortal: (portalId: string) => void;
  onEnterRoomViaPortal: (targetRoom: MansionRoomId) => void;
  onOpenPanel: (panel: ModalPanelTarget) => void;
}

const DECOR_THEMES: Record<
  MansionDecorPreset,
  {
    wall: string;
    trim: string;
    carpet: string;
    velvet: string;
    gold: string;
  }
> = {
  "classic-ivory": {
    wall: "#FAF6EE",
    trim: "#EFE7D6",
    carpet: "#EAE2D3",
    velvet: "#DED4C3",
    gold: "#C5A059",
  },
  "champagne-royale": {
    wall: "#F9F3E7",
    trim: "#EDE0C9",
    carpet: "#E6D5B8",
    velvet: "#D6BE96",
    gold: "#C8A04E",
  },
  "blush-velvet": {
    wall: "#FBF4F2",
    trim: "#F1E3DE",
    carpet: "#EAD4D1",
    velvet: "#DCBAB8",
    gold: "#C69A6B",
  },
};

function DynamicTextPlaque({
  title,
  subtitle,
  primaryColor,
  width = 3.6,
  height = 1.05,
  position,
  rotation = [0, 0, 0],
}: {
  title: string;
  subtitle?: string;
  primaryColor: string;
  width?: number;
  height?: number;
  position: [number, number, number];
  rotation?: [number, number, number];
}) {
  const texture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 1024;
    canvas.height = 320;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "#FFFDF9";
    ctx.fillRect(0, 0, 1024, 320);

    ctx.strokeStyle = primaryColor || "#B68D40";
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, 988, 284);
    ctx.lineWidth = 3;
    ctx.strokeRect(32, 32, 960, 256);

    if (subtitle) {
      ctx.fillStyle = primaryColor || "#9C752F";
      ctx.font = "600 28px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(subtitle.toUpperCase().slice(0, 44), 512, 98);
    }

    ctx.fillStyle = "#231F1A";
    ctx.font = "600 58px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(title.slice(0, 32), 512, subtitle ? 196 : 178);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [title, subtitle, primaryColor]);

  useEffect(() => {
    return () => {
      texture?.dispose();
    };
  }, [texture]);

  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow>
        <boxGeometry args={[width + 0.14, height + 0.14, 0.08]} />
        <meshStandardMaterial color="#C5A059" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0, 0.045]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial map={texture} roughness={0.35} />
      </mesh>
    </group>
  );
}

function DynamicPhotoPlane({
  url,
  fallbackInitials,
  label,
  width = 1.65,
  height = 2.05,
}: {
  url: string | null;
  fallbackInitials: string;
  label: string;
  width?: number;
  height?: number;
}) {
  const placeholderTex = useMemo(
    () => mansionAssetManager.getMonogramPlaceholderTexture(fallbackInitials, label),
    [fallbackInitials, label]
  );
  const [loadedTex, setLoadedTex] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    if (!url || typeof window === "undefined") {
      setLoadedTex(null);
      return;
    }
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    loader.load(
      url,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        setLoadedTex(tex);
      },
      undefined,
      () => {
        if (!cancelled) setLoadedTex(null);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [url]);

  return (
    <group>
      {/* Ornate brushed gold outer frame */}
      <mesh castShadow>
        <boxGeometry args={[width + 0.18, height + 0.18, 0.08]} />
        <meshStandardMaterial color="#C5A059" metalness={0.84} roughness={0.28} />
      </mesh>
      {/* Ivory mat border */}
      <mesh position={[0, 0, 0.042]}>
        <boxGeometry args={[width + 0.06, height + 0.06, 0.02]} />
        <meshStandardMaterial color="#FCFBF7" roughness={0.5} />
      </mesh>
      {/* Photo artwork */}
      <mesh position={[0, 0, 0.056]}>
        <planeGeometry args={[width, height]} />
        <meshStandardMaterial
          map={loadedTex || placeholderTex}
          roughness={0.38}
          metalness={0.04}
        />
      </mesh>
    </group>
  );
}

function AnimatedMansionDoor({
  portal,
  isOpen,
  isRoomEnabled,
  enableAmbient,
  onInteract,
}: {
  portal: MansionDoorPortal;
  isOpen: boolean;
  isRoomEnabled: boolean;
  enableAmbient: boolean;
  onInteract: () => void;
}) {
  const leftLeafRef = useRef<THREE.Group | null>(null);
  const rightLeafRef = useRef<THREE.Group | null>(null);

  useFrame((_, delta) => {
    const targetAngle = isOpen && isRoomEnabled ? Math.PI * 0.44 : 0;
    const step = Math.min(1, delta * (enableAmbient ? 5.5 : 18));
    if (leftLeafRef.current) {
      leftLeafRef.current.rotation.y = THREE.MathUtils.lerp(
        leftLeafRef.current.rotation.y,
        -targetAngle,
        step
      );
    }
    if (rightLeafRef.current) {
      rightLeafRef.current.rotation.y = THREE.MathUtils.lerp(
        rightLeafRef.current.rotation.y,
        targetAngle,
        step
      );
    }
  });

  const rotY = portal.wallAxis === "z" ? Math.PI / 2 : 0;
  const doorColor = portal.id === "door-hall-garden" ? "#E8F0F2" : "#F6EFE2";

  return (
    <group position={portal.position} rotation={[0, rotY, 0]}>
      <GlbModelInstance modelId="royal-arch-door" scale={[portal.width / 2.7, 1, 1]} />
      <InteractiveProp
        id={portal.id}
        name={portal.name}
        interactionType="door"
        roomId={portal.fromRoom}
        position={[0, 0, 0]}
        maxDistance={6.2}
        tooltip={
          isRoomEnabled
            ? `${portal.name} (${ROYAL_WEDDING_MANSION_ROOMS[portal.toRoom].name})`
            : `${ROYAL_WEDDING_MANSION_ROOMS[portal.toRoom].name} (Dinonaktifkan)`
        }
        actionLabel={isOpen ? "Masuk Ruangan" : "Buka Pintu"}
        condition={() => isRoomEnabled}
        onInteract={onInteract}
      >
        {/* Left swinging door leaf */}
        <group ref={leftLeafRef} position={[-portal.width * 0.46, 1.75, 0]}>
          <mesh position={[portal.width * 0.22, 0, 0]} castShadow>
            <boxGeometry args={[portal.width * 0.43, 3.45, 0.08]} />
            <meshStandardMaterial
              color={doorColor}
              roughness={portal.id === "door-hall-garden" ? 0.14 : 0.36}
              transparent={portal.id === "door-hall-garden"}
              opacity={portal.id === "door-hall-garden" ? 0.55 : 1}
            />
          </mesh>
          <mesh position={[portal.width * 0.38, -0.05, 0.06]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshStandardMaterial color="#C5A059" metalness={0.86} roughness={0.22} />
          </mesh>
        </group>

        {/* Right swinging door leaf */}
        <group ref={rightLeafRef} position={[portal.width * 0.46, 1.75, 0]}>
          <mesh position={[-portal.width * 0.22, 0, 0]} castShadow>
            <boxGeometry args={[portal.width * 0.43, 3.45, 0.08]} />
            <meshStandardMaterial
              color={doorColor}
              roughness={portal.id === "door-hall-garden" ? 0.14 : 0.36}
              transparent={portal.id === "door-hall-garden"}
              opacity={portal.id === "door-hall-garden" ? 0.55 : 1}
            />
          </mesh>
          <mesh position={[-portal.width * 0.38, -0.05, 0.06]}>
            <sphereGeometry args={[0.055, 8, 8]} />
            <meshStandardMaterial color="#C5A059" metalness={0.86} roughness={0.22} />
          </mesh>
        </group>
      </InteractiveProp>
    </group>
  );
}

function FloatingParticles({ count, color }: { count: number; color: string }) {
  const ref = useRef<THREE.Points | null>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.sin(i * 12.9898) * 0.5) * 32;
      arr[i * 3 + 1] = 1.2 + (i % 7) * 0.72;
      arr[i * 3 + 2] = -72 + ((i * 73) % 78);
    }
    return arr;
  }, [count]);

  useFrame((state) => {
    if (ref.current) {
      ref.current.position.y = Math.sin(state.clock.elapsedTime * 0.45) * 0.18;
    }
  });

  if (count <= 0) return null;
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.11} transparent opacity={0.75} sizeAttenuation />
    </points>
  );
}

export function SceneManager({
  adapted,
  qualityProfile,
  openPortalIds,
  enabledRooms,
  onTogglePortal,
  onEnterRoomViaPortal,
  onOpenPanel,
}: SceneManagerProps) {
  const theme = DECOR_THEMES[adapted.experience3d.decorPreset] ?? DECOR_THEMES["champagne-royale"];
  const marbleTex = useMemo(
    () => mansionAssetManager.getMarbleFloorTexture(adapted.experience3d.decorPreset),
    [adapted.experience3d.decorPreset]
  );

  const primaryGalleryFrames = adapted.galleryFrames.filter((f) => f.zone === "gallery");
  const gardenFrames = adapted.galleryFrames.filter((f) => f.zone === "garden");

  const colonnadeSpecs = useMemo(
    () => [
      { position: [-6.5, 2.2, -16] as [number, number, number] },
      { position: [6.5, 2.2, -16] as [number, number, number] },
      { position: [-6.5, 2.2, -29] as [number, number, number] },
      { position: [6.5, 2.2, -29] as [number, number, number] },
      { position: [-7.5, 2.2, -39] as [number, number, number] },
      { position: [7.5, 2.2, -39] as [number, number, number] },
      { position: [-7.5, 2.2, -46] as [number, number, number] },
      { position: [7.5, 2.2, -46] as [number, number, number] },
    ],
    []
  );

  const lanternPositions = useMemo(
    () => [
      [-3.5, 0, 5.5] as [number, number, number],
      [3.5, 0, 5.5] as [number, number, number],
      [-3.5, 0, -1.5] as [number, number, number],
      [3.5, 0, -1.5] as [number, number, number],
      [-5.8, 0, -61] as [number, number, number],
      [5.8, 0, -61] as [number, number, number],
      [-5.8, 0, -69] as [number, number, number],
      [5.8, 0, -69] as [number, number, number],
    ],
    []
  );

  const enableShadows = qualityProfile.shadows;
  const highOrMedium = qualityProfile.preset !== "low";

  return (
    <group>
      {/* Atmosphere & Lighting Budget */}
      <color attach="background" args={["#EFE8DC"]} />
      <fog attach="fog" args={["#EFE8DC", 26, 86]} />
      <ambientLight intensity={0.82} color="#FFFDF7" />
      <hemisphereLight args={["#FFF8EC", "#D5C6AE", 0.58]} />
      <directionalLight
        position={[18, 28, 12]}
        intensity={highOrMedium ? 1.1 : 0.9}
        color="#FFF5E1"
        castShadow={enableShadows}
        shadow-mapSize-width={qualityProfile.shadowMapSize}
        shadow-mapSize-height={qualityProfile.shadowMapSize}
        shadow-camera-near={1}
        shadow-camera-far={95}
        shadow-camera-left={-35}
        shadow-camera-right={35}
        shadow-camera-top={35}
        shadow-camera-bottom={-35}
      />

      {/* Strategic warm chandelier point lights capped by QualityProfile */}
      <pointLight position={[0, 4.2, -22]} intensity={24} distance={28} color="#FFE7BE" />
      {qualityProfile.maxPointLights >= 3 && (
        <pointLight position={[0, 4.4, -46]} intensity={26} distance={30} color="#FFE5BA" />
      )}
      {qualityProfile.maxPointLights >= 5 && (
        <>
          <pointLight position={[-19, 3.4, -28.5]} intensity={14} distance={18} color="#FFF0D4" />
          <pointLight position={[19, 3.4, -28.5]} intensity={14} distance={18} color="#FFF0D4" />
          <pointLight position={[0, 3.5, -66]} intensity={18} distance={24} color="#FFDCA4" />
        </>
      )}

      {/* Ambient Sparkle Particles */}
      {adapted.experience3d.enableAmbientAnimations && (
        <FloatingParticles count={qualityProfile.particleCount} color={theme.gold} />
      )}

      {/* Batched Instanced Columns & Courtyard Lanterns */}
      <InstancedMansionColumns specs={colonnadeSpecs} color={theme.wall} />
      <InstancedGardenLanterns positions={lanternPositions} accentColor="#FFD88C" />

      {/* ================================================================ */}
      {/* 1. GRAND ENTRANCE (z: 8 -> -12)                                   */}
      {/* ================================================================ */}
      <group>
        {/* Front Courtyard Lawn & Stone Red/Ivory Runner */}
        <mesh position={[0, -0.02, -2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
          <planeGeometry args={[28, 22]} />
          <meshStandardMaterial color="#D8E0D1" roughness={0.92} />
        </mesh>
        <mesh position={[0, 0.01, -2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
          <planeGeometry args={[4.6, 20]} />
          <meshStandardMaterial map={marbleTex} color="#FAF6EE" roughness={0.28} />
        </mesh>
        {/* Mansion Front Facade Wall (z = -12) with 3.2m Center Opening */}
        <mesh position={[-5.8, 2.7, -12]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[8.4, 5.4, 0.45]} />
          <meshStandardMaterial color={theme.wall} roughness={0.42} />
        </mesh>
        <mesh position={[5.8, 2.7, -12]} castShadow={enableShadows} receiveShadow={enableShadows}>
          <boxGeometry args={[8.4, 5.4, 0.45]} />
          <meshStandardMaterial color={theme.wall} roughness={0.42} />
        </mesh>
        <mesh position={[0, 4.7, -12]} castShadow={enableShadows}>
          <boxGeometry args={[3.4, 1.4, 0.48]} />
          <meshStandardMaterial color={theme.trim} roughness={0.35} />
        </mesh>
        {/* Entrance Monogram Plaque */}
        <DynamicTextPlaque
          title={adapted.coupleTitle}
          subtitle={adapted.headline}
          primaryColor={adapted.primaryColor}
          width={4.2}
          height={1.15}
          position={[0, 4.7, -11.7]}
        />
        {/* Decorative Floral Urns at Entrance Steps */}
        <GlbModelInstance modelId="floral-urn" position={[-2.6, 0, -10.5]} />
        <GlbModelInstance modelId="floral-urn" position={[2.6, 0, -10.5]} />
        <GlbModelInstance modelId="floral-urn" position={[-2.8, 0, 4.2]} />
        <GlbModelInstance modelId="floral-urn" position={[2.8, 0, 4.2]} />
      </group>

      {/* ================================================================ */}
      {/* 2. GRAND LOBBY (z: -12 -> -34, x: -11 -> 11)                      */}
      {/* ================================================================ */}
      <group>
        {/* Polished Marble Floor & High Coffered Ceiling */}
        <mesh position={[0, 0, -23]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
          <planeGeometry args={[22, 22]} />
          <meshStandardMaterial
            map={marbleTex}
            roughness={qualityProfile.enableReflections ? 0.16 : 0.28}
            metalness={0.08}
          />
        </mesh>
        <mesh position={[0, 5.5, -23]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[22, 22]} />
          <meshStandardMaterial color={theme.wall} roughness={0.65} />
        </mesh>
        {/* Central Gold & Champagne Carpet Runner */}
        <mesh position={[0, 0.012, -23]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
          <planeGeometry args={[3.4, 21.4]} />
          <meshStandardMaterial color={theme.carpet} roughness={0.85} />
        </mesh>
        {/* Center Grand Chandelier */}
        <GlbModelInstance modelId="grand-chandelier" position={[0, 3.85, -23]} scale={1.15} />

        {/* Lobby Side Walls with Doorway Openings to West/East Wings */}
        {/* West Wall segments (x = -11): z from -12 to -34. Portals at z=-17 (w=2.4 -> [-18.2,-15.8]) and z=-28.5 (w=2.6 -> [-29.8,-27.2]) */}
        <mesh position={[-11, 2.75, -13.9]}>
          <boxGeometry args={[0.4, 5.5, 3.8]} />
          <meshStandardMaterial color={theme.wall} roughness={0.45} />
        </mesh>
        <mesh position={[-11, 2.75, -22.7]}>
          <boxGeometry args={[0.4, 5.5, 8.9]} />
          <meshStandardMaterial color={theme.wall} roughness={0.45} />
        </mesh>
        <mesh position={[-11, 2.75, -31.9]}>
          <boxGeometry args={[0.4, 5.5, 4.2]} />
          <meshStandardMaterial color={theme.wall} roughness={0.45} />
        </mesh>
        {/* East Wall segments (x = +11) */}
        <mesh position={[11, 2.75, -13.9]}>
          <boxGeometry args={[0.4, 5.5, 3.8]} />
          <meshStandardMaterial color={theme.wall} roughness={0.45} />
        </mesh>
        <mesh position={[11, 2.75, -22.7]}>
          <boxGeometry args={[0.4, 5.5, 8.9]} />
          <meshStandardMaterial color={theme.wall} roughness={0.45} />
        </mesh>
        <mesh position={[11, 2.75, -31.9]}>
          <boxGeometry args={[0.4, 5.5, 4.2]} />
          <meshStandardMaterial color={theme.wall} roughness={0.45} />
        </mesh>
        {/* North Lobby Wall (z = -34) with 3.4m center doorway to Wedding Hall */}
        <mesh position={[-6.4, 2.75, -34]}>
          <boxGeometry args={[9.4, 5.5, 0.45]} />
          <meshStandardMaterial color={theme.wall} roughness={0.45} />
        </mesh>
        <mesh position={[6.4, 2.75, -34]}>
          <boxGeometry args={[9.4, 5.5, 0.45]} />
          <meshStandardMaterial color={theme.wall} roughness={0.45} />
        </mesh>

        {/* Sweeping Decorative Grand Staircases flanking Lobby North Corners */}
        {[-7.4, 7.4].map((sx, idx) => (
          <group key={idx} position={[sx, 0, -32.2]}>
            {[0, 1, 2, 3, 4].map((step) => (
              <mesh
                key={step}
                position={[0, 0.18 + step * 0.34, step * -0.52]}
                castShadow={enableShadows}
                receiveShadow={enableShadows}
              >
                <boxGeometry args={[3.2, 0.34, 0.56]} />
                <meshStandardMaterial color={step % 2 === 0 ? "#FAF6EE" : theme.carpet} roughness={0.35} />
              </mesh>
            ))}
          </group>
        ))}

        {/* Interactive Main Couple Portrait Pedestal in Grand Lobby */}
        <InteractiveProp
          id="lobby-couple-portrait"
          name="Potret Utama Mempelai"
          interactionType="couple-portrait"
          roomId="grand-lobby"
          position={[0, 0, -23]}
          maxDistance={6.5}
          tooltip="Klik untuk melihat Profil & Doa Kedua Mempelai"
          actionLabel="Profil Pasangan"
          panelTarget={{ type: "couple" }}
          onInteract={() => {
            mansionAudioManager.playInteractionChime("select");
            onOpenPanel({ type: "couple" });
          }}
        >
          <GlbModelInstance modelId="pedestal-display" position={[0, 0, 0]} />
          <group position={[0, 2.45, 0]}>
            <DynamicPhotoPlane
              url={adapted.coverImageUrl || adapted.partner1.photoUrl}
              fallbackInitials={adapted.shortInitials}
              label={adapted.coupleTitle}
              width={1.55}
              height={1.95}
            />
          </group>
        </InteractiveProp>
      </group>

      {/* ================================================================ */}
      {/* 3. COUPLE GALLERY (x: -27 -> -11, z: -34 -> -23)                  */}
      {/* ================================================================ */}
      {enabledRooms.has("couple-gallery") && (
        <group>
          <mesh position={[-19, 0, -28.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
            <planeGeometry args={[16, 11]} />
            <meshStandardMaterial map={marbleTex} roughness={0.26} />
          </mesh>
          <mesh position={[-19, 4.6, -28.5]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[16, 11]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          {/* Enclosure walls */}
          <mesh position={[-27, 2.3, -28.5]}>
            <boxGeometry args={[0.4, 4.6, 11]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[-19, 2.3, -34]}>
            <boxGeometry args={[16, 4.6, 0.4]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[-19, 2.3, -23]}>
            <boxGeometry args={[16, 4.6, 0.4]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <DynamicTextPlaque
            title="Galeri Prewedding"
            subtitle={adapted.coupleTitle}
            primaryColor={adapted.primaryColor}
            width={3.2}
            height={0.9}
            position={[-26.7, 3.25, -28.5]}
            rotation={[0, Math.PI / 2, 0]}
          />
          {/* Up to 6 Framed Photos on North & South Gallery Walls */}
          {primaryGalleryFrames.slice(0, 6).map((frame, i) => {
            const isNorth = i < 3;
            const colIdx = i % 3;
            const fx = -14.8 - colIdx * 4.2;
            const fz = isNorth ? -33.68 : -23.32;
            const rotY = isNorth ? 0 : Math.PI;
            return (
              <InteractiveProp
                key={frame.id}
                id={`gallery-frame-${frame.id}`}
                name={`Bingkai Foto ${i + 1}`}
                interactionType="photo-frame"
                roomId="couple-gallery"
                position={[fx, 2.1, fz]}
                rotation={[0, rotY, 0]}
                maxDistance={6.5}
                tooltip={frame.caption}
                actionLabel="Buka Foto Galeri"
                panelTarget={{ type: "gallery", index: i }}
                onInteract={() => {
                  mansionAudioManager.playInteractionChime("select");
                  onOpenPanel({ type: "gallery", index: i });
                }}
              >
                <DynamicPhotoPlane
                  url={frame.url}
                  fallbackInitials={adapted.shortInitials}
                  label={frame.caption}
                  width={1.75}
                  height={1.35}
                />
              </InteractiveProp>
            );
          })}
          {/* Velvet Gallery Bench */}
          <mesh position={[-19.5, 0.28, -28.5]} castShadow={enableShadows}>
            <boxGeometry args={[3.2, 0.56, 1.0]} />
            <meshStandardMaterial color={theme.velvet} roughness={0.78} />
          </mesh>
        </group>
      )}

      {/* ================================================================ */}
      {/* 4. LOVE STORY ROOM (x: 11 -> 27, z: -34 -> -23)                   */}
      {/* ================================================================ */}
      {enabledRooms.has("love-story") && (
        <group>
          <mesh position={[19, 0, -28.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
            <planeGeometry args={[16, 11]} />
            <meshStandardMaterial map={marbleTex} roughness={0.26} />
          </mesh>
          <mesh position={[19, 4.6, -28.5]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[16, 11]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[27, 2.3, -28.5]}>
            <boxGeometry args={[0.4, 4.6, 11]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[19, 2.3, -34]}>
            <boxGeometry args={[16, 4.6, 0.4]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[19, 2.3, -23]}>
            <boxGeometry args={[16, 4.6, 0.4]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <DynamicTextPlaque
            title="Perjalanan Cinta"
            subtitle="Love Story Timeline"
            primaryColor={adapted.primaryColor}
            width={3.2}
            height={0.9}
            position={[26.7, 3.25, -28.5]}
            rotation={[0, -Math.PI / 2, 0]}
          />
          {adapted.storyChapters.map((chap, idx) => {
            const px = 14.5 + idx * 2.6;
            const pz = idx % 2 === 0 ? -30.8 : -26.2;
            return (
              <InteractiveProp
                key={chap.id}
                id={`story-pedestal-${chap.id}`}
                name={`${chap.label}: ${chap.title}`}
                interactionType="timeline-node"
                roomId="love-story"
                position={[px, 0, pz]}
                maxDistance={6.0}
                tooltip={`Buka Kisah: ${chap.title}`}
                actionLabel="Baca Bab Kisah"
                panelTarget={{ type: "story", chapterIndex: idx }}
                onInteract={() => {
                  mansionAudioManager.playInteractionChime("select");
                  onOpenPanel({ type: "story", chapterIndex: idx });
                }}
              >
                <GlbModelInstance modelId="pedestal-display" position={[0, 0, 0]} scale={0.9} />
                <mesh position={[0, 1.52, 0]}>
                  <octahedronGeometry args={[0.22, 0]} />
                  <meshStandardMaterial
                    color={adapted.primaryColor}
                    emissive={adapted.primaryColor}
                    emissiveIntensity={0.45}
                    metalness={0.7}
                    roughness={0.2}
                  />
                </mesh>
                <DynamicTextPlaque
                  title={chap.title}
                  subtitle={chap.label}
                  primaryColor={adapted.primaryColor}
                  width={1.5}
                  height={0.62}
                  position={[0, 2.15, 0]}
                  rotation={[0, -Math.PI / 2, 0]}
                />
              </InteractiveProp>
            );
          })}
        </group>
      )}

      {/* ================================================================ */}
      {/* 5. WEDDING HALL (z: -34 -> -56, x: -12 -> 12)                    */}
      {/* ================================================================ */}
      <group>
        <mesh position={[0, 0, -45]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
          <planeGeometry args={[24, 22]} />
          <meshStandardMaterial map={marbleTex} roughness={0.22} />
        </mesh>
        <mesh position={[0, 5.8, -45]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[24, 22]} />
          <meshStandardMaterial color={theme.wall} />
        </mesh>
        <mesh position={[0, 0.012, -44]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[3.6, 18]} />
          <meshStandardMaterial color={theme.carpet} roughness={0.85} />
        </mesh>
        {/* East & West Ballroom Walls */}
        <mesh position={[-12, 2.9, -45]}>
          <boxGeometry args={[0.45, 5.8, 22]} />
          <meshStandardMaterial color={theme.wall} />
        </mesh>
        <mesh position={[12, 2.9, -45]}>
          <boxGeometry args={[0.45, 5.8, 22]} />
          <meshStandardMaterial color={theme.wall} />
        </mesh>
        {/* North Wall to Garden (z = -56) with 3.4m Glass Portal Opening */}
        <mesh position={[-6.8, 2.9, -56]}>
          <boxGeometry args={[10.4, 5.8, 0.45]} />
          <meshStandardMaterial color={theme.wall} />
        </mesh>
        <mesh position={[6.8, 2.9, -56]}>
          <boxGeometry args={[10.4, 5.8, 0.45]} />
          <meshStandardMaterial color={theme.wall} />
        </mesh>

        {/* Ballroom Chandeliers */}
        <GlbModelInstance modelId="grand-chandelier" position={[0, 4.1, -42]} scale={1.1} />
        <GlbModelInstance modelId="grand-chandelier" position={[0, 4.1, -50]} scale={1.1} />

        {/* Interactive Royal Pelaminan Stage (Akad, Resepsi, Google Maps) */}
        <InteractiveProp
          id="wedding-stage-main"
          name="Pelaminan Pernikahan"
          interactionType="wedding-stage"
          roomId="wedding-hall"
          position={[0, 0, -52.2]}
          maxDistance={8.5}
          tooltip="Lihat Detail Jadwal Akad, Resepsi & Peta Lokasi"
          actionLabel="Detail Acara"
          panelTarget={{ type: "events", focusCountdown: false }}
          onInteract={() => {
            mansionAudioManager.playInteractionChime("select");
            onOpenPanel({ type: "events", focusCountdown: false });
          }}
        >
          <GlbModelInstance modelId="wedding-stage-canopy" position={[0, 0, 0]} />
          <DynamicTextPlaque
            title={adapted.coupleTitle}
            subtitle={adapted.events[0]?.dateFormatted || "Hari Bahagia"}
            primaryColor={adapted.primaryColor}
            width={4.6}
            height={1.2}
            position={[0, 2.55, -1.5]}
          />
          <GlbModelInstance modelId="floral-urn" position={[-4.2, 0, 1.4]} />
          <GlbModelInstance modelId="floral-urn" position={[4.2, 0, 1.4]} />
        </InteractiveProp>

        {/* Interactive Wedding Countdown Object */}
        <InteractiveProp
          id="wedding-countdown-clock"
          name="Monumen Hitung Mundur"
          interactionType="countdown"
          roomId="wedding-hall"
          position={[-5.2, 0, -44]}
          maxDistance={6.5}
          tooltip="Lihat Countdown Hari Bahagia & Kalender"
          actionLabel="Buka Countdown"
          panelTarget={{ type: "events", focusCountdown: true }}
          onInteract={() => {
            mansionAudioManager.playInteractionChime("select");
            onOpenPanel({ type: "events", focusCountdown: true });
          }}
        >
          <GlbModelInstance modelId="pedestal-display" position={[0, 0, 0]} />
          <mesh position={[0, 1.72, 0]} castShadow={enableShadows}>
            <cylinderGeometry args={[0.42, 0.42, 0.14, 24]} />
            <meshStandardMaterial color="#C5A059" metalness={0.85} roughness={0.25} />
          </mesh>
          <DynamicTextPlaque
            title="Hitung Mundur"
            subtitle={adapted.events[0]?.timeText || "Countdown"}
            primaryColor={adapted.primaryColor}
            width={1.5}
            height={0.55}
            position={[0, 2.35, 0]}
            rotation={[0, Math.PI / 5, 0]}
          />
        </InteractiveProp>
      </group>

      {/* ================================================================ */}
      {/* 6. GARDEN AREA (z: -56 -> -76, x: -14 -> 14)                      */}
      {/* ================================================================ */}
      {enabledRooms.has("garden-area") && (
        <group>
          <mesh position={[0, -0.01, -66]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
            <planeGeometry args={[28, 20]} />
            <meshStandardMaterial color="#27362A" roughness={0.95} />
          </mesh>
          <mesh position={[0, 0.012, -66]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[3.4, 18]} />
            <meshStandardMaterial color="#EDE5D5" roughness={0.65} />
          </mesh>
          {/* Low Marble Balustrade Garden Perimeter */}
          <mesh position={[-14, 0.5, -66]}>
            <boxGeometry args={[0.4, 1.0, 20]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[14, 0.5, -66]}>
            <boxGeometry args={[0.4, 1.0, 20]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[0, 0.5, -76]}>
            <boxGeometry args={[28, 1.0, 0.4]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          {/* Twilight Canopy Arch */}
          <DynamicTextPlaque
            title="Garden Reception"
            subtitle="Malam Syahdu & Doa"
            primaryColor={adapted.primaryColor}
            width={3.8}
            height={0.95}
            position={[0, 2.8, -73.8]}
          />
          <GlbModelInstance modelId="floral-urn" position={[-3.4, 0, -72]} />
          <GlbModelInstance modelId="floral-urn" position={[3.4, 0, -72]} />
          {/* Secondary Outdoor Photo Frames */}
          {(gardenFrames.length > 0 ? gardenFrames : primaryGalleryFrames.slice(0, 2)).map(
            (frame, idx) => (
              <InteractiveProp
                key={`garden-${frame.id}`}
                id={`garden-frame-${frame.id}`}
                name={`Galeri Taman ${idx + 1}`}
                interactionType="photo-frame"
                roomId="garden-area"
                position={[idx % 2 === 0 ? -4.8 : 4.8, 1.85, -63 - idx * 2.4]}
                rotation={[0, idx % 2 === 0 ? Math.PI / 3 : -Math.PI / 3, 0]}
                maxDistance={6.5}
                tooltip={frame.caption}
                actionLabel="Lihat Foto"
                panelTarget={{
                  type: "gallery",
                  index: Math.min(adapted.galleryFrames.length - 1, primaryGalleryFrames.length + idx),
                }}
                onInteract={() => {
                  mansionAudioManager.playInteractionChime("select");
                  onOpenPanel({
                    type: "gallery",
                    index: Math.max(0, adapted.galleryFrames.findIndex((g) => g.id === frame.id)),
                  });
                }}
              >
                <DynamicPhotoPlane
                  url={frame.url}
                  fallbackInitials={adapted.shortInitials}
                  label={frame.caption}
                  width={1.55}
                  height={1.2}
                />
              </InteractiveProp>
            )
          )}
        </group>
      )}

      {/* ================================================================ */}
      {/* 7. RECEPTION & RSVP DESK (x: -25 -> -11, z: -22 -> -12)           */}
      {/* ================================================================ */}
      {enabledRooms.has("rsvp-desk") && (
        <group>
          <mesh position={[-18, 0, -17]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
            <planeGeometry args={[14, 10]} />
            <meshStandardMaterial map={marbleTex} roughness={0.28} />
          </mesh>
          <mesh position={[-18, 4.4, -17]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[14, 10]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[-25, 2.2, -17]}>
            <boxGeometry args={[0.4, 4.4, 10]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[-18, 2.2, -12]}>
            <boxGeometry args={[14, 4.4, 0.4]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[-18, 2.2, -22]}>
            <boxGeometry args={[14, 4.4, 0.4]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>

          {/* Interactive Reception RSVP Desk */}
          <InteractiveProp
            id="rsvp-desk-counter"
            name="Meja Konfirmasi RSVP"
            interactionType="rsvp-desk"
            roomId="rsvp-desk"
            position={[-20.5, 0, -16.5]}
            maxDistance={6.0}
            tooltip="Konfirmasi Kehadiran (RSVP) & Jumlah Tamu"
            actionLabel="Isi RSVP"
            panelTarget={{ type: "rsvp" }}
            onInteract={() => {
              mansionAudioManager.playInteractionChime("select");
              onOpenPanel({ type: "rsvp" });
            }}
          >
            <mesh position={[0, 0.56, 0]} castShadow={enableShadows}>
              <boxGeometry args={[1.3, 1.12, 3.4]} />
              <meshStandardMaterial color="#FAF6EE" roughness={0.26} />
            </mesh>
            <mesh position={[0, 1.15, 0]}>
              <boxGeometry args={[1.42, 0.08, 3.55]} />
              <meshStandardMaterial color="#C5A059" metalness={0.82} roughness={0.26} />
            </mesh>
            <DynamicTextPlaque
              title="Konfirmasi RSVP"
              subtitle="Reception Desk"
              primaryColor={adapted.primaryColor}
              width={2.1}
              height={0.72}
              position={[0.66, 1.85, 0]}
              rotation={[0, Math.PI / 2, 0]}
            />
          </InteractiveProp>

          {/* Interactive Guestbook Lectern */}
          <InteractiveProp
            id="guestbook-lectern"
            name="Buku Tamu & Ucapan"
            interactionType="guestbook"
            roomId="rsvp-desk"
            position={[-16.2, 0, -19.5]}
            maxDistance={5.5}
            tooltip="Baca & Tulis Doa Restu di Buku Tamu"
            actionLabel="Buka Ucapan"
            panelTarget={{ type: "guestbook" }}
            onInteract={() => {
              mansionAudioManager.playInteractionChime("select");
              onOpenPanel({ type: "guestbook" });
            }}
          >
            <GlbModelInstance modelId="pedestal-display" position={[0, 0, 0]} scale={0.92} />
            <mesh position={[0, 1.35, 0]} rotation={[0.25, 0, 0]} castShadow={enableShadows}>
              <boxGeometry args={[0.55, 0.08, 0.42]} />
              <meshStandardMaterial color="#8F6B36" roughness={0.55} />
            </mesh>
          </InteractiveProp>
        </group>
      )}

      {/* ================================================================ */}
      {/* 8. WEDDING GIFT CORNER (x: 11 -> 25, z: -22 -> -12)               */}
      {/* ================================================================ */}
      {enabledRooms.has("gift-corner") && (
        <group>
          <mesh position={[18, 0, -17]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={enableShadows}>
            <planeGeometry args={[14, 10]} />
            <meshStandardMaterial map={marbleTex} roughness={0.28} />
          </mesh>
          <mesh position={[18, 4.4, -17]} rotation={[Math.PI / 2, 0, 0]}>
            <planeGeometry args={[14, 10]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[25, 2.2, -17]}>
            <boxGeometry args={[0.4, 4.4, 10]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[18, 2.2, -12]}>
            <boxGeometry args={[14, 4.4, 0.4]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>
          <mesh position={[18, 2.2, -22]}>
            <boxGeometry args={[14, 4.4, 0.4]} />
            <meshStandardMaterial color={theme.wall} />
          </mesh>

          <InteractiveProp
            id="wedding-gift-chest"
            name="Kotak Tanda Kasih & Gift"
            interactionType="gift-box"
            roomId="gift-corner"
            position={[20.5, 0, -17]}
            maxDistance={6.0}
            tooltip="Rekening Digital Gift, QRIS & Alamat Kado"
            actionLabel="Buka Tanda Kasih"
            panelTarget={{ type: "gift" }}
            onInteract={() => {
              mansionAudioManager.playInteractionChime("select");
              onOpenPanel({ type: "gift" });
            }}
          >
            <GlbModelInstance modelId="pedestal-display" position={[0, 0, 0]} />
            <mesh position={[0, 1.54, 0]} castShadow={enableShadows}>
              <boxGeometry args={[0.68, 0.42, 0.5]} />
              <meshStandardMaterial color={theme.velvet} roughness={0.62} />
            </mesh>
            <mesh position={[0, 1.56, 0]}>
              <boxGeometry args={[0.7, 0.08, 0.14]} />
              <meshStandardMaterial color="#C5A059" metalness={0.86} roughness={0.22} />
            </mesh>
            <DynamicTextPlaque
              title="Wedding Gift"
              subtitle="Rekening & Alamat"
              primaryColor={adapted.primaryColor}
              width={2.1}
              height={0.72}
              position={[-0.5, 2.35, 0]}
              rotation={[0, -Math.PI / 2, 0]}
            />
          </InteractiveProp>
          <GlbModelInstance modelId="floral-urn" position={[22.8, 0, -14.2]} />
          <GlbModelInstance modelId="floral-urn" position={[22.8, 0, -19.8]} />
        </group>
      )}

      {/* ================================================================ */}
      {/* 7 INTERACTIVE ARCHITECTURAL MANSION DOOR PORTALS                 */}
      {/* ================================================================ */}
      {ROYAL_WEDDING_MANSION_PORTALS.map((portal) => (
        <AnimatedMansionDoor
          key={portal.id}
          portal={portal}
          isOpen={openPortalIds.has(portal.id)}
          isRoomEnabled={enabledRooms.has(portal.toRoom) && enabledRooms.has(portal.fromRoom)}
          enableAmbient={adapted.experience3d.enableAmbientAnimations}
          onInteract={() => {
            mansionAudioManager.playInteractionChime("door");
            if (!openPortalIds.has(portal.id)) {
              onTogglePortal(portal.id);
            } else {
              onEnterRoomViaPortal(portal.toRoom);
            }
          }}
        />
      ))}
    </group>
  );
}
