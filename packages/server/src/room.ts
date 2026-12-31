import {
  assignRoles,
  evaluateWin,
  generateSetup,
  predictNightDeaths,
  ROLES,
  tallyVotes,
  topVoteTargets,
  validateRoleConfig,
  type RecordedNightAction
} from '@where-wolf/shared';
import type {
  ChatChannel,
  ChatMessageView,
  ClientMessage,
  Phase,
  PrivateResult,
  RoleId,
  RoomView,
  Winner
} from '@where-wolf/shared';

export interface RoomPlayer {
  id: string;
  nickname: string;
  token: string;
  connected: boolean;
  alive: boolean;
  isHost: boolean;
  isModerator: boolean;
  ready: boolean;
  role: RoleId | null;
}

export class RoomError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
  }
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

export class Room {
  readonly code: string;
  roomName = 'Midnight Hunt';
  readonly players = new Map<string, RoomPlayer>();
  phase: Phase = 'lobby';
  round = 0;
  playerLimit = 8;
  roleConfig: RoleId[] = generateSetup(8);
  skillSeconds = 120;
  accusationSeconds = 300;
  nightDeadline: number | null = null;
  voteDeadline: number | null = null;
  lastActivity = Date.now();

  private nightActions: RecordedNightAction[] = [];
  private privateResults: PrivateResult[] = [];
  private ballots = new Map<string, string | null>();
  private cursed = new Set<string>();
  private usedLimitedActions = new Set<string>();
  private chat: ChatMessageView[] = [];
  private messageCounter = 0;
  private lastDeaths: string[] = [];
  private lastVoteTally: Record<string, number> | null = null;
  private lastExecutedId: string | null = null;
  private pendingPartingShot: string | null = null;
  private discussionDeadline: number | null = null;
  private winner: Winner | null = null;
  private winReason: string | null = null;

  constructor(code: string) {
    this.code = code;
  }

  addPlayer(id: string, nickname: string, token: string, isHost: boolean): RoomPlayer {
    this.touch();
    const player: RoomPlayer = {
      id,
      nickname,
      token,
      connected: true,
      alive: true,
      isHost,
      isModerator: isHost,
      ready: false,
      role: null
    };
    this.players.set(id, player);
    return player;
  }

  findByToken(token: string): RoomPlayer | undefined {
    return [...this.players.values()].find((p) => p.token === token);
  }

  get moderator(): RoomPlayer | undefined {
    return [...this.players.values()].find((p) => p.isModerator);
  }

  get host(): RoomPlayer | undefined {
    return [...this.players.values()].find((p) => p.isHost);
  }

  playingPlayers(): RoomPlayer[] {
    return [...this.players.values()].filter((p) => !p.isModerator);
  }

  aliveIds(): Set<string> {
    return new Set([...this.players.values()].filter((p) => p.alive).map((p) => p.id));
  }

  assignments(): Map<string, RoleId> {
    const map = new Map<string, RoleId>();
    for (const p of this.players.values()) {
      if (p.role) map.set(p.id, p.role);
    }
    return map;
  }

  removePlayer(playerId: string): void {
    this.touch();
    const player = this.players.get(playerId);
    if (!player) return;
    this.players.delete(playerId);
    if (player.isHost) {
      const next = [...this.players.values()][0];
      if (next) {
        for (const p of this.players.values()) p.isModerator = false;
        next.isHost = true;
        next.isModerator = true;
      }
    }
    if (this.players.size === 0) return;
    if (this.phase !== 'lobby' && this.phase !== 'game_over') {
      this.checkWin();
    }
  }

  setConnection(playerId: string, connected: boolean): void {
    const player = this.players.get(playerId);
    if (player) {
      player.connected = connected;
      this.touch();
    }
  }

