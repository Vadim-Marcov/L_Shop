/**
 * HTML-шаблон формы создания/редактирования товара (админка).
 *
 * @param {function(string): string} t - Функция перевода
 * @param {Object|null} product - Товар для редактирования (null если создание)
 * @param {string[]} images - Список доступных изображений
 * @returns {string} HTML-строка формы
 */
export const getAdminProductFormHTML = (t, product = null, images = []) => {
    const isEdit = !!product;
    const title = isEdit ? product.title : '';
    const description = isEdit ? product.description : '';
    const price = isEdit ? product.price : '';
    const category = isEdit ? product.category : '';
    const image = isEdit ? product.image : '';
    const count = isEdit ? product.count : '';
    const tags = isEdit && product.tags ? product.tags.join(', ') : '';

    // Если у товара есть изображение, которого нет в списке — добавляем его
    const allImages = [...images];
    if (image && !allImages.includes(image.replace('/images/', ''))) {
        allImages.push(image.replace('/images/', ''));
    }
    const imageOptions = allImages.map(img => {
        const path = `/images/${img}`;
        return `<option value="${path}" ${image === path ? 'selected' : ''}>${img}</option>`;
    }).join('');

    return `
        <div class="admin-form-container">
            <h2>${isEdit ? t('admin.edit_title') : t('admin.add_title')}</h2>
            <form id="admin-product-form" class="admin-form" data-admin-form>
                <div class="form-group">
                    <label>${t('admin.field_title')} *</label>
                    <input type="text" id="admin-prod-title" value="${title}" required>
                </div>

                <div class="form-group">
                    <label>${t('admin.field_description')}</label>
                    <textarea id="admin-prod-description" rows="3">${description}</textarea>
                </div>

                <div class="form-group">
                    <label>${t('admin.field_price')} *</label>
                    <input type="number" id="admin-prod-price" value="${price}" min="0" step="0.01" required>
                </div>

                <div class="form-group">
                    <label>${t('admin.field_category')} *</label>
                    <select id="admin-prod-category" required>
                        <option value="">${t('admin.select_category')}</option>
                        <option value="одежда" ${category === 'одежда' ? 'selected' : ''}>${t('catalog.category_clothing')}</option>
                        <option value="аксессуары" ${category === 'аксессуары' ? 'selected' : ''}>${t('catalog.category_accessories')}</option>
                    </select>
                </div>

                <div class="form-group">
                    <label>${t('admin.field_image')}</label>
                    <div class="image-selector">
                        <div class="image-preview clickable" id="admin-image-preview">
                            ${image ? `<img src="${image}" alt="preview">` : ''}
                            <div class="image-preview-overlay" id="image-upload-overlay">
                                <span>📷 ${t('admin.select_image')}</span>
                            </div>
                            <input type="file" id="admin-prod-image-upload" accept="image/*">
                        </div>
                    </div>
                </div>

                <div class="form-group">
                    <label>${t('admin.field_count')}</label>
                    <input type="number" id="admin-prod-count" value="${count}" min="0">
                </div>

                <div class="form-group">
                    <label>${t('admin.field_tags')}</label>
                    <input type="text" id="admin-prod-tags" value="${tags}" placeholder="${t('admin.tags_placeholder')}">
                </div>

                <div class="form-actions">
                    <button type="submit" class="btn btn-success">${isEdit ? t('admin.save_btn') : t('admin.create_btn')}</button>
                    <button type="button" class="btn btn-cancel" id="admin-form-cancel">${t('admin.cancel_btn')}</button>
                </div>
            </form>
        </div>
    `;
};
