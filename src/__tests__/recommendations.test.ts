/**
 * Тесты для утилитарных функций рекомендаций.
 * Используют jest для тестирования независимых функций.
 */

// Мокаем db с хранилищем в памяти
const mockStore: Record<string, any> = {};

jest.mock('../server/db', () => ({
    db: {
        read: jest.fn().mockImplementation((file: string) => {
            return Promise.resolve(mockStore[file] || {});
        }),
        write: jest.fn().mockImplementation((file: string, data: any) => {
            mockStore[file] = data;
            return Promise.resolve();
        }),
    },
}));

import {
    recordLike,
    recordUnlike,
    recordView,
    getRecommendations,
    mixWithRecommendations,
} from '../server/recommendations';
import { Product } from '../shared/types';

const mockProducts: Product[] = [
    {
        id: '1',
        title: 'Худи',
        description: 'Тёплое худи',
        price: 200,
        category: 'одежда',
        inStock: true,
        count: 5,
        image: '/images/hudi1.jpg',
        tags: ['одежда', 'худи', 'тёплая'],
    },
    {
        id: '2',
        title: 'Футболка',
        description: 'Лёгкая футболка',
        price: 80,
        category: 'одежда',
        inStock: true,
        count: 10,
        image: '/images/tshirt1.jpg',
        tags: ['одежда', 'футболка', 'летняя'],
    },
    {
        id: '3',
        title: 'Кепка',
        description: 'Кепка',
        price: 150,
        category: 'аксессуары',
        inStock: false,
        count: 0,
        image: '/images/kepka1.jpg',
        tags: ['аксессуары', 'кепка'],
    },
    {
        id: '4',
        title: 'Носки',
        description: 'Носки',
        price: 25,
        category: 'одежда',
        inStock: true,
        count: 20,
        image: '/images/socks1.jpg',
        tags: ['одежда', 'носки', 'тёплая'],
    },
];

// Сбрасываем хранилище перед каждым тестом
beforeEach(() => {
    for (const key of Object.keys(mockStore)) delete mockStore[key];
});

/**
 * Тесты для mixWithRecommendations.
 */
describe('mixWithRecommendations', () => {
    it('должен вернуть все товары при пустых рекомендациях', () => {
        const result = mixWithRecommendations(mockProducts, []);
        expect(result).toEqual(mockProducts);
        expect(result.length).toBe(4);
    });

    it('должен вставить рекомендации в ленту', () => {
        const recommended = [mockProducts[0], mockProducts[1]];
        const result = mixWithRecommendations(mockProducts, recommended);

        expect(result.length).toBe(4);
        const ids = result.map(p => p.id);
        expect(ids).toContain('1');
        expect(ids).toContain('2');
        expect(ids).toContain('3');
        expect(ids).toContain('4');
    });

    it('должен сохранять все товары при полном совпадении', () => {
        const result = mixWithRecommendations(mockProducts, mockProducts);
        expect(result.length).toBe(4);
    });
});

/**
 * Тесты для recordLike.
 */
describe('recordLike', () => {
    it('должен добавить теги при лайке', async () => {
        const { db } = require('../server/db');

        await recordLike('test@test.by', mockProducts[0]);

        expect(db.write).toHaveBeenCalled();
        const writeCall = db.write.mock.calls[db.write.mock.calls.length - 1];
        const data = writeCall[1];
        const userRecs = data['test@test.by'];

        expect(userRecs).toBeDefined();
        expect(userRecs.tags['одежда']).toBeDefined();
        expect(userRecs.tags['худи']).toBeDefined();
        expect(userRecs.tags['тёплая']).toBeDefined();
        expect(userRecs.tags['одежда'].weight).toBe(1);
    });

    it('должен увеличить вес при повторном лайке', async () => {
        mockStore['recommendations'] = {
            'test@test.by': {
                tags: { 'одежда': { weight: 1, lastInteraction: Date.now() } },
                likedProducts: [],
                viewHistory: [],
                lastVisit: 0,
            },
        };

        const { db } = require('../server/db');
        await recordLike('test@test.by', mockProducts[0]);

        const writeCall = db.write.mock.calls[db.write.mock.calls.length - 1];
        const data = writeCall[1];
        const userRecs = data['test@test.by'];

        expect(userRecs.tags['одежда'].weight).toBe(2);
    });

    it('должен добавить товар в likedProducts', async () => {
        const { db } = require('../server/db');

        await recordLike('test@test.by', mockProducts[0]);

        const writeCall = db.write.mock.calls[db.write.mock.calls.length - 1];
        const data = writeCall[1];
        const userRecs = data['test@test.by'];

        expect(userRecs.likedProducts).toContain('1');
    });
});

