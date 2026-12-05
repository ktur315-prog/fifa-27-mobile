import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { CustomAssetStatus, KitColors, PlayerMeta } from '../types';
import { buildRiggedLowPolyPlayer, rigStaticGLBPlayer, RiggedPlayerBuild } from '../rigging/AutoRigger';
import { getFootballAnimationClips } from '../animation/FootballAnimations';
import { CLUBS } from '../data/clubs';

const DB_NAME = 'fifa27_assets_db';
const STORE_NAME = 'glb_models';

function openAssetsDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveGlbBuffer(key: 'player' | 'stadium', name: string, buffer: ArrayBuffer): Promise<void> {
  try {
    const db = await openAssetsDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ name, buffer }, key);
    await new Promise<void>((res, rej) => {
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  } catch {
    // IndexedDB unavailable in private contexts; keep in memory
  }
}

async function loadGlbBuffer(key: 'player' | 'stadium'): Promise<{ name: string; buffer: ArrayBuffer } | null> {
  try {
    const db = await openAssetsDB();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).get(key);
    return await new Promise((resolve) => {
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function deleteGlbBuffer(key: 'player' | 'stadium'): Promise<void> {
  try {
    const db = await openAssetsDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(key);
  } catch {
    // ignore
  }
}

class ModelAssetManager {
  private loader = new GLTFLoader();
  private customPlayerScene: THREE.Group | null = null;
  private customStadiumScene: THREE.Group | null = null;

  public status: CustomAssetStatus = {
    playerModelName: null,
    playerVertexCount: 0,
    playerMeshCount: 0,
    playerBoneCount: 18,
    stadiumModelName: null,
    stadiumMeshCount: 0,
    stadiumMaterialCount: 0,
    isRiggedPlayerActive: true,
    isCustomStadiumActive: false,
  };

  private initialized = false;

  public async initFromStorage(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    const [playerSaved, stadiumSaved] = await Promise.all([
      loadGlbBuffer('player'),
      loadGlbBuffer('stadium'),
    ]);

    if (playerSaved) {
      try {
        await this.parsePlayerBuffer(playerSaved.name, playerSaved.buffer, false);
      } catch {
        // Ignore corrupt stored asset
      }
    }

    if (stadiumSaved) {
      try {
        await this.parseStadiumBuffer(stadiumSaved.name, stadiumSaved.buffer, false);
      } catch {
        // Ignore corrupt stored asset
      }
    }
  }

  public async uploadPlayerGlb(file: File): Promise<CustomAssetStatus> {
    const buffer = await file.arrayBuffer();
    return this.parsePlayerBuffer(file.name, buffer, true);
  }

  public async uploadStadiumGlb(file: File): Promise<CustomAssetStatus> {
    const buffer = await file.arrayBuffer();
    return this.parseStadiumBuffer(file.name, buffer, true);
  }

  private async parsePlayerBuffer(
    name: string,
    buffer: ArrayBuffer,
    persist: boolean
  ): Promise<CustomAssetStatus> {
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      this.loader.parse(buffer, '', (res) => resolve(res as { scene: THREE.Group }), reject);
    });

    let verts = 0;
    let meshes = 0;
    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        verts += m.geometry.getAttribute('position')?.count ?? 0;
        meshes += 1;
      }
    });

    this.customPlayerScene = gltf.scene;
    this.status.playerModelName = name;
    this.status.playerVertexCount = verts;
    this.status.playerMeshCount = meshes;
    this.status.playerBoneCount = 18;
    this.status.isRiggedPlayerActive = true;

    if (persist) {
      await saveGlbBuffer('player', name, buffer);
    }

    return { ...this.status };
  }

  private async parseStadiumBuffer(
    name: string,
    buffer: ArrayBuffer,
    persist: boolean
  ): Promise<CustomAssetStatus> {
    const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
      this.loader.parse(buffer, '', (res) => resolve(res as { scene: THREE.Group }), reject);
    });

    let meshes = 0;
    const materials = new Set<THREE.Material>();
    gltf.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        meshes += 1;
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => materials.add(mat));
        } else if (m.material) {
          materials.add(m.material);
        }
      }
    });

    this.customStadiumScene = gltf.scene;
    this.status.stadiumModelName = name;
    this.status.stadiumMeshCount = meshes;
    this.status.stadiumMaterialCount = materials.size;
    this.status.isCustomStadiumActive = true;

    if (persist) {
      await saveGlbBuffer('stadium', name, buffer);
    }

    return { ...this.status };
  }

  public async clearCustomPlayer(): Promise<CustomAssetStatus> {
    this.customPlayerScene = null;
    this.status.playerModelName = null;
    this.status.playerVertexCount = 0;
    this.status.playerMeshCount = 0;
    await deleteGlbBuffer('player');
    return { ...this.status };
  }

  public async clearCustomStadium(): Promise<CustomAssetStatus> {
    this.customStadiumScene = null;
    this.status.stadiumModelName = null;
    this.status.stadiumMeshCount = 0;
    this.status.stadiumMaterialCount = 0;
    this.status.isCustomStadiumActive = false;
    await deleteGlbBuffer('stadium');
    return { ...this.status };
  }

  public createPlayerRig(
    kit: KitColors,
    meta: PlayerMeta,
    isGoalkeeper: boolean
  ): RiggedPlayerBuild {
    if (this.customPlayerScene) {
      return rigStaticGLBPlayer(this.customPlayerScene, kit, meta, isGoalkeeper);
    }
    return buildRiggedLowPolyPlayer(kit, meta, isGoalkeeper);
  }

  public getCustomStadiumClone(): THREE.Group | null {
    return this.customStadiumScene ? this.customStadiumScene.clone(true) : null;
  }

  /**
   * Exports the rigged & animated player character (with all 40+ AnimationClips)
   * as a binary .glb file via Three.js GLTFExporter.
   */
  public async exportRiggedPlayerGlb(): Promise<Blob> {
    const club = CLUBS[0];
    const build = this.createPlayerRig(club.homeKit, club.roster[9], false);
    const clips = Object.values(getFootballAnimationClips());
    const exporter = new GLTFExporter();

    return new Promise((resolve, reject) => {
      exporter.parse(
        build.group,
        (result) => {
          if (result instanceof ArrayBuffer) {
            resolve(new Blob([result], { type: 'model/gltf-binary' }));
          } else {
            resolve(new Blob([JSON.stringify(result)], { type: 'application/json' }));
          }
        },
        (err) => reject(err),
        { binary: true, animations: clips }
      );
    });
  }
}

export const modelAssetManager = new ModelAssetManager();
