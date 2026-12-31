import { describe, expect, it } from 'vitest';
import { ALIGNMENT_LABELS, NIGHT_ACTION_LABELS, NIGHT_ACTION_ORDER, ROLES, ROLE_IDS } from './index';

describe('role guide metadata', () => {
  it('provides complete guide fields for every role', () => {
    for (const id of ROLE_IDS) {
      const role = ROLES[id];
      expect(role.id).toBe(id);
      expect(role.nightActionLabel.length).toBeGreaterThan(3);
      expect(role.tagline.length).toBeGreaterThan(5);
      expect(role.description.length).toBeGreaterThan(10);
      expect(role.nightInstructions.length).toBeGreaterThan(5);
      expect(role.teamGoal.length).toBeGreaterThan(10);
      expect(role.moderatorTip.length).toBeGreaterThan(10);
      expect(role.mechanics.length).toBeGreaterThan(0);
      expect(ALIGNMENT_LABELS[role.alignment]).toBeTruthy();
      expect(NIGHT_ACTION_LABELS[role.nightAction]).toBeTruthy();
      expect(NIGHT_ACTION_ORDER[role.nightAction]).toBeGreaterThan(0);
    }
  });

  it('has at least one werewolf and one village role', () => {
    expect(ROLE_IDS.some((id) => ROLES[id].alignment === 'werewolf')).toBe(true);
    expect(ROLE_IDS.some((id) => ROLES[id].alignment === 'village')).toBe(true);
  });
});
