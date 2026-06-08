import { db } from './db';
import { Product, UserRecommendation, TagWeight } from '../shared/types';

const RECOMMENDATIONS_FILE = 'recommendations';
const DECAY_DAYS = 3;
const MAX_VIEW_HISTORY = 50;
const MAX_RECOMMENDATION_RATIO = 0.35;

function getDecayMultiplier(lastInteraction: number): number {
    const now = Date.now();
    const daysSince = (now - lastInteraction) / (1000 * 60 * 60 * 24);
    return Math.max(0, 1 - daysSince / DECAY_DAYS);
}

function getEffectiveWeight(tagWeight: TagWeight): number {
    return tagWeight.weight * getDecayMultiplier(tagWeight.lastInteraction);
}

async function getUserRecs(email: string): Promise<UserRecommendation> {
    const raw = await db.read(RECOMMENDATIONS_FILE);
    const allRecs: Record<string, UserRecommendation> = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    if (allRecs[email]) {
        return allRecs[email];
    }
    return { tags: {}, likedProducts: [], viewHistory: [], lastVisit: 0 };
}

async function saveUserRecs(email: string, recs: UserRecommendation): Promise<void> {
    const raw = await db.read(RECOMMENDATIONS_FILE);
    const allRecs: Record<string, UserRecommendation> = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    allRecs[email] = recs;
    await db.write(RECOMMENDATIONS_FILE, allRecs);
}

function cleanupDeadTags(tags: Record<string, TagWeight>): Record<string, TagWeight> {
    const cleaned: Record<string, TagWeight> = {};
    for (const [tag, tw] of Object.entries(tags)) {
        const effective = getEffectiveWeight(tw);
        if (effective > 0.01) {
            cleaned[tag] = tw;
        }
    }
    return cleaned;
}

export async function recordLike(email: string, product: Product): Promise<void> {
    const recs = await getUserRecs(email);
    const now = Date.now();

    for (const tag of product.tags) {
        if (recs.tags[tag]) {
            recs.tags[tag].weight += 1;
            recs.tags[tag].lastInteraction = now;
        } else {
            recs.tags[tag] = { weight: 1, lastInteraction: now };
        }
    }

    if (!recs.likedProducts.includes(product.id)) {
        recs.likedProducts.push(product.id);
    }
    recs.lastVisit = now;

    recs.tags = cleanupDeadTags(recs.tags);
    await saveUserRecs(email, recs);
}

export async function recordUnlike(email: string, product: Product): Promise<void> {
    const recs = await getUserRecs(email);
    const now = Date.now();

    for (const tag of product.tags) {
        if (recs.tags[tag]) {
            recs.tags[tag].weight = Math.max(0, recs.tags[tag].weight - 1);
            recs.tags[tag].lastInteraction = now;
        }
    }

    recs.likedProducts = recs.likedProducts.filter(id => id !== product.id);
    recs.lastVisit = now;

    recs.tags = cleanupDeadTags(recs.tags);
    await saveUserRecs(email, recs);
}

export async function recordView(email: string, product: Product): Promise<void> {
    const recs = await getUserRecs(email);
    const now = Date.now();

    recs.viewHistory.push({ productId: product.id, timestamp: now });
    if (recs.viewHistory.length > MAX_VIEW_HISTORY) {
        recs.viewHistory = recs.viewHistory.slice(-MAX_VIEW_HISTORY);
    }

    recs.lastVisit = now;
    await saveUserRecs(email, recs);
}

function getScoreForProduct(product: Product, tags: Record<string, TagWeight>): number {
    let score = 0;
    for (const tag of product.tags) {
        if (tags[tag]) {
            score += getEffectiveWeight(tags[tag]);
        }
    }
    return score;
}

function getViewBasedScore(product: Product, viewHistory: { productId: string; timestamp: number }[], allProducts: Product[]): number {
    const now = Date.now();
    let score = 0;

    for (const view of viewHistory) {
        if (view.productId === product.id) continue;

        const viewedProduct = allProducts.find(p => p.id === view.productId);
        if (!viewedProduct) continue;

        const daysSince = (now - view.timestamp) / (1000 * 60 * 60 * 24);
        const timeDecay = Math.max(0, 1 - daysSince / DECAY_DAYS);

        const commonTags = product.tags.filter(t => viewedProduct.tags.includes(t));
        score += commonTags.length * timeDecay * 0.5;
    }

    return score;
}

export async function getRecommendations(email: string, allProducts: Product[]): Promise<Product[]> {
    const recs = await getUserRecs(email);
    const now = Date.now();

    recs.lastVisit = now;
    recs.tags = cleanupDeadTags(recs.tags);
    await saveUserRecs(email, recs);

    // Если у пользователя нет тегов с положительным весом — рекомендаций нет
    const hasRecs = Object.values(recs.tags).some(tw => getEffectiveWeight(tw) > 0.01);
    if (!hasRecs) return [];

    const likedSet = new Set(recs.likedProducts);

    const candidates = allProducts.filter(p => !likedSet.has(p.id) && p.inStock);

    const scored = candidates.map(p => {
        const tagScore = getScoreForProduct(p, recs.tags);
        const viewScore = getViewBasedScore(p, recs.viewHistory, allProducts);
        return { product: p, score: tagScore + viewScore };
    });

    scored.sort((a, b) => b.score - a.score);

    return scored.map(s => s.product);
}

export function mixWithRecommendations(allProducts: Product[], recommended: Product[]): Product[] {
    if (recommended.length === 0) return allProducts;

    // Ограничиваем количество рекомендаций, чтобы они не забивали всю ленту
    const maxRecCount = Math.max(1, Math.ceil(allProducts.length * MAX_RECOMMENDATION_RATIO));
    const recToInsert = recommended.slice(0, maxRecCount);
    const recSet = new Set(recToInsert.map(p => p.id));

    // Обычные товары — все, кроме тех, что уже вставлены как рекомендации
    const regular = allProducts.filter(p => !recSet.has(p.id));

    const result: Product[] = [];
    let recIndex = 0;

    // Вставляем рекомендации через равные интервалы среди обычных товаров
    const interval = regular.length > 0 && recToInsert.length > 0
        ? Math.max(2, Math.floor(regular.length / recToInsert.length))
        : Infinity;

    for (let i = 0; i < regular.length; i++) {
        result.push(regular[i]);

        if ((i + 1) % interval === 0 && recIndex < recToInsert.length) {
            result.push(recToInsert[recIndex]);
            recIndex++;
        }
    }

    // Оставшиеся рекомендации — в конец
    while (recIndex < recToInsert.length) {
        result.push(recToInsert[recIndex]);
        recIndex++;
    }

    return result;
}
