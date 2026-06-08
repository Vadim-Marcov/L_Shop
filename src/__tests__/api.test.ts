import request from 'supertest';
import path from 'path';
import fs from 'fs';

/**
 * Тесты API эндпоинтов с использованием supertest.
 * Покрывают все методы: товары, авторизация, корзина, заказы, админка, отзывы.
 */

const DATA_PATH = path.join(__dirname, '../../data');

function readData(file: string): any[] {
    try {
        const raw = fs.readFileSync(path.join(DATA_PATH, `${file}.json`), 'utf-8');
        return JSON.parse(raw);
    } catch {
        return [];
    }
}

function writeData(file: string, data: any): void {
    fs.writeFileSync(path.join(DATA_PATH, `${file}.json`), JSON.stringify(data, null, 2));
}

// Сохраняем оригинальные данные
let originalProducts: any[];
let originalUsers: any[];
let originalCarts: any[];
let originalOrders: any[];
let originalReviews: any[];

// Динамически импортируем app
let app: any;

beforeAll(async () => {
    originalProducts = readData('products');
    originalUsers = readData('users');
    originalCarts = readData('carts');
    originalOrders = readData('orders');
    originalReviews = readData('reviews');

    // Чистим отзывы для тестов
    writeData('reviews', []);

    // Импортируем сервер
    const mod = await import('../server/index');
    app = mod.app;
});

afterAll(() => {
    writeData('products', originalProducts);
    writeData('users', originalUsers);
    writeData('carts', originalCarts);
    writeData('orders', originalOrders);
    writeData('reviews', originalReviews);
});

/**
 * GET /api/products
 */
describe('GET /api/products', () => {
    it('должен вернуть список всех товаров', async () => {
        const res = await request(app).get('/api/products');
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
        expect(res.body.length).toBeGreaterThan(0);
    });

    it('каждый товар содержит обязательные поля', async () => {
        const res = await request(app).get('/api/products');
        res.body.forEach((p: any) => {
            expect(p).toHaveProperty('id');
            expect(p).toHaveProperty('title');
            expect(p).toHaveProperty('price');
            expect(p).toHaveProperty('category');
            expect(p).toHaveProperty('inStock');
            expect(p).toHaveProperty('image');
            expect(p).toHaveProperty('tags');
        });
    });
});

/**
 * POST /api/register
 */
describe('POST /api/register', () => {
    it('должен создать нового пользователя', async () => {
        const res = await request(app)
            .post('/api/register')
            .send({ email: 'apitest@test.by', password: 'test123' });

        expect(res.status).toBe(201);
        expect(res.body.message).toBeDefined();

        // Очистка
        const users = readData('users');
        const idx = users.findIndex((u: any) => u.email === 'apitest@test.by');
        if (idx !== -1) {
            users.splice(idx, 1);
            writeData('users', users);
        }
    });

    it('не должен создать пользователя без email', async () => {
        const res = await request(app)
            .post('/api/register')
            .send({ password: 'test123' });

        expect(res.status).toBe(400);
    });

    it('не должен создать дубликат', async () => {
        const users = readData('users');
        const existingEmail = users[0]?.email || 'test@test.by';

        const res = await request(app)
            .post('/api/register')
            .send({ email: existingEmail, password: 'test123' });

        expect(res.status).toBe(400);
    });
});

/**
 * POST /api/login
 */
describe('POST /api/login', () => {
    it('должен авторизовать существующего пользователя', async () => {
        const users = readData('users');
        const user = users[0];

        const res = await request(app)
            .post('/api/login')
            .send({ email: user.email, password: user.password });

        expect(res.status).toBe(200);
        expect(res.body.message).toBeDefined();
    });

    it('должен авторизовать администратора', async () => {
        const res = await request(app)
            .post('/api/login')
            .send({ email: 'admin@admin', password: 'admin123' });

        expect(res.status).toBe(200);
        expect(res.body.isAdmin).toBe(true);
    });

    it('не должен авторизовать с неверным паролем', async () => {
        const res = await request(app)
            .post('/api/login')
            .send({ email: 'admin@admin', password: 'wrong' });

        expect(res.status).toBe(401);
    });
});

/**
 * GET /api/check-auth
 */
describe('GET /api/check-auth', () => {
    it('должен вернуть authorized=false без сессии', async () => {
        const res = await request(app).get('/api/check-auth');
        expect(res.status).toBe(200);
        expect(res.body.authorized).toBe(false);
    });

    it('должен вернуть authorized=true с сессией', async () => {
        const agent = request.agent(app);
        const users = readData('users');
        const user = users[0];

        await agent
            .post('/api/login')
            .send({ email: user.email, password: user.password });

        const res = await agent.get('/api/check-auth');
        expect(res.status).toBe(200);
        expect(res.body.authorized).toBe(true);
        expect(res.body.email).toBe(user.email);
    });
});

/**
 * GET /api/cart
 */
describe('GET /api/cart', () => {
    it('должен вернуть 401 без авторизации', async () => {
        const res = await request(app).get('/api/cart');
        expect(res.status).toBe(401);
    });

    it('должен вернуть корзину для авторизованного пользователя', async () => {
        const agent = request.agent(app);
        const users = readData('users');
        const user = users[0];

        await agent
            .post('/api/login')
            .send({ email: user.email, password: user.password });

        const res = await agent.get('/api/cart');
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('userId');
        expect(res.body).toHaveProperty('items');
    });
});

/**
 * POST /api/cart
 */
