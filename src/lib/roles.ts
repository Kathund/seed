import { isSeedcordError, SeedcordErrorCode } from '@seedcord/http';
import { RecordType } from '@seedcord/plugin-linked-roles';

import type { LinkedRoleRecords, RoleConnection } from '@seedcord/plugin-linked-roles';
import type { Snowflake } from 'discord-api-types/v10';

export const records = {
    member: {
        type: RecordType.BooleanEqual,
        name: 'member',
        description: 'Shows up as a public member of the seedcord org on GitHub'
    },
    merged_prs: {
        type: RecordType.IntegerGreaterThanOrEqual,
        name: 'merged PRs to seedcord', // cuz integer record looks like "<value> <name>"
        description: 'Merged PRs needed'
    }
} as const satisfies LinkedRoleRecords;

type Metadata = RoleConnection<typeof records>['metadata'];

interface Role {
    id: Snowflake;
    about: string;
    missing: string;
    has(metadata: Metadata): boolean;
}

export const ROLES = {
    member: {
        id: '1558722805435207700',
        about: records.member.description,
        missing: "Not showing as member. Make it public on GitHub if you're a member.",
        has: (metadata) => metadata.member
    },
    contributor: {
        id: '1555909245894004796',
        about: 'Has a merged PR in the seedcord monorepo',
        missing: "You don't have a merged PR in the seedcord monorepo yet.",
        has: (metadata) => metadata.merged_prs > 0
    }
} satisfies Record<string, Role>;

export interface RoleLine {
    name: string;
    has: boolean;
    missing: string;
}

export function roleLines({ metadata }: RoleConnection<typeof records>): RoleLine[] {
    return Object.entries(ROLES).map(([name, role]) => ({ name, has: role.has(metadata), missing: role.missing }));
}

// push() throws this for someone who never connected or removed seed in their Authorized Apps
export const needsConnect = (error: unknown): boolean =>
    isSeedcordError(error, 'SeedcordError', SeedcordErrorCode.PluginOAuthLoginNeeded);
