import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { MansionDecorPreset, MansionRoomId } from "@/lib/invitations/types";
import { ROYAL_WEDDING_MANSION_ROOMS } from "./RoomNavigation";

export type MansionModelId =
  | "grand-chandelier"
  | "royal-arch-door"
  | "pedestal-display"
  | "wedding-stage-canopy"
  | "floral-urn";

const MODEL_PATHS: Record<MansionModelId, string> = {
  "grand-chandelier": "/models/royal-wedding-mansion/grand-chandelier.glb",
  "royal-arch-door": "/models/royal-wedding-mansion/royal-arch-door.glb",
  "pedestal-display": "/models/royal-wedding-mansion/pedestal-display.glb",
  "wedding-stage-canopy": "/models/royal-wedding-mansion/wedding-stage-canopy.glb",
  "floral-urn": "/models/royal-wedding-mansion/floral-urn.glb",
};

const ALL_MODEL_IDS: MansionModelId[] = [
  "grand-chandelier",
  "royal-arch-door",
  "pedestal-display",
  "wedding-stage-canopy",
  "floral-urn",
];

function createProceduralFallbackModel(id: MansionModelId): THREE.Group {
  const g = new THREE.Group();
  const ivory = new THREE.MeshStandardMaterial({ color: 0xf6f1e7, roughness: 0.35 });
  const gold = new THREE.MeshStandardMaterial({
    color: 0xc5a059,
    roughness: 0.3,
    metalness: 0.78,
  });

  if (id === "grand-chandelier") {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.05, 8, 24), gold);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  } else if (id === "floral-urn") {
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.16, 0.5, 10), ivory);
    vase.position.y = 0.35;
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xe6b8b8, roughness: 0.7 })
    );
    bloom.position.y = 0.85;
    g.add(vase, bloom);
  } else {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, 0.7), ivory);
    pillar.position.y = 0.65;
    g.add(pillar);
  }
  return g;
}

class MansionAssetManager {
  private loader: GLTFLoader | null = null;
  private modelCache = new Map<MansionModelId, Promise<THREE.Group>>();
  private resolvedModels = new Map<MansionModelId, THREE.Group>();
  private textureCache = new Map<string, THREE.Texture>();
  private failedModels = new Set<MansionModelId>();

  private getLoader(): GLTFLoader {
    if (!this.loader) {
      this.loader = new GLTFLoader();
    }
    return this.loader;
  }

