import { cn, MAIN_CONTENT_ID, PosterButton, tw } from '@seedcord/ui';
import { accentColor, PREVIEW_EMOJI } from '@seedcord/ui/LinkPreview';
import { ApplicationIntegrationType } from 'discord-api-types/v10';
import { ActionRow, Container, LinkButton, Section, TextDisplay, Thumbnail } from 'discord-component-embed';
import { ComponentEmbed } from 'discord-component-embed/react';

import { BOT_COLOR } from '#lib/colors';

import { Page } from './Page';

import type { ReactNode } from 'react';

const ABOUT =
    'Search the seedcord guide and docs right from Discord. Ask in your own words or look up a symbol by name.';

const INSTALLS = [
    { label: 'Add to server', type: ApplicationIntegrationType.GuildInstall, variant: 'solid' },
    { label: 'Add to my apps', type: ApplicationIntegrationType.UserInstall, variant: 'outline' }
] as const;

const installUrl = (applicationId: string, type: ApplicationIntegrationType): string =>
    `https://discord.com/oauth2/authorize?client_id=${applicationId}&integration_type=${type}`;

const HEADING = tw`font-display text-[clamp(2.9rem,7vw,5.75rem)] leading-[0.94] font-semibold tracking-tight text-balance text-(--seed-dark)`;
const BLURB = tw`mt-7 max-w-xl text-lg/snug font-medium text-pretty text-(--seed-dark)/85 md:text-xl`;

interface LandingProps {
    applicationId: string;
    origin: string;
}

function SeedPreview({ applicationId, origin }: LandingProps): ReactNode {
    return (
        <ComponentEmbed>
            <Container accentColor={accentColor(BOT_COLOR)}>
                <Section accessory={<Thumbnail url={`${origin}/icon.png`} description="seed" />}>
                    <TextDisplay>
                        ## seed{PREVIEW_EMOJI.dot}the seedcord bot{'\n'}
                        {ABOUT}
                    </TextDisplay>
                </Section>
                <ActionRow>
                    {INSTALLS.map(({ label, type }) => (
                        <LinkButton key={type} url={installUrl(applicationId, type)} label={label} />
                    ))}
                </ActionRow>
            </Container>
        </ComponentEmbed>
    );
}

export function Landing({ applicationId, origin }: LandingProps): ReactNode {
    return (
        <Page title="seed, the seedcord bot" description={ABOUT}>
            <SeedPreview applicationId={applicationId} origin={origin} />
            <main
                id={MAIN_CONTENT_ID}
                className={cn('flex flex-1 flex-col items-center justify-center px-5 py-12 text-center')}
            >
                <h1 className={HEADING}>
                    The guide and docs, <span className={cn('text-(--flesh-deep)')}>in Discord</span>.
                </h1>
                <p className={BLURB}>{ABOUT}</p>
                <div className={cn('mt-8 flex flex-wrap justify-center gap-3')}>
                    {INSTALLS.map(({ label, type, variant }) => (
                        <PosterButton key={type} variant={variant}>
                            <a href={installUrl(applicationId, type)}>{label}</a>
                        </PosterButton>
                    ))}
                </div>
            </main>
        </Page>
    );
}
