import express from 'express';
import path from 'path';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { db } from './db';
import { setSafeCookie, clearSafeCookie, SESSION_COOKIE_NAME } from './auth';

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(cookieParser());

/**
 * Конфигурация Swagger (OpenAPI 3.0).
 *
 * @type {Object}
 */
const swaggerDocument = {
    openapi: '3.0.0',
    info: {
        title: 'L_Shop API',
        version: '1.0.0',
        description: 'API для интернет-магазина одежды L_Shop',
    },
    servers: [
        {
            url: 'http://localhost:3000',
            description: 'Локальный сервер разработки',
        },
    ],
    paths: {
        '/api/products': {
            get: {
                tags: ['Товары'],
                summary: 'Получить список всех товаров',
                description: 'Возвращает массив всех товаров из каталога',
                responses: {
                    '200': {
                        description: 'Список товаров успешно получен',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            id: { type: 'string', example: '1' },
                                            title: { type: 'string', example: 'Стильный худи' },
                                            description: { type: 'string', example: 'Черный худи с карманом' },
                                            price: { type: 'number', example: 200 },
                                            category: { type: 'string', example: 'одежда' },
                                            inStock: { type: 'boolean', example: true },
                                            count: { type: 'number', example: 5 },
                                            image: { type: 'string', example: '/images/hudi1.jpg' },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '500': {
                        description: 'Ошибка при чтении товаров',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string', example: 'Ошибка при чтении товаров' },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/register': {
            post: {
                tags: ['Аутентификация'],
                summary: 'Регистрация нового пользователя',
                description: 'Создаёт новый аккаунт и устанавливает cookie сессии',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['email', 'password'],
                                properties: {
                                    email: { type: 'string', format: 'email', example: 'user@mail.by' },
                                    password: { type: 'string', example: 'password123' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '201': {
                        description: 'Регистрация успешна',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string', example: 'Регистрация успешна!' },
                                    },
                                },
                            },
                        },
                    },
                    '400': {
                        description: 'Ошибка валидации или пользователь уже существует',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string' },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/login': {
            post: {
                tags: ['Аутентификация'],
                summary: 'Вход в аккаунт',
                description: 'Авторизует пользователя по email и паролю, устанавливает cookie сессии',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['email', 'password'],
                                properties: {
                                    email: { type: 'string', format: 'email', example: 'user@mail.by' },
                                    password: { type: 'string', example: 'password123' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Успешный вход',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string', example: 'Успешный вход!' },
                                    },
                                },
                            },
                        },
                    },
                    '401': {
                        description: 'Неверный логин или пароль',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string', example: 'Неверный логин или пароль!' },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/logout': {
            post: {
                tags: ['Аутентификация'],
                summary: 'Выход из аккаунта',
                description: 'Очищает cookie сессии',
                responses: {
                    '200': {
                        description: 'Выход выполнен успешно',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string', example: 'Вы вышли из системы' },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/check-auth': {
            get: {
                tags: ['Аутентификация'],
                summary: 'Проверка авторизации',
                description: 'Проверяет, авторизован ли пользователь по cookie сессии',
                responses: {
                    '200': {
                        description: 'Статус авторизации',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        authorized: { type: 'boolean', example: true },
                                        email: { type: 'string', example: 'user@mail.by' },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/cart': {
            get: {
                tags: ['Корзина'],
                summary: 'Получить корзину текущего пользователя',
                description: 'Возвращает корзину с товарами для авторизованного пользователя',
                responses: {
                    '200': {
                        description: 'Корзина пользователя',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        userId: { type: 'string', example: 'user@mail.by' },
                                        items: {
                                            type: 'array',
                                            items: {
                                                type: 'object',
                                                properties: {
                                                    product: { type: 'object' },
                                                    quantity: { type: 'number', example: 2 },
                                                },
                                            },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '401': {
                        description: 'Пользователь не авторизован',
                    },
                },
            },
            post: {
                tags: ['Корзина'],
                summary: 'Добавить товар в корзину',
                description: 'Добавляет указанный товар в корзину текущего пользователя',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['productId'],
                                properties: {
                                    productId: { type: 'string', example: '1' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Товар добавлен в корзину',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string', example: 'Товар добавлен в корзину!' },
                                    },
                                },
                            },
                        },
                    },
                    '400': {
                        description: 'Недостаточно товара на складе или товара нет в наличии',
                    },
                    '401': {
                        description: 'Пользователь не авторизован',
                    },
                    '404': {
                        description: 'Товар не найден',
                    },
                },
            },
            put: {
                tags: ['Корзина'],
                summary: 'Изменить количество товара в корзине',
                description: 'Увеличивает или уменьшает количество товара в корзине',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['productId', 'action'],
                                properties: {
                                    productId: { type: 'string', example: '1' },
                                    action: { type: 'string', enum: ['increase', 'decrease'], example: 'increase' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Количество товара обновлено',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        userId: { type: 'string' },
                                        items: { type: 'array' },
                                    },
                                },
                            },
                        },
                    },
                    '400': {
                        description: 'Максимальное количество на складе',
                    },
                    '401': {
                        description: 'Пользователь не авторизован',
                    },
                    '404': {
                        description: 'Товар не найден в корзине',
                    },
                },
            },
        },
        '/api/cart/{productId}': {
            delete: {
                tags: ['Корзина'],
                summary: 'Удалить товар из корзины',
                description: 'Удаляет указанный товар из корзины текущего пользователя',
                parameters: [
                    {
                        name: 'productId',
                        in: 'path',
                        required: true,
                        description: 'ID товара для удаления',
                        schema: { type: 'string' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'Товар удалён из корзины',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string', example: 'Товар удален' },
                                        cart: { type: 'object' },
                                    },
                                },
                            },
                        },
                    },
                    '401': {
                        description: 'Пользователь не авторизован',
                    },
                },
            },
        },
        '/api/orders': {
            get: {
                tags: ['Заказы'],
                summary: 'Получить список заказов пользователя',
                description: 'Возвращает все заказы текущего авторизованного пользователя',
                responses: {
                    '200': {
                        description: 'Список заказов пользователя',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            id: { type: 'string' },
                                            userId: { type: 'string' },
                                            items: { type: 'array' },
                                            totalPrice: { type: 'number' },
                                            date: { type: 'string' },
                                            status: { type: 'string', enum: ['pending', 'completed'] },
                                            deliveryDetails: { type: 'object' },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '401': {
                        description: 'Пользователь не авторизован',
                    },
                    '500': {
                        description: 'Ошибка при чтении заказов',
                    },
                },
            },
            post: {
                tags: ['Заказы'],
                summary: 'Оформить новый заказ',
                description: 'Создаёт заказ из товаров в корзине, списывает товары со склада',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['phone', 'email', 'address', 'payment'],
                                properties: {
                                    phone: { type: 'string', example: '+375291234567' },
                                    email: { type: 'string', format: 'email', example: 'user@mail.by' },
                                    address: { type: 'string', example: 'г. Минск, ул. Примерная, 1' },
                                    payment: { type: 'string', enum: ['card', 'cash', 'erip'], example: 'card' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '200': {
                        description: 'Заказ успешно оформлен',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        message: { type: 'string', example: 'Заказ успешно оформлен!' },
                                        order: { type: 'object' },
                                    },
                                },
                            },
                        },
                    },
                    '400': {
                        description: 'Корзина пуста или недостаточно товара на складе',
                    },
                    '401': {
                        description: 'Пользователь не авторизован',
                    },
                },
            },
        },
    },
};

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.use(express.static(path.join(__dirname, '../client')));

