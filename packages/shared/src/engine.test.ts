import { describe, expect, it } from 'vitest';
import {
  assignRoles,
  evaluateWin,
  generateSetup,
  predictNightDeaths,
  ROLES,
  sortNightActions,
  tallyVotes,
  topVoteTargets,
  validateRoleConfig,
  type RecordedNightAction,
  type RoleId
} from './index';

describe('generateSetup', () => {
  it('produces a valid balanced setup for 3 to 75 players', () => {
    for (let count = 3; count <= 75; count++) {
      const setup = generateSetup(count);
      expect(setup).toHaveLength(count);
      expect(validateRoleConfig(setup, count)).toBeNull();
      expect(setup.filter((r) => ROLES[r].alignment === 'werewolf').length).toBeGreaterThanOrEqual(1);
    }
  });

  it('rejects invalid counts', () => {
    expect(() => generateSetup(2)).toThrow();
    expect(() => generateSetup(76)).toThrow();
  });
});

describe('validateRoleConfig', () => {
  it('requires matching length and both alignments', () => {
    expect(validateRoleConfig(['villager', 'villager'], 2)).toBe('Setup needs at least one werewolf');
    expect(validateRoleConfig(['werewolf', 'werewolf'], 2)).toBe('Setup needs at least one village role');
    expect(validateRoleConfig(['werewolf', 'villager'], 3)).toMatch(/exactly 3 roles/);
    expect(validateRoleConfig(['werewolf', 'villager'], 2)).toBeNull();
  });
});

describe('assignRoles', () => {
  it('assigns every role exactly once', () => {
    const roles: RoleId[] = ['werewolf', 'villager', 'seer', 'witch'];
    const assigned = assignRoles(['a', 'b', 'c', 'd'], roles);
    expect(assigned).toHaveLength(4);
    expect(new Set(assigned.map((a) => a.roleId))).toEqual(new Set(roles));
  });
});

describe('sortNightActions', () => {
  it('orders night actions by resolution priority', () => {
    const actions: RecordedNightAction[] = [
      { actorId: 'seer', action: 'peek', targetId: 'a' },
      { actorId: 'wolf', action: 'kill', targetId: 'b' },
      { actorId: 'guard', action: 'guard', targetId: 'b' }
    ];
    expect(sortNightActions(actions).map((a) => a.action)).toEqual(['kill', 'guard', 'peek']);
  });
});

describe('predictNightDeaths', () => {
  const assignments = new Map<string, RoleId>([
    ['wolf', 'werewolf'],
    ['guard', 'bodyguard'],
    ['witch', 'witch'],
    ['a', 'villager'],
    ['b', 'villager']
  ]);

  it('applies a night kill', () => {
    expect(predictNightDeaths([{ actorId: 'wolf', action: 'kill', targetId: 'a' }], assignments)).toEqual(['a']);
  });

  it('lets a bodyguard die in place of the guarded target', () => {
    const actions: RecordedNightAction[] = [
      { actorId: 'wolf', action: 'kill', targetId: 'a' },
      { actorId: 'guard', action: 'guard', targetId: 'a' }
    ];
    expect(predictNightDeaths(actions, assignments)).toEqual(['guard']);
  });

  it('applies poison even when someone else is guarded', () => {
    const actions: RecordedNightAction[] = [
      { actorId: 'wolf', action: 'kill', targetId: 'b' },
      { actorId: 'guard', action: 'guard', targetId: 'b' },
      { actorId: 'witch', action: 'poison', targetId: 'a' }
    ];
    expect(predictNightDeaths(actions, assignments)).toEqual(['guard', 'a']);
  });
});

describe('tallyVotes', () => {
  const assignments = new Map<string, RoleId>([
    ['mayor', 'mayor'],
    ['a', 'villager'],
    ['b', 'villager']
  ]);
  const alive = new Set(['mayor', 'a', 'b']);

  it('weights the mayor vote twice and detects ties', () => {
    const tally = tallyVotes(
      [
        { voterId: 'mayor', targetId: 'a' },
        { voterId: 'a', targetId: 'b' },
        { voterId: 'b', targetId: null }
      ],
      assignments,
      alive
    );
    expect(tally).toEqual({ a: 2, b: 1 });
    expect(topVoteTargets(tally)).toEqual({ targets: ['a'], votes: 2 });
  });

  it('returns multiple targets on a tie', () => {
    const tally = tallyVotes(
      [
        { voterId: 'mayor', targetId: null },
        { voterId: 'a', targetId: 'b' },
        { voterId: 'b', targetId: 'a' }
      ],
      assignments,
      alive
    );
    expect(topVoteTargets(tally).targets.sort()).toEqual(['a', 'b']);
  });
});

describe('evaluateWin', () => {
  const assignments = new Map<string, RoleId>([
    ['w', 'werewolf'],
    ['v', 'villager'],
    ['v2', 'villager'],
    ['v3', 'villager']
  ]);

  it('returns null when both sides remain', () => {
    expect(evaluateWin(new Set(['w', 'v', 'v2', 'v3']), assignments)).toBeNull();
  });

  it('gives the village victory when all wolves are dead', () => {
    expect(evaluateWin(new Set(['v', 'v2', 'v3']), assignments)).toBe('village');
  });

  it('gives the wolves victory at parity', () => {
    expect(evaluateWin(new Set(['w', 'v3']), assignments)).toBe('werewolf');
  });
});
