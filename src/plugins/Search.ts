import { env } from 'cloudflare:workers';

import { NEXT_GUIDE, PRODUCTION_SITES } from '@seedcord/brand';
import {
    ALL_PACKAGES,
    GUIDE_SECTIONS_PATH,
    GuideMatches,
    guideResult,
    loadOnce,
    parseQuestion,
    readJson,
    ReferenceSearch
} from '@seedcord/docs-search';
import { Plugin } from '@seedcord/http';
import { Envapter } from 'envapt';

import { GuideOutOfAllowance } from '#lib/notices';

import type {
    GuideResult,
    GuideSection,
    GuideService,
    KindFilter,
    ReferenceSearchResult,
    SearchResults
} from '@seedcord/docs-search';

type Transport = 'http' | 'gateway';

export interface AskedSearch {
    question: string;
    section: GuideResult;
}

interface DocsFilter {
    kind: KindFilter | null;
    transport: Transport | null;
    prerelease: boolean | null;
}

const MAX_CHOICES = 25;
const ASKED_SEARCHES = 'asked-searches';
const ASKED_SEARCH_TTL_MS = 24 * 60 * 60 * 1000;

const OTHER_TRANSPORT_PACKAGE: Record<Transport, string> = {
    http: '@seedcord/gateway',
    gateway: '@seedcord/http'
};

const guideWorker = (): Fetcher & GuideService => env.GUIDE as Fetcher & GuideService;

const GUIDE_SITE = Envapter.isProduction ? PRODUCTION_SITES.guide : NEXT_GUIDE;

export class Search extends Plugin {
    private readonly referenceSearch = new ReferenceSearch();

    private readonly prereleaseIndex = loadOnce(() => this.referenceSearch.results(null, ALL_PACKAGES, true));

    private readonly guideIndex = loadOnce(async () => {
        const sections = await readJson<GuideSection[]>(GUIDE_SECTIONS_PATH, (path) =>
            guideWorker().fetch(GUIDE_SITE.at(path))
        );
        return {
            matches: new GuideMatches(sections, GUIDE_SITE),
            byPath: new Map(
                sections.map((section) => [section.path, guideResult(section, { by: 'meaning' }, GUIDE_SITE)])
            )
        };
    });

    declare referenceIndex: SearchResults;

    public override async init(): Promise<void> {
        this.referenceIndex = await this.referenceSearch.results();
    }

    public async rememberSearch(searchId: string, search: AskedSearch): Promise<void> {
        await this.kv.collection<AskedSearch>(ASKED_SEARCHES).set(searchId, search, ASKED_SEARCH_TTL_MS);
    }

    public async askedSearch(searchId: string): Promise<AskedSearch | undefined> {
        return await this.kv.collection<AskedSearch>(ASKED_SEARCHES).get(searchId);
    }

    public async guide(query: string): Promise<GuideResult[]> {
        const { matches } = await this.guideIndex();
        return matches.match(query);
    }

    public async guideSection(path: string): Promise<GuideResult | undefined> {
        const { byPath } = await this.guideIndex();
        return byPath.get(path);
    }

    public async guideHits(query: string): Promise<GuideResult[]> {
        const { matches, byPath } = await this.guideIndex();
        const picked = byPath.get(query);
        if (picked) return [picked];

        const question = parseQuestion(query);
        if (!question) return [];

        const answer = await guideWorker().ask(question);
        if ('retryAfterSeconds' in answer) throw new GuideOutOfAllowance(answer.retryAfterSeconds);
        return matches.withOpenings(answer.hits);
    }

    public async docs(query: string, { kind, transport, prerelease }: DocsFilter): Promise<ReferenceSearchResult[]> {
        const hidden = transport && OTHER_TRANSPORT_PACKAGE[transport];
        const index = await this.docsIndex(prerelease);
        return index
            .rank(query, kind ?? 'all', Infinity)
            .filter((result) => result.packageName !== hidden)
            .slice(0, MAX_CHOICES);
    }

    public async docsHits(query: string, filter: DocsFilter): Promise<ReferenceSearchResult[]> {
        const index = await this.docsIndex(filter.prerelease);
        const picked = index.get(query);
        return picked ? [picked] : await this.docs(query, filter);
    }

    private async docsIndex(prerelease: boolean | null): Promise<SearchResults> {
        return prerelease ? await this.prereleaseIndex() : this.referenceIndex;
    }
}