/**
 * GET /api/products
 * Получение списка всех товаров.
 *
 * @name GetProducts
 * @route {GET} /api/products
 * @response {Product[]} 200 - Массив товаров
 * @response {Object} 500 - Сообщение об ошибке
 */
app.get('/api/products', async (req, res) => {
    try {
        const products = await db.read('products');
        res.json(products);
    } catch (error) {
        res.status(500).json({ message: "Ошибка при чтении товаров" });
    }
});

/**
 * POST /api/register
 * Регистрация нового пользователя.
 *
 * @name RegisterUser
 * @route {POST} /api/register
 * @bodyparam {string} email - Email пользователя
 * @bodyparam {string} password - Пароль пользователя
 * @response {Object} 201 - Сообщение об успешной регистрации
 * @response {Object} 400 - Ошибка валидации или пользователь существует
 */
app.post('/api/register', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: "Заполните все поля" });

    const users = await db.read('users');
    if (users.find((u: any) => u.email === email)) {
        return res.status(400).json({ message: "Такой пользователь уже существует" });
    }

    const newUser = { id: Date.now().toString(), email, password };
    users.push(newUser);
    await db.write('users', users);

    setSafeCookie(res, email);
    res.status(201).json({ message: "Регистрация успешна!" });
});

/**
 * POST /api/login
 * Авторизация пользователя.
 *
 * @name LoginUser
 * @route {POST} /api/login
 * @bodyparam {string} email - Email пользователя
 * @bodyparam {string} password - Пароль пользователя
 * @response {Object} 200 - Сообщение об успешном входе
 * @response {Object} 401 - Неверный логин или пароль
 */
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;
    const users = await db.read('users');
    const user = users.find((u: any) => u.email === email && u.password === password);

    if (!user) return res.status(401).json({ message: "Неверный логин или пароль!" });

    setSafeCookie(res, email);
    res.json({ message: "Успешный вход!" });
});

