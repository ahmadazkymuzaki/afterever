import fs from "node:fs";
import path from "node:path";

/**
 * Deterministic GLTF 2.0 Binary (.glb) Generator for EverAfter 3D — Royal Wedding Mansion.
 * Produces compact, spec-compliant GLB v2 assets with indexed geometry, smooth/flat normals,
 * and PBR metallic-roughness materials without external CDN/runtime dependencies.
 */

interface PrimitiveGeom {
  materialIndex: number;
  positions: number[];
  normals: number[];
  indices: number[];
}

interface GltfMaterialDef {
  name: string;
  baseColorFactor: [number, number, number, number];
  metallicFactor: number;
  roughnessFactor: number;
  emissiveFactor?: [number, number, number];
}

const MATERIALS: GltfMaterialDef[] = [
  {
    name: "IvoryMarble",
    baseColorFactor: [0.97, 0.95, 0.91, 1],
    metallicFactor: 0.05,
    roughnessFactor: 0.24,
  },
  {
    name: "ChampagneGold",
    baseColorFactor: [0.82, 0.67, 0.37, 1],
    metallicFactor: 0.86,
    roughnessFactor: 0.26,
  },
  {
    name: "CrystalWarm",
    baseColorFactor: [1.0, 0.97, 0.9, 1],
    metallicFactor: 0.12,
    roughnessFactor: 0.08,
    emissiveFactor: [0.35, 0.28, 0.16],
  },
  {
    name: "ChampagneVelvet",
    baseColorFactor: [0.9, 0.82, 0.71, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.8,
  },
  {
    name: "BlushRose",
    baseColorFactor: [0.9, 0.72, 0.72, 1],
    metallicFactor: 0.02,
    roughnessFactor: 0.66,
  },
  {
    name: "SageFoliage",
    baseColorFactor: [0.43, 0.54, 0.45, 1],
    metallicFactor: 0.0,
    roughnessFactor: 0.72,
  },
];

class ModelBuilder {
  private buckets = new Map<number, PrimitiveGeom>();

  private getBucket(materialIndex: number): PrimitiveGeom {
    let b = this.buckets.get(materialIndex);
    if (!b) {
      b = { materialIndex, positions: [], normals: [], indices: [] };
      this.buckets.set(materialIndex, b);
    }
    return b;
  }

  private pushQuad(
    b: PrimitiveGeom,
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number]
  ) {
    const base = b.positions.length / 3;
    b.positions.push(...p0, ...p1, ...p2, ...p3);
    b.normals.push(...n, ...n, ...n, ...n);
    b.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  addBox(
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    mat: number
  ) {
    const b = this.getBucket(mat);
    const hw = w / 2;
    const hh = h / 2;
    const hd = d / 2;
    const x0 = cx - hw;
    const x1 = cx + hw;
    const y0 = cy - hh;
    const y1 = cy + hh;
    const z0 = cz - hd;
    const z1 = cz + hd;

    // +Z front
    this.pushQuad(b, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    // -Z back
    this.pushQuad(b, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
    // +X right
    this.pushQuad(b, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
    // -X left
    this.pushQuad(b, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    // +Y top
    this.pushQuad(b, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
    // -Y bottom
    this.pushQuad(b, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
  }

  addCylinder(
    cx: number,
    cy: number,
    cz: number,
    rTop: number,
    rBottom: number,
    h: number,
    segs: number,
    mat: number
  ) {
    const b = this.getBucket(mat);
    const hy = h / 2;
    const yTop = cy + hy;
    const yBot = cy - hy;
    const slope = (rBottom - rTop) / h;

    // Side faces
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);

      const n0Len = Math.hypot(c0, slope, s0) || 1;
      const n1Len = Math.hypot(c1, slope, s1) || 1;

      const base = b.positions.length / 3;
      b.positions.push(
        cx + rBottom * c0,
        yBot,
        cz + rBottom * s0,
        cx + rBottom * c1,
        yBot,
        cz + rBottom * s1,
        cx + rTop * c1,
        yTop,
        cz + rTop * s1,
        cx + rTop * c0,
        yTop,
        cz + rTop * s0
      );
      b.normals.push(
        c0 / n0Len,
        slope / n0Len,
        s0 / n0Len,
        c1 / n1Len,
        slope / n1Len,
        s1 / n1Len,
        c1 / n1Len,
        slope / n1Len,
        s1 / n1Len,
        c0 / n0Len,
        slope / n0Len,
        s0 / n0Len
      );
      b.indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }

    // Top & bottom caps
    if (rTop > 0.001) {
      const centerIdx = b.positions.length / 3;
      b.positions.push(cx, yTop, cz);
      b.normals.push(0, 1, 0);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        b.positions.push(cx + rTop * Math.cos(a), yTop, cz + rTop * Math.sin(a));
        b.normals.push(0, 1, 0);
      }
      for (let i = 0; i < segs; i++) {
        b.indices.push(centerIdx, centerIdx + 2 + i, centerIdx + 1 + i);
      }
    }

    if (rBottom > 0.001) {
      const centerIdx = b.positions.length / 3;
      b.positions.push(cx, yBot, cz);
      b.normals.push(0, -1, 0);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        b.positions.push(cx + rBottom * Math.cos(a), yBot, cz + rBottom * Math.sin(a));
        b.normals.push(0, -1, 0);
      }
      for (let i = 0; i < segs; i++) {
        b.indices.push(centerIdx, centerIdx + 1 + i, centerIdx + 2 + i);
      }
    }
  }

  addSphere(
    cx: number,
    cy: number,
    cz: number,
    r: number,
    wSegs: number,
    hSegs: number,
    mat: number
  ) {
    const b = this.getBucket(mat);
    const base = b.positions.length / 3;
    for (let iy = 0; iy <= hSegs; iy++) {
      const v = iy / hSegs;
      const phi = v * Math.PI;
      for (let ix = 0; ix <= wSegs; ix++) {
        const u = ix / wSegs;
        const theta = u * Math.PI * 2;
        const nx = -Math.cos(theta) * Math.sin(phi);
        const ny = Math.cos(phi);
        const nz = Math.sin(theta) * Math.sin(phi);
        b.positions.push(cx + r * nx, cy + r * ny, cz + r * nz);
        b.normals.push(nx, ny, nz);
      }
    }
    const stride = wSegs + 1;
    for (let iy = 0; iy < hSegs; iy++) {
      for (let ix = 0; ix < wSegs; ix++) {
        const a = base + iy * stride + ix;
        const b1 = a + 1;
        const c = a + stride;
        const d = c + 1;
        b.indices.push(a, c, b1, b1, c, d);
      }
    }
  }

  addHorizontalRing(
    cx: number,
    cy: number,
    cz: number,
    majorR: number,
    tubeR: number,
    radialSegs: number,
    tubularSegs: number,
    mat: number
  ) {
    const b = this.getBucket(mat);
    const base = b.positions.length / 3;
    for (let j = 0; j <= radialSegs; j++) {
      const v = (j / radialSegs) * Math.PI * 2;
      const cosV = Math.cos(v);
      const sinV = Math.sin(v);
      for (let i = 0; i <= tubularSegs; i++) {
        const u = (i / tubularSegs) * Math.PI * 2;
        const cosU = Math.cos(u);
        const sinU = Math.sin(u);
        const ringR = majorR + tubeR * cosV;
        const x = cx + ringR * cosU;
        const y = cy + tubeR * sinV;
        const z = cz + ringR * sinU;
        b.positions.push(x, y, z);
        b.normals.push(cosV * cosU, sinV, cosV * sinU);
      }
    }
    const stride = tubularSegs + 1;
    for (let j = 0; j < radialSegs; j++) {
      for (let i = 0; i < tubularSegs; i++) {
        const a = base + j * stride + i;
        const b1 = a + 1;
        const c = a + stride;
        const d = c + 1;
        b.indices.push(a, b1, c, b1, d, c);
      }
    }
  }

  toGlbBuffer(modelName: string): Buffer {
    const parts = Array.from(this.buckets.values());
    const usedMatMap = new Map<number, number>();
    const usedMaterials: GltfMaterialDef[] = [];

    for (const part of parts) {
      if (!usedMatMap.has(part.materialIndex)) {
        usedMatMap.set(part.materialIndex, usedMaterials.length);
        usedMaterials.push(MATERIALS[part.materialIndex]!);
      }
    }

    const binChunks: Buffer[] = [];
    let currentByteOffset = 0;

    const bufferViews: Array<{
      buffer: number;
      byteOffset: number;
      byteLength: number;
      target: number;
    }> = [];
    const accessors: Array<{
      bufferView: number;
      componentType: number;
      count: number;
      type: string;
      min?: number[];
      max?: number[];
    }> = [];
    const primitives: Array<{
      attributes: { POSITION: number; NORMAL: number };
      indices: number;
      material: number;
    }> = [];

    const appendAligned = (raw: Buffer, target: number) => {
      const byteOffset = currentByteOffset;
      const pad = (4 - (raw.length % 4)) % 4;
      binChunks.push(raw);
      if (pad > 0) binChunks.push(Buffer.alloc(pad, 0));
      currentByteOffset += raw.length + pad;
      const bvIdx = bufferViews.length;
      bufferViews.push({
        buffer: 0,
        byteOffset,
        byteLength: raw.length,
        target,
      });
      return bvIdx;
    };

    for (const part of parts) {
      const posFloat = new Float32Array(part.positions);
      const normFloat = new Float32Array(part.normals);
      const vertCount = part.positions.length / 3;
      const idxArr =
        vertCount > 65535
          ? new Uint32Array(part.indices)
          : new Uint16Array(part.indices);

      let minX = Infinity;
      let minY = Infinity;
      let minZ = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      let maxZ = -Infinity;
      for (let i = 0; i < part.positions.length; i += 3) {
        const x = part.positions[i]!;
        const y = part.positions[i + 1]!;
        const z = part.positions[i + 2]!;
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (z < minZ) minZ = z;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
        if (z > maxZ) maxZ = z;
      }

      const posBv = appendAligned(
        Buffer.from(posFloat.buffer, posFloat.byteOffset, posFloat.byteLength),
        34962
      );
      const posAcc = accessors.length;
      accessors.push({
        bufferView: posBv,
        componentType: 5126,
        count: vertCount,
        type: "VEC3",
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ],
      });

      const normBv = appendAligned(
        Buffer.from(normFloat.buffer, normFloat.byteOffset, normFloat.byteLength),
        34962
      );
      const normAcc = accessors.length;
      accessors.push({
        bufferView: normBv,
        componentType: 5126,
        count: vertCount,
        type: "VEC3",
      });

      const idxBv = appendAligned(
        Buffer.from(idxArr.buffer, idxArr.byteOffset, idxArr.byteLength),
        34963
      );
      const idxAcc = accessors.length;
      accessors.push({
        bufferView: idxBv,
        componentType: vertCount > 65535 ? 5125 : 5123,
        count: part.indices.length,
        type: "SCALAR",
      });

      primitives.push({
        attributes: { POSITION: posAcc, NORMAL: normAcc },
        indices: idxAcc,
        material: usedMatMap.get(part.materialIndex)!,
      });
    }

    const binBuf = Buffer.concat(binChunks);

    const gltf = {
      asset: {
        version: "2.0",
        generator: "EverAfter Royal Wedding Mansion Asset Pipeline",
      },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ name: modelName, mesh: 0 }],
      meshes: [{ name: `${modelName}Mesh`, primitives }],
      materials: usedMaterials.map((m) => ({
        name: m.name,
        pbrMetallicRoughness: {
          baseColorFactor: m.baseColorFactor,
          metallicFactor: m.metallicFactor,
          roughnessFactor: m.roughnessFactor,
        },
        ...(m.emissiveFactor ? { emissiveFactor: m.emissiveFactor } : {}),
      })),
      bufferViews,
      accessors,
      buffers: [{ byteLength: binBuf.length }],
    };

    const jsonRaw = Buffer.from(JSON.stringify(gltf), "utf8");
    const jsonPad = (4 - (jsonRaw.length % 4)) % 4;
    const jsonChunk = Buffer.concat([jsonRaw, Buffer.alloc(jsonPad, 0x20)]);

    const totalLen = 12 + 8 + jsonChunk.length + 8 + binBuf.length;
    const header = Buffer.alloc(12);
    header.writeUInt32LE(0x46546c67, 0); // "glTF"
    header.writeUInt32LE(2, 4);
    header.writeUInt32LE(totalLen, 8);

    const jsonHeader = Buffer.alloc(8);
    jsonHeader.writeUInt32LE(jsonChunk.length, 0);
    jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

    const binHeader = Buffer.alloc(8);
    binHeader.writeUInt32LE(binBuf.length, 0);
    binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

    return Buffer.concat([header, jsonHeader, jsonChunk, binHeader, binBuf]);
  }
}

