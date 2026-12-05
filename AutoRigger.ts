import * as THREE from 'three';
import { BONE_NAMES, BoneName, createHumanoidSkeleton } from './HumanoidSkeleton';
import { KitColors, PlayerMeta } from '../types';

export interface RiggedPlayerBuild {
  group: THREE.Group;
  skinnedMeshes: THREE.SkinnedMesh[];
  skeleton: THREE.Skeleton;
  rootBone: THREE.Bone;
  vertexCount: number;
  meshCount: number;
}

const BONE_INDEX: Record<BoneName, number> = BONE_NAMES.reduce((acc, name, idx) => {
  acc[name] = idx;
  return acc;
}, {} as Record<BoneName, number>);

/**
 * Computes smooth anatomical skin weights (skinIndex + skinWeight, 4 influences per vertex)
 * for any humanoid mesh normalized to height ~1.82m, standing at y = 0, facing +Z.
 */
export function computeHumanoidSkinAttributes(geometry: THREE.BufferGeometry): void {
  const posAttr = geometry.getAttribute('position') as THREE.BufferAttribute;
  const count = posAttr.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  const addInfluence = (
    list: { idx: number; w: number }[],
    bone: BoneName,
    weight: number
  ) => {
    if (weight > 0.001) {
      list.push({ idx: BONE_INDEX[bone], w: weight });
    }
  };

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const influences: { idx: number; w: number }[] = [];

    // Arm detection: outside torso lateral envelope and in arm elevation band
    const absX = Math.abs(x);
    const isArmRegion = y >= 0.86 && y <= 1.56 && absX > 0.165;

    if (isArmRegion) {
      const isLeft = x > 0;
      const shoulder: BoneName = isLeft ? 'LeftShoulder' : 'RightShoulder';
      const upperArm: BoneName = isLeft ? 'LeftUpperArm' : 'RightUpperArm';
      const foreArm: BoneName = isLeft ? 'LeftForeArm' : 'RightForeArm';

      if (absX < 0.22 && y > 1.36) {
        const t = THREE.MathUtils.clamp((absX - 0.165) / 0.055, 0, 1);
        addInfluence(influences, 'Chest', 1 - t);
        addInfluence(influences, shoulder, t * 0.6);
        addInfluence(influences, upperArm, t * 0.4);
      } else if (y > 1.21) {
        addInfluence(influences, upperArm, 0.88);
        addInfluence(influences, foreArm, 0.12);
      } else if (y > 1.12) {
        const t = (1.21 - y) / 0.09;
        addInfluence(influences, upperArm, 1 - t);
        addInfluence(influences, foreArm, t);
      } else {
        addInfluence(influences, foreArm, 1.0);
      }
    } else if (y < 0.93) {
      // Lower body: legs & feet
      const isLeft = x >= 0;
      const thigh: BoneName = isLeft ? 'LeftThigh' : 'RightThigh';
      const shin: BoneName = isLeft ? 'LeftShin' : 'RightShin';
      const foot: BoneName = isLeft ? 'LeftFoot' : 'RightFoot';

      // Smooth hip blending near y = 0.84..0.93 and near center crotch
      if (y > 0.85 && absX < 0.05) {
        const hipBlend = THREE.MathUtils.clamp((y - 0.85) / 0.08, 0, 1);
        addInfluence(influences, 'Hips', hipBlend);
        addInfluence(influences, thigh, 1 - hipBlend);
      } else if (y > 0.54) {
        addInfluence(influences, thigh, 1.0);
      } else if (y > 0.45) {
        // Knee blend
        const t = (0.54 - y) / 0.09;
        addInfluence(influences, thigh, 1 - t);
        addInfluence(influences, shin, t);
      } else if (y > 0.13) {
        addInfluence(influences, shin, 1.0);
      } else if (y > 0.06) {
        // Ankle blend
        const t = (0.13 - y) / 0.07;
        addInfluence(influences, shin, 1 - t);
        addInfluence(influences, foot, t);
      } else {
        addInfluence(influences, foot, 1.0);
      }
    } else {
      // Torso, Neck, Head
      if (y < 1.04) {
        const t = THREE.MathUtils.clamp((y - 0.93) / 0.11, 0, 1);
        addInfluence(influences, 'Hips', 1 - t);
        addInfluence(influences, 'Spine', t);
      } else if (y < 1.24) {
        const t = THREE.MathUtils.clamp((y - 1.04) / 0.2, 0, 1);
        addInfluence(influences, 'Spine', 1 - t);
        addInfluence(influences, 'Chest', t);
      } else if (y < 1.49) {
        addInfluence(influences, 'Chest', 1.0);
      } else if (y < 1.57) {
        const t = THREE.MathUtils.clamp((y - 1.49) / 0.08, 0, 1);
        addInfluence(influences, 'Chest', (1 - t) * 0.5);
        addInfluence(influences, 'Neck', 0.5);
        addInfluence(influences, 'Head', t * 0.5);
      } else {
        addInfluence(influences, 'Head', 1.0);
      }
    }

    if (influences.length === 0) {
      influences.push({ idx: BONE_INDEX.Hips, w: 1 });
    }

    // Sort top 4 and normalize
    influences.sort((a, b) => b.w - a.w);
    const top4 = influences.slice(0, 4);
    const sum = top4.reduce((s, item) => s + item.w, 0) || 1;

    for (let k = 0; k < 4; k++) {
      if (k < top4.length) {
        skinIndices[i * 4 + k] = top4[k].idx;
        skinWeights[i * 4 + k] = top4[k].w / sum;
      } else {
        skinIndices[i * 4 + k] = 0;
        skinWeights[i * 4 + k] = 0;
      }
    }
  }

  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
}

