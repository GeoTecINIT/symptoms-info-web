/**
 * Copies GEOTEC's blog posts and publications from WordPress into the Realtime
 * Database once a day. The website reads that copy, so it stays up when
 * WordPress is down.
 *
 * Each run replaces the whole list in one write, and only once the answer has
 * passed its checks. A run that fails throws, which leaves the previous copy
 * in place and shows up as an error in the logs.
 */
import {initializeApp} from "firebase-admin/app";
import {getDatabase} from "firebase-admin/database";
import * as functions from "firebase-functions/v1";
import parseBibtex = require("bib2json");

const POSTS_URL = "https://geotec.uji.es/wp-json/wp/v2/posts" +
    "?tags=203&per_page=100&_embed=wp:term,wp:featuredmedia";
const PUBLICATIONS_URL = "https://geotec.uji.es/?feed=tp_pub_bibtex&tag=445";

// WordPress usually answers in about a second, but has taken over a minute
const FETCH_LIMIT_MS = 120_000;
const scheduled = functions.runWith({timeoutSeconds: 300}).pubsub;

const rtdb = getDatabase(initializeApp());

interface Rendered {
    rendered: string;
}

interface WordPressPost {
    id: number;
    date: string;
    link: string;
    title: Rendered;
    content: Rendered;
    excerpt: Rendered;
    // an item WordPress will not show us arrives as an error object instead
    _embedded?: {
        "wp:term"?: ({ name: string }[] | object)[];
        "wp:featuredmedia"?: { source_url?: string; title?: Rendered }[];
    };
}

/** Fetches `url`, refusing anything but a 200 that is not a web page. */
async function fetchData(url: string) {
    const response = await fetch(url, {signal: AbortSignal.timeout(FETCH_LIMIT_MS)});
    const type = response.headers.get("content-type") ?? "";
    // when UJI switches the site off, it redirects here to a 200 HTML notice
    if (response.status !== 200 || type.includes("text/html")) {
        throw new Error(`${url} answered ${response.status} ${type} at ${response.url}`);
    }
    return response;
}

/** The fields the blog page reads, in WordPress's own shape. */
function toStoredPost(post: WordPressPost) {
    const terms = post._embedded?.["wp:term"] ?? [];
    const media = post._embedded?.["wp:featuredmedia"]?.[0];
    return {
        id: post.id,
        date: post.date,
        link: post.link,
        title: {rendered: post.title.rendered},
        content: {rendered: post.content.rendered},
        excerpt: {rendered: post.excerpt.rendered},
        _embedded: {
            "wp:term": terms.map((list) => Array.isArray(list) ? list.map(({name}) => ({name})) : []),
            // no source_url: the post has no image, or it is private or deleted
            "wp:featuredmedia": media?.source_url ?
                [{source_url: media.source_url, title: {rendered: media.title?.rendered ?? ""}}] :
                [],
        },
    };
}

/** Every post, from every page of the REST API, or an error. */
async function fetchPosts() {
    const posts = new Map<number, ReturnType<typeof toStoredPost>>();
    let total = 0;
    let pages = 1;
    for (let page = 1; page <= pages; page++) {
        const response = await fetchData(`${POSTS_URL}&page=${page}`);
        total = Number(response.headers.get("x-wp-total"));
        pages = Number(response.headers.get("x-wp-totalpages"));
        for (const post of await response.json() as WordPressPost[]) {
            posts.set(post.id, toStoredPost(post));
        }
    }
    if (!posts.size || posts.size !== total) {
        throw new Error(`received ${posts.size} posts, but WordPress has ${total}`);
    }
    return [...posts.values()];
}

/** Every publication in the BibTeX feed, or an error. */
async function fetchPublications() {
    const bibtex = await (await fetchData(PUBLICATIONS_URL)).text();
    const {entries, errors} = parseBibtex(bibtex);
    const expected = bibtex.match(/^@\w+\s*\{/gm)?.length ?? 0;
    // the parser skips entry types it does not know and reports each one;
    // anything else missing means the feed was cut short
    if (!entries.length || entries.length + errors.length < expected) {
        throw new Error(`parsed ${entries.length} publications out of ${expected}`);
    }
    if (errors.length) functions.logger.warn("BibTeX parser errors", errors);
    return entries;
}

export const scheduledSavePublications = scheduled.schedule("every 24 hours").onRun(async () => {
    const entries = await fetchPublications();
    await rtdb.ref("publications").set({entries});
    functions.logger.info(`saved ${entries.length} publications`);
});

export const scheduledSaveBlogPosts = scheduled.schedule("every 24 hours").onRun(async () => {
    const posts = await fetchPosts();
    await rtdb.ref("geotecblog").set(posts);
    functions.logger.info(`saved ${posts.length} blog posts`);
});
