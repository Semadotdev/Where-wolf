import type { RoleId } from '@where-wolf/shared';

export function roleArt(id: RoleId): string {
  return `/images/${id}.jpg`;
}