/**
 * Normalizes and rigs an arbitrary static GLB player scene (like low_poly_soccer_player.glb)
 * into a fully skinned humanoid character with an 18-bone skeleton.
 */
export function rigStaticGLBPlayer(
  sourceScene: THREE.Object3D,
  kit: KitColors,
  meta: PlayerMeta,
  isGoalkeeper: boolean
): RiggedPlayerBuild {
  const clone = sourceScene.clone(true);
  clone.updateMatrixWorld(true);

  const rawBox = new THREE.Box3().setFromObject(clone);
  const size = rawBox.getSize(new THREE.Vector3());
  const center = rawBox.getCenter(new THREE.Vector3());
  const height = Math.max(size.y, 0.001);
  const scaleFactor = 1.82 / height;

  const group = new THREE.Group();
  const rig = createHumanoidSkeleton();
  group.add(rig.rootBone);

  const primaryColor = new THREE.Color(isGoalkeeper ? kit.gkPrimary : kit.primary);
  const secondaryColor = new THREE.Color(isGoalkeeper ? kit.gkSecondary : kit.secondary);

  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  let vertexCount = 0;
  let meshCount = 0;

  clone.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const geo = mesh.geometry.clone();

      // Bake world transform + normalize to 1.82m standing at y=0, centered at x=0, z=0
      const worldMat = mesh.matrixWorld.clone();
      geo.applyMatrix4(worldMat);
      geo.translate(-center.x, -rawBox.min.y, -center.z);
      geo.scale(scaleFactor, scaleFactor, scaleFactor);
      geo.computeVertexNormals();

      computeHumanoidSkinAttributes(geo);
      vertexCount += geo.getAttribute('position').count;
      meshCount += 1;

      const mat = cloneAndTintPlayerMaterial(mesh.material, primaryColor, secondaryColor, meta);
      const skinned = new THREE.SkinnedMesh(geo, mat);
      skinned.castShadow = true;
      skinned.receiveShadow = true;
      skinned.frustumCulled = false;
      skinned.add(rig.rootBone);
      skinned.bind(rig.skeleton);

      group.add(skinned);
      skinnedMeshes.push(skinned);
    }
  });

  // Fallback guard if GLB had nested rootBone conflict: attach rootBone cleanly to group
  if (skinnedMeshes.length > 0 && !group.children.includes(rig.rootBone)) {
    group.add(rig.rootBone);
  }

  return {
    group,
    skinnedMeshes,
    skeleton: rig.skeleton,
    rootBone: rig.rootBone,
    vertexCount,
    meshCount,
  };
}

