# bot/

Код Telegram-бота @MarixmapBot и приёма заказов с сайта.

## Откуда код
`runtime/index.mjs` выгружен 12.12.2026 из Railway: проект path-to-yourself, сервис marixmap-runtime, последний успешный деплой 09.11.2026. Это Railway Function: код хранится прямо в настройках сервиса (команда запуска), а не в GitHub. Образ `ghcr.io/railwayapp/function-bun:1.4.4`, среда Bun, база SQLite на томе `/data` (marixmap-data, 500 МБ), проверка здоровья `/health`, заказы с сайта приходят на `/web/...`.

## Что делает
- Заказы в боте за Telegram Stars: 510 ⭐ до 11.12.2026, с 11.12 820 ⭐, плюс 102 ⭐ за каждого взрослого.
- Заказы с сайта в сумах: 110 000 до 11.12.2026, с 11.12 177 000, плюс 22 000 за каждого взрослого; статус «ждёт перевода», подтверждение вручную.
- Цена переключается автоматически по дате (00:00 11.12.2026 по Ташкенту).
- Команды: /start, /order, /orders, /support, /feedback, /reviews, /terms, /privacy, /paysupport, /data, /cancel, /help; для Сабины /admin, /adminorders, /weborders, /webordersmine, /supports, /reviewprivacy, /testorder.

## Переменные (значения только в Railway)
TELEGRAM_BOT_TOKEN, ADMIN_USERNAME, ADMIN_SETUP_HASH, ADMIN_SETUP_EXPIRES, DATA_KEY, ORDERS_OPEN, SUM_ORDERS_OPEN, SUM_CARD, SUM_CARD_BANK, SUM_CARD_NAME, PORT.

## Сервис marixmap-bot
В том же проекте есть пустой сервис marixmap-bot: без кода, без деплоев, с одной переменной TELEGRAM_BOT_TOKEN. Похоже на заготовку. Удалять или трогать только с согласия Сабины.

## Как менять
Правка `runtime/index.mjs` здесь сама в Railway не попадает. Пока сервис остаётся Railway Function, изменения переносятся вручную в редактор функции в Railway. Подключать автодеплой из этого репозитория только по решению Сабины и после проверки.