function buildGrandChandelier(): Buffer {
  const b = new ModelBuilder();
  // Ceiling rose medallion & suspension rod
  b.addCylinder(0, 1.55, 0, 0.34, 0.24, 0.1, 16, 1);
  b.addCylinder(0, 1.05, 0, 0.035, 0.035, 0.95, 10, 1);
  // Central crystal spire
  b.addCylinder(0, 0.48, 0, 0.09, 0.16, 0.55, 12, 2);
  b.addSphere(0, 0.14, 0, 0.14, 10, 8, 2);
  // Two concentric gold chandelier rings
  b.addHorizontalRing(0, 0.52, 0, 0.92, 0.045, 10, 24, 1);
  b.addHorizontalRing(0, 0.78, 0, 0.56, 0.036, 10, 20, 1);
  // 8 candle lamps + crystal tear drops
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * 0.92;
    const z = Math.sin(a) * 0.92;
    b.addCylinder(x, 0.64, z, 0.045, 0.055, 0.18, 8, 0);
    b.addSphere(x, 0.78, z, 0.065, 8, 6, 2);
    b.addCylinder(x, 0.36, z, 0.03, 0.006, 0.18, 6, 2);
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.56;
    const z = Math.sin(a) * 0.56;
    b.addCylinder(x, 0.89, z, 0.035, 0.045, 0.15, 8, 0);
    b.addSphere(x, 1.0, z, 0.055, 8, 6, 2);
  }
  return b.toGlbBuffer("GrandChandelier");
}

