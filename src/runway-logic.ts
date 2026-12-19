import type { CatalogItem, CatalogVariant, NativeCatalog } from './catalog';

export const BAG_STORAGE_KEY = 'runway-styling-bag-v3';
export const MAX_BAG_ENTRIES = 50;
export const MAX_ITEM_QTY = 20;

export const FEEL_BALANCED = {
  K: 95,
  C: 2 * Math.sqrt(95),
  lag: 0.04,
};

export interface BagEntry {
  id: number;
  quantity: number;
}

export interface ResolvedBagItem {
  entry: BagEntry;
  item: CatalogItem;
  variant: CatalogVariant;
  size: string;
}

export interface RingPose {
  phi: number;
  zDepth: number;
  persp: number;
  slot: number;
  scale: number;
  x: number;
  bottom: number;
  blur: number;
  opacity: number;
  zIndex: number;
}

export interface ClassicPose {
  x: number;
  bottom: number;
  scale: number;
  opacity: number;
  blur: number;
  zIndex: number;
}

export interface ClassicParams {
  ax: number;
  ay: number;
  sx: number;
  sy: number;
  sr: number;
  ex: number;
  d: number;
}

export const CLASSIC_PHONE: ClassicParams = {
  ax: 0.3,
  ay: 22,
  sx: 0.32,
  sy: 22,
  sr: 0.76,
  ex: 0.55,
  d: 4,
};

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

export function wrapAnglePi(rad: number): number {
  let a = mod(rad, Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  return a;
}

export function shortestDelta(targetIndex: number, currentIndex: number, count: number): number {
  let d = mod(targetIndex - currentIndex, count);
  if (d > count / 2) d -= count;
  return d;
}

export function computeRingBodyCount(lookCount: number): number {
  return lookCount * Math.ceil(8 / lookCount);
}

export function computeModelHeight(
  stageH: number,
  mode: 'ring' | 'classic',
  isPhone: boolean
): number {
  if (mode === 'ring') {
    return Math.max(200, Math.round((stageH - 34 - 18) / 1.08));
  }
  const padBottom = isPhone ? 24 : 36;
  return Math.max(200, Math.round(stageH - padBottom - 18));
}

export function computeRingPose(opts: {
  bodyIndex: number;
  bodyCount: number;
  cur: number;
  W: number;
  H: number;
  isMobile: boolean;
  still: boolean;
  fs: number;
  useBlur: boolean;
}): RingPose {
  const { bodyIndex, bodyCount, cur, W, H, isMobile, still, fs, useBlur } = opts;
  const cx = 0.5 * W;
  const R = (isMobile ? 0.72 : 0.62) * W;
  const P = (isMobile ? 1.9 : 1.65) * W;
  const floor = H - 34;
  const horizon = 0.36 * H;
  const step = (Math.PI * 2) / bodyCount;

  const phi = wrapAnglePi((bodyIndex - cur) * step);
  const zDepth = R * (1 - Math.cos(phi));
  const persp = P / (P + zDepth);
  const slot = Math.abs(phi) / step;
  const scale = persp * (1 + (fs - 1) * clamp(1 - slot, 0, 1));
  const x = cx + R * Math.sin(phi) * persp;
  const feet = horizon + (floor - horizon) * persp;
  const bottom = H - feet;
  const blur = useBlur
    ? slot <= 1
      ? 1.8 * slot
      : Math.min(1.8 + (slot - 1) * 2, 6.5)
    : 0;
  let opacity = clamp((Math.cos(phi) + 0.55) / 0.3, 0, 1);
  if (still && slot < 0.02) opacity = 0;
  const zIndex = Math.round(scale * 1000);

  return { phi, zDepth, persp, slot, scale, x, bottom, blur, opacity, zIndex };
}

export function computeClassicPose(opts: {
  xPlace: number;
  goal: number;
  from: number;
  onTrip: boolean;
  W: number;
  params: ClassicParams;
  still: boolean;
  useBlur: boolean;
}): ClassicPose {
  const { xPlace, goal, from, onTrip, W, params, still, useBlur } = opts;
  let k = xPlace;
  let e = -1;

  if (onTrip) {
    const span = Math.abs(goal - from);
    const u = span > 1e-6 ? Math.abs(xPlace - from) / span : 1;
    if (goal > from) {
      if (u < 0.5) e = 2 * u * 1.4;
      else k = goal + 2 * (1 - u);
    } else {
      if (u < 0.5) k = from + 2 * u;
      else e = 2 * (1 - u) * 1.4;
    }
  } else if (k < 0) {
    e = Math.min(-k, 1.4);
  }

  if (e >= 0) {
    return {
      x: W * (params.ax - params.ex * e),
      bottom: params.ay - 22 * e,
      scale: 1 + 0.14 * e,
      opacity: Math.max(0, 1 - 1.05 * e),
      blur: useBlur ? 4 * Math.min(e, 1) : 0,
      zIndex: 1100,
    };
  }

  const opacityRaw =
    k <= params.d - 1 ? 1 - 0.13 * k : Math.max(0, 0.61 * (params.d - k));
  const opacity = still && Math.abs(k) < 0.02 ? 0 : opacityRaw;

  return {
    x: W * (params.ax + params.sx * k),
    bottom: params.ay + params.sy * k,
    scale: Math.pow(params.sr, k),
    opacity,
    blur: useBlur ? Math.min(0.9 * k, 3.2) : 0,
    zIndex: 1000 - Math.round(10 * k),
  };
}

export function stepSpring(
  cur: number,
  vel: number,
  target: number,
  dt: number,
  K: number,
  C: number,
  substeps = 3
): { cur: number; vel: number } {
  const h = dt / substeps;
  let x = cur;
  let v = vel;
  for (let i = 0; i < substeps; i++) {
    const acc = -K * (x - target) - C * v;
    v += acc * h;
    x += v * h;
  }
  return { cur: x, vel: v };
}

export function validateCatalog(raw: unknown): NativeCatalog {
  if (!raw || typeof raw !== 'object') {
    throw new Error('The product list is unavailable.');
  }
  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.items)) {
    throw new Error('The product list is unavailable.');
  }
  for (const item of obj.items) {
    if (!item || typeof item !== 'object') {
      throw new Error('The product list is unavailable.');
    }
    const it = item as Record<string, unknown>;
    if (
      typeof it.id !== 'string' ||
      typeof it.name !== 'string' ||
      typeof it.price !== 'number' ||
      !Number.isFinite(it.price) ||
      it.price < 0 ||
      !Array.isArray(it.variants)
    ) {
      throw new Error('The product list is unavailable.');
    }
    for (const v of it.variants) {
      if (!v || typeof v !== 'object') {
        throw new Error('The product list is unavailable.');
      }
      const vr = v as Record<string, unknown>;
      if (
        typeof vr.id !== 'number' ||
        !Number.isSafeInteger(vr.id) ||
        typeof vr.a !== 'boolean' ||
        !Array.isArray(vr.o) ||
        !vr.o.every((s) => typeof s === 'string')
      ) {
        throw new Error('The product list is unavailable.');
      }
    }
  }
  return raw as NativeCatalog;
}

