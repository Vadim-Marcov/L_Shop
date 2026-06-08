/**
 * @typedef {Object} Product
 * @property {string} id - Уникальный идентификатор товара
 * @property {string} title - Название товара
 * @property {string} description - Описание товара
 * @property {number} price - Цена товара
 * @property {string} category - Категория товара
 * @property {boolean} inStock - Наличие на складе
 * @property {number} count - Количество на складе
 * @property {string} image - Путь к изображению
 * @property {string[]} tags - Массив тегов товара
 */

/**
 * @typedef {Object} CartItem
 * @property {Product} product - Товар
 * @property {number} quantity - Количество в корзине
 */

/**
 * @typedef {Object} Cart
 * @property {string} userId - Email пользователя
 * @property {CartItem[]} items - Массив товаров в корзине
 */

/**
 * @typedef {Object} Order
 * @property {string} id - Уникальный идентификатор заказа
 * @property {string} userId - Email пользователя
 * @property {CartItem[]} items - Товары в заказе
 * @property {number} totalPrice - Общая стоимость
 * @property {string} date - Дата заказа
 * @property {'pending'|'completed'} status - Статус заказа
 * @property {Object} deliveryDetails - Детали доставки
 * @property {string} deliveryDetails.phone - Телефон
 * @property {string} deliveryDetails.email - Email
 * @property {string} deliveryDetails.address - Адрес
 * @property {string} deliveryDetails.payment - Способ оплаты
 */

/**
 * @typedef {Object} AuthResponse
 * @property {boolean} authorized - Авторизован ли пользователь
 * @property {string} [email] - Email пользователя
 */

/**
 * @typedef {Object} MessageResponse
 * @property {string} message - Сообщение от сервера
 */

/**
 * @typedef {Object} ProductResponse
 * @property {string} message - Сообщение от сервера
 * @property {Product} product - Объект товара
 */

/**
 * @typedef {Object} AdminCheckResponse
 * @property {boolean} isAdmin - Является ли пользователь админом
 */

import { catalogHTML } from './pages/catalogTemplate.js';
import { getAuthHTML } from './pages/authTemplate.js';
import { cartHTML } from './pages/cartTemplate.js';
import { deliveryHTML } from './pages/deliveryTemplate.js';
import { getAdminProductFormHTML } from './pages/adminProductForm.js';
import { getProductPageHTML } from './pages/productPage.js';
import { initLanguage, confirmLanguage, switchLanguage, t, getCurrentLang, getCurrentCountry } from './i18n/i18n.js';

/** @type {HTMLElement} */
const appContainer = document.getElementById('app');
const DELIVERY_COST = 10;
let isDeliveryRequired = false;
let sessionConfirmed = false;
/** @type {Set<string>} */
let likedProductIds = new Set();
let isAdmin = false;

/**
 * Отображение всплывающей плашки выбора языка.
 *
 * @param {string} lang - Определённый язык ("ru" или "en")
 * @param {string} country - Определённая страна пользователя
 * @param {function} onConfirm - Колбэк при подтверждении языка
 * @param {function} onSwitch - Колбэк при переключении языка
 * @returns {void}
 */
function showLangBanner(lang, country, onConfirm, onSwitch) {
    const banner = document.getElementById('lang-banner');
    const text = document.getElementById('lang-banner-text');
    const confirmBtn = document.getElementById('lang-confirm');
    const switchBtn = document.getElementById('lang-switch');
    const closeBtn = document.getElementById('lang-close');

    if (!banner || !text || !confirmBtn || !switchBtn) return;

    if (lang === 'ru') {
        text.textContent = `Вы из ${country}?`;
        confirmBtn.textContent = 'Да, русский';
        switchBtn.textContent = 'English';
    } else {
        text.textContent = `You from ${country}?`;
        confirmBtn.textContent = 'Yes, English';
        switchBtn.textContent = 'Русский';
    }

    confirmBtn.onclick = () => {
        onConfirm();
        banner.style.display = 'none';
        sessionConfirmed = true;
    };

    switchBtn.onclick = () => {
        onSwitch();
        banner.style.display = 'none';
        sessionConfirmed = true;
    };

    if (closeBtn) {
        closeBtn.onclick = () => {
            banner.style.display = 'none';
        };
    }

    banner.style.display = 'block';
}