  async loadModel(id: MansionModelId): Promise<THREE.Group> {
    const ready = this.resolvedModels.get(id);
    if (ready) return ready.clone(true);

    let inflight = this.modelCache.get(id);
    if (!inflight) {
      inflight = new Promise<THREE.Group>((resolve) => {
        if (typeof window === "undefined") {
          const fallback = createProceduralFallbackModel(id);
          this.resolvedModels.set(id, fallback);
          resolve(fallback);
          return;
        }

        let settled = false;
        const timer = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            this.failedModels.add(id);
            const fallback = createProceduralFallbackModel(id);
            this.resolvedModels.set(id, fallback);
            resolve(fallback);
          }
        }, 8000);

        this.getLoader().load(
          MODEL_PATHS[id],
          (gltf) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            const root = gltf.scene || createProceduralFallbackModel(id);
            root.traverse((obj) => {
              if ((obj as THREE.Mesh).isMesh) {
                const m = obj as THREE.Mesh;
                m.castShadow = true;
                m.receiveShadow = true;
              }
            });
            this.resolvedModels.set(id, root);
            resolve(root);
          },
          undefined,
          () => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            this.failedModels.add(id);
            const fallback = createProceduralFallbackModel(id);
            this.resolvedModels.set(id, fallback);
            resolve(fallback);
          }
        );
      });
      this.modelCache.set(id, inflight);
    }

    const templateGroup = await inflight;
    return templateGroup.clone(true);
  }

  async preloadCoreAssets(
    onProgress?: (percent: number, label: string) => void
  ): Promise<{ degraded: boolean }> {
    const steps: Array<{ id: MansionModelId; label: string }> = [
      { id: "royal-arch-door", label: "Memuat Gerbang Utama Mansion..." },
      { id: "grand-chandelier", label: "Memuat Chandelier & Pencahayaan..." },
      { id: "pedestal-display", label: "Menyiapkan Galeri & Timeline..." },
      { id: "wedding-stage-canopy", label: "Menata Pelaminan Wedding Hall..." },
      { id: "floral-urn", label: "Merangkai Dekorasi Bunga..." },
    ];

    onProgress?.(8, "Menginisialisasi Dunia 3D...");
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i]!;
      onProgress?.(Math.round(14 + (i / steps.length) * 76), step.label);
      await this.loadModel(step.id);
    }

    onProgress?.(100, "Royal Wedding Mansion Siap Dijelajahi");
    return { degraded: this.failedModels.size === ALL_MODEL_IDS.length };
  }

  preloadRoomAndNeighbors(roomId: MansionRoomId) {
    const room = ROYAL_WEDDING_MANSION_ROOMS[roomId];
    if (!room) return;
    const queue = new Set<string>(room.preloadModels);
    for (const adj of room.adjacentRooms) {
      for (const m of ROYAL_WEDDING_MANSION_ROOMS[adj]?.preloadModels ?? []) {
        queue.add(m);
      }
    }
    for (const modelKey of queue) {
      if (modelKey in MODEL_PATHS) {
        void this.loadModel(modelKey as MansionModelId);
      }
    }
  }

  getMarbleFloorTexture(decor: MansionDecorPreset = "champagne-royale"): THREE.CanvasTexture | null {
    if (typeof document === "undefined") return null;
    const key = `marble:${decor}`;
    const existing = this.textureCache.get(key) as THREE.CanvasTexture | undefined;
    if (existing) return existing;

    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle =
      decor === "blush-velvet"
        ? "#FBF5F2"
        : decor === "classic-ivory"
          ? "#FCFBF7"
          : "#FAF5EB";
    ctx.fillRect(0, 0, 512, 512);

    // Subtle Carrara marble veining
    ctx.strokeStyle =
      decor === "blush-velvet"
        ? "rgba(198, 165, 152, 0.22)"
        : "rgba(182, 141, 64, 0.20)";
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 12; i++) {
      ctx.beginPath();
      let x = (i * 47) % 512;
      let y = 0;
      ctx.moveTo(x, y);
      for (let step = 0; step < 8; step++) {
        x += Math.sin(i + step * 1.4) * 28;
        y += 64;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Tile grid grout
    ctx.strokeStyle = "rgba(190, 175, 145, 0.35)";
    ctx.lineWidth = 2;
    for (let g = 0; g <= 512; g += 128) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(512, g);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(10, 10);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(key, tex);
    return tex;
  }

  getMonogramPlaceholderTexture(initials: string, label: string): THREE.CanvasTexture | null {
    if (typeof document === "undefined") return null;
    const key = `monogram:${initials}:${label}`;
    const existing = this.textureCache.get(key) as THREE.CanvasTexture | undefined;
    if (existing) return existing;

    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 640;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    const grad = ctx.createLinearGradient(0, 0, 512, 640);
    grad.addColorStop(0, "#FAF5EB");
    grad.addColorStop(1, "#EFE3CC");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 640);

    ctx.strokeStyle = "#C5A059";
    ctx.lineWidth = 10;
    ctx.strokeRect(24, 24, 464, 592);

    ctx.fillStyle = "#8C6B2F";
    ctx.font = "600 84px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText(initials, 256, 305);

    ctx.fillStyle = "#5F5243";
    ctx.font = "500 24px sans-serif";
    ctx.fillText(label.slice(0, 28), 256, 390);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.textureCache.set(key, tex);
    return tex;
  }

  disposeAll() {
    for (const tex of this.textureCache.values()) {
      tex.dispose();
    }
    this.textureCache.clear();
  }
}

export const mansionAssetManager = new MansionAssetManager();