describe('POST /api/cart', () => {
    it('не должен добавить товар без авторизации', async () => {
        const products = readData('products');
        const product = products.find((p: any) => p.inStock);

        const res = await request(app)
            .post('/api/cart')
            .send({ productId: product.id });

        expect(res.status).toBe(401);
    });
});

/**
 * POST /api/orders
 */
describe('POST /api/orders', () => {
    it('не должен оформить заказ без авторизации', async () => {
        const res = await request(app)
            .post('/api/orders')
            .send({ phone: '+375291234567', email: 'test@test.by', address: 'Test', payment: 'card' });

        expect(res.status).toBe(401);
    });
});

/**
 * Admin API
 */
describe('Admin API', () => {
    let adminAgent: any;

    beforeAll(async () => {
        adminAgent = request.agent(app);
        await adminAgent
            .post('/api/login')
            .send({ email: 'admin@admin', password: 'admin123' });
    });

    it('GET /api/admin/check должен вернуть isAdmin=true', async () => {
        const res = await adminAgent.get('/api/admin/check');
        expect(res.status).toBe(200);
        expect(res.body.isAdmin).toBe(true);
    });

    it('GET /api/admin/images должен вернуть список изображений', async () => {
        const res = await adminAgent.get('/api/admin/images');
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
    });

    it('POST /api/admin/products должен создать товар', async () => {
        const res = await adminAgent
            .post('/api/admin/products')
            .send({
                title: 'API Test Product',
                description: 'Test',
                price: 100,
                category: 'одежда',
                count: 5,
                tags: ['тест']
            });

        expect(res.status).toBe(201);
        expect(res.body.product).toBeDefined();
        expect(res.body.product.title).toBe('API Test Product');

        // Очистка
        const products = readData('products');
        const idx = products.findIndex((p: any) => p.title === 'API Test Product');
        if (idx !== -1) {
            products.splice(idx, 1);
            writeData('products', products);
        }
    });

    it('POST /api/admin/products не должен создать товар без обязательных полей', async () => {
        const res = await adminAgent
            .post('/api/admin/products')
            .send({ title: 'No Price' });

        expect(res.status).toBe(400);
    });

    it('PUT /api/admin/products/:id должен обновить товар', async () => {
        const products = readData('products');
        const product = products[0];

        const res = await adminAgent
            .put(`/api/admin/products/${product.id}`)
            .send({ price: 999 });

        expect(res.status).toBe(200);
        expect(res.body.product.price).toBe(999);

        // Восстанавливаем
        const updated = readData('products');
        const p = updated.find((x: any) => x.id === product.id);
        if (p) {
            p.price = product.price;
            writeData('products', updated);
        }
    });

    it('DELETE /api/admin/products/:id должен удалить товар', async () => {
        const createRes = await adminAgent
            .post('/api/admin/products')
            .send({ title: 'To Delete', price: 1, category: 'одежда', count: 1 });

        const productId = createRes.body.product.id;

        const res = await adminAgent.delete(`/api/admin/products/${productId}`);
        expect(res.status).toBe(200);
    });

    it('неавторизованный не должен получить доступ к /api/admin/images', async () => {
        const res = await request(app).get('/api/admin/images');
        expect(res.status).toBe(403);
    });
});

/**
 * Reviews API
 */
describe('Reviews API', () => {
    let userAgent: any;
    let products: any[];

    beforeAll(async () => {
        userAgent = request.agent(app);
        const users = readData('users');
        const user = users[0];

        await userAgent
            .post('/api/login')
            .send({ email: user.email, password: user.password });

        products = readData('products');
    });

    it('GET /api/reviews/:productId должен вернуть отзывы', async () => {
        const res = await request(app).get(`/api/reviews/${products[0].id}`);
        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /api/reviews/:productId для несуществующего товара вернёт 404', async () => {
        const res = await request(app).get('/api/reviews/nonexistent');
        expect(res.status).toBe(404);
    });

    it('POST /api/reviews должен создать отзыв', async () => {
        const res = await userAgent
            .post('/api/reviews')
            .send({
                productId: products[0].id,
                rating: 5,
                comment: 'Отличный товар!'
            });

        expect(res.status).toBe(201);
        expect(res.body.review).toBeDefined();
        expect(res.body.review.rating).toBe(5);
        expect(res.body.review.comment).toBe('Отличный товар!');
        expect(res.body.review.date).toBeDefined();
    });

    it('POST /api/reviews не должен создать дубликат', async () => {
        const res = await userAgent
            .post('/api/reviews')
            .send({
                productId: products[0].id,
                rating: 3,
                comment: 'Ещё один'
            });

        expect(res.status).toBe(400);
    });

    it('POST /api/reviews не должен создать отзыв без авторизации', async () => {
        const res = await request(app)
            .post('/api/reviews')
            .send({
                productId: products[1].id,
                rating: 4,
                comment: 'Без авторизации'
            });

        expect(res.status).toBe(401);
    });

    it('POST /api/reviews не должен создать отзыв без обязательных полей', async () => {
        const res = await userAgent
            .post('/api/reviews')
            .send({ productId: products[1].id });

        expect(res.status).toBe(400);
    });

    it('DELETE /api/reviews/:reviewId должен удалить свой отзыв', async () => {
        const reviews = readData('reviews');
        const review = reviews.find((r: any) => r.userId === readData('users')[0].email);

        if (review) {
            const res = await userAgent.delete(`/api/reviews/${review.id}`);
            expect(res.status).toBe(200);
        }
    });
});

/**
 * POST /api/logout
 */
describe('POST /api/logout', () => {
    it('должен очистить сессию', async () => {
        const res = await request(app).post('/api/logout');
        expect(res.status).toBe(200);
    });
});
