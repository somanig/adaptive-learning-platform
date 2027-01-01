// Flag access for the tutor. tutor.enabled is off unless the injected flag
// reader returns a strict true; a missing reader or a read error means off.

import type { FlagReader } from './ports';

export const TUTOR_FLAG_KEY = 'tutor.enabled';

export async function isTutorEnabled(reader: FlagReader | null | undefined): Promise<boolean> {
  if (!reader) return false;
  try {
    return (await reader.isEnabled(TUTOR_FLAG_KEY)) === true;
  } catch {
    return false;
  }
}
