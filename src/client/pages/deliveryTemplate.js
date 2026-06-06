/**
 * HTML-шаблон страницы оформления доставки.
 * Содержит форму с полями телефона, email, адреса доставки и способа оплаты.
 *
 * @param {function(string): string} t - Функция перевода
 * @returns {string} HTML-строка оформления доставки
 */
export const deliveryHTML = (t) => `
    <div class="delivery-container">
        <h2>${t('delivery.title')}</h2>
        <form id="delivery-form" data-delivery-form class="auth-form" style="max-width: 500px; margin: 0 auto;">
            <div class="form-group">
                <label>${t('delivery.phone_label')}</label>
                <input type="tel" id="delivery-phone" placeholder="+375 (__) ___-__-__" required>
            </div>
            
            <div class="form-group">
                <label>${t('delivery.email_label')}</label>
                <input type="email" id="delivery-email-confirm" placeholder="example@mail.by" required>
            </div>

            <div class="form-group" id="address-group">
                <label>${t('delivery.address_label')}</label>
                <textarea id="delivery-address-full" placeholder="${t('delivery.address_placeholder')}" style="width: 100%; padding: 10px; border-radius: 6px; border: 1px solid #ddd;"></textarea>
            </div>

            <div class="form-group">
                <label>${t('delivery.payment_label')}</label>
                <select id="payment-method" required style="width: 100%; padding: 10px;">
                    <option value="card">${t('delivery.payment_card')}</option>
                    <option value="cash">${t('delivery.payment_cash')}</option>
                    <option value="erip">${t('delivery.payment_erip')}</option>
                </select>
            </div>


            <button type="submit" class="btn" style="background: #27ae60;">${t('delivery.confirm_btn')}</button>
            <button type="button" class="btn" id="back-to-cart" style="background: #95a5a6; margin-top: 10px;">${t('delivery.back_btn')}</button>
        </form>
    </div>
`;
