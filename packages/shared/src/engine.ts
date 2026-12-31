import { ROLES, ROLE_IDS, NIGHT_ACTION_ORDER, type NightActionKind, type RoleId } from './roles';
import type { Winner } from './protocol';

export interface RoleAssignment {
  playerId: string;
  roleId: RoleId;
}

export interface RecordedNightAction {
  actorId: string;
  action: NightActionKind;
  targetId?: string;
  result?: string;
}

export interface VoteBallot {
  voterId: string;
  targetId: string | null;
}

const DEFAULT_PRIORITY: RoleId[] = [
  'seer',
  'hunter',
  'bodyguard',
  'witch',
  'mayor',
  'beholder',
  'apprentice_seer',
  'sorceress',
  'lycan'
];

function wolfCountFor(playerCount: number): number {
  if (playerCount <= 4) return 1;
  if (playerCount <= 7) return 2;
  if (playerCount <= 10) return 3;
  if (playerCount <= 14) return 4;
  return Math.max(4, Math.floor(playerCount / 4));
}

export function generateSetup(playerCount: number): RoleId[] {
  if (playerCount < 3 || playerCount > 75) {
    throw new Error('Player count must be between 3 and 75');
  }
  const wolfCount = Math.min(wolfCountFor(playerCount), Math.floor(playerCount / 2));
  const roles: RoleId[] = [];
  for (let i = 0; i < wolfCount; i++) {
    roles.push('werewolf');
  }
  for (const role of DEFAULT_PRIORITY) {
    if (roles.length >= playerCount) break;
    roles.push(role);
  }
  while (roles.length < playerCount) {
    roles.push('villager');
  }
  return roles;
}

export function validateRoleConfig(roleIds: RoleId[], playerCount: number): string | null {
  if (roleIds.length !== playerCount) {
    return `Setup needs exactly ${playerCount} roles`;
  }
  if (!roleIds.some((id) => ROLES[id].alignment === 'werewolf')) {
    return 'Setup needs at least one werewolf';
  }
  if (!roleIds.some((id) => ROLES[id].alignment === 'village')) {
    return 'Setup needs at least one village role';
  }
  return null;
}

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = result[i]!;
    const b = result[j]!;
    result[i] = b;
    result[j] = a;
  }
  return result;
}

export function assignRoles(playerIds: readonly string[], roleIds: readonly RoleId[]): RoleAssignment[] {
  if (playerIds.length !== roleIds.length) {
    throw new Error('Player count and role count must match');
  }
  const shuffledRoles = shuffle(roleIds);
  return playerIds.map((playerId, index) => ({ playerId, roleId: shuffledRoles[index]! }));
}

export function sortNightActions(actions: readonly RecordedNightAction[]): RecordedNightAction[] {
  return [...actions].sort((a, b) => NIGHT_ACTION_ORDER[a.action] - NIGHT_ACTION_ORDER[b.action]);
}

export function predictNightDeaths(
  actions: readonly RecordedNightAction[],
  assignments: ReadonlyMap<string, RoleId>
): string[] {
  const kill = actions.find((a) => a.action === 'kill' && a.targetId);
  const guard = actions.find((a) => a.action === 'guard' && a.targetId);
  const poison = actions.find((a) => a.action === 'poison' && a.targetId);
  const deaths = new Set<string>();

  if (kill?.targetId) {
    if (guard?.targetId === kill.targetId) {
      deaths.add(guard.actorId);
    } else {
      deaths.add(kill.targetId);
    }
  }
  if (poison?.targetId) {
    deaths.add(poison.targetId);
  }

  return [...deaths].filter((id) => assignments.has(id));
}

export function tallyVotes(
  ballots: readonly VoteBallot[],
  assignments: ReadonlyMap<string, RoleId>,
  aliveIds: ReadonlySet<string>
): Record<string, number> {
  const tally: Record<string, number> = {};
  for (const ballot of ballots) {
    if (!aliveIds.has(ballot.voterId) || !ballot.targetId || !aliveIds.has(ballot.targetId)) continue;
    const weight = ROLES[assignments.get(ballot.voterId) ?? 'villager'].voteWeight ?? 1;
    tally[ballot.targetId] = (tally[ballot.targetId] ?? 0) + weight;
  }
  return tally;
}

export function topVoteTargets(tally: Record<string, number>): { targets: string[]; votes: number } {
  const entries = Object.entries(tally);
  if (entries.length === 0) return { targets: [], votes: 0 };
  const max = Math.max(...entries.map(([, count]) => count));
  return { targets: entries.filter(([, count]) => count === max).map(([id]) => id), votes: max };
}

export function evaluateWin(
  aliveIds: ReadonlySet<string>,
  assignments: ReadonlyMap<string, RoleId>
): Winner | null {
  let wolves = 0;
  let villagers = 0;
  for (const id of aliveIds) {
    const role = assignments.get(id);
    if (!role) continue;
    if (ROLES[role].alignment === 'werewolf') wolves++;
    else if (ROLES[role].alignment === 'village') villagers++;
  }
  if (wolves === 0) return 'village';
  if (wolves >= villagers) return 'werewolf';
  return null;
}

export function validateSetupRoles(roles: readonly string[]): roles is RoleId[] {
  return roles.every((id) => ROLE_IDS.includes(id as RoleId));
}
