import { ButtonBuilder } from '@discordjs/builders';
import { BuilderComponent, CustomId, Emojis } from '@seedcord/http';
import { ButtonStyle } from 'discord-api-types/v10';

import { ROLES } from '#lib/roles';

export const RolesRefreshId = new CustomId('roles-refresh');

export const WHERE_TO_CLAIM = 'Get them from <id:linked-roles>.';

export class RolesCard extends BuilderComponent<'container'> {
    constructor() {
        super('container');

        this.instance.addTextDisplayComponents((text) => text.setContent(RolesCard.about()));
    }

    // <id:linked-roles:id> opens discord's window for that role.
    // people connect and get the role right there
    private static about(): string {
        const lines = Object.values(ROLES).map(
            ({ id, about }) =>
                `- <@&${id}>${Emojis.Dot}${about}\n${Emojis.Blank}${Emojis.TreeEnd}<id:linked-roles:${id}>`
        );
        return ['## Roles', 'Link GitHub in **Settings → Connections** first.', ...lines].join('\n');
    }
}

export class RolesRefreshCard extends BuilderComponent<'section'> {
    constructor() {
        super('section');

        this.instance
            .addTextDisplayComponents((text) => text.setContent('*Just got your first PR merged?*'))
            .setButtonAccessory(
                new ButtonBuilder()
                    .setCustomId(RolesRefreshId.encode({}))
                    .setLabel('Refresh')
                    .setStyle(ButtonStyle.Secondary)
            );
    }
}
