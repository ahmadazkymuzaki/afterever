import type { MansionRoomId, World3DThemeId } from "@/lib/invitations/types";

export const PLAYER_EYE_HEIGHT = 1.68;
export const PLAYER_RADIUS = 0.55;

export interface RoomAABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MansionRoomDefinition {
  id: MansionRoomId;
  name: string;
  subtitle: string;
  description: string;
  bounds: RoomAABB;
  spawnPosition: [number, number, number];
  lookAtTarget: [number, number, number];
  adjacentRooms: MansionRoomId[];
  preloadModels: string[];
}

export interface MansionDoorPortal {
  id: string;
  name: string;
  fromRoom: MansionRoomId;
  toRoom: MansionRoomId;
  /** World center of doorway */
  position: [number, number, number];
  /** Axis the doorway spans along: 'x' means East-West opening along North-South wall; 'z' means North-South opening along East-West wall */
  wallAxis: "x" | "z";
  /** Clear walkable opening width in meters */
  width: number;
  unlockedByDefault: boolean;
}

export interface WorldDefinition {
  worldId: World3DThemeId;
  name: string;
  eyeHeight: number;
  rooms: Record<MansionRoomId, MansionRoomDefinition>;
  portals: MansionDoorPortal[];
}

export const ROYAL_WEDDING_MANSION_ROOMS: Record<MansionRoomId, MansionRoomDefinition> = {
  "grand-entrance": {
    id: "grand-entrance",
    name: "Grand Entrance",
    subtitle: "Gerbang Utama Mansion",
    description: "Teras taman depan mansion dengan lentera keemasan dan gerbang agung pasangan.",
    bounds: { minX: -10, maxX: 10, minZ: -12, maxZ: 8 },
    spawnPosition: [0, PLAYER_EYE_HEIGHT, 5.2],
    lookAtTarget: [0, PLAYER_EYE_HEIGHT, -10],
    adjacentRooms: ["grand-lobby"],
    preloadModels: ["royal-arch-door", "floral-urn"],
  },
  "grand-lobby": {
    id: "grand-lobby",
    name: "Grand Lobby",
    subtitle: "Aula Utama & Chandelier",
    description: "Ruang penyambutan marmer ivory dengan chandelier kristal, potret utama mempelai, dan akses ke seluruh sayap mansion.",
    bounds: { minX: -11, maxX: 11, minZ: -34, maxZ: -12 },
    spawnPosition: [0, PLAYER_EYE_HEIGHT, -16],
    lookAtTarget: [0, PLAYER_EYE_HEIGHT + 0.3, -27],
    adjacentRooms: [
      "grand-entrance",
      "couple-gallery",
      "love-story",
      "wedding-hall",
      "rsvp-desk",
      "gift-corner",
    ],
    preloadModels: ["grand-chandelier", "royal-arch-door", "floral-urn", "pedestal-display"],
  },
  "couple-gallery": {
    id: "couple-gallery",
    name: "Couple Gallery",
    subtitle: "Sayap Barat — Galeri Foto",
    description: "Koleksi foto prewedding berbingkai emas yang dapat diklik untuk membuka galeri layar penuh.",
    bounds: { minX: -27, maxX: -11, minZ: -34, maxZ: -23 },
    spawnPosition: [-14, PLAYER_EYE_HEIGHT, -28.5],
    lookAtTarget: [-24, PLAYER_EYE_HEIGHT, -28.5],
    adjacentRooms: ["grand-lobby"],
    preloadModels: ["pedestal-display", "floral-urn"],
  },
  "love-story": {
    id: "love-story",
    name: "Love Story Room",
    subtitle: "Sayap Timur — Timeline Kisah",
    description: "Ruang pameran perjalanan cinta berurutan melalui pilar marmer bercahaya.",
    bounds: { minX: 11, maxX: 27, minZ: -34, maxZ: -23 },
    spawnPosition: [14, PLAYER_EYE_HEIGHT, -28.5],
    lookAtTarget: [24, PLAYER_EYE_HEIGHT, -28.5],
    adjacentRooms: ["grand-lobby"],
    preloadModels: ["pedestal-display", "floral-urn"],
  },
  "wedding-hall": {
    id: "wedding-hall",
    name: "Wedding Hall",
    subtitle: "Balairung Pelaminan & Acara",
    description: "Balairung utama dengan kanopi pelaminan kerajaan, jadwal Akad & Resepsi, serta jam hitung mundur pernikahan.",
    bounds: { minX: -12, maxX: 12, minZ: -56, maxZ: -34 },
    spawnPosition: [0, PLAYER_EYE_HEIGHT, -37.5],
    lookAtTarget: [0, PLAYER_EYE_HEIGHT + 0.2, -52],
    adjacentRooms: ["grand-lobby", "garden-area"],
    preloadModels: ["wedding-stage-canopy", "grand-chandelier", "pedestal-display", "floral-urn"],
  },
  "garden-area": {
    id: "garden-area",
    name: "Garden Area",
    subtitle: "Taman Senja & Galeri Outdoor",
    description: "Taman belakang beratap langit senja romantis dengan untaian lampu taman dan galeri foto tambahan.",
    bounds: { minX: -14, maxX: 14, minZ: -76, maxZ: -56 },
    spawnPosition: [0, PLAYER_EYE_HEIGHT, -59.5],
    lookAtTarget: [0, PLAYER_EYE_HEIGHT, -71],
    adjacentRooms: ["wedding-hall"],
    preloadModels: ["floral-urn"],
  },
  "rsvp-desk": {
    id: "rsvp-desk",
    name: "Reception & RSVP Desk",
    subtitle: "Meja Resepsionis & Ucapan",
    description: "Konfirmasi kehadiran (RSVP), jumlah tamu, dan buku ucapan doa restu.",
    bounds: { minX: -25, maxX: -11, minZ: -22, maxZ: -12 },
    spawnPosition: [-14, PLAYER_EYE_HEIGHT, -17],
    lookAtTarget: [-21, PLAYER_EYE_HEIGHT, -17],
    adjacentRooms: ["grand-lobby"],
    preloadModels: ["pedestal-display", "floral-urn"],
  },
  "gift-corner": {
    id: "gift-corner",
    name: "Wedding Gift Corner",
    subtitle: "Sudut Tanda Kasih Digital",
    description: "Informasi rekening bank, QRIS digital gift, salin nomor cepat, dan alamat pengiriman kado.",
    bounds: { minX: 11, maxX: 25, minZ: -22, maxZ: -12 },
    spawnPosition: [14, PLAYER_EYE_HEIGHT, -17],
    lookAtTarget: [21, PLAYER_EYE_HEIGHT, -17],
    adjacentRooms: ["grand-lobby"],
    preloadModels: ["pedestal-display", "floral-urn"],
  },
};

