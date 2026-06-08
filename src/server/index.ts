import express from 'express';
import path from 'path';
import fs from 'fs';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import { db } from './db';
import { setSafeCookie, clearSafeCookie, SESSION_COOKIE_NAME, setAdminCookie, clearAdminCookie, ADMIN_COOKIE_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, requireAdmin } from './auth';
import { recordLike, recordUnlike, recordView, getRecommendations, mixWithRecommendations } from './recommendations';

type Lang = 'ru' | 'en';
type MessageParams = Record<string, string | number>;

const serverMessages: Record<Lang, Record<string, string>> = {
    ru: {
        "product.read_error": "Ошибка при чтении товаров",
        "auth.fill_all": "Заполните все поля",
        "auth.user_exists": "Такой пользователь уже существует",
        "auth.register_success": "Регистрация успешна!",
        "auth.wrong_credentials": "Неверный логин или пароль!",
        "auth.login_success": "Успешный вход!",
        "auth.logout": "Вы вышли из системы",
        "auth.unauthorized": "Не авторизован",
        "auth.login_required": "Войдите, чтобы добавить в корзину",
        "cart.product_not_found": "Товар не найден",
        "cart.not_enough_stock": "Недостаточно товара на складе (макс: {count})",
        "cart.out_of_stock": "Товара нет в наличии",
        "cart.added": "Товар добавлен в корзину!",
        "cart.max_stock": "Максимальное количество на складе: {count}",
        "cart.empty": "Корзина пуста",
        "cart.removed": "Товар удален",
        "order.unauthorized": "Не авторизован",
        "order.cart_empty": "Корзина пуста",
        "order.not_enough": "Ошибка: товара \"{title}\" недостаточно на складе!",
        "order.success": "Заказ успешно оформлен! Мы свяжемся с вами.",
        "order.read_error": "Ошибка при чтении заказов",
        "delivery.not_specified": "Не указан",
        "delivery.pickup": "Самовывоз",
        "admin.login_title": "Вход для администратора",
        "admin.login_success": "Вход выполнен как администратор",
        "admin.wrong_credentials": "Неверный логин или пароль администратора",
        "admin.logout": "Администратор вышел из системы",
        "admin.access_denied": "Доступ запрещён",
        "admin.product_created": "Товар успешно создан",
        "admin.product_updated": "Товар успешно обновлён",
        "admin.product_deleted": "Товар удалён",
        "admin.product_not_found": "Товар не найден",
        "admin.fill_required": "Заполните обязательные поля: название, цена, категория",
        "review.already_exists": "Вы уже оставляли отзыв к этому товару",
        "review.created": "Отзыв успешно добавлен",
        "review.not_found": "Отзыв не найден",
        "review.forbidden": "Можно удалить только свой отзыв",
        "review.deleted": "Отзыв удалён",
    },
    en: {
        "product.read_error": "Error reading products",
        "auth.fill_all": "Fill in all fields",
        "auth.user_exists": "User already exists",
        "auth.register_success": "Registration successful!",
        "auth.wrong_credentials": "Invalid login or password!",
        "auth.login_success": "Login successful!",
        "auth.logout": "You have been logged out",
        "auth.unauthorized": "Unauthorized",
        "auth.login_required": "Sign in to add to cart",
        "cart.product_not_found": "Product not found",
        "cart.not_enough_stock": "Not enough stock (max: {count})",
        "cart.out_of_stock": "Product is out of stock",
        "cart.added": "Product added to cart!",
        "cart.max_stock": "Maximum stock quantity: {count}",
        "cart.empty": "Cart is empty",
        "cart.removed": "Product removed",
        "order.unauthorized": "Unauthorized",
        "order.cart_empty": "Cart is empty",
        "order.not_enough": "Error: not enough \"{title}\" in stock!",
        "order.success": "Order placed successfully! We will contact you.",
        "order.read_error": "Error reading orders",
        "delivery.not_specified": "Not specified",
        "delivery.pickup": "Pickup",
        "admin.login_title": "Admin Login",
        "admin.login_success": "Logged in as administrator",
        "admin.wrong_credentials": "Invalid admin login or password",
        "admin.logout": "Administrator logged out",
        "admin.access_denied": "Access denied",
        "admin.product_created": "Product created successfully",
        "admin.product_updated": "Product updated successfully",
        "admin.product_deleted": "Product deleted",
        "admin.product_not_found": "Product not found",
        "admin.fill_required": "Fill required fields: title, price, category",
        "review.already_exists": "You have already reviewed this product",
        "review.created": "Review added successfully",
        "review.not_found": "Review not found",
        "review.forbidden": "You can only delete your own review",
        "review.deleted": "Review deleted",
    }
};