  viewFor(playerId: string): RoomView {
    const viewer = this.players.get(playerId);
    if (!viewer) throw new RoomError('NOT_IN_ROOM', 'You are not in this room');
    const isModerator = viewer.isModerator;
    const gameOver = this.phase === 'game_over';
    const assignments = this.assignments();

    const players = [...this.players.values()].map((p) => {
      const visibleRole =
        isModerator ||
        gameOver ||
        p.id === playerId ||
        (viewer.role && ROLES[viewer.role].alignment === 'werewolf' && p.role && ROLES[p.role].alignment === 'werewolf')
          ? p.role
          : null;
      return {
        id: p.id,
        nickname: p.nickname,
        alive: p.alive,
        connected: p.connected,
        isHost: p.isHost,
        isModerator: p.isModerator,
        ready: p.ready,
        role: visibleRole
      };
    });

    const privateResults = this.privateResults.filter((r) => isModerator || r.actorId === playerId);
    const chat = this.chat.filter((m) => {
      if (m.channel === 'town') return true;
      if (m.channel === 'wolf') return isModerator || ROLES[assignments.get(playerId) ?? 'villager'].alignment === 'werewolf';
      return isModerator || m.authorId === playerId || m.recipientId === playerId;
    });

    return {
      code: this.code,
      roomName: this.roomName,
      phase: this.phase,
      round: this.round,
      hostId: this.host?.id ?? '',
      moderatorId: this.moderator?.id ?? '',
      isModerator,
      isHost: viewer.isHost,
      playerLimit: this.playerLimit,
      roleConfig: this.roleConfig,
      players,
      you: {
        id: playerId,
        role: viewer.role,
        team: viewer.role ? ROLES[viewer.role].alignment : null,
        nightInstructions: viewer.role ? ROLES[viewer.role].nightInstructions : null,
        privateResults,
        canVote: this.phase === 'voting' && viewer.alive && !isModerator,
        yourVote: this.ballots.get(playerId) ?? null
      },
      nightActions: isModerator ? this.nightActions.map((a) => ({ ...a, targetId: a.targetId ?? null, result: a.result ?? null })) : [],
      predictedDeaths: isModerator ? predictNightDeaths(this.nightActions, assignments) : [],
      ballotsCast: this.ballots.size,
      lastDeaths: this.lastDeaths,
      lastVoteTally: this.lastVoteTally,
      lastExecutedId: this.lastExecutedId,
      pendingPartingShot: isModerator ? this.pendingPartingShot : null,
      skillSeconds: this.skillSeconds,
      accusationSeconds: this.accusationSeconds,
      nightDeadline: this.nightDeadline,
      discussionDeadline: this.discussionDeadline,
      voteDeadline: this.voteDeadline,
      winner: this.winner,
      winReason: this.winReason,
      chat
    };
  }

