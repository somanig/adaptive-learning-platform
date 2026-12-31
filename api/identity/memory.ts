import type { GuardianLink, IdentityProfile, IdentityStore } from './ports';

function copyLink(link: GuardianLink): GuardianLink {
  return { ...link, consents: link.consents?.map((consent) => ({ ...consent })) };
}

export class MemoryIdentityStore implements IdentityStore {
  private readonly profiles = new Map<string, IdentityProfile>();
  private readonly linksByChild = new Map<string, GuardianLink>();
  readonly reads: Array<{ kind: 'profile' | 'guardian-link'; id: string }> = [];

  constructor(seed: { profiles?: readonly IdentityProfile[]; links?: readonly GuardianLink[] } = {}) {
    for (const profile of seed.profiles ?? []) this.profiles.set(profile.id, { ...profile });
    for (const link of seed.links ?? []) this.linksByChild.set(link.childId, copyLink(link));
  }

  async getProfileById(id: string): Promise<IdentityProfile | null> {
    this.reads.push({ kind: 'profile', id });
    const profile = this.profiles.get(id);
    return profile ? { ...profile } : null;
  }

  async getGuardianLinkByChildId(childId: string): Promise<GuardianLink | null> {
    this.reads.push({ kind: 'guardian-link', id: childId });
    const link = this.linksByChild.get(childId);
    return link ? copyLink(link) : null;
  }

  putProfile(profile: IdentityProfile): void {
    this.profiles.set(profile.id, { ...profile });
  }

  putGuardianLink(link: GuardianLink): void {
    this.linksByChild.set(link.childId, copyLink(link));
  }
}
