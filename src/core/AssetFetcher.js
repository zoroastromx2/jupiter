import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export function resolveAssetUrl(path, baseUrl = import.meta.env?.BASE_URL ?? '/') {
  if (/^(https?:)?\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }

  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const normalizedPath = path
    .replace(/^(\.\/|\/)+/, '')
    .replace(/^public\//, '');
  return `${base}${normalizedPath}`;
}

const COLOR_ASSETS = new Set([
  'jupiterColor',
  'ioColor',
  'europaColor',
  'ganymedeColor',
  'callistoColor'
]);

function createFlatNormalTexture() {
  const texture = new THREE.DataTexture(
    new Uint8Array([128, 128, 255, 255]),
    1,
    1,
    THREE.RGBAFormat
  );
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createNeutralTexture(value = 0) {
  const texture = new THREE.DataTexture(
    new Uint8Array([value, value, value, 255]),
    1,
    1,
    THREE.RGBAFormat
  );
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function createFallbackColor() {
  const texture = new THREE.DataTexture(
    new Uint8Array([178, 146, 112, 255]),
    1,
    1,
    THREE.RGBAFormat
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

const ASSET_SPECS = [
  { key: 'jupiterColor', file: 'textures/jupiter_color.jpg', optional: false },
  { key: 'jupiterNormal', file: 'textures/jupiter_normal.jpg', optional: true },
  { key: 'jupiterClouds', file: 'textures/jupiter_clouds.jpg', optional: true },
  { key: 'ioColor', file: 'textures/io_color.jpg', optional: false },
  { key: 'ioNormal', file: 'textures/io_normal.jpg', optional: true },
  { key: 'europaColor', file: 'textures/europa_color.jpg', optional: false },
  { key: 'europaNormal', file: 'textures/europa_normal.jpg', optional: true },
  { key: 'ganymedeColor', file: 'textures/ganymede_color.jpg', optional: false },
  { key: 'ganymedeNormal', file: 'textures/ganymede_normal.jpg', optional: true },
  { key: 'callistoColor', file: 'textures/callisto_color.jpg', optional: false },
  { key: 'callistoNormal', file: 'textures/callisto_normal.jpg', optional: true }
];

const PROBE_MODEL_FILES = {
  pioneer11: 'models/pioneer_11.glb',
  voyager1: 'models/voyager_1.glb',
  voyager2: 'models/voyager_2.glb'
};

/**
 * Texture pipeline for the Jovian system. Albedo maps are authored in sRGB;
 * normals, cloud masks and any scalar data maps stay linear.
 */
export class AssetFetcher {
  constructor(options = {}) {
    this.textureLoader = options.textureLoader || new THREE.TextureLoader();
    this.gltfLoader = options.gltfLoader || new GLTFLoader();
    this.maxAnisotropy = Math.max(1, options.maxAnisotropy ?? 1);
    this.includeOptional = options.includeOptional ?? true;
    this.onProgress = options.onProgress ?? null;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.baseUrl =
      options.baseUrl ??
      (import.meta.env?.BASE_URL ?? '/');
    this.assets = {
      jupiterColor: null,
      jupiterNormal: null,
      jupiterClouds: null,
      ioColor: null,
      ioNormal: null,
      europaColor: null,
      europaNormal: null,
      ganymedeColor: null,
      ganymedeNormal: null,
      callistoColor: null,
      callistoNormal: null,
      models: {
        pioneer11: null,
        voyager1: null,
        voyager2: null
      }
    };
    this.probeLoads = {};
  }

  assetUrl(relativePath) {
    return resolveAssetUrl(relativePath, this.baseUrl);
  }

  configureTexture(texture, colorSpace) {
    texture.colorSpace = colorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.ClampToEdgeWrapping;
    texture.anisotropy = this.maxAnisotropy;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }

  setMaxAnisotropy(maxAnisotropy) {
    const next = Math.max(1, maxAnisotropy);
    if (next === this.maxAnisotropy) return;

    this.maxAnisotropy = next;
    for (const asset of Object.values(this.assets)) {
      if (!asset?.isTexture) continue;
      asset.anisotropy = next;
      asset.needsUpdate = true;
    }
  }

  loadTexture(spec) {
    const colorSpace = COLOR_ASSETS.has(spec.key)
      ? THREE.SRGBColorSpace
      : THREE.LinearSRGBColorSpace;

    return new Promise((resolve) => {
      let settled = false;
      let timer = null;
      const finish = (texture) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(texture);
      };
      timer = setTimeout(
        () => finish(this.createTextureFallback(spec, colorSpace)),
        this.timeoutMs
      );

      this.textureLoader.load(
        this.assetUrl(spec.file),
        (texture) => {
          this.configureTexture(texture, colorSpace);
          finish(texture);
        },
        undefined,
        () => finish(this.createTextureFallback(spec, colorSpace))
      );
    });
  }

  createTextureFallback(spec, colorSpace) {
    if (spec.optional) return null;

    const fallback = COLOR_ASSETS.has(spec.key)
      ? createFallbackColor()
      : createNeutralTexture(128);
    return this.configureTexture(fallback, colorSpace);
  }

  async loadAll() {
    const specs = this.includeOptional
      ? ASSET_SPECS
      : ASSET_SPECS.filter((spec) => !spec.optional);
    let settled = 0;
    const total = specs.length;

    const promises = specs.map(async (spec) => {
      const texture = await this.loadTexture(spec);
      settled += 1;
      this.onProgress?.(settled / total);
      return [spec.key, texture];
    });

    const results = await Promise.all(promises);

    for (let i = 0; i < results.length; i += 1) {
      const [key, texture] = results[i];
      this.assets[key] = texture;
    }

    const flatNormal = createFlatNormalTexture();
    const neutralClouds = createNeutralTexture(0);

    if (!this.assets.jupiterNormal) this.assets.jupiterNormal = flatNormal;
    if (!this.assets.jupiterClouds) this.assets.jupiterClouds = neutralClouds;
    if (!this.assets.ioNormal) this.assets.ioNormal = flatNormal;
    if (!this.assets.europaNormal) this.assets.europaNormal = flatNormal;
    if (!this.assets.ganymedeNormal) this.assets.ganymedeNormal = flatNormal;
    if (!this.assets.callistoNormal) this.assets.callistoNormal = flatNormal;

    this.onProgress?.(1);
    return this.assets;
  }

  loadGLB(relativePath) {
    return new Promise((resolve) => {
      let settled = false;
      let timer = null;
      const finish = (scene) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(scene);
      };
      timer = setTimeout(() => finish(null), this.timeoutMs);

      this.gltfLoader.load(
        this.assetUrl(relativePath),
        (gltf) => finish(gltf.scene ?? gltf.scenes?.[0] ?? null),
        undefined,
        () => finish(null)
      );
    });
  }

  /**
   * Load one mission model on demand. The in-flight promise is shared and a
   * resolved model is cached for the session; failures stay retryable.
   */
  loadProbeModel(key) {
    const file = PROBE_MODEL_FILES[key];
    if (!file) return Promise.resolve(null);

    const cached = this.assets.models[key];
    if (cached) return Promise.resolve(cached);
    if (this.probeLoads[key]) return this.probeLoads[key];

    const pending = this.loadGLB(file)
      .then((scene) => {
        if (scene) this.assets.models[key] = scene;
        return scene;
      })
      .finally(() => {
        delete this.probeLoads[key];
      });

    this.probeLoads[key] = pending;
    return pending;
  }
}

export { ASSET_SPECS };