function getReqLang(req: any): Lang {
    const cookieLang = req.cookies && req.cookies['user_lang'];
    if (cookieLang && cookieLang in serverMessages) return cookieLang as Lang;
    const acceptLang = req.headers['accept-language'] || '';
    return acceptLang.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

function msg(req: any, key: string, params?: MessageParams): string {
    const lang = getReqLang(req);
    let text = serverMessages[lang][key] || key;
    if (params) {
        for (const [k, v] of Object.entries(params)) {
            text = text.replace('{' + k + '}', String(v));
        }
    }
    return text;
}

export const app = express();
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
                description: 'Авторизует пользователя по email и паролю, устанавливает cookie сессии. Для администратора (admin@admin / admin123) дополнительно устанавливается cookie админ-сессии (30 мин).',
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
                                        isAdmin: { type: 'boolean', example: false },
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
                description: 'Проверяет, авторизован ли пользователь по cookie сессии. Возвращает isAdmin: true, если активна админ-сессия.',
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
                                        isAdmin: { type: 'boolean', example: false },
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
        '/api/admin/login': {
            post: {
                tags: ['Администрирование'],
                summary: 'Вход администратора',
                description: 'Авторизация администратора по захардкоженным учётным данным (admin@admin / admin123)',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['email', 'password'],
                                properties: {
                                    email: { type: 'string', example: 'admin@admin' },
                                    password: { type: 'string', example: 'admin123' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '200': { description: 'Успешный вход, установлена cookie сессии (30 мин)' },
                    '401': { description: 'Неверные учётные данные' },
                },
            },
        },
        '/api/admin/logout': {
            post: {
                tags: ['Администрирование'],
                summary: 'Выход администратора',
                description: 'Очищает cookie сессии администратора',
                responses: {
                    '200': { description: 'Выход выполнен' },
                },
            },
        },
        '/api/admin/check': {
            get: {
                tags: ['Администрирование'],
                summary: 'Проверка сессии администратора',
                description: 'Проверяет, активна ли сессия администратора',
                responses: {
                    '200': {
                        description: 'Статус сессии',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'object',
                                    properties: {
                                        isAdmin: { type: 'boolean', example: true },
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
        '/api/reviews/:productId': {
            get: {
                tags: ['Отзывы'],
                summary: 'Получить отзывы к товару',
                description: 'Возвращает массив всех отзывов для указанного товара',
                parameters: [
                    {
                        name: 'productId',
                        in: 'path',
                        required: true,
                        description: 'ID товара',
                        schema: { type: 'string' },
                    },
                ],
                responses: {
                    '200': {
                        description: 'Массив отзывов',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'array',
                                    items: {
                                        type: 'object',
                                        properties: {
                                            id: { type: 'string' },
                                            productId: { type: 'string' },
                                            userId: { type: 'string' },
                                            userName: { type: 'string' },
                                            rating: { type: 'number', minimum: 1, maximum: 5 },
                                            comment: { type: 'string' },
                                            date: { type: 'string' },
                                        },
                                    },
                                },
                            },
                        },
                    },
                    '404': { description: 'Товар не найден' },
                },
            },
        },
        '/api/reviews': {
            post: {
                tags: ['Отзывы'],
                summary: 'Добавить отзыв',
                description: 'Оставляет отзыв и оценку к товару (только для авторизованных)',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['productId', 'rating'],
                                properties: {
                                    productId: { type: 'string', example: '1' },
                                    rating: { type: 'number', minimum: 1, maximum: 5, example: 5 },
                                    comment: { type: 'string', example: 'Отличный товар!' },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '201': { description: 'Отзыв создан' },
                    '400': { description: 'Не заполнены обязательные поля или отзыв уже существует' },
                    '401': { description: 'Не авторизован' },
                    '404': { description: 'Товар не найден' },
                },
            },
        },
        '/api/reviews/:reviewId': {
            delete: {
                tags: ['Отзывы'],
                summary: 'Удалить отзыв',
                description: 'Удаляет свой отзыв (только для авторизованных)',
                parameters: [
                    {
                        name: 'reviewId',
                        in: 'path',
                        required: true,
                        description: 'ID отзыва',
                        schema: { type: 'string' },
                    },
                ],
                responses: {
                    '200': { description: 'Отзыв удалён' },
                    '401': { description: 'Не авторизован' },
                    '403': { description: 'Можно удалить только свой отзыв' },
                    '404': { description: 'Отзыв не найден' },
                },
            },
        },
        '/api/admin/images': {
            get: {
                tags: ['Администрирование'],
                summary: 'Список изображений из галереи',
                description: 'Возвращает массив имён файлов изображений из папки /images',
                responses: {
                    '200': {
                        description: 'Массив имён файлов',
                        content: {
                            'application/json': {
                                schema: {
                                    type: 'array',
                                    items: { type: 'string', example: 'hudi1.jpg' },
                                },
                            },
                        },
                    },
                    '403': { description: 'Доступ запрещён' },
                },
            },
        },
        '/api/admin/products': {
            post: {
                tags: ['Администрирование'],
                summary: 'Создание товара',
                description: 'Создаёт новый товар в каталоге (только для администратора)',
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['title', 'price', 'category'],
                                properties: {
                                    title: { type: 'string', example: 'Новый худи' },
                                    description: { type: 'string', example: 'Описание товара' },
                                    price: { type: 'number', example: 150 },
                                    category: { type: 'string', example: 'одежда' },
                                    image: { type: 'string', example: '/images/hudi1.jpg' },
                                    count: { type: 'number', example: 10 },
                                    tags: { type: 'array', items: { type: 'string' }, example: ['одежда', 'худи'] },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '201': { description: 'Товар создан' },
                    '400': { description: 'Не заполнены обязательные поля' },
                    '403': { description: 'Доступ запрещён' },
                },
            },
        },
        '/api/admin/products/{id}': {
            put: {
                tags: ['Администрирование'],
                summary: 'Редактирование товара',
                description: 'Обновляет данные существующего товара (только для администратора)',
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        description: 'ID товара',
                        schema: { type: 'string' },
                    },
                ],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                properties: {
                                    title: { type: 'string' },
                                    description: { type: 'string' },
                                    price: { type: 'number' },
                                    category: { type: 'string' },
                                    image: { type: 'string' },
                                    count: { type: 'number' },
                                    tags: { type: 'array', items: { type: 'string' } },
                                },
                            },
                        },
                    },
                },
                responses: {
                    '200': { description: 'Товар обновлён' },
                    '404': { description: 'Товар не найден' },
                    '403': { description: 'Доступ запрещён' },
                },
            },
            delete: {
                tags: ['Администрирование'],
                summary: 'Удаление товара',
                description: 'Удаляет товар из каталога (только для администратора)',
                parameters: [
                    {
                        name: 'id',
                        in: 'path',
                        required: true,
                        description: 'ID товара',
                        schema: { type: 'string' },
                    },
                ],
                responses: {
                    '200': { description: 'Товар удалён' },
                    '404': { description: 'Товар не найден' },
                    '403': { description: 'Доступ запрещён' },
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
        res.status(500).json({ message: msg(req, "product.read_error") });
    }
});