  handle(playerId: string, msg: ClientMessage): void {
    this.touch();
    const player = this.players.get(playerId);
    if (!player) throw new RoomError('NOT_IN_ROOM', 'You are not in this room');

    switch (msg.type) {
      case 'configure': {
        this.requireHost(player);
        this.requirePhase('lobby');
        const playing = this.playingPlayers().length;
        if (msg.playerLimit < playing) {
          throw new RoomError('BAD_CONFIG', `Cannot set limit below ${playing} current players`);
        }
        const error = validateRoleConfig(msg.roleIds, msg.playerLimit);
        if (error) throw new RoomError('BAD_CONFIG', error);
        this.playerLimit = msg.playerLimit;
        this.roleConfig = [...msg.roleIds];
        if (msg.roomName !== undefined) this.roomName = msg.roomName.trim().slice(0, 40) || 'Midnight Hunt';
        if (msg.skillSeconds !== undefined) this.skillSeconds = msg.skillSeconds;
        if (msg.accusationSeconds !== undefined) this.accusationSeconds = msg.accusationSeconds;
        return;
      }
      case 'setReady': {
        this.requirePhase('lobby');
        if (player.isModerator) throw new RoomError('FORBIDDEN', 'The moderator does not ready up');
        player.ready = msg.ready;
        return;
      }
      case 'startGame': {
        this.requireHost(player);
        this.requirePhase('lobby');
        this.startGame();
        return;
      }
      case 'leaveRoom': {
        this.removePlayer(playerId);
        return;
      }
      case 'chat': {
        this.handleChat(player, msg.channel, msg.text, msg.recipientId);
        return;
      }
      case 'submitVote': {
        this.handleVote(player, msg.targetId);
        return;
      }
      case 'moderatorAssign': {
        this.requireHost(player);
        this.requirePhase('lobby');
        const target = this.players.get(msg.playerId);
        if (!target) throw new RoomError('BAD_TARGET', 'Player not found');
        for (const p of this.players.values()) {
          p.isHost = false;
          p.isModerator = false;
        }
        target.isHost = true;
        target.isModerator = true;
        return;
      }
      case 'moderatorOpenNight': {
        this.requireModerator(player);
        if (this.phase !== 'day_discussion' && this.phase !== 'voting') {
          throw new RoomError('BAD_PHASE', 'Night can only be opened after a day phase');
        }
        this.nightActions = [];
        this.privateResults = [];
        this.ballots.clear();
        this.nightDeadline = this.skillSeconds > 0 ? Date.now() + this.skillSeconds * 1000 : null;
        this.discussionDeadline = null;
        this.voteDeadline = null;
        this.pendingPartingShot = null;
        this.lastDeaths = [];
        this.lastVoteTally = null;
        this.lastExecutedId = null;
        this.round += 1;
        this.phase = 'night';
        return;
      }
      case 'moderatorNightAction': {
        this.requireModerator(player);
        this.requirePhase('night');
        this.recordNightAction(msg.actorId, msg.action, msg.targetId, msg.result);
        return;
      }
      case 'moderatorClearNightAction': {
        this.requireModerator(player);
        this.requirePhase('night');
        this.nightActions = this.nightActions.filter((a) => a.actorId !== msg.actorId);
        this.privateResults = this.privateResults.filter((r) => r.actorId !== msg.actorId);
        return;
      }
      case 'moderatorResolveNight': {
        this.requireModerator(player);
        this.requirePhase('night');
        this.resolveNight(msg.deaths);
        return;
      }
      case 'moderatorPartingShot': {
        this.requireModerator(player);
        this.handlePartingShot(msg.hunterId, msg.targetId);
        return;
      }
      case 'moderatorOpenDiscussion': {
        this.requireModerator(player);
        this.requirePhase('day_discussion');
        const duration =
          msg.durationSeconds !== undefined ? msg.durationSeconds : this.accusationSeconds || null;
        this.discussionDeadline = duration != null ? Date.now() + duration * 1000 : null;
        return;
      }
      case 'moderatorOpenVote': {
        this.requireModerator(player);
        if (this.phase !== 'day_discussion' && this.phase !== 'voting') {
          throw new RoomError('BAD_PHASE', 'Voting can only be opened during the day');
        }
        this.ballots.clear();
        this.discussionDeadline = null;
        this.voteDeadline = this.accusationSeconds > 0 ? Date.now() + this.accusationSeconds * 1000 : null;
        this.phase = 'voting';
        return;
      }
      case 'moderatorCloseVote': {
        this.requireModerator(player);
        this.requirePhase('voting');
        this.closeVote(msg.executedId);
        return;
      }
      case 'moderatorDeclareWinner': {
        this.requireModerator(player);
        if (this.phase === 'lobby') throw new RoomError('BAD_PHASE', 'Game has not started');
        this.finish(msg.winner, 'Declared by the moderator');
        return;
      }
      case 'moderatorResetGame': {
        this.requireModerator(player);
        this.requirePhase('game_over');
        this.startGame();
        return;
      }
      case 'createRoom':
      case 'joinRoom':
      case 'resume':
        throw new RoomError('BAD_MESSAGE', 'Message not valid inside a room');
    }
  }

  checkDeadline(): boolean {
    const now = Date.now();
    if (this.phase === 'night' && this.nightDeadline !== null && now >= this.nightDeadline) {
      this.nightDeadline = null;
      this.resolveNight();
      return true;
    }
    if (this.phase === 'day_discussion' && this.pendingPartingShot === null && this.discussionDeadline !== null && now >= this.discussionDeadline) {
      this.ballots.clear();
      this.discussionDeadline = null;
      this.voteDeadline = this.accusationSeconds > 0 ? now + this.accusationSeconds * 1000 : null;
      this.phase = 'voting';
      return true;
    }
    if (this.phase === 'voting' && this.voteDeadline !== null && now >= this.voteDeadline) {
      this.voteDeadline = null;
      this.closeVote();
      return true;
    }
    return false;
  }

  private touch(): void {
    this.lastActivity = Date.now();
  }

  private requireHost(player: RoomPlayer): void {
    if (!player.isHost) throw new RoomError('FORBIDDEN', 'Only the host can do this');
  }

  private requireModerator(player: RoomPlayer): void {
    if (!player.isModerator) throw new RoomError('FORBIDDEN', 'Only the moderator can do this');
  }

  private requirePhase(phase: Phase): void {
    if (this.phase !== phase) throw new RoomError('BAD_PHASE', `Expected phase ${phase}`);
  }