function buildRoyalArchDoor(): Buffer {
  const b = new ModelBuilder();
  // Fluted classical frame pilasters left & right
  b.addBox(-1.35, 1.85, 0, 0.28, 3.7, 0.34, 0);
  b.addBox(1.35, 1.85, 0, 0.28, 3.7, 0.34, 0);
  // Gold plinths & capitals
  b.addBox(-1.35, 0.12, 0, 0.34, 0.24, 0.4, 1);
  b.addBox(1.35, 0.12, 0, 0.34, 0.24, 0.4, 1);
  b.addBox(-1.35, 3.65, 0, 0.34, 0.18, 0.4, 1);
  b.addBox(1.35, 3.65, 0, 0.34, 0.18, 0.4, 1);
  // Cornice crown lintel
  b.addBox(0, 3.88, 0, 3.16, 0.26, 0.42, 0);
  b.addBox(0, 4.04, 0, 3.26, 0.09, 0.48, 1);
  return b.toGlbBuffer("RoyalArchDoorFrame");
}

function buildPedestalDisplay(): Buffer {
  const b = new ModelBuilder();
  // Stepped marble plinth
  b.addBox(0, 0.06, 0, 0.78, 0.12, 0.78, 0);
  b.addBox(0, 0.15, 0, 0.66, 0.06, 0.66, 1);
  // Fluted central ivory shaft
  b.addCylinder(0, 0.68, 0, 0.24, 0.27, 1.0, 14, 0);
  // Gold neck collar & tabletop display cap
  b.addBox(0, 1.21, 0, 0.68, 0.06, 0.68, 1);
  b.addBox(0, 1.28, 0, 0.76, 0.08, 0.76, 0);
  return b.toGlbBuffer("PedestalDisplay");
}