function cloneAndTintPlayerMaterial(
  srcMat: THREE.Material | THREE.Material[],
  primaryColor: THREE.Color,
  secondaryColor: THREE.Color,
  meta: PlayerMeta
): THREE.Material | THREE.Material[] {
  const processSingle = (m: THREE.Material, idx: number): THREE.Material => {
    const cloned = m.clone();
    if (cloned instanceof THREE.MeshStandardMaterial || cloned instanceof THREE.MeshPhysicalMaterial) {
      const name = (m.name || '').toLowerCase();
      if (name.includes('jersey') || name.includes('shirt') || name.includes('torso') || idx === 0) {
        if (!cloned.map) {
          cloned.color.lerp(primaryColor, 0.72);
        } else {
          // Subtle jersey tint so texture details remain intact while differentiating teams
          cloned.color.copy(primaryColor).lerp(new THREE.Color('#ffffff'), 0.25);
        }
      } else if (name.includes('short') || name.includes('sock')) {
        cloned.color.lerp(secondaryColor, 0.65);
      } else if (name.includes('skin')) {
        cloned.color.set(meta.skinTone);
      }
      cloned.roughness = Math.max(cloned.roughness, 0.55);
      cloned.needsUpdate = true;
    }
    return cloned;
  };

  if (Array.isArray(srcMat)) {
    return srcMat.map((m, idx) => processSingle(m, idx));
  }
  return processSingle(srcMat, 0);
}

/**
 * Generates an articulated, faceted low-poly soccer player geometry template
 * (multi-material: jersey, trim, shorts, socks, cleats, skin, hair, gloves)
 * that gets skinned onto the exact same 18-bone HumanoidSkeleton as an uploaded GLB.
 */
interface PartGeo {
  geo: THREE.BufferGeometry;
  matIndex: number;
}

let cachedTemplateParts: PartGeo[] | null = null;

function buildTemplateParts(): PartGeo[] {
  if (cachedTemplateParts) return cachedTemplateParts;

  const parts: PartGeo[] = [];
  const pushPart = (geo: THREE.BufferGeometry, matIndex: number, tx = 0, ty = 0, tz = 0, rx = 0, ry = 0, rz = 0) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    if (rx !== 0) g.rotateX(rx);
    if (ry !== 0) g.rotateY(ry);
    if (rz !== 0) g.rotateZ(rz);
    g.translate(tx, ty, tz);
    g.computeVertexNormals();
    parts.push({ geo: g, matIndex });
  };

  // Material indices:
  // 0: Jersey primary, 1: Jersey trim/collar, 2: Shorts, 3: Socks,
  // 4: Cleats/Boots, 5: Skin, 6: Hair, 7: GK Gloves / Wristbands

  // Torso (jersey) y: 1.00 .. 1.48
  const torso = new THREE.CylinderGeometry(0.165, 0.135, 0.48, 10, 4);
  torso.scale(1.15, 1, 0.72);
  pushPart(torso, 0, 0, 1.24, 0);

  // Chest stripe / trim
  const chestStripe = new THREE.CylinderGeometry(0.168, 0.155, 0.12, 10, 1);
  chestStripe.scale(1.15, 1, 0.74);
  pushPart(chestStripe, 1, 0, 1.36, 0);

  // Collar
  pushPart(new THREE.CylinderGeometry(0.068, 0.085, 0.04, 8), 1, 0, 1.49, 0);

  // Neck (skin)
  pushPart(new THREE.CylinderGeometry(0.048, 0.056, 0.09, 8), 5, 0, 1.54, 0);

  // Head (faceted low-poly icosahedron)
  const head = new THREE.IcosahedronGeometry(0.115, 1);
  head.scale(0.88, 1.05, 0.94);
  pushPart(head, 5, 0, 1.69, 0.01);

  // Hair cap
  const hair = new THREE.SphereGeometry(0.119, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.56);
  hair.scale(0.9, 1.04, 0.98);
  pushPart(hair, 6, 0, 1.70, -0.01, -0.18, 0, 0);

  // Shorts y: 0.80 .. 1.02
  const pelvis = new THREE.CylinderGeometry(0.142, 0.145, 0.15, 10, 2);
  pelvis.scale(1.12, 1, 0.76);
  pushPart(pelvis, 2, 0, 0.95, 0);

  // Left & Right Short legs + Thighs + Shins + Socks + Boots
  for (const side of [1, -1]) {
    const lx = side * 0.098;
    // Short leg
    pushPart(new THREE.CylinderGeometry(0.078, 0.068, 0.21, 8, 2), 2, lx, 0.80, 0);
    // Bare thigh / knee
    pushPart(new THREE.CylinderGeometry(0.062, 0.055, 0.24, 8, 2), 5, lx, 0.60, 0);
    // Calf / Sock
    pushPart(new THREE.CylinderGeometry(0.054, 0.042, 0.36, 8, 3), 3, lx, 0.31, 0);
    // Sock fold stripe
    pushPart(new THREE.CylinderGeometry(0.056, 0.056, 0.045, 8), 1, lx, 0.47, 0);
    // Football cleat / boot
    const boot = new THREE.BoxGeometry(0.088, 0.075, 0.21);
    pushPart(boot, 4, lx, 0.042, 0.042);

    // Sleeves (jersey)
    pushPart(new THREE.CylinderGeometry(0.062, 0.054, 0.18, 8, 2), 0, side * 0.23, 1.38, 0, 0, 0, side * -0.22);
    // Sleeve cuff
    pushPart(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 8), 1, side * 0.248, 1.30, 0, 0, 0, side * -0.22);
    // Lower arm (skin)
    pushPart(new THREE.CylinderGeometry(0.045, 0.036, 0.28, 8, 2), 5, side * 0.27, 1.15, 0, 0, 0, side * -0.12);
    // Hand / Glove
    pushPart(new THREE.BoxGeometry(0.06, 0.09, 0.075), 7, side * 0.29, 0.97, 0.01);
  }

  cachedTemplateParts = parts;
  return parts;
}