app.post('/api/register', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: msg(req, "auth.fill_all") });

    const users = await db.read('users');
    if (users.find((u: any) => u.email === email)) {
        return res.status(400).json({ message: msg(req, "auth.user_exists") });
    }

    const newUser = { id: Date.now().toString(), email, password, role: 'user' };
    users.push(newUser);
    await db.write('users', users);

    setSafeCookie(res, email);
    res.status(201).json({ message: msg(req, "auth.register_success") });
});

/**
 * POST /api/login
 * Авторизация пользователя.
 * Если переданы учётные данные администратора (admin@admin / admin123),
 * устанавливается дополнительная cookie сессии администратора (30 мин).
 *
 * @name LoginUser
 * @route {POST} /api/login
 * @bodyparam {string} email - Email пользователя
 * @bodyparam {string} password - Пароль пользователя
 * @response {Object} 200 - Сообщение об успешном входе, isAdmin: true для админа
 * @response {Object} 401 - Неверный логин или пароль
 */
app.post('/api/login', async (req, res) => {
    const { email, password } = req.body;

    const isAdmin = (email === ADMIN_EMAIL && password === ADMIN_PASSWORD);

    if (!isAdmin) {
        const users = await db.read('users');
        const user = users.find((u: any) => u.email === email && u.password === password);
        if (!user) return res.status(401).json({ message: msg(req, "auth.wrong_credentials") });
    }

    setSafeCookie(res, email);
    if (isAdmin) {
        setAdminCookie(res);
    }

    res.json({ message: msg(req, "auth.login_success"), isAdmin });
});