function buildWeddingStageCanopy(): Buffer {
  const b = new ModelBuilder();
  // Two-tier marble & champagne velvet dais
  b.addBox(0, 0.12, 0, 7.6, 0.24, 4.4, 0);
  b.addBox(0, 0.32, -0.2, 6.8, 0.18, 3.6, 3);
  // Approach steps
  b.addBox(0, 0.08, 2.45, 3.2, 0.16, 0.55, 0);
  // 4 Classical canopy pillars
  const pillarPositions: [number, number][] = [
    [-3.1, 1.25],
    [3.1, 1.25],
    [-3.1, -1.75],
    [3.1, -1.75],
  ];
  for (const [px, pz] of pillarPositions) {
    b.addBox(px, 0.55, pz, 0.42, 0.3, 0.42, 1);
    b.addCylinder(px, 2.35, pz, 0.14, 0.17, 3.3, 12, 0);
    b.addBox(px, 4.08, pz, 0.42, 0.2, 0.42, 1);
  }
  // Ornate gold & champagne canopy beam + velvet backdrop wall
  b.addBox(0, 4.24, -0.25, 6.9, 0.22, 3.55, 1);
  b.addBox(0, 2.25, -1.75, 5.6, 3.4, 0.16, 3);
  b.addBox(0, 3.92, -1.66, 5.75, 0.16, 0.22, 1);
  return b.toGlbBuffer("WeddingStageCanopy");
}

