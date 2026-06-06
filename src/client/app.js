import { catalogHTML } from './pages/catalogTemplate.js';
import { getAuthHTML } from './pages/authTemplate.js';
import { cartHTML } from './pages/cartTemplate.js';
import { deliveryHTML } from './pages/deliveryTemplate.js';
import { initLanguage, confirmLanguage, switchLanguage, t, getCurrentLang, getCurrentCountry } from './i18n/i18n.js';

const appContainer = document.getElementById('app');
const DELIVERY_COST = 10;
let isDeliveryRequired = false;
let sessionConfirmed = false;
let likedProductIds = new Set();

/**
 *  * Навигация между страницами приложения.
 * Очищает контейнер и рендерит выбранную страницу.
 *
 * @async
 * @param {string} page - Название страницы: "catalog", "auth", "cart", "delivery"
 * @returns {Promise<void>}
 *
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

export async function navigateTo(page) {
    appContainer.innerHTML = '';
    const authStatus = await checkAuth();

    const navAuthBtn = document.getElementById('nav-auth');
    if (navAuthBtn) {
        navAuthBtn.dataset.auth = authStatus.authorized ? 'true' : 'false';
        navAuthBtn.textContent = authStatus.authorized ? t('nav.profile') : t('nav.auth');
    }

    if (page === 'catalog') {
        appContainer.innerHTML = catalogHTML(t);
        loadProducts();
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
}

/**
 * Проверка статуса авторизации пользователя через API.
 *
 * @async
 * @returns {Promise<{authorized: boolean, email?: string}>} Статус авторизации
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

        const render = (data) => {
            container.innerHTML = data.map(p => {
                const isLiked = likedProductIds.has(p.id);
                return `
                <div class="product-card" data-product-id="${p.id}" style="opacity: ${p.inStock ? 1 : 0.6}">
                    <img src="${p.image}" alt="${p.title}" class="product-img">
                    <h3 data-title>${p.title}</h3>
                    <p>${p.description}</p>
                    <p><strong><span data-price>${p.price}</span> ${t('currency')}</strong></p>
                    <div class="product-card-actions">
                        <button class="btn buy-btn" data-id="${p.id}" ${!p.inStock ? 'disabled' : ''}>
                            ${p.inStock ? t('catalog.add_to_cart') : t('catalog.waiting')}
                        </button>
                        <button class="like-btn ${isLiked ? 'liked' : ''}" data-id="${p.id}" title="Нравится">
                            ${isLiked ? '❤️' : '🤍'}
                        </button>
                    </div>
                </div>
            `}).join('');
            setupBuyButtons();
            setupLikeButtons();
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
 * Привязка обработчиков событий к кнопкам "В корзину".
 * Отправляет POST-запрос на сервер для добавления товара в корзину.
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
            const data = await res.json();
            alert(data.message);
            if (res.status === 401) navigateTo('auth');
        };
    });
}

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
                        <button class="qty-btn" data-id="${i.product.id}" data-action="decrease">-</button>
                        <button class="qty-btn" data-id="${i.product.id}" data-action="increase">+</button>
                        <button class="remove-btn" data-id="${i.product.id}" style="color:red">✕</button>
                    </div>
                </div>
            `).join('');
        }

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
 * @param {string} action - Действие: "increase", "decrease" или "remove"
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
 *
 * @param {string} email - Email пользователя
 * @returns {void}
 */
async function renderProfile(email) {
    appContainer.innerHTML = `
        <div class="profile-container">
            <h2>${t('profile.title')}</h2>
            <p>Email: <strong>${email}</strong></p>
            <button class="btn" id="logout-btn">${t('profile.logout')}</button>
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
 *
 * @returns {void}
 */
function setupAuthForms() {
    const regForm = document.getElementById('register-form');
    const loginForm = document.getElementById('login-form');

    document.getElementById('to-register')?.addEventListener('click', (e) => { e.preventDefault(); switchAuthMode('register'); });
    document.getElementById('to-login')?.addEventListener('click', (e) => { e.preventDefault(); switchAuthMode('login'); });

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
                    } else navigateTo('catalog');
                } else alert(t('auth.login_error'));
            } catch (err) { console.error(err); }
        };
    };

    if (regForm) handleAuth(regForm, 'register');
    if (loginForm) handleAuth(loginForm, 'login');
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