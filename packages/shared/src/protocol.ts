import { z } from 'zod';
import { ROLE_IDS, type Alignment, type NightActionKind, type RoleId } from './roles';

const roleIdSchema = z.enum(ROLE_IDS as unknown as [RoleId, ...RoleId[]]);
const nicknameSchema = z.string().trim().min(1).max(24);
const codeSchema = z.string().trim().toUpperCase().regex(/^[A-Z0-9]{4,8}$/);
const actionKindSchema = z.enum(['kill', 'guard', 'peek', 'poison', 'curse']);

export const clientMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('createRoom'), nickname: nicknameSchema, roomName: z.string().trim().max(40).optional() }),
  z.object({ type: z.literal('joinRoom'), code: codeSchema, nickname: nicknameSchema }),
  z.object({ type: z.literal('resume'), token: z.string().min(10).max(200) }),
  z.object({
    type: z.literal('configure'),
    playerLimit: z.number().int().min(3).max(75),
    roleIds: z.array(roleIdSchema),
    roomName: z.string().trim().max(40).optional(),
    skillSeconds: z.number().int().min(0).max(3600).optional(),
    accusationSeconds: z.number().int().min(0).max(3600).optional()
  }),
  z.object({ type: z.literal('startGame') }),
  z.object({ type: z.literal('leaveRoom') }),
  z.object({ type: z.literal('setReady'), ready: z.boolean() }),
  z.object({
    type: z.literal('chat'),
    channel: z.enum(['town', 'wolf', 'private']),
    text: z.string().trim().min(1).max(500),
    recipientId: z.string().optional()
  }),
  z.object({ type: z.literal('submitVote'), targetId: z.string().nullable() }),
  z.object({ type: z.literal('moderatorAssign'), playerId: z.string() }),
  z.object({ type: z.literal('moderatorOpenNight') }),
  z.object({
    type: z.literal('moderatorNightAction'),
    actorId: z.string(),
    action: actionKindSchema,
    targetId: z.string().optional(),
    result: z.string().trim().max(120).optional()
  }),
  z.object({ type: z.literal('moderatorClearNightAction'), actorId: z.string() }),
  z.object({ type: z.literal('moderatorResolveNight'), deaths: z.array(z.string()).optional() }),
  z.object({ type: z.literal('moderatorPartingShot'), hunterId: z.string(), targetId: z.string().optional() }),
  z.object({
    type: z.literal('moderatorOpenDiscussion'),
    durationSeconds: z.number().int().min(30).max(3600).nullable().optional()
  }),
  z.object({ type: z.literal('moderatorOpenVote') }),
  z.object({ type: z.literal('moderatorCloseVote'), executedId: z.string().nullable().optional() }),
  z.object({ type: z.literal('moderatorDeclareWinner'), winner: z.enum(['village', 'werewolf']) }),
  z.object({ type: z.literal('moderatorResetGame') })
]);

export type ClientMessage = z.infer<typeof clientMessageSchema>;

export type Phase = 'lobby' | 'night' | 'day_discussion' | 'voting' | 'game_over';
export type ChatChannel = 'town' | 'wolf' | 'private';
export type Winner = 'village' | 'werewolf';

export interface PrivateResult {
  actorId: string;
  targetId: string | null;
  label: string;
  value: string;
}

export interface PublicPlayerView {
  id: string;
  nickname: string;
  alive: boolean;
  connected: boolean;
  isHost: boolean;
  isModerator: boolean;
  ready: boolean;
  role: RoleId | null;
}

export interface NightActionView {
  actorId: string;
  action: NightActionKind;
  targetId: string | null;
  result: string | null;
}

export interface ChatMessageView {
  id: string;
  channel: ChatChannel;
  authorId: string;
  authorName: string;
  text: string;
  timestamp: number;
  recipientId: string | null;
}

export interface RoomView {
  code: string;
  roomName: string;
  phase: Phase;
  round: number;
  hostId: string;
  moderatorId: string;
  isModerator: boolean;
  isHost: boolean;
  playerLimit: number;
  roleConfig: RoleId[];
  players: PublicPlayerView[];
  you: {
    id: string;
    role: RoleId | null;
    team: Alignment | null;
    nightInstructions: string | null;
    privateResults: PrivateResult[];
    canVote: boolean;
    yourVote: string | null;
  };
  nightActions: NightActionView[];
  predictedDeaths: string[];
  ballotsCast: number;
  lastDeaths: string[];
  lastVoteTally: Record<string, number> | null;
  lastExecutedId: string | null;
  pendingPartingShot: string | null;
  skillSeconds: number;
  accusationSeconds: number;
  nightDeadline: number | null;
  discussionDeadline: number | null;
  voteDeadline: number | null;
  winner: Winner | null;
  winReason: string | null;
  chat: ChatMessageView[];
}

export type ServerMessage =
  | { type: 'welcome'; token: string; playerId: string }
  | { type: 'state'; room: RoomView }
  | { type: 'error'; code: string; message: string };
