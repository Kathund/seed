import { LinkedRoles } from '@seedcord/plugin-linked-roles';
import { ConnectionService } from 'discord-api-types/v10';

import { records } from '#lib/roles';
import { rolesResultPage } from '#src/pages/RolesResult';

import type { Github } from './Github';

type RolesPlugin = ReturnType<typeof LinkedRoles.with<typeof records, 'connections', true>>;

export const rolesWith = (bot: { readonly github: Github }): RolesPlugin =>
    LinkedRoles.with({
        records,
        scopes: ['connections'],
        keepTokens: true,
        values: async ({ user, asUser }) => {
            const accounts = await asUser.connections();
            const github = accounts.find((account) => account.type === ConnectionService.GitHub && account.verified);
            if (!github) {
                return {
                    refuse: "I couldn't find a GitHub account on your Discord. Add it in Settings → Connections."
                };
            }

            const [member, mergedPrs] = await Promise.all([
                bot.github.isPublicOrgMember(github.name),
                bot.github.mergedPullRequests(github.name),
                bot.github.saveAccount(github.name, user.id)
            ]);
            return { platformName: 'seedcord', metadata: { member, merged_prs: mergedPrs } };
        },
        onResult: rolesResultPage
    });
