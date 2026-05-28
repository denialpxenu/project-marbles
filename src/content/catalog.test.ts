import { isUnlocked, ownedSkins, SKINS, MARBLE_COLORS, BACKGROUNDS, getSkin, getMarbleColor, getBackground } from './catalog';

describe('content catalog', () => {
  describe('entitlement gating', () => {
    it('marks free assets as unlocked even with no entitlements', () => {
      const owned = new Set<string>();
      expect(isUnlocked(owned, SKINS[0])).toBe(true); // granite — free
      expect(isUnlocked(owned, MARBLE_COLORS[0])).toBe(true); // indigo — free
    });

    it('locks premium assets without the matching SKU', () => {
      const owned = new Set<string>();
      const metals = SKINS.find(s => s.id === 'metals')!;
      const cosmic = SKINS.find(s => s.id === 'cosmic')!;
      expect(isUnlocked(owned, metals)).toBe(false);
      expect(isUnlocked(owned, cosmic)).toBe(false);
    });

    it('unlocks an asset once its SKU is in entitlements', () => {
      const owned = new Set(['marbles.skinpack.metals']);
      const metals = SKINS.find(s => s.id === 'metals')!;
      const cosmic = SKINS.find(s => s.id === 'cosmic')!;
      expect(isUnlocked(owned, metals)).toBe(true);
      expect(isUnlocked(owned, cosmic)).toBe(false); // different SKU
    });
  });

  describe('ownedSkins', () => {
    it('returns only free skins for a new user', () => {
      const free = ownedSkins(new Set());
      const ids = free.map(s => s.id);
      expect(ids).toContain('granite');
      expect(ids).toContain('obsidian');
      expect(ids).not.toContain('metals');
      expect(ids).not.toContain('cosmic');
    });

    it('includes purchased skins', () => {
      const list = ownedSkins(new Set(['marbles.skinpack.cosmic']));
      expect(list.map(s => s.id)).toContain('cosmic');
    });
  });

  describe('lookup helpers', () => {
    it('fall back to the first entry for unknown IDs', () => {
      expect(getSkin('nope').id).toBe('granite');
      expect(getMarbleColor('nope').id).toBe('indigo');
      expect(getBackground('nope').id).toBe('slate');
    });
  });
});