/**
 * POST /api/logout
 * Выход из системы (очистка cookie сессии и админ-сессии).
 *
 * @name LogoutUser
 * @route {POST} /api/logout
 * @response {Object} 200 - Сообщение о выходе
 */
app.post('/api/logout', (req, res) => {
    clearSafeCookie(res);
    clearAdminCookie(res);
    res.json({ message: msg(req, "auth.logout") });
});

/**
 * GET /api/check-auth
 * Проверка статуса авторизации пользователя.
 * Возвращает isAdmin: true, если активна сессия администратора.
 *
 * @name CheckAuth
 * @route {GET} /api/check-auth
 * @response {boolean} authorized - Авторизован ли пользователь
 * @response {string} [email] - Email пользователя (если авторизован)
 * @response {boolean} isAdmin - Является ли пользователь админом
 */
app.get('/api/check-auth', (req, res) => {
    const sessionId = req.cookies[SESSION_COOKIE_NAME];
    const adminSession = req.cookies[ADMIN_COOKIE_NAME];
    if (sessionId) {
        res.json({ authorized: true, email: sessionId, isAdmin: !!adminSession });
    } else {
        res.json({ authorized: false, isAdmin: false });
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
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.unauthorized") });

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
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.login_required") });

    const { productId } = req.body;
    const products = await db.read('products');
    const allCarts = await db.read('carts');
    
    const product = products.find((p: any) => p.id === productId);
    if (!product) return res.status(404).json({ message: msg(req, "cart.product_not_found") });

    let userCart = allCarts.find((c: any) => c.userId === userEmail);
    if (!userCart) {
        userCart = { userId: userEmail, items: [] };
        allCarts.push(userCart);
    }

    const existingItem = userCart.items.find((i: any) => i.product.id === productId);
    if (existingItem) {
        if (existingItem.quantity >= product.count) {
            return res.status(400).json({ message: msg(req, "cart.not_enough_stock", { count: product.count }) });
        }
        existingItem.quantity += 1;
    } else {
        if (product.count < 1) return res.status(400).json({ message: msg(req, "cart.out_of_stock") });
        userCart.items.push({ product, quantity: 1 });
    }

    await db.write('carts', allCarts);
    res.json({ message: msg(req, "cart.added") });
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
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.unauthorized") });

    const { productId, action } = req.body; 
    const allCarts = await db.read('carts');
    const allProducts = await db.read('products');
    const userCart = allCarts.find((c: any) => c.userId === userEmail);

    if (!userCart) return res.status(404).json({ message: msg(req, "cart.empty") });

    const item = userCart.items.find((i: any) => i.product.id === productId);
    const product = allProducts.find((p: any) => p.id === productId);
    if (!item || !product) return res.status(404).json({ message: msg(req, "cart.product_not_found") });

    if (action === 'increase') {
        if (item.quantity >= product.count) {
            return res.status(400).json({ message: msg(req, "cart.max_stock", { count: product.count }) });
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
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.unauthorized") });

    const { productId } = req.params;
    const allCarts = await db.read('carts');
    const userCart = allCarts.find((c: any) => c.userId === userEmail);

    if (userCart) {
        userCart.items = userCart.items.filter((i: any) => i.product.id !== productId);
        await db.write('carts', allCarts);
    }
        res.json({ message: msg(req, "cart.removed"), cart: userCart });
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
    if (!userEmail) return res.status(401).json({ message: msg(req, "order.unauthorized") });

    const { phone, email, address, payment } = req.body;

    const allCarts = await db.read('carts');
    const allProducts = await db.read('products');
    const allOrders = await db.read('orders');

    const userCart = allCarts.find((c: any) => c.userId === userEmail);

    if (!userCart || userCart.items.length === 0) {
        return res.status(400).json({ message: msg(req, "order.cart_empty") });
    }

    for (const item of userCart.items) {
        const product = allProducts.find((p: any) => p.id === item.product.id);
        if (!product || product.count < item.quantity) {
            return res.status(400).json({
                message: msg(req, "order.not_enough", { title: item.product.title })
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
            address: address || msg(req, "delivery.not_specified"),
            payment: payment || msg(req, "delivery.not_specified")
        }
    };

    allOrders.push(newOrder);
    userCart.items = [];

    await db.write('orders', allOrders);
    await db.write('products', allProducts);
    await db.write('carts', allCarts);

    res.json({ message: msg(req, "order.success"), order: newOrder });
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
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.unauthorized") });

    try {
        const allOrders = await db.read('orders');
        const userOrders = allOrders.filter((o: any) => o.userId === userEmail);
        res.json(userOrders);
    } catch (error) {
        res.status(500).json({ message: msg(req, "order.read_error") });
    }
});

app.post('/api/like', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.unauthorized") });

    const { productId } = req.body;
    if (!productId) return res.status(400).json({ message: "productId обязателен" });

    const products = await db.read('products');
    const product = products.find((p: any) => p.id === productId);
    if (!product) return res.status(404).json({ message: msg(req, "cart.product_not_found") });

    await recordLike(userEmail, product);
    res.json({ message: "ok" });
});

app.post('/api/unlike', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.unauthorized") });

    const { productId } = req.body;
    if (!productId) return res.status(400).json({ message: "productId обязателен" });

    const products = await db.read('products');
    const product = products.find((p: any) => p.id === productId);
    if (!product) return res.status(404).json({ message: msg(req, "cart.product_not_found") });

    await recordUnlike(userEmail, product);
    res.json({ message: "ok" });
});

app.post('/api/view', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.unauthorized") });

    const { productId } = req.body;
    if (!productId) return res.status(400).json({ message: "productId обязателен" });

    const products = await db.read('products');
    const product = products.find((p: any) => p.id === productId);
    if (!product) return res.status(404).json({ message: msg(req, "cart.product_not_found") });

    await recordView(userEmail, product);
    res.json({ message: "ok" });
});

app.get('/api/recommendations', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.unauthorized") });

    try {
        const products = await db.read('products');
        const recommended = await getRecommendations(userEmail, products);
        res.json(recommended);
    } catch (error) {
        res.status(500).json({ message: "Ошибка при получении рекомендаций" });
    }
});

app.get('/api/products/mixed', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) {
        const products = await db.read('products');
        return res.json(products);
    }

    try {
        const products = await db.read('products');
        const recommended = await getRecommendations(userEmail, products);
        const mixed = mixWithRecommendations(products, recommended);
        res.json(mixed);
    } catch (error) {
        const products = await db.read('products');
        res.json(products);
    }
});