/**
 * Обновление текстов навигации в соответствии с текущим языком.
 * Обновляет подписи кнопок: Каталог, Корзина, Профиль/Войти, Админ.
 *
 * @returns {void}
 */
function applyPageTexts() {
    const navAuthBtn = document.getElementById('nav-auth');
    if (navAuthBtn) {
        navAuthBtn.textContent = navAuthBtn.dataset.auth === 'true' ? t('nav.profile') : t('nav.auth');
    }
    const navCatalog = document.getElementById('nav-catalog');
    if (navCatalog) navCatalog.textContent = t('nav.catalog');
    const navCart = document.getElementById('nav-cart');
    if (navCart) navCart.textContent = t('nav.cart');
}

/**
 * Проверка статуса админ-сессии через API.
 * Обновляет глобальную переменную isAdmin.
 *
 * @async
 * @returns {Promise<boolean>} true если текущая сессия — админ
 */
async function checkAdmin() {
    try {
        const response = await fetch('/api/admin/check');
        /** @type {AdminCheckResponse} */
        const data = await response.json();
        isAdmin = data.isAdmin;
        return data.isAdmin;
    } catch (err) {
        isAdmin = false;
        return false;
    }
}

/**
 * Навигация между страницами приложения.
 * Очищает контейнер и рендерит выбранную страницу.
 * Перед рендером обновляет статус авторизации и админ-сессии.
 *
 * @async
 * @param {string} page - Название страницы: "catalog", "auth", "cart", "delivery", "admin-login", "admin-form"
 * @returns {Promise<void>}
 */
export async function navigateTo(page) {
    appContainer.innerHTML = '';
    const authStatus = await checkAuth();
    await checkAdmin();

    const navAuthBtn = document.getElementById('nav-auth');
    if (navAuthBtn) {
        navAuthBtn.dataset.auth = authStatus.authorized ? 'true' : 'false';
        navAuthBtn.textContent = authStatus.authorized ? t('nav.profile') : t('nav.auth');
    }

    if (page === 'catalog') {
        appContainer.innerHTML = catalogHTML(t, isAdmin);
        loadProducts();
        if (isAdmin) {
            document.getElementById('admin-add-product-btn')?.addEventListener('click', () => {
                renderAdminProductForm(null);
            });
        }
    }
    else if (page === 'auth') {
        if (authStatus.authorized) {
            renderProfile(authStatus.email);
        } else {
            switchAuthMode('login');
        }
    }
    else if (page === 'cart') {
        appContainer.innerHTML = cartHTML(t);
        renderCart(authStatus.authorized);
    }
    else if (page === 'delivery') {
        appContainer.innerHTML = deliveryHTML(t);
        setupDeliveryPage();
    }
    else if (page === 'admin-form') {
        await renderAdminProductForm();
    }
}

/**
 * Проверка статуса авторизации пользователя через API.
 *
 * @async
 * @returns {Promise<AuthResponse>} Статус авторизации
 */
async function checkAuth() {
    try {
        const response = await fetch('/api/check-auth', {
            headers: { 'Accept-Language': getCurrentLang() }
        });
        return await response.json();
    } catch (err) {
        return { authorized: false };
    }
}

/**
 * Переключение между формами входа и регистрации.
 * Рендерит выбранную форму и привязывает обработчики.
 *
 * @param {string} mode - Режим: "login" или "register"
 * @returns {void}
 */
function switchAuthMode(mode) {
    appContainer.innerHTML = getAuthHTML(mode, t);
    setupAuthForms();
}

/**
 * Загрузка товаров с сервера и отображение каталога с фильтрацией.
 * Для авторизованных пользователей загружает каталог с рекомендациями.
 * Для админа на каждой карточке добавляются кнопки «Редактировать» и «Удалить».
 * Поддерживает поиск, фильтр по категории, сортировку по цене и фильтр по наличию.
 *
 * @async
 * @returns {Promise<void>}
 */