function mergeMultiMaterialParts(parts: PartGeo[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (const p of parts) {
    totalVerts += p.geo.getAttribute('position').count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const merged = new THREE.BufferGeometry();

  let offset = 0;
  for (const p of parts) {
    const pos = p.geo.getAttribute('position') as THREE.BufferAttribute;
    const norm = p.geo.getAttribute('normal') as THREE.BufferAttribute;
    const count = pos.count;

    positions.set(pos.array as Float32Array, offset * 3);
    normals.set(norm.array as Float32Array, offset * 3);
    merged.addGroup(offset, count, p.matIndex);
    offset += count;
  }

  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  computeHumanoidSkinAttributes(merged);
  return merged;
}

let cachedSkinnedGeometry: THREE.BufferGeometry | null = null;

export function buildRiggedLowPolyPlayer(
  kit: KitColors,
  meta: PlayerMeta,
  isGoalkeeper: boolean
): RiggedPlayerBuild {
  if (!cachedSkinnedGeometry) {
    cachedSkinnedGeometry = mergeMultiMaterialParts(buildTemplateParts());
  }

  const geo = cachedSkinnedGeometry;
  const rig = createHumanoidSkeleton();

  const jerseyColor = isGoalkeeper ? kit.gkPrimary : kit.primary;
  const trimColor = isGoalkeeper ? kit.gkSecondary : kit.secondary;

  const materials: THREE.MeshStandardMaterial[] = [
    // 0: Jersey
    new THREE.MeshStandardMaterial({ color: jerseyColor, roughness: 0.72, metalness: 0.04, flatShading: true }),
    // 1: Trim
    new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.65, metalness: 0.08, flatShading: true }),
    // 2: Shorts
    new THREE.MeshStandardMaterial({ color: isGoalkeeper ? kit.gkSecondary : kit.shorts, roughness: 0.78, metalness: 0.02, flatShading: true }),
    // 3: Socks
    new THREE.MeshStandardMaterial({ color: isGoalkeeper ? kit.gkPrimary : kit.socks, roughness: 0.82, metalness: 0.02, flatShading: true }),
    // 4: Cleats
    new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.35, metalness: 0.25, flatShading: true }),
    // 5: Skin
    new THREE.MeshStandardMaterial({ color: meta.skinTone, roughness: 0.68, metalness: 0.02, flatShading: true }),
    // 6: Hair
    new THREE.MeshStandardMaterial({ color: meta.hairColor, roughness: 0.88, metalness: 0.02, flatShading: true }),
    // 7: Hand / GK Gloves
    new THREE.MeshStandardMaterial({
      color: isGoalkeeper ? '#f8fafc' : meta.skinTone,
      roughness: isGoalkeeper ? 0.5 : 0.68,
      metalness: 0.05,
      flatShading: true,
    }),
  ];

  const skinnedMesh = new THREE.SkinnedMesh(geo, materials);
  skinnedMesh.castShadow = true;
  skinnedMesh.receiveShadow = true;
  skinnedMesh.frustumCulled = false;

  const group = new THREE.Group();
  group.add(rig.rootBone);
  group.add(skinnedMesh);
  skinnedMesh.bind(rig.skeleton);

  return {
    group,
    skinnedMeshes: [skinnedMesh],
    skeleton: rig.skeleton,
    rootBone: rig.rootBone,
    vertexCount: geo.getAttribute('position').count,
    meshCount: 1,
  };
}