function buildFloralUrn(): Buffer {
  const b = new ModelBuilder();
  // Pedestal urn base & bowl
  b.addCylinder(0, 0.07, 0, 0.26, 0.3, 0.14, 12, 0);
  b.addCylinder(0, 0.28, 0, 0.11, 0.16, 0.28, 12, 1);
  b.addCylinder(0, 0.56, 0, 0.34, 0.18, 0.3, 12, 0);
  b.addHorizontalRing(0, 0.71, 0, 0.33, 0.03, 6, 14, 1);
  // Lush sage foliage & blush/ivory rose cluster
  b.addSphere(0, 0.85, 0, 0.3, 10, 8, 5);
  const roseOffsets: [number, number, number, number, number][] = [
    [0, 1.05, 0, 0.16, 0],
    [-0.18, 0.94, 0.12, 0.14, 4],
    [0.19, 0.95, 0.11, 0.14, 4],
    [0.02, 0.92, -0.19, 0.14, 0],
    [-0.14, 0.84, -0.16, 0.12, 4],
    [0.16, 0.86, -0.14, 0.12, 0],
  ];
  for (const [rx, ry, rz, rr, mat] of roseOffsets) {
    b.addSphere(rx, ry, rz, rr, 8, 6, mat);
  }
  return b.toGlbBuffer("FloralUrn");
}

function main() {
  const outDir = path.resolve(process.cwd(), "public/models/royal-wedding-mansion");
  fs.mkdirSync(outDir, { recursive: true });

  const assets: Array<{ filename: string; build: () => Buffer }> = [
    { filename: "grand-chandelier.glb", build: buildGrandChandelier },
    { filename: "royal-arch-door.glb", build: buildRoyalArchDoor },
    { filename: "pedestal-display.glb", build: buildPedestalDisplay },
    { filename: "wedding-stage-canopy.glb", build: buildWeddingStageCanopy },
    { filename: "floral-urn.glb", build: buildFloralUrn },
  ];

  for (const item of assets) {
    const buf = item.build();
    const target = path.join(outDir, item.filename);
    fs.writeFileSync(target, buf);
    console.log(`Generated ${item.filename} (${(buf.length / 1024).toFixed(1)} KB)`);
  }
}

main();
