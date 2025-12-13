// ==========================================================================
// VAB BOOST - Основной JavaScript файл (script.js) - ИСПРАВЛЕННЫЙ
// ==========================================================================

// Конфигурация
const CONFIG = {
    API_URL: window.location.origin + '/api',
    SITE_URL: window.location.origin,
    CART_KEY: 'vab_cart',
    USER_KEY: 'vab_user',
    TOKEN_KEY: 'vab_token'
};

// Класс для работы с API
class ApiService {
    constructor() {
        this.baseUrl = CONFIG.API_URL;
    }

    async request(endpoint, method = 'GET', data = null) {
        const url = `${this.baseUrl}${endpoint}`;
        const token = localStorage.getItem(CONFIG.TOKEN_KEY);
        
        const headers = {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
        };

        if (token) {
            headers['Authorization'] = `Bearer ${token}`;
        }

        const config = {
            method,
            headers
        };

        if (data && method !== 'GET') {
            config.body = JSON.stringify(data);
        }

        try {
            console.log(`API Request: ${method} ${url}`, data);
            const response = await fetch(url, config);
            
            const responseData = await response.json();
            console.log(`API Response:`, responseData);
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${responseData.message || response.statusText}`);
            }

            return responseData;
        } catch (error) {
            console.error('API Error:', error);
            throw error;
        }
    }

    // Auth methods
    async login(email, password) {
        return this.request('/auth/login', 'POST', { email, password });
    }

    async register(email, password, telegram = null) {
        return this.request('/auth/register', 'POST', { email, password, telegram });
    }

    async logout() {
        return this.request('/auth/logout', 'POST');
    }

    async getProfile() {
        return this.request('/auth/profile', 'GET');
    }

    // Cart methods
    async getCart() {
        return this.request('/cart', 'GET');
    }

    async addToCart(item) {
        return this.request('/cart?action=add', 'POST', item);
    }

    async updateCart(items) {
        return this.request('/cart', 'POST', { items });
    }

    async clearCart() {
        return this.request('/cart', 'DELETE');
    }

    // Services methods
    async getServices() {
        return this.request('/services', 'GET');
    }

    // Orders methods
    async createOrder(orderData) {
        return this.request('/orders/create', 'POST', orderData);
    }

    // Payment methods
    async createPayment(orderId, amount, description) {
        return this.request('/payment/create', 'POST', { 
            order_id: orderId, 
            amount, 
            description 
        });
    }

    // Reviews methods
    async getReviews() {
        return this.request('/reviews', 'GET');
    }

    // Stats methods
    async getStats() {
        return this.request('/stats', 'GET');
    }
}

// Класс для управления корзиной
class CartManager {
    constructor() {
        this.api = new ApiService();
        this.items = [];
        this.cartKey = CONFIG.CART_KEY;
        this.init();
    }

    async init() {
        try {
            const response = await this.api.getCart();
            if (response.success) {
                this.items = response.items || [];
                this.updateUI();
            }
        } catch (error) {
            console.log('Using local cart storage');
            this.loadFromStorage();
        }
    }

    loadFromStorage() {
        const cartData = localStorage.getItem(this.cartKey);
        if (cartData) {
            try {
                this.items = JSON.parse(cartData);
            } catch (e) {
                console.error('Error loading cart from storage:', e);
                this.items = [];
            }
        }
    }

    saveToStorage() {
        localStorage.setItem(this.cartKey, JSON.stringify(this.items));
    }

    async addItem(product) {
        const existingItem = this.items.find(item => item.id === product.id);
        
        if (existingItem) {
            existingItem.quantity += product.quantity || 1;
        } else {
            this.items.push({
                ...product,
                quantity: product.quantity || 1,
                addedAt: new Date().toISOString()
            });
        }

        this.updateUI();
        this.saveToStorage();
        
        try {
            await this.api.addToCart(product);
        } catch (error) {
            console.log('Cart sync failed, using local storage');
        }

        this.showNotification('Товар добавлен в корзину', 'success');
        return this.items;
    }

    async removeItem(productId) {
        this.items = this.items.filter(item => item.id !== productId);
        this.updateUI();
        this.saveToStorage();
        
        try {
            await this.api.updateCart(this.items);
        } catch (error) {
            console.log('Cart sync failed, using local storage');
        }

        this.showNotification('Товар удален из корзины', 'info');
        return this.items;
    }

    async updateQuantity(productId, quantity) {
        const item = this.items.find(item => item.id === productId);
        if (item) {
            if (quantity <= 0) {
                return this.removeItem(productId);
            }
            item.quantity = quantity;
            this.updateUI();
            this.saveToStorage();
            
            try {
                await this.api.updateCart(this.items);
            } catch (error) {
                console.log('Cart sync failed, using local storage');
            }
        }
        return this.items;
    }

    async clearCart() {
        this.items = [];
        this.updateUI();
        localStorage.removeItem(this.cartKey);
        
        try {
            await this.api.clearCart();
        } catch (error) {
            console.log('Cart sync failed, using local storage');
        }

        this.showNotification('Корзина очищена', 'info');
        return this.items;
    }

    getTotalItems() {
        return this.items.reduce((sum, item) => sum + (item.quantity || 1), 0);
    }

    getTotalPrice() {
        return this.items.reduce((sum, item) => sum + (item.price * (item.quantity || 1)), 0);
    }

    updateUI() {
        // Обновляем счетчик
        const cartCount = document.getElementById('cart-count');
        if (cartCount) {
            cartCount.textContent = this.getTotalItems();
        }

        // Обновляем сумму
        const cartTotal = document.getElementById('cart-total-price');
        if (cartTotal) {
            cartTotal.textContent = this.getTotalPrice().toLocaleString('ru-RU');
        }

        // Обновляем кнопку оформления
        const checkoutBtn = document.getElementById('checkout-btn');
        if (checkoutBtn) {
            checkoutBtn.disabled = this.items.length === 0;
        }

        // Рендерим товары
        this.renderCartItems();
    }

    renderCartItems() {
        const cartItems = document.getElementById('cart-items');
        if (!cartItems) return;

        if (this.items.length === 0) {
            cartItems.innerHTML = '<p class="empty-cart-msg">Ваша корзина пуста</p>';
            return;
        }

        cartItems.innerHTML = this.items.map(item => `
            <div class="cart-item" data-id="${item.id}">
                <div class="cart-item-image">
                    <i class="fas fa-${item.icon || 'gamepad'}"></i>
                </div>
                <div class="cart-item-info">
                    <div class="cart-item-name">${item.name}</div>
                    <div class="cart-item-price">${item.price.toLocaleString('ru-RU')} ₽</div>
                </div>
                <div class="cart-item-actions">
                    <div class="quantity-control">
                        <button class="quantity-btn minus" data-id="${item.id}">-</button>
                        <input type="number" class="quantity-input" value="${item.quantity}" 
                               min="1" max="99" data-id="${item.id}" readonly>
                        <button class="quantity-btn plus" data-id="${item.id}">+</button>
                    </div>
                    <button class="remove-btn" data-id="${item.id}" title="Удалить">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `).join('');

        this.addCartEventListeners();
    }

    addCartEventListeners() {
        document.querySelectorAll('.quantity-btn.minus').forEach(btn => {
            btn.onclick = (e) => {
                const id = e.target.dataset.id;
                const item = this.items.find(item => item.id === id);
                if (item) {
                    this.updateQuantity(id, item.quantity - 1);
                }
            };
        });

        document.querySelectorAll('.quantity-btn.plus').forEach(btn => {
            btn.onclick = (e) => {
                const id = e.target.dataset.id;
                const item = this.items.find(item => item.id === id);
                if (item) {
                    this.updateQuantity(id, item.quantity + 1);
                }
            };
        });

        document.querySelectorAll('.remove-btn').forEach(btn => {
            btn.onclick = (e) => {
                const id = e.target.closest('.remove-btn').dataset.id;
                this.removeItem(id);
            };
        });
    }

    showNotification(message, type = 'info') {
        // Простая реализация уведомления
        this.showToast(message, type);
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <div class="toast-content">
                <i class="fas fa-${type === 'success' ? 'check-circle' : 
                                 type === 'error' ? 'exclamation-circle' : 
                                 type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
                <span>${message}</span>
            </div>
            <button class="toast-close">&times;</button>
        `;

        document.body.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 5000);

        toast.querySelector('.toast-close').onclick = () => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        };
    }
}