  private startGame(): void {
    const playing = this.playingPlayers();
    if (playing.length < 3) throw new RoomError('TOO_FEW_PLAYERS', 'At least 3 players are needed to start');
    let roles = this.roleConfig;
    if (roles.length !== playing.length || validateRoleConfig(roles, playing.length)) {
      roles = generateSetup(playing.length);
    }
    this.playerLimit = playing.length;
    this.roleConfig = roles;
    const assignments = assignRoles(
      playing.map((p) => p.id),
      roles
    );
    for (const p of this.players.values()) {
      p.role = null;
      p.alive = true;
    }
    for (const a of assignments) {
      const player = this.players.get(a.playerId);
      if (player) player.role = a.roleId;
    }
    this.nightActions = [];
    this.privateResults = [];
    this.ballots.clear();
    this.cursed.clear();
    this.usedLimitedActions.clear();
    this.chat = [];
    this.lastDeaths = [];
    this.lastVoteTally = null;
    this.lastExecutedId = null;
    this.pendingPartingShot = null;
    this.nightDeadline = this.skillSeconds > 0 ? Date.now() + this.skillSeconds * 1000 : null;
    this.discussionDeadline = null;
    this.voteDeadline = null;
    this.winner = null;
    this.winReason = null;
    this.round = 1;
    this.phase = 'night';
  }

  private handleChat(player: RoomPlayer, channel: ChatChannel, text: string, recipientId?: string): void {
    if (channel === 'town') {
      if (!player.isModerator && this.phase !== 'day_discussion' && this.phase !== 'voting' && this.phase !== 'game_over') {
        throw new RoomError('BAD_PHASE', 'Town Square chat is closed at night');
      }
    } else if (channel === 'wolf') {
      if (this.phase !== 'night') throw new RoomError('BAD_PHASE', 'The Wolf Den is only open at night');
      if (!player.isModerator && (!player.role || ROLES[player.role].alignment !== 'werewolf')) {
        throw new RoomError('FORBIDDEN', 'Only werewolves can speak in the Wolf Den');
      }
    } else {
      if (!player.isModerator) throw new RoomError('FORBIDDEN', 'Only the moderator can send private notes');
      if (!recipientId || !this.players.has(recipientId)) {
        throw new RoomError('BAD_TARGET', 'Choose a player for the private note');
      }
    }
    this.chat.push({
      id: `m${++this.messageCounter}`,
      channel,
      authorId: player.id,
      authorName: player.isModerator ? 'Moderator' : player.nickname,
      text,
      timestamp: Date.now(),
      recipientId: channel === 'private' ? (recipientId ?? null) : null
    });
    if (this.chat.length > 150) this.chat = this.chat.slice(-150);
  }

  private handleVote(player: RoomPlayer, targetId: string | null): void {
    if (this.phase !== 'voting') throw new RoomError('BAD_PHASE', 'There is no vote in progress');
    if (player.isModerator || !player.alive || !player.role) {
      throw new RoomError('FORBIDDEN', 'You cannot cast a vote');
    }
    if (targetId !== null) {
      const target = this.players.get(targetId);
      if (!target || !target.alive || target.isModerator || targetId === player.id) {
        throw new RoomError('BAD_TARGET', 'Choose another living player');
      }
    }
    this.ballots.set(player.id, targetId);
  }

  private recordNightAction(
    actorId: string,
    action: RecordedNightAction['action'],
    targetId?: string,
    result?: string
  ): void {
    const actor = this.players.get(actorId);
    if (!actor || !actor.role || actor.isModerator || !actor.alive) {
      throw new RoomError('BAD_TARGET', 'Choose a living player for the night action');
    }
    if (ROLES[actor.role].nightAction !== action) {
      throw new RoomError('BAD_ACTION', `${actor.nickname} cannot perform ${action}`);
    }
    const role = ROLES[actor.role];
    if (role.uses && this.usedLimitedActions.has(actorId)) {
      throw new RoomError('ACTION_SPENT', `${actor.nickname} has already used their ability`);
    }
    if (targetId !== undefined) {
      const target = this.players.get(targetId);
      if (!target || !target.alive || target.isModerator) {
        throw new RoomError('BAD_TARGET', 'Target must be a living player');
      }
    }
    if (action === 'peek' && targetId && !result) {
      throw new RoomError('MISSING_RESULT', 'Enter the vision result for the Seer');
    }
    if (action !== 'peek' && !targetId) {
      throw new RoomError('MISSING_TARGET', 'Choose a target');
    }

    this.nightActions = this.nightActions.filter((a) => a.actorId !== actorId);
    this.privateResults = this.privateResults.filter((r) => r.actorId !== actorId);
    if (targetId) {
      this.nightActions.push({ actorId, action, targetId, result });
      if (action === 'peek' && result) {
        this.privateResults.push({
          actorId,
          targetId,
          label: role.name,
          value: result
        });
      }
      if (role.uses) this.usedLimitedActions.add(actorId);
    }
  }

