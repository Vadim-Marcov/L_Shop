/**
 * HTML-шаблон страницы товара с отзывами.
 *
 * @param {function(string): string} t - Функция перевода
 * @param {Object} product - Товар
 * @param {Array} reviews - Массив отзывов
 * @param {number} avgRating - Средняя оценка
 * @param {boolean} isAuthorized - Авторизован ли пользователь
 * @param {boolean} isAdmin - Является ли админом
 * @param {boolean} userReviewed - Оставлял ли пользователь отзыв
 * @returns {string} HTML-строка страницы товара
 */
export const getProductPageHTML = (t, product, reviews, avgRating, isAuthorized, isAdmin, userReviewed) => {
    const stars = '★'.repeat(Math.round(avgRating)) + '☆'.repeat(5 - Math.round(avgRating));

    const reviewsHTML = reviews.length > 0
        ? reviews.map(r => `
            <div class="review-card" data-review-id="${r.id}">
                <div class="review-header">
                    <span class="review-user">${r.userName}</span>
                    <span class="review-rating">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
                    <span class="review-date">${r.date}</span>
                </div>
                ${r.comment ? `<p class="review-comment">${r.comment}</p>` : ''}
                ${isAuthorized && r.userId === (window._currentUserEmail || '') ? `<button class="btn btn-icon btn-delete review-delete-btn" data-review-id="${r.id}">${t('reviews.delete')}</button>` : ''}
            </div>
        `).join('')
        : `<p class="reviews-empty">${t('reviews.no_reviews')}</p>`;

    const reviewFormHTML = isAuthorized
        ? userReviewed
            ? `<p class="review-already">${t('review.already_exists')}</p>`
            : `
            <form id="review-form" class="review-form">
                <h4>${t('reviews.add_review')}</h4>
                <div class="form-group">
                    <label>${t('reviews.rating')}</label>
                    <div class="rating-select" id="rating-select">
                        ${[1,2,3,4,5].map(i => `<span class="rating-star" data-value="${i}">☆</span>`).join('')}
                    </div>
                    <input type="hidden" id="review-rating" value="0">
                </div>
                <div class="form-group">
                    <label>${t('reviews.comment')}</label>
                    <textarea id="review-comment" rows="3" placeholder="${t('reviews.comment_placeholder')}"></textarea>
                </div>
                <button type="submit" class="btn btn-primary">${t('reviews.submit')}</button>
            </form>
            `
        : `<p class="reviews-login-msg">${t('reviews.login_required')}</p>`;

    const adminButtons = isAdmin ? `
        <div class="admin-card-actions">
            <button class="btn btn-icon btn-edit" data-id="${product.id}" title="${t('admin.edit_btn')}">${t('admin.edit_btn')}</button>
            <button class="btn btn-icon btn-delete" data-id="${product.id}" title="${t('admin.delete_btn')}">${t('admin.delete_btn')}</button>
        </div>
    ` : '';

    return `
        <div class="product-page">
            <button class="btn btn-back" id="back-to-catalog">← ${t('nav.catalog')}</button>
            <div class="product-detail">
                <div class="product-detail-image">
                    <img src="${product.image}" alt="${product.title}">
                </div>
                <div class="product-detail-info">
                    <h2>${product.title}</h2>
                    <p class="product-description">${product.description}</p>
                    <p class="product-price"><strong><span>${product.price}</span> ${t('currency')}</strong></p>
                    <p class="product-stock">${product.inStock ? t('catalog.add_to_cart') : t('catalog.waiting')}</p>
                    <div class="product-actions">
                        <button class="btn btn-primary buy-btn" data-id="${product.id}" ${!product.inStock ? 'disabled' : ''}>
                            ${product.inStock ? t('catalog.add_to_cart') : t('catalog.waiting')}
                        </button>
                    </div>
                    ${adminButtons}
                </div>
            </div>

            <div class="reviews-section">
                <h3>${t('reviews.title')}</h3>
                ${reviews.length > 0 ? `
                    <div class="reviews-summary">
                        <span class="reviews-avg-rating">${stars}</span>
                        <span class="reviews-avg-value">${avgRating.toFixed(1)}</span>
                        <span class="reviews-count">(${reviews.length})</span>
                    </div>
                ` : ''}

                <div class="reviews-list" id="reviews-list">
                    ${reviewsHTML}
                </div>

                <div class="review-form-container">
                    ${reviewFormHTML}
                </div>
            </div>
        </div>
    `;
};