export const ROYAL_WEDDING_MANSION_PORTALS: MansionDoorPortal[] = [
  {
    id: "door-entrance-lobby",
    name: "Pintu Agung Grand Lobby",
    fromRoom: "grand-entrance",
    toRoom: "grand-lobby",
    position: [0, 0, -12],
    wallAxis: "x",
    width: 3.0,
    unlockedByDefault: true,
  },
  {
    id: "door-lobby-gallery",
    name: "Pintu Sayap Barat — Couple Gallery",
    fromRoom: "grand-lobby",
    toRoom: "couple-gallery",
    position: [-11, 0, -28.5],
    wallAxis: "z",
    width: 2.6,
    unlockedByDefault: true,
  },
  {
    id: "door-lobby-story",
    name: "Pintu Sayap Timur — Love Story Room",
    fromRoom: "grand-lobby",
    toRoom: "love-story",
    position: [11, 0, -28.5],
    wallAxis: "z",
    width: 2.6,
    unlockedByDefault: true,
  },
  {
    id: "door-lobby-hall",
    name: "Gerbang Utama Wedding Hall",
    fromRoom: "grand-lobby",
    toRoom: "wedding-hall",
    position: [0, 0, -34],
    wallAxis: "x",
    width: 3.2,
    unlockedByDefault: true,
  },
  {
    id: "door-hall-garden",
    name: "Pintu Kaca Garden Area",
    fromRoom: "wedding-hall",
    toRoom: "garden-area",
    position: [0, 0, -56],
    wallAxis: "x",
    width: 3.2,
    unlockedByDefault: true,
  },
  {
    id: "door-lobby-rsvp",
    name: "Pintu Meja Reception & RSVP",
    fromRoom: "grand-lobby",
    toRoom: "rsvp-desk",
    position: [-11, 0, -17],
    wallAxis: "z",
    width: 2.4,
    unlockedByDefault: true,
  },
  {
    id: "door-lobby-gift",
    name: "Pintu Wedding Gift Corner",
    fromRoom: "grand-lobby",
    toRoom: "gift-corner",
    position: [11, 0, -17],
    wallAxis: "z",
    width: 2.4,
    unlockedByDefault: true,
  },
];