async function loadProducts() {
    const container = document.getElementById('products-container');
    if (!container) return;

    const searchInput = document.getElementById('search-input');
    const categorySelect = document.getElementById('category-filter');
    const sortPriceSelect = document.getElementById('sort-price');
    const stockCheckbox = document.getElementById('stock-filter');

    try {
        const authStatus = await checkAuth();
        /** @type {Product[]} */
        let allProducts;

        if (authStatus.authorized) {
            const response = await fetch('/api/products/mixed', {
                headers: { 'Accept-Language': getCurrentLang() }
            });
            allProducts = await response.json();
        } else {
            const response = await fetch('/api/products', {
                headers: { 'Accept-Language': getCurrentLang() }
            });
            allProducts = await response.json();
        }

        /**
         * Применение всех фильтров и сортировки к списку товаров.
         * Вызывает render() с отфильтрованными данными.
         *
         * @returns {void}
         */
        const applyAllFilters = () => {
            let filtered = [...allProducts];
            const query = searchInput ? searchInput.value.toLowerCase() : '';

            if (query) {
                filtered = filtered.filter(p =>
                    p.title.toLowerCase().includes(query) ||
                    p.description.toLowerCase().includes(query)
                );
            }

            const category = categorySelect ? categorySelect.value : 'all';
            if (category !== 'all') filtered = filtered.filter(p => p.category === category);

            if (stockCheckbox && stockCheckbox.checked) filtered = filtered.filter(p => p.inStock === true);

            const sortOrder = sortPriceSelect ? sortPriceSelect.value : '';
            if (sortOrder === 'low') filtered.sort((a, b) => a.price - b.price);
            else if (sortOrder === 'high') filtered.sort((a, b) => b.price - a.price);

            render(filtered);
        };

        /**
         * Рендер карточек товаров в контейнер.
         * Для админа добавляет кнопки редактирования и удаления.
         *
         * @param {Product[]} data - Массив товаров для отображения
         * @returns {void}
         */
        const render = (data) => {
            container.innerHTML = data.map(p => {
                const isLiked = likedProductIds.has(p.id);
                const adminButtons = isAdmin ? `
                    <div class="admin-card-actions">
                        <button class="btn btn-icon btn-edit" data-id="${p.id}" title="${t('admin.edit_btn')}">${t('admin.edit_btn')}</button>
                        <button class="btn btn-icon btn-delete" data-id="${p.id}" title="${t('admin.delete_btn')}">${t('admin.delete_btn')}</button>
                    </div>
                ` : '';
                return `
                <div class="product-card" data-product-id="${p.id}" style="opacity: ${p.inStock ? 1 : 0.6}">
                    <img src="${p.image}" alt="${p.title}" class="product-img">
                    <h3 data-title>${p.title}</h3>
                    <p>${p.description}</p>
                    <p><strong><span data-price>${p.price}</span> ${t('currency')}</strong></p>
                    <div class="product-card-actions">
                        <button class="btn btn-primary buy-btn" data-id="${p.id}" ${!p.inStock ? 'disabled' : ''}>
                            ${p.inStock ? t('catalog.add_to_cart') : t('catalog.waiting')}
                        </button>
                        <button class="btn btn-icon like-btn ${isLiked ? 'liked' : ''}" data-id="${p.id}" title="Нравится">
                            ${isLiked ? '❤️' : '🤍'}
                        </button>
                    </div>
                    ${adminButtons}
                </div>
            `}).join('');
            setupBuyButtons();
            setupLikeButtons();
            setupAdminCardButtons();

            // Клик по карточке товара → страница товара с отзывами
            container.querySelectorAll('.product-card').forEach(card => {
                card.style.cursor = 'pointer';
                card.addEventListener('click', (e) => {
                    // Не открывать при клике на кнопки
                    if (e.target.closest('button')) return;
                    renderProductPage(card.dataset.productId);
                });
            });
        };

        if (searchInput) searchInput.addEventListener('input', applyAllFilters);
        if (categorySelect) categorySelect.addEventListener('change', applyAllFilters);
        if (sortPriceSelect) sortPriceSelect.addEventListener('change', applyAllFilters);
        if (stockCheckbox) stockCheckbox.addEventListener('change', applyAllFilters);

        render(allProducts);
    } catch (err) {
        container.innerHTML = `<p>${t('catalog.load_error')}</p>`;
    }
}