// ==================== ОТЗЫВЫ И ОЦЕНКИ ====================

/**
 * GET /api/reviews/:productId
 * Получение всех отзывов для товара.
 *
 * @name GetReviews
 * @route {GET} /api/reviews/:productId
 * @routeparam {string} productId - ID товара
 * @response {Review[]} 200 - Массив отзывов
 * @response {Object} 404 - Товар не найден
 */
app.get('/api/reviews/:productId', async (req, res) => {
    const { productId } = req.params;

    const products = await db.read('products');
    const product = products.find((p: any) => p.id === productId);
    if (!product) return res.status(404).json({ message: msg(req, "cart.product_not_found") });

    const allReviews = await db.read('reviews');
    const productReviews = (allReviews as any[]).filter((r: any) => r.productId === productId);
    res.json(productReviews);
});

/**
 * POST /api/reviews
 * Добавление отзыва и оценки к товару (только для авторизованных).
 *
 * @name AddReview
 * @route {POST} /api/reviews
 * @bodyparam {string} productId - ID товара
 * @bodyparam {number} rating - Оценка (1-5)
 * @bodyparam {string} comment - Текст комментария
 * @response {Object} 201 - Отзыв создан
 * @response {Object} 400 - Не заполнены обязательные поля
 * @response {Object} 401 - Не авторизован
 * @response {Object} 404 - Товар не найден
 */