// Класс для управления пользователем
class UserManager {
    constructor() {
        this.api = new ApiService();
        this.isLoggedIn = false;
        this.user = null;
        this.init();
    }

    async init() {
        const token = localStorage.getItem(CONFIG.TOKEN_KEY);
        const userData = localStorage.getItem(CONFIG.USER_KEY);
        
        if (token && userData) {
            try {
                this.isLoggedIn = true;
                this.user = JSON.parse(userData);
                this.updateUI();
            } catch (error) {
                console.log('Invalid user data in storage');
                this.logout();
            }
        }
    }

    async login(email, password) {
        try {
            const response = await this.api.login(email, password);
            if (response.success) {
                localStorage.setItem(CONFIG.TOKEN_KEY, response.token);
                localStorage.setItem(CONFIG.USER_KEY, JSON.stringify(response.user));
                this.isLoggedIn = true;
                this.user = response.user;
                this.updateUI();
                this.showToast('Вход выполнен успешно!', 'success');
                return true;
            }
        } catch (error) {
            this.showToast('Ошибка входа. Проверьте данные.', 'error');
            return false;
        }
    }

    async register(email, password, telegram = null) {
        try {
            const response = await this.api.register(email, password, telegram);
            if (response.success) {
                localStorage.setItem(CONFIG.TOKEN_KEY, response.token);
                localStorage.setItem(CONFIG.USER_KEY, JSON.stringify(response.user));
                this.isLoggedIn = true;
                this.user = response.user;
                this.updateUI();
                this.showToast('Регистрация успешна!', 'success');
                return true;
            }
        } catch (error) {
            this.showToast('Ошибка регистрации.', 'error');
            return false;
        }
    }