export const ROYAL_WEDDING_MANSION_WORLD: WorldDefinition = {
  worldId: "royal-wedding-mansion",
  name: "Royal Wedding Mansion",
  eyeHeight: PLAYER_EYE_HEIGHT,
  rooms: ROYAL_WEDDING_MANSION_ROOMS,
  portals: ROYAL_WEDDING_MANSION_PORTALS,
};

export function resolveCurrentRoom(x: number, z: number): MansionRoomId {
  for (const room of Object.values(ROYAL_WEDDING_MANSION_ROOMS)) {
    const b = room.bounds;
    if (x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) {
      return room.id;
    }
  }
  return "grand-lobby";
}

export function getAdjacentRooms(roomId: MansionRoomId): MansionRoomId[] {
  return ROYAL_WEDDING_MANSION_ROOMS[roomId]?.adjacentRooms ?? [];
}

function isPointWalkable(
  x: number,
  z: number,
  margin: number,
  openPortalIds: Set<string>,
  enabledRooms: Set<MansionRoomId>
): boolean {
  // Inside any enabled room interior (shrunk by margin)
  for (const room of Object.values(ROYAL_WEDDING_MANSION_ROOMS)) {
    if (!enabledRooms.has(room.id)) continue;
    const b = room.bounds;
    if (
      x >= b.minX + margin &&
      x <= b.maxX - margin &&
      z >= b.minZ + margin &&
      z <= b.maxZ - margin
    ) {
      return true;
    }
  }

  // Or passing cleanly through an open/enabled doorway portal corridor
  for (const portal of ROYAL_WEDDING_MANSION_PORTALS) {
    if (!enabledRooms.has(portal.fromRoom) || !enabledRooms.has(portal.toRoom)) continue;
    if (!openPortalIds.has(portal.id) && !portal.unlockedByDefault) continue;

    const halfW = Math.max(0.45, portal.width / 2 - margin * 0.5);
    const thresholdDepth = margin + 0.35;
    if (portal.wallAxis === "x") {
      if (
        Math.abs(x - portal.position[0]) <= halfW &&
        Math.abs(z - portal.position[2]) <= thresholdDepth
      ) {
        return true;
      }
    } else {
      if (
        Math.abs(z - portal.position[2]) <= halfW &&
        Math.abs(x - portal.position[0]) <= thresholdDepth
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Slides player smoothly along walls while respecting disabled rooms & locked doors.
 */
export function clampPlayerMovement(
  prevPos: [number, number, number],
  nextPos: [number, number, number],
  playerRadius: number = PLAYER_RADIUS,
  openPortalIds: Set<string> = new Set(ROYAL_WEDDING_MANSION_PORTALS.map((p) => p.id)),
  enabledRooms: Set<MansionRoomId> = new Set(Object.keys(ROYAL_WEDDING_MANSION_ROOMS) as MansionRoomId[])
): [number, number, number] {
  const [nx, , nz] = nextPos;
  const [px, , pz] = prevPos;

  if (isPointWalkable(nx, nz, playerRadius, openPortalIds, enabledRooms)) {
    return [nx, PLAYER_EYE_HEIGHT, nz];
  }
  if (isPointWalkable(nx, pz, playerRadius, openPortalIds, enabledRooms)) {
    return [nx, PLAYER_EYE_HEIGHT, pz];
  }
  if (isPointWalkable(px, nz, playerRadius, openPortalIds, enabledRooms)) {
    return [px, PLAYER_EYE_HEIGHT, nz];
  }
  return [px, PLAYER_EYE_HEIGHT, pz];
}