/**
 * Привязка обработчиков к кнопкам админа на карточках товаров.
 * Кнопка «Редактировать» → переход на форму редактирования.
 * Кнопка «Удалить» → подтверждение + DELETE-запрос.
 *
 * @returns {void}
 */
function setupAdminCardButtons() {
    document.querySelectorAll('.btn-edit').forEach(btn => {
        btn.onclick = async (e) => {
            e.stopPropagation();
            const productId = btn.dataset.id;
            await renderAdminProductForm(productId);
        };
    });

    document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.onclick = async (e) => {
            e.stopPropagation();
            if (!confirm(t('admin.delete_confirm'))) return;
            const productId = btn.dataset.id;
            try {
                const res = await fetch(`/api/admin/products/${productId}`, {
                    method: 'DELETE',
                    headers: { 'Accept-Language': getCurrentLang() }
                });
                if (res.ok) {
                    navigateTo('catalog');
                } else {
                    /** @type {MessageResponse} */
                    const data = await res.json();
                    alert(data.message);
                }
            } catch (err) {
                alert('Ошибка сети');
            }
        };
    });
}

/**
 * Загрузка и отображение страницы товара с отзывами.
 * Загружает товар, отзывы, рассчитывает среднюю оценку.
 * Рендерит страницу и привязывает обработчики для формы отзыва.
 *
 * @async
 * @param {string} productId - ID товара
 * @returns {Promise<void>}
 */
async function renderProductPage(productId) {
    try {
        const authStatus = await checkAuth();
        window._currentUserEmail = authStatus.email || '';

        const [prodRes, reviewsRes] = await Promise.all([
            fetch('/api/products', { headers: { 'Accept-Language': getCurrentLang() } }),
            fetch(`/api/reviews/${productId}`, { headers: { 'Accept-Language': getCurrentLang() } })
        ]);

        /** @type {Product[]} */
        const products = await prodRes.json();
        const product = products.find(p => p.id === productId);

        if (!product) {
            appContainer.innerHTML = `<p>${t('catalog.load_error')}</p>`;
            return;
        }

        /** @type {Array} */
        const reviews = await reviewsRes.json();
        const avgRating = reviews.length > 0
            ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
            : 0;

        const userReviewed = authStatus.authorized && reviews.some(r => r.userId === authStatus.email);

        appContainer.innerHTML = getProductPageHTML(t, product, reviews, avgRating, authStatus.authorized, isAdmin, userReviewed);

        document.getElementById('back-to-catalog')?.addEventListener('click', () => navigateTo('catalog'));

        // Кнопка "В корзину" на странице товара
        document.querySelector('.buy-btn')?.addEventListener('click', async () => {
            if (!authStatus.authorized) { navigateTo('auth'); return; }
            const res = await fetch('/api/cart', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
                body: JSON.stringify({ productId })
            });
            const data = await res.json();
            alert(data.message);
        });

        // Админские кнопки
        if (isAdmin) {
            document.querySelector('.btn-edit')?.addEventListener('click', () => renderAdminProductForm(productId));
            document.querySelector('.btn-delete')?.addEventListener('click', async () => {
                if (!confirm(t('admin.delete_confirm'))) return;
                const res = await fetch(`/api/admin/products/${productId}`, {
                    method: 'DELETE',
                    headers: { 'Accept-Language': getCurrentLang() }
                });
                if (res.ok) navigateTo('catalog');
            });
        }

        // Звёзды рейтинга
        const ratingStars = document.querySelectorAll('.rating-star');
        const ratingInput = document.getElementById('review-rating');
        ratingStars.forEach(star => {
            star.addEventListener('click', () => {
                const val = Number(star.dataset.value);
                ratingInput.value = val;
                ratingStars.forEach((s, i) => {
                    s.textContent = i < val ? '★' : '☆';
                    s.classList.toggle('active', i < val);
                });
            });
        });

        // Удаление своего отзыва
        document.querySelectorAll('.review-delete-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const reviewId = btn.dataset.reviewId;
                if (!confirm(t('review.delete_confirm') || 'Удалить отзыв?')) return;
                const res = await fetch(`/api/reviews/${reviewId}`, {
                    method: 'DELETE',
                    headers: { 'Accept-Language': getCurrentLang() }
                });
                if (res.ok) renderProductPage(productId);
            });
        });

        // Форма отзыва
        const reviewForm = document.getElementById('review-form');
        if (reviewForm) {
            reviewForm.onsubmit = async (e) => {
                e.preventDefault();
                const rating = Number(document.getElementById('review-rating').value);
                const comment = document.getElementById('review-comment').value;
                if (rating < 1) { alert(t('reviews.rating') + ' 1-5'); return; }

                const res = await fetch('/api/reviews', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
                    body: JSON.stringify({ productId, rating, comment })
                });

                if (res.ok) {
                    renderProductPage(productId);
                } else {
                    const data = await res.json();
                    alert(data.message);
                }
            };
        }
    } catch (err) {
        console.error('Ошибка загрузки товара:', err);
        appContainer.innerHTML = `<p>${t('catalog.load_error')}</p>`;
    }
}

