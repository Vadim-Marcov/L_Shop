/**
 * Генерация HTML-формы авторизации или регистрации.
 *
 * @param {string} [mode="login"] - Режим формы: "login" для входа, "register" для регистрации
 * @param {function(string): string} t - Функция перевода
 * @returns {string} HTML-строка с формой авторизации/регистрации
 */
export const getAuthHTML = (mode = 'login', t) => {
    if (mode === 'login') {
        return `
            <div class="auth-container">
                <form class="auth-form" id="login-form">
                    <h2>${t('auth.login_title')}</h2>
                    <input type="email" id="login-email" placeholder="Email" required>
                    <input type="password" id="login-password" placeholder="${t('auth.password_placeholder')}" required>
                    <button type="submit" class="btn">${t('auth.login_btn')}</button>
                    <p class="auth-switch">${t('auth.no_account')} <a href="#" id="to-register">${t('auth.register_link')}</a></p>
                </form>
            </div>
        `;
    } else {
        return `
            <div class="auth-container">
                <form class="auth-form" id="register-form" data-registration>
                    <h2>${t('auth.register_title')}</h2>
                    <input type="email" id="reg-email" placeholder="Email" required>
                    <input type="password" id="reg-password" placeholder="${t('auth.password_placeholder')}" required>
                    <button type="submit" class="btn">${t('auth.register_btn')}</button>
                    <p class="auth-switch">${t('auth.has_account')} <a href="#" id="to-login">${t('auth.login_link')}</a></p>
                </form>
            </div>
        `;
    }
};