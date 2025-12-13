// Конфигурация ЮKassa (ЗАМЕНИТЕ НА СВОИ ДАННЫЕ!)
const YOOKASSA_CONFIG = {
    shopId: '1226686', // Ваш shopId из ЛК ЮKassa
    secretKey: 'test_3LHmCEnVpAOe_1nR3kfj1voQeuy-4kJtVqaBuhtBFY8', // Ваш секретный ключ
    isTestMode: true // true для тестового режима, false для боевого
};

// Функция инициализации платежа
async function processYooKassaPayment(items, totalAmount) {
    if (!YOOKASSA_CONFIG.shopId || !YOOKASSA_CONFIG.secretKey) {
        alert('Ошибка конфигурации платежной системы. Свяжитесь с поддержкой.');
        console.error('Не заданы shopId или secretKey для ЮKassa');
        return;
    }

    // Формирование описания заказа
    const orderDescription = items.length === 1 
        ? `Буст: ${items[0].name}` 
        : `Заказ из ${items.length} позиций`;

    // Данные для создания платежа
    const paymentData = {
        amount: {
            value: totalAmount.toFixed(2),
            currency: 'RUB'
        },
        capture: true,
        confirmation: {
            type: 'embedded', // Виджет встраивается в страницу
            return_url: window.location.origin + '/success.html' // Страница успеха
        },
        description: orderDescription,
        metadata: {
            orderId: 'vab_' + Date.now(),
            customer: 'anonymous' // Здесь можно передать ID пользователя
        },
        receipt: {
            customer: {
                // Данные для чека (54-ФЗ) - для самозанятых
                email: prompt('Введите email для отправки чека:') || 'customer@example.com'
            },
            items: items.map(item => ({
                description: item.name,
                quantity: item.quantity.toString(),
                amount: {
                    value: item.price.toFixed(2),
                    currency: 'RUB'
                },
                vat_code: '1', // Ставка НДС (1 = без НДС для самозанятых)
                payment_mode: 'full_payment',
                payment_subject: 'service'
            }))
        }
    };

    // Создание платежа
    try {
        // 1. Создаем платеж на вашем сервере (в тестовом режиме - эмуляция)
        const payment = await createYooKassaPayment(paymentData);
        
        // 2. Показываем виджет для оплаты
        showYooKassaWidget(payment.id, payment.confirmation.confirmation_token);
        
    } catch (error) {
        console.error('Ошибка создания платежа:', error);
        alert('Произошла ошибка при создании платежа. Попробуйте позже.');
    }
}

// Эмуляция создания платежа (в реальном проекте - запрос к вашему бэкенду)
async function createYooKassaPayment(paymentData) {
    if (YOOKASSA_CONFIG.isTestMode) {
        console.log('[Тест] Отправка данных платежа:', paymentData);
        // Возвращаем тестовый ответ, имитирующий ответ ЮKassa
        return {
            id: 'test_payment_' + Date.now(),
            status: 'pending',
            confirmation: {
                type: 'embedded',
                confirmation_token: 'test_token_' + Math.random().toString(36).substr(2, 9)
            }
        };
    }

    // Реальный запрос к API ЮKassa (требуется бэкенд!)
    const response = await fetch('/api/create-payment', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Basic ' + btoa(YOOKASSA_CONFIG.shopId + ':' + YOOKASSA_CONFIG.secretKey)
        },
        body: JSON.stringify(paymentData)
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
}

// Показ платежного виджета ЮKassa
function showYooKassaWidget(paymentId, confirmationToken) {
    // Создаем модальное окно для виджета
    const modal = document.createElement('div');
    modal.id = 'yookassa-modal';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.85);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 2000;
        backdrop-filter: blur(5px);
    `;

    modal.innerHTML = `
        <div class="yookassa-modal-content" style="
            background: var(--color-secondary);
            border-radius: var(--border-radius);
            padding: 30px;
            max-width: 500px;
            width: 90%;
            max-height: 90vh;
            overflow-y: auto;
            position: relative;
            border: 1px solid var(--color-accent);
        ">
            <h3 style="margin-bottom: 20px; text-align: center;">
                <i class="fas fa-lock" style="color: var(--color-success); margin-right: 10px;"></i>
                Безопасная оплата через ЮKassa
            </h3>
            <div id="yookassa-widget-container"></div>
            <p style="text-align: center; margin-top: 20px; color: var(--color-text-light); font-size: 0.9rem;">
                <i class="fas fa-shield-alt"></i> Платеж защищен технологиями ЮKassa
            </p>
            <button id="close-yookassa-modal" style="
                position: absolute;
                top: 15px;
                right: 15px;
                background: none;
                border: none;
                color: var(--color-text-light);
                font-size: 1.5rem;
                cursor: pointer;
            ">&times;</button>
        </div>
    `;

    document.body.appendChild(modal);
    document.body.style.overflow = 'hidden';

    // Кнопка закрытия
    document.getElementById('close-yookassa-modal').addEventListener('click', () => {
        document.body.removeChild(modal);
        document.body.style.overflow = '';
    });

    // В реальном проекте здесь инициализируется виджет ЮKassa
    // Но так как это фронтенд-пример, покажем демо-интерфейс
    const widgetContainer = document.getElementById('yookassa-widget-container');
    widgetContainer.innerHTML = `
        <div style="text-align: center; padding: 30px 0;">
            <div style="font-size: 4rem; color: var(--color-accent-light); margin-bottom: 20px;">
                <i class="fas fa-credit-card"></i>
            </div>
            <p style="margin-bottom: 25px;">Здесь будет платежный виджет ЮKassa</p>
            <div style="background: rgba(0,0,0,0.3); padding: 20px; border-radius: 10px; margin: 20px 0; text-align: left;">
                <p><strong>Тестовые данные карты:</strong></p>
                <p>Номер: <code>5555 5555 5555 4477</code></p>
                <p>Срок: <code>12/25</code></p>
                <p>CVC: <code>123</code></p>
            </div>
            <button id="simulate-payment" class="btn btn-primary" style="margin-top: 15px;">
                <i class="fas fa-check"></i> Симитировать успешную оплату
            </button>
        </div>
    `;

    // Демо-симуляция оплаты
    document.getElementById('simulate-payment').addEventListener('click', function() {
        this.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Обработка...';
        this.disabled = true;
        
        setTimeout(() => {
            // Очистка корзины после успешной "оплаты"
            Cart.clear();
            
            // Закрытие модального окна
            document.body.removeChild(modal);
            document.body.style.overflow = '';
            
            // Показ сообщения об успехе
            alert('Оплата прошла успешно! Чек отправлен на email. С вами свяжется наш бустер.');
            
            // В реальном проекте здесь будет redirect на success.html
            // window.location.href = '/success.html';
        }, 2000);
    });
}

// Экспорт функции для глобального доступа
window.processYooKassaPayment = processYooKassaPayment;