/**
 * Привязка обработчиков событий к кнопкам "В корзину".
 * Отправляет POST-запрос на сервер для добавления товара в корзину.
 * Для авторизованных также записывает просмотр товара.
 *
 * @returns {void}
 */
function setupBuyButtons() {
    document.querySelectorAll('.buy-btn').forEach(btn => {
        btn.onclick = async () => {
            const authStatus = await checkAuth();
            if (authStatus.authorized) {
                try {
                    await fetch('/api/view', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
                        body: JSON.stringify({ productId: btn.dataset.id })
                    });
                } catch (err) {
                    console.error('Ошибка записи просмотра:', err);
                }
            }

            const res = await fetch('/api/cart', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
                body: JSON.stringify({ productId: btn.dataset.id })
            });
            /** @type {MessageResponse} */
            const data = await res.json();
            alert(data.message);
            if (res.status === 401) navigateTo('auth');
        };
    });
}

/**
 * Привязка обработчиков к кнопкам лайка.
 * Переключает состояние лайка (like/unlike) и отправляет запрос на сервер.
 * Если пользователь не авторизован — перенаправляет на страницу входа.
 *
 * @returns {void}
 */
function setupLikeButtons() {
    document.querySelectorAll('.like-btn').forEach(btn => {
        btn.onclick = async (e) => {
            e.stopPropagation();
            const productId = btn.dataset.id;
            const authStatus = await checkAuth();
            if (!authStatus.authorized) {
                navigateTo('auth');
                return;
            }

            const isLiked = likedProductIds.has(productId);

            try {
                if (isLiked) {
                    const res = await fetch('/api/unlike', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
                        body: JSON.stringify({ productId })
                    });
                    if (res.ok) {
                        likedProductIds.delete(productId);
                        btn.textContent = '🤍';
                        btn.classList.remove('liked');
                    }
                } else {
                    const res = await fetch('/api/like', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
                        body: JSON.stringify({ productId })
                    });
                    if (res.ok) {
                        likedProductIds.add(productId);
                        btn.textContent = '❤️';
                        btn.classList.add('liked');
                    }
                }
            } catch (err) {
                console.error('Ошибка при лайке:', err);
            }
        };
    });
}

/**
 * Отображение корзины пользователя.
 * Загружает данные корзины с сервера и рендерит список товаров.
 * Управляет чекбоксом доставки и расчётом итоговой суммы.
 *
 * @async
 * @param {boolean} isAuthorized - Авторизован ли пользователь
 * @returns {Promise<void>}
 */
