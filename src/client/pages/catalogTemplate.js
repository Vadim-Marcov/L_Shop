/**
 * HTML-шаблон страницы каталога товаров.
 * Содержит фильтры (поиск, категория, сортировка, наличие) и контейнер для карточек товаров.
 *
 * @param {function(string): string} t - Функция перевода
 * @returns {string} HTML-строка каталога
 */
export const catalogHTML = (t, isAdmin = false) => `
    <div class="catalog-header">
        <h2>${t('catalog.title')}</h2>
        ${isAdmin ? `<button class="btn btn-success" id="admin-add-product-btn">${t('admin.add_product_btn')}</button>` : ''}
    </div>
    
    <div class="filters">
        <input type="text" id="search-input" placeholder="${t('catalog.search_placeholder')}">

        <select id="category-filter">
            <option value="all">${t('catalog.all_categories')}</option>
            <option value="одежда">${t('catalog.category_clothing')}</option>
            <option value="аксессуары">${t('catalog.category_accessories')}</option>
        </select>

        <select id="sort-price">
            <option value="default">${t('catalog.sort_default')}</option>
            <option value="low">${t('catalog.sort_cheap')}</option>
            <option value="high">${t('catalog.sort_expensive')}</option>
        </select>

        <label class="filter-stock">
            <input type="checkbox" id="stock-filter">
            <span>${t('catalog.in_stock')}</span>
        </label>
    </div>

    <div class="product-grid" id="products-container">
        <p>${t('catalog.loading')}</p>
    </div>
`;