export function sanitizeBagEntries(raw: unknown): BagEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: BagEntry[] = [];
  for (const entry of raw) {
    if (out.length >= MAX_BAG_ENTRIES) break;
    if (!entry || typeof entry !== 'object') continue;
    const e = entry as Record<string, unknown>;
    if (
      typeof e.id === 'number' &&
      Number.isSafeInteger(e.id) &&
      typeof e.quantity === 'number' &&
      Number.isSafeInteger(e.quantity) &&
      e.quantity >= 1 &&
      e.quantity <= MAX_ITEM_QTY
    ) {
      out.push({ id: e.id, quantity: e.quantity });
    }
  }
  return out;
}

export function buildVariantIndex(
  catalog: NativeCatalog
): Map<number, { item: CatalogItem; variant: CatalogVariant }> {
  const map = new Map<number, { item: CatalogItem; variant: CatalogVariant }>();
  for (const item of catalog.items) {
    for (const variant of item.variants) {
      map.set(variant.id, { item, variant });
    }
  }
  return map;
}

export function addItemsToBag(
  current: BagEntry[],
  toAdd: Array<{ id: number; quantity: number }>,
  variantIndex: Map<number, { item: CatalogItem; variant: CatalogVariant }>
): BagEntry[] {
  const next = current.map((e) => ({ ...e }));
  for (const req of toAdd) {
    const match = variantIndex.get(req.id);
    if (!match || !match.variant.a) {
      throw new Error('Please choose an available size.');
    }
    const qty = Math.max(1, Math.min(MAX_ITEM_QTY, Math.floor(req.quantity || 1)));
    const existing = next.find((e) => e.id === req.id);
    if (existing) {
      existing.quantity = Math.min(MAX_ITEM_QTY, existing.quantity + qty);
    } else if (next.length < MAX_BAG_ENTRIES) {
      next.push({ id: req.id, quantity: qty });
    }
  }
  return next;
}

export function computeBagCount(entries: BagEntry[]): number {
  return entries.reduce((sum, e) => sum + e.quantity, 0);
}

export function computeBagSubtotal(resolved: ResolvedBagItem[]): number {
  return resolved.reduce((sum, r) => sum + r.item.price * r.entry.quantity, 0);
}

export function formatMoneyUSD(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(amount);
}

export function formatShortlistText(resolved: ResolvedBagItem[]): string {
  const parts: string[] = [
    'RUNWAY — STYLING SHORTLIST',
    'Reference prices; no order or payment has been placed.',
    '',
  ];
  for (const r of resolved) {
    parts.push(`${r.item.name} · Size ${r.size} · Quantity ${r.entry.quantity}\n${r.item.url}`);
  }
  return parts.join('\n\n');
}

export function computeFootOffset(
  alphaData: Uint8ClampedArray,
  width: number,
  height: number,
  threshold = 40
): number {
  let lastRow = -1;
  for (let y = height - 1; y >= 0; y--) {
    let found = false;
    const rowStart = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (alphaData[rowStart + x * 4 + 3] > threshold) {
        found = true;
        break;
      }
    }
    if (found) {
      lastRow = y;
      break;
    }
  }
  if (lastRow < 0) return 0;
  return clamp((height - 1 - lastRow) / height, 0, 0.4);
}