    async logout() {
        try {
            await this.api.logout();
        } catch (error) {
            console.log('Logout error:', error);
        }
        
        localStorage.removeItem(CONFIG.TOKEN_KEY);
        localStorage.removeItem(CONFIG.USER_KEY);
        this.isLoggedIn = false;
        this.user = null;
        this.updateUI();
        this.showToast('Вы вышли из системы', 'info');
    }

    updateUI() {
        const authButtons = document.getElementById('auth-buttons');
        const userMenu = document.getElementById('user-menu');
        const userName = document.getElementById('user-name');

        if (this.isLoggedIn && this.user) {
            if (authButtons) authButtons.style.display = 'none';
            if (userMenu) userMenu.style.display = 'block';
            if (userName) {
                userName.textContent = this.user.email || this.user.telegram;
            }
        } else {
            if (authButtons) authButtons.style.display = 'block';
            if (userMenu) userMenu.style.display = 'none';
        }
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <div class="toast-content">
                <i class="fas fa-${type === 'success' ? 'check-circle' : 
                                 type === 'error' ? 'exclamation-circle' : 
                                 type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
                <span>${message}</span>
            </div>
            <button class="toast-close">&times;</button>
        `;

        document.body.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 5000);

        toast.querySelector('.toast-close').onclick = () => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        };
    }
}

// Главный класс приложения
class App {
    constructor() {
        this.cart = new CartManager();
        this.user = new UserManager();
        this.api = new ApiService();
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.loadContent();
        this.updateYear();
        this.addBackToTopButton();
        this.setupToastStyles();
    }

    setupEventListeners() {
        // Корзина
        const cartToggle = document.getElementById('cart-toggle');
        const cartClose = document.getElementById('cart-close');
        const cartOverlay = document.getElementById('cart-overlay');

        if (cartToggle) {
            cartToggle.onclick = (e) => {
                e.preventDefault();
                this.openCart();
            };
        }

        if (cartClose) {
            cartClose.onclick = (e) => {
                e.preventDefault();
                this.closeCart();
            };
        }

        if (cartOverlay) {
            cartOverlay.onclick = (e) => {
                e.preventDefault();
                this.closeCart();
            };
        }

        // Добавление в корзину
        document.addEventListener('click', (e) => {
            const addBtn = e.target.closest('.add-to-cart');
            if (addBtn) {
                e.preventDefault();
                this.handleAddToCart(addBtn);
            }
        });

        // Оформление заказа
        const checkoutBtn = document.getElementById('checkout-btn');
        if (checkoutBtn) {
            checkoutBtn.onclick = async (e) => {
                e.preventDefault();
                await this.handleCheckout();
            };
        }

        // Скролл
        window.onscroll = () => this.handleScroll();
    }

    openCart() {
        const cartSidebar = document.getElementById('cart-sidebar');
        const cartOverlay = document.getElementById('cart-overlay');
        
        if (cartSidebar) cartSidebar.classList.add('open');
        if (cartOverlay) cartOverlay.classList.add('show');
        document.body.style.overflow = 'hidden';
    }

    closeCart() {
        const cartSidebar = document.getElementById('cart-sidebar');
        const cartOverlay = document.getElementById('cart-overlay');
        
        if (cartSidebar) cartSidebar.classList.remove('open');
        if (cartOverlay) cartOverlay.classList.remove('show');
        document.body.style.overflow = '';
    }

    handleAddToCart(button) {
        const product = {
            id: button.dataset.id,
            name: button.dataset.name,
            price: parseFloat(button.dataset.price),
            icon: button.dataset.icon || 'gamepad',
            quantity: 1
        };

        this.cart.addItem(product);
        
        // Анимация
        this.animateAddToCart(button);
    }

    animateAddToCart(button) {
        const rect = button.getBoundingClientRect();
        const cartBtn = document.getElementById('cart-toggle');
        
        if (!cartBtn) return;

        const flyingItem = document.createElement('div');
        flyingItem.className = 'flying-item';
        flyingItem.innerHTML = '<i class="fas fa-shopping-cart"></i>';
        flyingItem.style.cssText = `
            position: fixed;
            left: ${rect.left + rect.width/2}px;
            top: ${rect.top + rect.height/2}px;
            width: 30px;
            height: 30px;
            background: var(--primary-color);
            border-radius: 50%;
            color: white;
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
            pointer-events: none;
            transform: translate(-50%, -50%);
        `;

        document.body.appendChild(flyingItem);

        const cartRect = cartBtn.getBoundingClientRect();
        const targetX = cartRect.left + cartRect.width/2;
        const targetY = cartRect.top + cartRect.height/2;

        flyingItem.animate([
            {
                left: `${rect.left + rect.width/2}px`,
                top: `${rect.top + rect.height/2}px`,
                opacity: 1,
                transform: 'translate(-50%, -50%) scale(1)'
            },
            {
                left: `${targetX}px`,
                top: `${targetY}px`,
                opacity: 0,
                transform: 'translate(-50%, -50%) scale(0.5)'
            }
        ], {
            duration: 600,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)'
        }).onfinish = () => {
            flyingItem.remove();
            cartBtn.classList.add('pulse');
            setTimeout(() => cartBtn.classList.remove('pulse'), 300);
        };
    }

    async handleCheckout() {
        if (this.cart.items.length === 0) {
            this.showToast('Корзина пуста', 'warning');
            return;
        }

        if (!this.user.isLoggedIn) {
            this.showToast('Для оформления заказа необходимо войти в систему', 'warning');
            return;
        }

        try {
            // Создаем заказ
            const orderResponse = await this.api.createOrder({
                items: this.cart.items,
                total: this.cart.getTotalPrice(),
                user_id: this.user.user.id
            });

            if (orderResponse.success) {
                // Создаем платеж
                const paymentResponse = await this.api.createPayment(
                    orderResponse.order.id,
                    orderResponse.order.total,
                    `Заказ #${orderResponse.order.id}`
                );