/**
 * Тесты для recordUnlike.
 */
describe('recordUnlike', () => {
    it('должен уменьшить вес тегов при анлайке', async () => {
        mockStore['recommendations'] = {
            'test@test.by': {
                tags: {
                    'одежда': { weight: 2, lastInteraction: Date.now() },
                    'худи': { weight: 1, lastInteraction: Date.now() },
                    'тёплая': { weight: 1, lastInteraction: Date.now() },
                },
                likedProducts: ['1'],
                viewHistory: [],
                lastVisit: 0,
            },
        };

        const { db } = require('../server/db');
        await recordUnlike('test@test.by', mockProducts[0]);

        const writeCall = db.write.mock.calls[db.write.mock.calls.length - 1];
        const data = writeCall[1];
        const userRecs = data['test@test.by'];

        expect(userRecs.tags['одежда'].weight).toBe(1);
        // худи и тёплая удалены cleanupDeadTags (weight стал 0)
        expect(userRecs.tags['худи']).toBeUndefined();
        expect(userRecs.tags['тёплая']).toBeUndefined();
    });

    it('должен удалить товар из likedProducts', async () => {
        mockStore['recommendations'] = {
            'test@test.by': {
                tags: {},
                likedProducts: ['1'],
                viewHistory: [],
                lastVisit: 0,
            },
        };

        const { db } = require('../server/db');
        await recordUnlike('test@test.by', mockProducts[0]);

        const writeCall = db.write.mock.calls[db.write.mock.calls.length - 1];
        const data = writeCall[1];
        const userRecs = data['test@test.by'];

        expect(userRecs.likedProducts).not.toContain('1');
    });
});

/**
 * Тесты для recordView.
 */
describe('recordView', () => {
    it('должен записать просмотр товара', async () => {
        const { db } = require('../server/db');

        await recordView('test@test.by', mockProducts[0]);

        const writeCall = db.write.mock.calls[db.write.mock.calls.length - 1];
        const data = writeCall[1];
        const userRecs = data['test@test.by'];

        expect(userRecs.viewHistory).toHaveLength(1);
        expect(userRecs.viewHistory[0].productId).toBe('1');
        expect(userRecs.viewHistory[0].timestamp).toBeDefined();
    });

    it('должен ограничить историю просмотров', async () => {
        const { db } = require('../server/db');
        const oldHistory = Array.from({ length: 50 }, (_, i) => ({
            productId: String(i),
            timestamp: Date.now(),
        }));

        mockStore['recommendations'] = {
            'test@test.by': {
                tags: {},
                likedProducts: [],
                viewHistory: oldHistory,
                lastVisit: 0,
            },
        };

        await recordView('test@test.by', mockProducts[0]);

        const writeCall = db.write.mock.calls[db.write.mock.calls.length - 1];
        const data = writeCall[1];
        const userRecs = data['test@test.by'];

        expect(userRecs.viewHistory.length).toBeLessThanOrEqual(50);
    });
});

/**
 * Тесты для getRecommendations.
 */
describe('getRecommendations', () => {
    it('должен вернуть пустой массив при отсутствии тегов', async () => {
        const result = await getRecommendations('newuser@test.by', mockProducts);
        expect(result).toEqual([]);
    });

    it('должен вернуть рекомендации на основе тегов', async () => {
        mockStore['recommendations'] = {
            'test@test.by': {
                tags: {
                    'одежда': { weight: 2, lastInteraction: Date.now() },
                    'тёплая': { weight: 1, lastInteraction: Date.now() },
                },
                likedProducts: [],
                viewHistory: [],
                lastVisit: 0,
            },
        };

        const result = await getRecommendations('test@test.by', mockProducts);

        expect(result.length).toBeGreaterThan(0);
        // Не должен рекомендовать товары не в наличии
        const outOfStock = result.find(p => !p.inStock);
        expect(outOfStock).toBeUndefined();
    });

    it('не должен рекомендовать уже залайканные товары', async () => {
        mockStore['recommendations'] = {
            'test@test.by': {
                tags: {
                    'одежда': { weight: 2, lastInteraction: Date.now() },
                },
                likedProducts: ['1'],
                viewHistory: [],
                lastVisit: 0,
            },
        };

        const result = await getRecommendations('test@test.by', mockProducts);

        const ids = result.map(p => p.id);
        expect(ids).not.toContain('1');
    });
});
