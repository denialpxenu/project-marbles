/**
 * Content Catalog
 *
 * Single source of truth for skins, marble colors, and backgrounds.
 *
 * WHY THIS FILE EXISTS
 * --------------------
 * Adding a new skin or color used to require code changes in index.tsx
 * (SKIN_CONFIG hardcoded object). That meant every visual addition forced
 * a full native rebuild and Play Store update.
 *
 * With this catalog + expo-updates OTA pipeline:
 *   1. Add a new entry below.
 *   2. Commit + push to main.
 *   3. GitHub Actions ships it to the "preview" channel.
 *   4. Users get the new skin on their next app launch — no Play Store wait.
 *
 * REMOTE CONFIG (future)
 * ----------------------
 * Once Supabase storage is wired, this catalog can be hydrated at runtime
 * from a remote JSON document, so new skins don't even need an OTA bundle —
 * they're just pulled from the network. For now, ship-time JSON is enough.
 */

export type SkinId = string;
export type MarbleColorId = string;
export type BackgroundId = string;

export interface MarbleColor {
  id: MarbleColorId;
  name: string;
  hex: string;
  /** Free, or unlocked by an IAP SKU (matches react-native-iap product id). */
  unlockedBy?: string;
}

export interface Background {
  id: BackgroundId;
  name: string;
  /** Solid color fallback; `image` overrides if present. */
  color: string;
  /** Optional require('...png') reference. */
  image?: number | null;
  unlockedBy?: string;
}

export interface Skin {
  id: SkinId;
  name: string;
  /** Background to apply for this skin. */
  backgroundId: BackgroundId;
  /** Base marble color when boost is off. */
  marbleColor: MarbleColorId;
  /** Marble color when boost is on. */
  boostColor: MarbleColorId;
  /** Glass tint color used by SmoothBowl. */
  bowlTint: string;
  unlockedBy?: string;
}

// ---------- Marble colors ----------

export const MARBLE_COLORS: MarbleColor[] = [
  { id: 'indigo',   name: 'Indigo',   hex: '#6366F1' },
  { id: 'emerald',  name: 'Emerald',  hex: '#10B981' },
  { id: 'amber',    name: 'Amber',    hex: '#F59E0B' },
  { id: 'rose',     name: 'Rose',     hex: '#EC4899' },
  { id: 'cyan',     name: 'Cyan',     hex: '#22D3EE' },
  // Locked
  { id: 'gold',     name: 'Gold',     hex: '#FFD700', unlockedBy: 'marbles.skinpack.metals' },
  { id: 'platinum', name: 'Platinum', hex: '#E5E4E2', unlockedBy: 'marbles.skinpack.metals' },
  { id: 'cosmic',   name: 'Cosmic',   hex: '#A78BFA', unlockedBy: 'marbles.skinpack.cosmic' },
  { id: 'nebula',   name: 'Nebula',   hex: '#F472B6', unlockedBy: 'marbles.skinpack.cosmic' },
];

// ---------- Backgrounds ----------

export const BACKGROUNDS: Background[] = [
  { id: 'slate',   name: 'Slate',         color: '#0F172A' },
  { id: 'obsidian', name: 'Obsidian',     color: '#020617' },
  // Locked
  { id: 'kitchen', name: 'Kitchen Counter', color: '#1F2937', image: null, unlockedBy: 'marbles.skinpack.realistic' },
  { id: 'cosmos',  name: 'Deep Cosmos',   color: '#1E1B4B', image: null, unlockedBy: 'marbles.skinpack.cosmic' },
];

// ---------- Skins ----------

export const SKINS: Skin[] = [
  {
    id: 'granite',
    name: 'Classic Granite',
    backgroundId: 'slate',
    marbleColor: 'indigo',
    boostColor: 'amber',
    bowlTint: 'rgba(103, 232, 249, 0.4)',
  },
  {
    id: 'obsidian',
    name: 'Deep Obsidian',
    backgroundId: 'obsidian',
    marbleColor: 'emerald',
    boostColor: 'rose',
    bowlTint: 'rgba(167, 139, 250, 0.4)',
  },
  // Locked skins
  {
    id: 'metals',
    name: 'Heavy Metals',
    backgroundId: 'slate',
    marbleColor: 'gold',
    boostColor: 'platinum',
    bowlTint: 'rgba(255, 215, 0, 0.35)',
    unlockedBy: 'marbles.skinpack.metals',
  },
  {
    id: 'cosmic',
    name: 'Cosmic Drift',
    backgroundId: 'cosmos',
    marbleColor: 'cosmic',
    boostColor: 'nebula',
    bowlTint: 'rgba(244, 114, 182, 0.4)',
    unlockedBy: 'marbles.skinpack.cosmic',
  },
];

// ---------- Lookup helpers ----------

export const getSkin = (id: SkinId): Skin =>
  SKINS.find(s => s.id === id) ?? SKINS[0];

export const getMarbleColor = (id: MarbleColorId): MarbleColor =>
  MARBLE_COLORS.find(c => c.id === id) ?? MARBLE_COLORS[0];

export const getBackground = (id: BackgroundId): Background =>
  BACKGROUNDS.find(b => b.id === id) ?? BACKGROUNDS[0];

/** Returns true if the user owns the SKU required to use this asset. */
export const isUnlocked = (
  entitlements: Set<string>,
  asset: { unlockedBy?: string }
): boolean => !asset.unlockedBy || entitlements.has(asset.unlockedBy);

/** Subset of catalog the user currently has access to. */
export const ownedSkins = (entitlements: Set<string>): Skin[] =>
  SKINS.filter(s => isUnlocked(entitlements, s));