                if (paymentResponse.success && paymentResponse.payment_url) {
                    this.showToast('Заказ создан! Перенаправляем на оплату...', 'success');
                    
                    // Очищаем корзину
                    await this.cart.clearCart();
                    
                    // Перенаправляем на страницу оплаты
                    setTimeout(() => {
                        window.location.href = paymentResponse.payment_url;
                    }, 2000);
                } else {
                    this.showToast('Ошибка при создании платежа', 'error');
                }
            } else {
                this.showToast('Ошибка при создании заказа', 'error');
            }
        } catch (error) {
            console.error('Checkout error:', error);
            this.showToast('Ошибка при оформлении заказа', 'error');
        }
    }

    loadContent() {
        // Загружаем отзывы
        this.loadReviews();
        // Загружаем статистику
        this.loadStats();
    }

    async loadReviews() {
        const reviewsGrid = document.querySelector('.reviews-grid');
        if (!reviewsGrid) return;

        try {
            const response = await this.api.getReviews();
            if (response.success) {
                this.renderReviews(response.reviews);
            }
        } catch (error) {
            console.error('Error loading reviews:', error);
        }
    }

    renderReviews(reviews) {
        const reviewsGrid = document.querySelector('.reviews-grid');
        if (reviewsGrid) {
            reviewsGrid.innerHTML = (reviews || []).map(review => `
                <div class="review-card">
                    <img src="${review.avatar || 'assets/images/avatar-placeholder.jpg'}" 
                         alt="${review.author}" class="review-avatar">
                    <h4>${review.author}</h4>
                    <div class="review-stars">
                        ${'<i class="fas fa-star"></i>'.repeat(Math.floor(review.rating || 5))}
                        ${(review.rating || 5) % 1 ? '<i class="fas fa-star-half-alt"></i>' : ''}
                    </div>
                    <p class="review-text">"${review.text || 'Отличный сервис!'}"</p>
                </div>
            `).join('');
        }
    }

    async loadStats() {
        const statsGrid = document.querySelector('.stats-grid');
        if (!statsGrid) return;

        try {
            const response = await this.api.getStats();
            if (response.success) {
                this.renderStats(response.stats);
            }
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    renderStats(stats) {
        const statsGrid = document.querySelector('.stats-grid');
        if (statsGrid) {
            statsGrid.innerHTML = (stats || []).map(stat => `
                <div class="stat-card">
                    <div class="stat-icon">
                        <i class="fas fa-${stat.icon || 'chart-line'}"></i>
                    </div>
                    <div class="stat-number">${(stat.value || 0).toLocaleString('ru-RU')}</div>
                    <div class="stat-label">${stat.label || 'Статистика'}</div>
                </div>
            `).join('');
        }
    }

    updateYear() {
        const yearElements = document.querySelectorAll('[id*="current-year"]');
        yearElements.forEach(el => {
            el.textContent = new Date().getFullYear();
        });
    }

    addBackToTopButton() {
        const backToTopBtn = document.createElement('button');
        backToTopBtn.id = 'back-to-top';
        backToTopBtn.className = 'btn btn-primary';
        backToTopBtn.innerHTML = '<i class="fas fa-arrow-up"></i>';
        backToTopBtn.title = 'Наверх';
        document.body.appendChild(backToTopBtn);
    }

    handleScroll() {
        const backToTop = document.getElementById('back-to-top');
        const header = document.querySelector('.main-header');
        
        if (backToTop) {
            backToTop.style.display = window.pageYOffset > 300 ? 'block' : 'none';
            backToTop.style.opacity = window.pageYOffset > 300 ? '1' : '0';
        }
        
        if (header) {
            header.classList.toggle('scrolled', window.pageYOffset > 50);
        }
    }

    showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `
            <div class="toast-content">
                <i class="fas fa-${type === 'success' ? 'check-circle' : 
                                 type === 'error' ? 'exclamation-circle' : 
                                 type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i>
                <span>${message}</span>
            </div>
            <button class="toast-close">&times;</button>
        `;

        document.body.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 5000);

        toast.querySelector('.toast-close').onclick = () => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        };
    }

    setupToastStyles() {
        const style = document.createElement('style');
        style.textContent = `
            .toast {
                position: fixed;
                top: 20px;
                right: 20px;
                background: var(--bg-card);
                border-left: 4px solid var(--primary-color);
                border-radius: var(--border-radius);
                padding: 1rem;
                display: flex;
                align-items: center;
                gap: 0.75rem;
                box-shadow: var(--shadow-lg);
                z-index: 9999;
                transform: translateX(100%);
                transition: transform 0.3s ease;
                min-width: 300px;
                max-width: 400px;
            }
            
            .toast.show {
                transform: translateX(0);
            }
            
            .toast-content {
                display: flex;
                align-items: center;
                gap: 0.75rem;
                flex: 1;
            }
            
            .toast i {
                font-size: 1.25rem;
            }
            
            .toast-success {
                border-color: var(--success-color);
            }
            
            .toast-success i {
                color: var(--success-color);
            }
            
            .toast-error {
                border-color: var(--danger-color);
            }
            
            .toast-error i {
                color: var(--danger-color);
            }
            
            .toast-warning {
                border-color: var(--warning-color);
            }
            
            .toast-warning i {
                color: var(--warning-color);
            }
            
            .toast-info {
                border-color: var(--info-color);
            }
            
            .toast-info i {
                color: var(--info-color);
            }
            
            .toast-close {
                background: none;
                border: none;
                color: var(--text-muted);
                cursor: pointer;
                font-size: 1.25rem;
                padding: 0;
                width: 24px;
                height: 24px;
                display: flex;
                align-items: center;
                justify-content: center;
                border-radius: 50%;
                transition: all var(--transition-base);
            }
            
            .toast-close:hover {
                background: var(--bg-light);
                color: var(--text-primary);
            }
        `;
        document.head.appendChild(style);
    }
}

// Инициализация приложения
document.addEventListener('DOMContentLoaded', () => {
    window.app = new App();
    console.log('VAB Boost App initialized');
});