async function renderCart(isAuthorized) {
    const itemsContainer = document.getElementById('cart-items');
    const totalPriceEl = document.getElementById('total-price');
    const checkoutBtn = document.getElementById('checkout-btn');
    const deliveryCheckbox = document.getElementById('delivery-checkbox');

    if (!isAuthorized) {
        appContainer.innerHTML = `<div class="container"><h2>${t('cart.login_required')}</h2></div>`;
        return;
    }

    try {
        const res = await fetch('/api/cart', {
            headers: { 'Accept-Language': getCurrentLang() }
        });
        /** @type {Cart} */
        const cart = await res.json();
        const items = cart.items || [];

        if (items.length === 0) {
            if (itemsContainer) itemsContainer.innerHTML = `<h3>${t('cart.empty')}</h3>`;
            if (totalPriceEl) totalPriceEl.textContent = '0';
            if (checkoutBtn) checkoutBtn.disabled = true;
            return;
        }

        if (itemsContainer) {
            itemsContainer.innerHTML = items.map(i => `
                <div class="cart-item">
                    <span data-title="basket">${i.product.title} (${i.quantity} шт.)</span>
                    <span><b data-price="basket">${i.product.price * i.quantity}</b> ${t('currency')}</span>
                    <div>
                        <button class="btn btn-icon qty-btn" data-id="${i.product.id}" data-action="decrease">-</button>
                        <button class="btn btn-icon qty-btn" data-id="${i.product.id}" data-action="increase">+</button>
                        <button class="btn btn-icon btn-delete remove-btn" data-id="${i.product.id}">✕</button>
                    </div>
                </div>
            `).join('');
        }

        /**
         * Пересчёт итоговой суммы с учётом доставки.
         *
         * @returns {void}
         */
        const updateUI = () => {
            let sum = items.reduce((acc, i) => acc + (i.product.price * i.quantity), 0);
            if (deliveryCheckbox && deliveryCheckbox.checked) sum += DELIVERY_COST;
            if (totalPriceEl) totalPriceEl.textContent = sum;
            isDeliveryRequired = deliveryCheckbox ? deliveryCheckbox.checked : false;
        };

        if (deliveryCheckbox) deliveryCheckbox.onchange = updateUI;

        if (itemsContainer) {
            itemsContainer.querySelectorAll('.qty-btn').forEach(btn => {
                btn.onclick = () => updateCartItem(btn.dataset.id, btn.dataset.action);
            });
            itemsContainer.querySelectorAll('.remove-btn').forEach(btn => {
                btn.onclick = () => updateCartItem(btn.dataset.id, 'remove');
            });
        }

        if (checkoutBtn) {
            checkoutBtn.disabled = false;
            checkoutBtn.onclick = () => navigateTo('delivery');
        }

        updateUI();
    } catch (err) { console.error(err); }
}

/**
 * Обновление элемента корзины (изменение количества или удаление).
 *
 * @async
 * @param {string} productId - ID товара
 * @param {'increase'|'decrease'|'remove'} action - Действие
 * @returns {Promise<void>}
 */
async function updateCartItem(productId, action) {
    if (action === 'remove') {
        await fetch(`/api/cart/${productId}`, {
            method: 'DELETE',
            headers: { 'Accept-Language': getCurrentLang() }
        });
    } else {
        await fetch('/api/cart', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
            body: JSON.stringify({ productId, action })
        });
    }
    renderCart(true);
}

/**
 * Настройка страницы оформления доставки.
 * Управляет видимостью поля адреса и обработкой формы заказа.
 *
 * @returns {void}
 */
function setupDeliveryPage() {
    const form = document.getElementById('delivery-form');
    const backBtn = document.getElementById('back-to-cart');
    const addressGroup = document.getElementById('address-group');
    const addressInput = document.getElementById('delivery-address-full');

    if (!isDeliveryRequired) {
        if (addressGroup) addressGroup.style.display = 'none';
        if (addressInput) addressInput.removeAttribute('required');
    } else {
        if (addressGroup) addressGroup.style.display = 'block';
        if (addressInput) addressInput.setAttribute('required', 'true');
    }

    if (backBtn) backBtn.onclick = () => navigateTo('cart');

    if (form) {
        form.onsubmit = async (e) => {
            e.preventDefault();

            const orderData = {
                phone: document.getElementById('delivery-phone').value,
                email: document.getElementById('delivery-email-confirm').value,
                address: isDeliveryRequired ? addressInput.value : "Самовывоз",
                payment: document.getElementById('payment-method').value
            };

            try {
                const res = await fetch('/api/orders', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
                    body: JSON.stringify(orderData)
                });

                if (res.ok) {
                    alert(t('delivery.order_success'));
                    navigateTo('auth');
                } else {
                    alert(t('delivery.order_error'));
                }
            } catch (err) { alert(t('delivery.network_error')); }
        };
    }
}