app.post('/api/reviews', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.unauthorized") });

    const { productId, rating, comment } = req.body;
    if (!productId || !rating) {
        return res.status(400).json({ message: "productId и rating обязательны" });
    }

    const products = await db.read('products');
    const product = products.find((p: any) => p.id === productId);
    if (!product) return res.status(404).json({ message: msg(req, "cart.product_not_found") });

    const allReviews = await db.read('reviews') as any[];

    // Проверяем, не оставлял ли пользователь уже отзыв
    const existingIndex = allReviews.findIndex((r: any) => r.productId === productId && r.userId === userEmail);
    if (existingIndex !== -1) {
        return res.status(400).json({ message: msg(req, "review.already_exists") });
    }

    const newReview = {
        id: Date.now().toString(),
        productId,
        userId: userEmail,
        userName: userEmail,
        rating: Math.min(5, Math.max(1, Number(rating))),
        comment: comment || '',
        date: new Date().toLocaleString('ru-RU')
    };

    allReviews.push(newReview);
    await db.write('reviews', allReviews);

    res.status(201).json({ message: msg(req, "review.created"), review: newReview });
});

/**
 * DELETE /api/reviews/:reviewId
 * Удаление своего отзыва (только для авторизованных).
 *
 * @name DeleteReview
 * @route {DELETE} /api/reviews/:reviewId
 * @routeparam {string} reviewId - ID отзыва
 * @response {Object} 200 - Отзыв удалён
 * @response {Object} 401 - Не авторизован
 * @response {Object} 403 - Можно удалить только свой отзыв
 * @response {Object} 404 - Отзыв не найден
 */
app.delete('/api/reviews/:reviewId', async (req, res) => {
    const userEmail = req.cookies[SESSION_COOKIE_NAME];
    if (!userEmail) return res.status(401).json({ message: msg(req, "auth.unauthorized") });

    const { reviewId } = req.params;
    const allReviews = await db.read('reviews') as any[];
    const index = allReviews.findIndex((r: any) => r.id === reviewId);

    if (index === -1) {
        return res.status(404).json({ message: msg(req, "review.not_found") });
    }

    if (allReviews[index].userId !== userEmail) {
        return res.status(403).json({ message: msg(req, "review.forbidden") });
    }

    allReviews.splice(index, 1);
    await db.write('reviews', allReviews);
    res.json({ message: msg(req, "review.deleted") });
});