/**
 * POST /api/logout
 * Выход из системы (очистка cookie сессии).
 *
 * @name LogoutUser
 * @route {POST} /api/logout
 * @response {Object} 200 - Сообщение о выходе
 */
app.post('/api/logout', (req, res) => {
    clearSafeCookie(res);
    res.json({ message: "Вы вышли из системы" });
});

/**
 * GET /api/check-auth
 * Проверка статуса авторизации пользователя.
 *
 * @name CheckAuth
 * @route {GET} /api/check-auth
 * @response {boolean} authorized - Авторизован ли пользователь
 * @response {string} [email] - Email пользователя (если авторизован)
 */
app.get('/api/check-auth', (req, res) => {
    const sessionId = req.cookies[SESSION_COOKIE_NAME];
    if (sessionId) {
        res.json({ authorized: true, email: sessionId });
    } else {
        res.json({ authorized: false });
    }
});

/**
 * GET /api/cart
 * Получение корзины текущего пользователя.
 *
 * @name GetCart
 * @route {GET} /api/cart
 * @response {Cart} 200 - Корзина пользователя
 * @response {Object} 401 - Пользователь не авторизован
 */
app.get('/api/cart', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: "Не авторизован" });

    const allCarts = await db.read('carts');
    const userCart = allCarts.find((c: any) => c.userId === userEmail) || { userId: userEmail, items: [] };
    res.json(userCart);
});

/**
 * POST /api/cart
 * Добавление товара в корзину.
 *
 * @name AddToCart
 * @route {POST} /api/cart
 * @bodyparam {string} productId - ID добавляемого товара
 * @response {Object} 200 - Товар добавлен в корзину
 * @response {Object} 400 - Недостаточно товара или нет в наличии
 * @response {Object} 401 - Пользователь не авторизован
 * @response {Object} 404 - Товар не найден
 */
app.post('/api/cart', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: "Войдите, чтобы добавить в корзину" });

    const { productId } = req.body;
    const products = await db.read('products');
    const allCarts = await db.read('carts');

    const product = products.find((p: any) => p.id === productId);
    if (!product) return res.status(404).json({ message: "Товар не найден" });

    let userCart = allCarts.find((c: any) => c.userId === userEmail);
    if (!userCart) {
        userCart = { userId: userEmail, items: [] };
        allCarts.push(userCart);
    }

    const existingItem = userCart.items.find((i: any) => i.product.id === productId);
    if (existingItem) {
        if (existingItem.quantity >= product.count) {
            return res.status(400).json({ message: `Недостаточно товара на складе (макс: ${product.count})` });
        }
        existingItem.quantity += 1;
    } else {
        if (product.count < 1) return res.status(400).json({ message: "Товара нет в наличии" });
        userCart.items.push({ product, quantity: 1 });
    }

    await db.write('carts', allCarts);
    res.json({ message: "Товар добавлен в корзину!" });
});

/**
 * PUT /api/cart
 * Изменение количества товара в корзине (увеличение/уменьшение).
 *
 * @name UpdateCartItem
 * @route {PUT} /api/cart
 * @bodyparam {string} productId - ID товара
 * @bodyparam {string} action - Действие: "increase" или "decrease"
 * @response {Cart} 200 - Обновлённая корзина
 * @response {Object} 400 - Максимальное количество на складе
 * @response {Object} 401 - Пользователь не авторизован
 * @response {Object} 404 - Товар не найден
 */
app.put('/api/cart', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: "Не авторизован" });

    const { productId, action } = req.body;
    const allCarts = await db.read('carts');
    const allProducts = await db.read('products');
    const userCart = allCarts.find((c: any) => c.userId === userEmail);

    if (!userCart) return res.status(404).json({ message: "Корзина пуста" });

    const item = userCart.items.find((i: any) => i.product.id === productId);
    const product = allProducts.find((p: any) => p.id === productId);
    if (!item || !product) return res.status(404).json({ message: "Товар не найден" });

    if (action === 'increase') {
        if (item.quantity >= product.count) {
            return res.status(400).json({ message: `Максимальное количество на складе: ${product.count}` });
        }
        item.quantity += 1;
    } else if (action === 'decrease' && item.quantity > 1) {
        item.quantity -= 1;
    }

    await db.write('carts', allCarts);
    res.json(userCart);
});