  private resolveNight(deathsOverride?: string[]): void {
    this.nightDeadline = null;
    const assignments = this.assignments();
    const deaths = deathsOverride ?? predictNightDeaths(this.nightActions, assignments);
    for (const id of deaths) {
      if (!this.players.has(id)) throw new RoomError('BAD_TARGET', 'Unknown player in death list');
    }
    for (const id of deaths) {
      const player = this.players.get(id);
      if (player && player.alive) player.alive = false;
    }
    for (const action of this.nightActions) {
      if (action.action === 'curse' && action.targetId) this.cursed.add(action.targetId);
    }
    this.lastDeaths = deaths;
    const hunter = deaths.find((id) => ROLES[assignments.get(id) ?? 'villager'].partingShot);
    if (hunter) {
      this.pendingPartingShot = hunter;
      this.phase = 'day_discussion';
      return;
    }
    this.phase = 'day_discussion';
    this.discussionDeadline = this.accusationSeconds > 0 ? Date.now() + this.accusationSeconds * 1000 : null;
    this.checkWin();
  }

  private handlePartingShot(hunterId: string, targetId?: string): void {
    if (this.pendingPartingShot !== hunterId) {
      throw new RoomError('BAD_PHASE', 'No parting shot is pending for this player');
    }
    if (this.phase !== 'day_discussion' && this.phase !== 'voting') {
      throw new RoomError('BAD_PHASE', 'Cannot take a parting shot now');
    }
    if (targetId) {
      const target = this.players.get(targetId);
      if (!target || !target.alive || target.isModerator) {
        throw new RoomError('BAD_TARGET', 'Choose a living player');
      }
      target.alive = false;
      this.lastDeaths = [...this.lastDeaths, targetId];
    }
    this.pendingPartingShot = null;
    if (this.phase === 'day_discussion' && this.discussionDeadline === null && this.accusationSeconds > 0) {
      this.discussionDeadline = Date.now() + this.accusationSeconds * 1000;
    }
    this.checkWin();
  }

  private closeVote(executedOverride?: string | null): void {
    this.voteDeadline = null;
    const assignments = this.assignments();
    const alive = this.aliveIds();
    const ballots: Array<{ voterId: string; targetId: string | null }> = [];
    for (const [voterId, targetId] of this.ballots) {
      ballots.push({ voterId, targetId });
    }
    const tally = tallyVotes(ballots, assignments, alive);
    this.lastVoteTally = tally;

    let executedId: string | null = null;
    if (executedOverride !== undefined) {
      if (executedOverride !== null) {
        const target = this.players.get(executedOverride);
        if (!target || !target.alive) throw new RoomError('BAD_TARGET', 'Choose a living player to execute');
        executedId = executedOverride;
      }
    } else {
      const top = topVoteTargets(tally);
      if (top.targets.length === 1 && top.votes > 0) executedId = top.targets[0] ?? null;
    }
    this.lastExecutedId = executedId;
    this.phase = 'day_discussion';
    if (!executedId) return;

    const executed = this.players.get(executedId);
    if (!executed) return;
    executed.alive = false;

    if (this.cursed.has(executedId)) {
      this.finish('werewolf', `${executed.nickname} was cursed by the Sorceress.`);
      return;
    }
    if (ROLES[executed.role ?? 'villager'].partingShot) {
      this.pendingPartingShot = executedId;
      return;
    }
    this.checkWin();
  }

  private checkWin(): void {
    const winner = evaluateWin(this.aliveIds(), this.assignments());
    if (winner) {
      const reason =
        winner === 'village'
          ? 'All werewolves have been eliminated.'
          : 'The werewolves outnumber or match the remaining village.';
      this.finish(winner, reason);
    }
  }

  private finish(winner: Winner, reason: string): void {
    this.winner = winner;
    this.winReason = reason;
    this.nightDeadline = null;
    this.discussionDeadline = null;
    this.voteDeadline = null;
    this.pendingPartingShot = null;
    this.phase = 'game_over';
  }
}