// ==================== АДМИНСКИЕ API ====================

/**
 * POST /api/admin/login
 * Вход администратора (устаревший, используйте /api/login).
 * @deprecated Используйте POST /api/login с учётными данными администратора.
 */
app.post('/api/admin/login', (req, res) => {
    const { email, password } = req.body;
    if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
        setAdminCookie(res);
        res.json({ message: msg(req, "admin.login_success") });
    } else {
        res.status(401).json({ message: msg(req, "admin.wrong_credentials") });
    }
});

/**
 * POST /api/admin/logout
 * Выход администратора (устаревший, используйте /api/logout).
 * @deprecated Используйте POST /api/logout — он очищает и админ-сессию тоже.
 */
app.post('/api/admin/logout', (req, res) => {
    clearAdminCookie(res);
    res.json({ message: msg(req, "admin.logout") });
});

/**
 * GET /api/admin/check
 * Проверка сессии администратора.
 */
app.get('/api/admin/check', (req, res) => {
    const adminSession = req.cookies[ADMIN_COOKIE_NAME];
    res.json({ isAdmin: !!adminSession });
});

/**
 * GET /api/admin/images
 * Получение списка доступных изображений из галереи.
 */
app.get('/api/admin/images', requireAdmin, (req, res) => {
    const imagesDir = path.join(__dirname, '../client/images');
    try {
        const files = fs.readdirSync(imagesDir);
        const images = files.filter(f =>
            /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(f)
        );
        res.json(images);
    } catch (error) {
        res.json([]);
    }
});

/**
 * POST /api/admin/products
 * Создание нового товара (только админ).
 */
app.post('/api/admin/products', requireAdmin, async (req, res) => {
    const { title, description, price, category, image, count, tags } = req.body;

    if (!title || !price || !category) {
        return res.status(400).json({ message: msg(req, "admin.fill_required") });
    }

    const products = await db.read('products');
    const newProduct = {
        id: Date.now().toString(),
        title,
        description: description || '',
        price: Number(price),
        category,
        inStock: Number(count) > 0,
        count: Number(count) || 0,
        image: image || '/images/default.jpg',
        tags: Array.isArray(tags) ? tags : []
    };

    products.push(newProduct);
    await db.write('products', products);

    res.status(201).json({ message: msg(req, "admin.product_created"), product: newProduct });
});

/**
 * PUT /api/admin/products/:id
 * Редактирование товара (только админ).
 */
app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;
    const { title, description, price, category, image, count, tags } = req.body;

    const products = await db.read('products');
    const product = products.find((p: any) => p.id === id);

    if (!product) {
        return res.status(404).json({ message: msg(req, "admin.product_not_found") });
    }

    if (title) product.title = title;
    if (description !== undefined) product.description = description;
    if (price !== undefined) product.price = Number(price);
    if (category) product.category = category;
    if (image) product.image = image;
    if (count !== undefined) {
        product.count = Number(count);
        product.inStock = product.count > 0;
    }
    if (Array.isArray(tags)) product.tags = tags;

    await db.write('products', products);
    res.json({ message: msg(req, "admin.product_updated"), product });
});

/**
 * DELETE /api/admin/products/:id
 * Удаление товара (только админ).
 */
app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    const { id } = req.params;
    const products = await db.read('products');
    const index = products.findIndex((p: any) => p.id === id);

    if (index === -1) {
        return res.status(404).json({ message: msg(req, "admin.product_not_found") });
    }

    products.splice(index, 1);
    await db.write('products', products);
    res.json({ message: msg(req, "admin.product_deleted") });
});

app.listen(PORT, () => {
    console.log(`СЕРВЕР ЗАПУЩЕН: http://localhost:${PORT}`);
    console.log(`SWAGGER DOCS: http://localhost:${PORT}/api-docs`);
});