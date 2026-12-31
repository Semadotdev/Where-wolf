export type Alignment = 'village' | 'werewolf' | 'neutral';

export type NightActionKind = 'none' | 'kill' | 'guard' | 'peek' | 'poison' | 'curse';

export type PeekReveal = 'alignment' | 'role';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  alignment: Alignment;
  nightAction: NightActionKind;
  nightActionLabel: string;
  reveal?: PeekReveal;
  uses?: number;
  partingShot?: boolean;
  voteWeight?: number;
  tagline: string;
  description: string;
  nightInstructions: string;
  teamGoal: string;
  mechanics: string[];
  moderatorTip: string;
}

export const ROLE_IDS = [
  'villager',
  'werewolf',
  'seer',
  'witch',
  'hunter',
  'bodyguard',
  'apprentice_seer',
  'beholder',
  'lycan',
  'sorceress',
  'mayor'
] as const;

export type RoleId = (typeof ROLE_IDS)[number];

export const ROLES: Record<RoleId, RoleDefinition> = {
  villager: {
    id: 'villager',
    name: 'Villager',
    alignment: 'village',
    nightAction: 'none',
    nightActionLabel: 'No night action',
    tagline: 'An ordinary townsfolk with an extraordinary vote.',
    description: 'You have no special ability. Discuss with the town and vote out the werewolves.',
    nightInstructions: 'Sleep quietly. Wait for dawn.',
    teamGoal: 'Eliminate every werewolf before they take over the village.',
    mechanics: ['No night action', 'One vote during the day'],
    moderatorTip: 'Villagers are the backbone of the town. Keep discussion lively so they can compare clues.'
  },
  werewolf: {
    id: 'werewolf',
    name: 'Werewolf',
    alignment: 'werewolf',
    nightAction: 'kill',
    nightActionLabel: 'Night kill',
    tagline: 'Hide among the villagers and hunt after dark.',
    description: 'You belong to the wolf pack. Each night, the pack chooses one player to eliminate.',
    nightInstructions: 'Confer with your pack in the Wolf Den and choose a victim.',
    teamGoal: 'Reduce the village until the werewolves match or outnumber the remaining villagers.',
    mechanics: [
      'Secret Wolf Den chat with the pack at night',
      'One shared night kill per night',
      'Wolves win at parity with the village'
    ],
    moderatorTip: 'Remind the pack to agree on one target before dawn. Record their chosen victim in the night desk.'
  },
  seer: {
    id: 'seer',
    name: 'Seer',
    alignment: 'village',
    nightAction: 'peek',
    nightActionLabel: 'See alignment',
    reveal: 'alignment',
    tagline: 'Look into a player\'s true nature.',
    description: 'Each night, you may learn the alignment of one player.',
    nightInstructions: 'Name a player whose alignment you wish to see.',
    teamGoal: 'Use your visions to guide the town toward the werewolves.',
    mechanics: [
      'Vision resolves after the other night actions',
      'Reveals Village, Werewolf, or Neutral — not the exact role',
      'Usable every night'
    ],
    moderatorTip: 'Enter the vision result in the night desk; only the Seer receives it as a private result.'
  },
  witch: {
    id: 'witch',
    name: 'Witch',
    alignment: 'village',
    nightAction: 'poison',
    nightActionLabel: 'Poison a player',
    uses: 1,
    tagline: 'One vial, one chance, no defense.',
    description: 'Once per game, at night, you may poison one player. Poison cannot be blocked.',
    nightInstructions: 'You may poison one player, or skip.',
    teamGoal: 'Remove a suspected werewolf with your single irreplaceable vial.',
    mechanics: ['Once per game', 'Ignores the Bodyguard\'s guard', 'Can be skipped and saved for later'],
    moderatorTip: 'The night desk automatically tracks whether the Witch has spent their one use.'
  },
  hunter: {
    id: 'hunter',
    name: 'Hunter',
    alignment: 'village',
    nightAction: 'none',
    nightActionLabel: 'No night action',
    partingShot: true,
    tagline: 'Even in death, you get one final shot.',
    description: 'If you are eliminated, you may take one other player down with you.',
    nightInstructions: 'Sleep quietly. If you die, you get one final shot.',
    teamGoal: 'Make your death costly for the werewolves.',
    mechanics: ['Triggers when killed at night or executed by vote', 'May choose any living player, or skip', 'The moderator resolves the final shot before the next phase'],
    moderatorTip: 'When the Hunter dies, the night desk prompts for a final shot. Ask who they want to take with them.'
  },
  bodyguard: {
    id: 'bodyguard',
    name: 'Bodyguard',
    alignment: 'village',
    nightAction: 'guard',
    nightActionLabel: 'Guard a player',
    tagline: 'Take the blow meant for someone else.',
    description: 'Each night, you may guard one player. If they are attacked, you die in their place.',
    nightInstructions: 'Choose a player to guard tonight.',
    teamGoal: 'Protect the town\'s key voices at the cost of your own life.',
    mechanics: ['Resolves after the Doctor\'s shield', 'If the guarded player is the kill target, the Bodyguard dies instead', 'Does not block poison'],
    moderatorTip: 'Unlike the Doctor, the Bodyguard does not stop the kill — they absorb it and die in the target\'s place.'
  },
  apprentice_seer: {
    id: 'apprentice_seer',
    name: 'Apprentice Seer',
    alignment: 'village',
    nightAction: 'peek',
    nightActionLabel: 'See alignment once',
    reveal: 'alignment',
    uses: 1,
    tagline: 'A single glimpse, best spent wisely.',
    description: 'Once per game, at night, you may learn one player\'s alignment.',
    nightInstructions: 'You may use your vision once, or skip.',
    teamGoal: 'Time one crucial vision to turn the tide of a vote.',
    mechanics: ['Once per game', 'Reveals Village, Werewolf, or Neutral', 'Can be saved until a decisive night'],
    moderatorTip: 'The night desk locks out further visions once the Apprentice Seer has used their single peek.'
  },
  beholder: {
    id: 'beholder',
    name: 'Beholder',
    alignment: 'village',
    nightAction: 'peek',
    nightActionLabel: 'See exact role',
    reveal: 'role',
    tagline: 'Nothing hides from your gaze.',
    description: 'Each night, you may see the exact role of one player.',
    nightInstructions: 'Name a player whose role you wish to see.',
    teamGoal: 'Uncover specific threats like the Sorceress or Lycan.',
    mechanics: ['Usable every night', 'Reveals the exact role name, not just alignment', 'Result is delivered privately'],
    moderatorTip: 'Pick the exact role from the dropdown in the night desk so the Beholder gets an accurate private result.'
  },
  lycan: {
    id: 'lycan',
    name: 'Lycan',
    alignment: 'werewolf',
    nightAction: 'peek',
    nightActionLabel: 'Sense alignment',
    reveal: 'alignment',
    tagline: 'A wolf with a hunter\'s nose.',
    description: 'A restless wolf with a keen nose. Each night, you may sense one player\'s alignment.',
    nightInstructions: 'Choose a player whose alignment you wish to sense.',
    teamGoal: 'Help the werewolves pick victims and avoid false leads.',
    mechanics: ['Werewolf alignment and Wolf Den access', 'Senses one player\'s alignment each night', 'Does not override the pack\'s night kill'],
    moderatorTip: 'The Lycan tracks a private vision each night while still taking part in the Wolf Den.'
  },
  sorceress: {
    id: 'sorceress',
    name: 'Sorceress',
    alignment: 'werewolf',
    nightAction: 'curse',
    nightActionLabel: 'Curse a player',
    tagline: 'A marked soul seals the village\'s fate.',
    description: 'Each night, you may curse one player. If the town executes a cursed player, the werewolves win.',
    nightInstructions: 'Choose a player to place a curse on.',
    teamGoal: 'Manipulate the town into executing a cursed villager.',
    mechanics: ['Werewolf alignment and Wolf Den access', 'Curse persists until that player is executed', 'Executing any cursed player ends the game in a werewolf victory'],
    moderatorTip: 'Track curses in the night desk. If the town executes a cursed player, declare the werewolf victory immediately.'
  },
  mayor: {
    id: 'mayor',
    name: 'Mayor',
    alignment: 'village',
    nightAction: 'none',
    nightActionLabel: 'No night action',
    voteWeight: 2,
    tagline: 'Your voice carries twice the weight.',
    description: 'Your vote during the day counts twice.',
    nightInstructions: 'Sleep quietly. Tomorrow your word carries extra weight.',
    teamGoal: 'Break a deadlocked vote in favor of the village.',
    mechanics: ['No night action', 'Day vote is worth two votes', 'Can still abstain'],
    moderatorTip: 'The vote tally automatically doubles the Mayor\'s ballot when the vote closes.'
  }
};

export const NIGHT_ACTION_ORDER: Record<NightActionKind, number> = {
  kill: 10,
  curse: 20,
  guard: 40,
  poison: 50,
  peek: 60,
  none: 100
};

export const NIGHT_ACTION_LABELS: Record<NightActionKind, string> = {
  none: 'No night action',
  kill: 'Night kill',
  curse: 'Curse',
  guard: 'Guard',
  poison: 'Poison',
  peek: 'Vision'
};

export const ALIGNMENT_LABELS: Record<Alignment, string> = {
  village: 'Village',
  werewolf: 'Werewolf',
  neutral: 'Neutral'
};

export function isRoleId(value: string): value is RoleId {
  return (ROLE_IDS as readonly string[]).includes(value);
}

export function roleAlignment(id: RoleId): Alignment {
  return ROLES[id].alignment;
}