/**
 * DELETE /api/cart/:productId
 * Удаление товара из корзины.
 *
 * @name RemoveFromCart
 * @route {DELETE} /api/cart/:productId
 * @routeparam {string} productId - ID удаляемого товара
 * @response {Object} 200 - Товар удалён, обновлённая корзина
 * @response {Object} 401 - Пользователь не авторизован
 */
app.delete('/api/cart/:productId', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: "Не авторизован" });

    const { productId } = req.params;
    const allCarts = await db.read('carts');
    const userCart = allCarts.find((c: any) => c.userId === userEmail);

    if (userCart) {
        userCart.items = userCart.items.filter((i: any) => i.product.id !== productId);
        await db.write('carts', allCarts);
    }
    res.json({ message: "Товар удален", cart: userCart });
});

/**
 * POST /api/orders
 * Оформление заказа из товаров в корзине.
 *
 * @name CreateOrder
 * @route {POST} /api/orders
 * @bodyparam {string} phone - Контактный телефон
 * @bodyparam {string} email - Email для чека
 * @bodyparam {string} address - Адрес доставки
 * @bodyparam {string} payment - Способ оплаты (card, cash, erip)
 * @response {Object} 200 - Заказ оформлен
 * @response {Object} 400 - Корзина пуста или недостаточно товара
 * @response {Object} 401 - Пользователь не авторизован
 */
app.post('/api/orders', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: "Не авторизован" });

    const { phone, email, address, payment } = req.body;

    const allCarts = await db.read('carts');
    const allProducts = await db.read('products');
    const allOrders = await db.read('orders');

    const userCart = allCarts.find((c: any) => c.userId === userEmail);

    if (!userCart || userCart.items.length === 0) {
        return res.status(400).json({ message: "Корзина пуста" });
    }

    for (const item of userCart.items) {
        const product = allProducts.find((p: any) => p.id === item.product.id);
        if (!product || product.count < item.quantity) {
            return res.status(400).json({
                message: `Ошибка: товара "${item.product.title}" недостаточно на складе!`
            });
        }
    }

    userCart.items.forEach((item: any) => {
        const product = allProducts.find((p: any) => p.id === item.product.id);
        if (product) {
            product.count -= item.quantity;
            if (product.count <= 0) {
                product.inStock = false;
            }
        }
    });

    let totalPrice = userCart.items.reduce((sum: number, i: any) => sum + (i.product.price * i.quantity), 0);

    if (address && address !== 'Самовывоз') {
        totalPrice += 10;
    }

    const newOrder = {
        id: Date.now().toString(),
        userId: userEmail,
        items: [...userCart.items],
        totalPrice: totalPrice,
        date: new Date().toLocaleString('ru-RU'),
        status: 'pending',
        deliveryDetails: {
            phone: phone || '',
            email: email || '',
            address: address || 'Не указан',
            payment: payment || 'Не указан'
        }
    };

    allOrders.push(newOrder);
    userCart.items = [];

    await db.write('orders', allOrders);
    await db.write('products', allProducts);
    await db.write('carts', allCarts);

    res.json({ message: "Заказ успешно оформлен! Мы свяжемся с вами.", order: newOrder });
});

/**
 * GET /api/orders
 * Получение списка заказов текущего пользователя.
 *
 * @name GetOrders
 * @route {GET} /api/orders
 * @response {Order[]} 200 - Массив заказов пользователя
 * @response {Object} 401 - Пользователь не авторизован
 * @response {Object} 500 - Ошибка при чтении заказов
 */
app.get('/api/orders', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: "Не авторизован" });

    try {
        const allOrders = await db.read('orders');
        const userOrders = allOrders.filter((o: any) => o.userId === userEmail);
        res.json(userOrders);
    } catch (error) {
        res.status(500).json({ message: "Ошибка при чтении заказов" });
    }
});

app.listen(PORT, () => {
    console.log(`СЕРВЕР ЗАПУЩЕН: http://localhost:${PORT}`);
    console.log(`SWAGGER DOCS: http://localhost:${PORT}/api-docs`);
});