/**
 * Отображение личного кабинета пользователя.
 * Показывает email, кнопку выхода и список заказов.
 *
 * @async
 * @param {string} email - Email пользователя
 * @returns {Promise<void>}
 */
async function renderProfile(email) {
    appContainer.innerHTML = `
        <div class="profile-container">
            <h2>${t('profile.title')}</h2>
            <p>Email: <strong>${email}</strong></p>
            <button class="btn btn-primary" id="logout-btn">${t('profile.logout')}</button>
            <hr>
            <div id="user-orders-section"></div>
        </div>
    `;
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) logoutBtn.onclick = logout;
    renderOrders();
}

/**
 * Загрузка и отображение списка заказов пользователя.
 *
 * @async
 * @returns {Promise<void>}
 */
async function renderOrders() {
    const section = document.getElementById('user-orders-section');
    if (!section) return;
    try {
        const response = await fetch('/api/orders', {
            headers: { 'Accept-Language': getCurrentLang() }
        });
        /** @type {Order[]} */
        const orders = await response.json();
        const statusText = t('profile.status_pending');
        section.innerHTML = `<h3>${t('profile.orders_title')}</h3>` + (orders.length > 0
            ? orders.map(o => `<div class="order-card">${t('profile.order')} #${o.id} - ${o.totalPrice} ${t('currency')} (${statusText})</div>`).join('')
            : `<p>${t('profile.no_orders')}</p>`);
    } catch (err) { console.error(err); }
}

/**
 * Выход из аккаунта. Отправляет запрос на сервер и перенаправляет на каталог.
 *
 * @async
 * @returns {Promise<void>}
 */
async function logout() {
    await fetch('/api/logout', {
        method: 'POST',
        headers: { 'Accept-Language': getCurrentLang() }
    });
    navigateTo('catalog');
}

/**
 * Настройка обработчиков форм авторизации и регистрации.
 * Привязывает обработчики submit к формам входа и регистрации,
 * а также переключение между ними.
 *
 * @returns {void}
 */
