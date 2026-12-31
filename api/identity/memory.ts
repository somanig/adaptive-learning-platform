import type { GuardianLink, IdentityProfile, IdentityStore } from './ports';

function copyLink(link: GuardianLink): GuardianLink {
  return { ...link, consents: link.consents?.map((consent) => ({ ...consent })) };
}

function linkKey(childId: string, guardianId: string): string {
  return `${childId}\u0000${guardianId}`;
}

export class MemoryIdentityStore implements IdentityStore {
  private readonly profiles = new Map<string, IdentityProfile>();
  private readonly links = new Map<string, GuardianLink>();
  readonly reads: Array<{ kind: 'profile' | 'guardian-link'; id: string; guardianId?: string }> = [];

  constructor(seed: { profiles?: readonly IdentityProfile[]; links?: readonly GuardianLink[] } = {}) {
    for (const profile of seed.profiles ?? []) this.profiles.set(profile.id, { ...profile });
    for (const link of seed.links ?? []) this.links.set(linkKey(link.childId, link.guardianId), copyLink(link));
  }

  async getProfileById(id: string): Promise<IdentityProfile | null> {
    this.reads.push({ kind: 'profile', id });
    const profile = this.profiles.get(id);
    return profile ? { ...profile } : null;
  }

  async getGuardianLinkByChildId(childId: string, guardianId?: string): Promise<GuardianLink | null> {
    this.reads.push({ kind: 'guardian-link', id: childId, ...(guardianId ? { guardianId } : {}) });
    const link = guardianId
      ? this.links.get(linkKey(childId, guardianId))
      : [...this.links.values()].find((candidate) => candidate.childId === childId);
    return link ? copyLink(link) : null;
  }

  putProfile(profile: IdentityProfile): void {
    this.profiles.set(profile.id, { ...profile });
  }

  putGuardianLink(link: GuardianLink): void {
    this.links.set(linkKey(link.childId, link.guardianId), copyLink(link));
  }
}
