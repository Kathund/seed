import { Plugin } from '@seedcord/http';
import { Envapter } from 'envapt';

import { needsConnect } from '#lib/roles';

const ORG = 'seedcord';
const REPO = `${ORG}/seedcord`;

const WEBHOOK = new URLPattern({ pathname: '/github' });
const SIGNATURE_PREFIX = 'sha256=';

const NO_CONTENT = 204;
const UNAUTHORIZED = 401;
const PUBLIC_MEMBER = 204;
const NOT_PUBLIC_MEMBER = 404;

interface PullRequestEvent {
    action: string;
    repository: { full_name: string };
    pull_request: { merged: boolean; user: { login: string } };
}

const isMergedPr = (event: PullRequestEvent): boolean =>
    event.action === 'closed' && event.pull_request.merged && event.repository.full_name === REPO;

const accountKey = (login: string): string => login.toLowerCase();

export class Github extends Plugin {
    // saving GitHub login to Discord user ID mapping for later use
    private readonly accounts = this.kv.collection<string>('accounts');

    public init(): void {}

    public async isPublicOrgMember(login: string): Promise<boolean> {
        const response = await Github.api(`/orgs/${ORG}/public_members/${encodeURIComponent(login)}`);
        if (response.status === PUBLIC_MEMBER) return true;
        if (response.status === NOT_PUBLIC_MEMBER) return false;
        return await Github.failed(response);
    }

    public async mergedPullRequests(login: string): Promise<number> {
        const query = `repo:${REPO} is:pr is:merged author:${login}`;
        const response = await Github.api(`/search/issues?per_page=1&q=${encodeURIComponent(query)}`);
        if (!response.ok) return await Github.failed(response);
        const { total_count: merged } = await response.json<{ total_count: number }>();
        return merged;
    }

    public async saveAccount(login: string, userId: string): Promise<void> {
        await this.accounts.set(accountKey(login), userId);
    }

    public override async fetch(request: Request): Promise<Response | undefined> {
        if (request.method !== 'POST' || !WEBHOOK.test(request.url)) return undefined;

        const body = await request.text();
        if (!(await Github.signed(request, body))) return new Response(null, { status: UNAUTHORIZED });

        // github also sends a ping when the hook gets added
        if (request.headers.get('x-github-event') === 'pull_request') {
            await this.mergedPr(JSON.parse(body) as PullRequestEvent);
        }
        return new Response(null, { status: NO_CONTENT });
    }

    private async mergedPr(event: PullRequestEvent): Promise<void> {
        if (!isMergedPr(event)) return;

        const userId = await this.accounts.get(accountKey(event.pull_request.user.login));
        if (!userId) return;

        try {
            await this.core.roles.push(userId);
        } catch (error) {
            // they'll get the new count next time they connect
            if (!needsConnect(error)) throw error;
        }
    }

    private static async api(path: string): Promise<Response> {
        return await fetch(`https://api.github.com${path}`, {
            headers: {
                accept: 'application/vnd.github+json',
                authorization: `Bearer ${Envapter.getRequired('GITHUB_TOKEN', 'string')}`,
                'user-agent': 'seed' // github needs a user agent apparently
            }
        });
    }

    private static async failed(response: Response): Promise<never> {
        throw new Error(`GitHub answered ${response.status}: ${await response.text()}`);
    }

    // github signs the exact body bytes with the webhook's secret
    private static async signed(request: Request, body: string): Promise<boolean> {
        const signature = request.headers.get('x-hub-signature-256');
        if (!signature?.startsWith(SIGNATURE_PREFIX)) return false;

        const encoder = new TextEncoder();
        const key = await crypto.subtle.importKey(
            'raw',
            encoder.encode(Envapter.getRequired('GITHUB_WEBHOOK_SECRET', 'string')),
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['verify']
        );
        const expected = Buffer.from(signature.slice(SIGNATURE_PREFIX.length), 'hex');
        return await crypto.subtle.verify('HMAC', key, expected, encoder.encode(body));
    }
}