function setupAuthForms() {
    const regForm = document.getElementById('register-form');
    const loginForm = document.getElementById('login-form');

    document.getElementById('to-register')?.addEventListener('click', (e) => { e.preventDefault(); switchAuthMode('register'); });
    document.getElementById('to-login')?.addEventListener('click', (e) => { e.preventDefault(); switchAuthMode('login'); });

    /**
     * Обработка отправки формы авторизации/регистрации.
     * При успешном входе проверяет, является ли пользователь админом.
     *
     * @async
     * @param {HTMLFormElement} form - Элемент формы
     * @param {'login'|'register'} mode - Режим: вход или регистрация
     * @returns {Promise<void>}
     */
    const handleAuth = async (form, mode) => {
        form.onsubmit = async (e) => {
            e.preventDefault();
            const email = form.querySelector('input[type="email"]').value;
            const password = form.querySelector('input[type="password"]').value;
            try {
                const res = await fetch(`/api/${mode}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
                    body: JSON.stringify({ email, password })
                });
                if (res.ok) {
                    if (mode === 'register') {
                        alert(t('auth.register_success'));
                        switchAuthMode('login');
                    } else {
                        /** @type {{ message: string, isAdmin?: boolean }} */
                        const data = await res.json();
                        if (data.isAdmin) {
                            isAdmin = true;
                            applyPageTexts();
                        }
                        navigateTo('catalog');
                    }
                } else {
                    /** @type {{ message: string }} */
                    const errData = await res.json();
                    alert(errData.message || t('auth.login_error'));
                }
            } catch (err) { console.error(err); }
        };
    };

    if (regForm) handleAuth(regForm, 'register');
    if (loginForm) handleAuth(loginForm, 'login');
}

// ==================== АДМИНКА ====================

/**
 * Отображение формы создания/редактирования товара.
 * Отдельная страница (не in-cell).
 * Загружает список изображений из галереи и данные товара (при редактировании).
 *
 * @async
 * @param {string|null} productId - ID товара для редактирования, null для создания
 * @returns {Promise<void>}
 */
async function renderAdminProductForm(productId = null) {
    if (!isAdmin) {
        navigateTo('catalog');
        return;
    }

    /** @type {Product|null} */
    let product = null;
    /** @type {string[]} */
    let images = [];

    try {
        const imgRes = await fetch('/api/admin/images', {
            headers: { 'Accept-Language': getCurrentLang() }
        });
        images = await imgRes.json();

        if (productId) {
            const prodRes = await fetch('/api/products', {
                headers: { 'Accept-Language': getCurrentLang() }
            });
            /** @type {Product[]} */
            const products = await prodRes.json();
            product = products.find(p => p.id === productId) || null;
        }
    } catch (err) {
        console.error('Ошибка загрузки данных:', err);
    }

    appContainer.innerHTML = `
        <div class="admin-page">
            ${getAdminProductFormHTML(t, product, images)}
        </div>
    `;

    document.getElementById('admin-add-product-btn')?.addEventListener('click', () => {
        renderAdminProductForm(null);
    });

    document.getElementById('admin-form-cancel')?.addEventListener('click', () => {
        navigateTo('catalog');
    });

    let uploadedImageData = null;

    const imageUpload = document.getElementById('admin-prod-image-upload');
    const imagePreview = document.getElementById('admin-image-preview');
    if (imageUpload && imagePreview) {
        imageUpload.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (ev) => {
                uploadedImageData = ev.target.result;
                imagePreview.innerHTML = `<img src="${uploadedImageData}" alt="preview">`;
            };
            reader.readAsDataURL(file);
        });
    }

    const form = document.getElementById('admin-product-form');
    if (form) {
        form.onsubmit = async (e) => {
            e.preventDefault();

            const title = document.getElementById('admin-prod-title').value;
            const description = document.getElementById('admin-prod-description').value;
            const price = document.getElementById('admin-prod-price').value;
            const category = document.getElementById('admin-prod-category').value;
            const count = document.getElementById('admin-prod-count').value;
            const tagsRaw = document.getElementById('admin-prod-tags').value;
            const tags = tagsRaw ? tagsRaw.split(',').map(tag => tag.trim()).filter(Boolean) : [];

            const productData = { title, description, price, category, count, tags };
            if (uploadedImageData) {
                productData.image = uploadedImageData;
            }

            try {
                let res;
                if (product) {
                    res = await fetch(`/api/admin/products/${product.id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
                        body: JSON.stringify(productData)
                    });
                } else {
                    res = await fetch('/api/admin/products', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json', 'Accept-Language': getCurrentLang() },
                        body: JSON.stringify(productData)
                    });
                }

                if (res.ok) {
                    navigateTo('catalog');
                } else {
                    /** @type {MessageResponse} */
                    const data = await res.json();
                    alert(data.message);
                }
            } catch (err) {
                alert('Ошибка сети');
            }
        };
    }
}

const langResult = initLanguage((newLang) => {
    applyPageTexts();
});

if (langResult.detected && !sessionConfirmed) {
    showLangBanner(
        langResult.lang,
        langResult.country,
        () => { confirmLanguage(); },
        () => {
            switchLanguage(langResult.lang === 'ru' ? 'en' : 'ru');
            navigateTo('catalog');
        }
    );
}

applyPageTexts();

document.getElementById('nav-catalog').onclick = () => navigateTo('catalog');
document.getElementById('nav-auth').onclick = () => navigateTo('auth');
document.getElementById('nav-cart').onclick = () => navigateTo('cart');

navigateTo('catalog');
