const PROFILE_KEY = 'where-wolf-profile';

export interface LocalProfile {
  nickname: string;
  avatarHue: number;
}

export function loadProfile(): LocalProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return { nickname: '', avatarHue: 32 };
    const data = JSON.parse(raw) as Partial<LocalProfile>;
    return {
      nickname: typeof data.nickname === 'string' ? data.nickname : '',
      avatarHue: typeof data.avatarHue === 'number' ? data.avatarHue : 32
    };
  } catch {
    return { nickname: '', avatarHue: 32 };
  }
}

export function saveProfile(profile: LocalProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    return;
  }
}

export function avatarInitial(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

export function avatarStyle(hue: number): { background: string } {
  return { background: `linear-gradient(135deg, hsl(${hue} 68% 55%), hsl(${(hue + 28) % 360} 55% 38%))` };
}

export function hueForName(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) % 360;
  return hash;
}
