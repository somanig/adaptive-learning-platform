import { assertCountMatch, assertKnownRoles } from './checks';
import { GUARDIAN_ROLE, LEGACY_ROLE } from './constants';
import type { SqlClient } from './sqlClient';

export type RoleCounts = Record<string, number>;

export interface RoleRenameReport {
  apply: boolean;
  parentBefore: number;
  guardianBefore: number;
  guardianAfter: number;
  parentAfter: number;
  renamed: number;
  countsBefore: RoleCounts;
  countsAfter: RoleCounts;
}

interface RoleCountRow { role: string; total: number }

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

/** Reads role totals. Any unknown role refuses the run before a write. */
export async function readRoleCounts(client: SqlClient): Promise<RoleCounts> {
  const rows = await client.query<RoleCountRow>(
    '/* merge:roleCounts */ SELECT role, COUNT(*) AS total FROM users GROUP BY role ORDER BY role',
  );
  const counts: RoleCounts = {};
  for (const row of rows) counts[String(row.role)] = toNumber(row.total);
  return counts;
}

export async function runRoleRename(
  client: SqlClient,
  options: { apply: boolean },
): Promise<RoleRenameReport> {
  const countsBefore = await readRoleCounts(client);
  assertKnownRoles(countsBefore);
  const parentBefore = countsBefore[LEGACY_ROLE] ?? 0;
  const guardianBefore = countsBefore[GUARDIAN_ROLE] ?? 0;

  if (!options.apply) {
    return {
      apply: false,
      parentBefore,
      guardianBefore,
      guardianAfter: guardianBefore,
      parentAfter: parentBefore,
      renamed: 0,
      countsBefore,
      countsAfter: countsBefore,
    };
  }

  // Idempotent: a rerun with no parent rows does no write.
  if (parentBefore === 0) {
    return {
      apply: true,
      parentBefore,
      guardianBefore,
      guardianAfter: guardianBefore,
      parentAfter: 0,
      renamed: 0,
      countsBefore,
      countsAfter: countsBefore,
    };
  }

  await client.run(
    `/* merge:runRenameParentRole */ UPDATE users SET role = ? WHERE role = ?`,
    [GUARDIAN_ROLE, LEGACY_ROLE],
  );
  const countsAfter = await readRoleCounts(client);
  assertKnownRoles(countsAfter);
  const parentAfter = countsAfter[LEGACY_ROLE] ?? 0;
  const guardianAfter = countsAfter[GUARDIAN_ROLE] ?? 0;
  assertCountMatch('parent roles left', 0, parentAfter);
  assertCountMatch('guardian roles after rename', guardianBefore + parentBefore, guardianAfter);
  return {
    apply: true,
    parentBefore,
    guardianBefore,
    guardianAfter,
    parentAfter,
    renamed: guardianAfter - guardianBefore,
    countsBefore,
    countsAfter,
  };
}
