/**
 * HTML-шаблон страницы корзины.
 * Содержит контейнер для товаров, чекбокс доставки и кнопку оформления.
 *
 * @param {function(string): string} t - Функция перевода
 * @returns {string} HTML-строка корзины
 */
export const cartHTML = (t) => `
    <div class="cart-container">
        <h2>${t('cart.title')}</h2>
        <div id="cart-items">
            <p>${t('cart.loading')}</p>
        </div>

        <div class="delivery-section" style="margin-top: 20px; padding: 15px; border: 1px solid #ddd; border-radius: 8px; background: #fff;">
            <label style="display: flex; align-items: center; gap: 10px; cursor: pointer;">
                <input type="checkbox" id="delivery-checkbox">
                <strong>${t('cart.delivery_label')}</strong>
            </label>

            <p style="font-size: 0.85em; color: #666; margin-top: 5px;">
                ${t('cart.pickup_note')}
            </p>
        </div>

        <div class="cart-summary" style="margin-top: 20px;">
            <h3>${t('cart.total')} <span id="total-price" data-total-price>0</span> ${t('currency')}</h3>
            <button class="btn" id="checkout-btn" data-checkout style="background: green; color: white; width: 100%; margin-top: 10px;">${t('cart.checkout')}</button>
        </div>
    </div>
`;
