# bot/

Код Telegram-бота @MarixmapBot и приёма заказов с сайта.

## Откуда код и как он попадает в бота
`runtime/index.mjs` выгружен 12.12.2026 из Railway (проект path-to-yourself, сервис marixmap-runtime), где бот работал как Railway Function с 09.11.2026. С 12.12.2026 сервис собирается из этого репозитория: ветка `main`, Root Directory `/bot/runtime`, сборка по `runtime/Dockerfile` (образ oven/bun). Пересборка запускается только при изменениях в `bot/runtime/**`; правки сайта и документов бота не трогают.

База SQLite лежит на томе Railway `/data` (marixmap-data, 500 МБ), бот сам делает резервные копии `/data/backup-*.sqlite`. Проверка здоровья `/health`, заказы с сайта приходят на `/web/...`, домен сервиса marixmap-runtime-production.up.railway.app.

### Откат
Если сборка из GitHub сломается, в Railway: Deployments → прошлый успешный деплой → Rollback. Исходная Railway Function (образ `ghcr.io/railwayapp/function-bun:1.4.4`, код в команде запуска `./run.sh <base64>`) — деплой 406426a4 от 09.11.2026.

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
Правка `runtime/index.mjs`, закоммиченная в `main`, сама разворачивается в Railway за 1–2 минуты. Цены, реквизиты и тексты оплаты меняются только после согласования с Сабиной. Перед пушем — `node --check runtime/index.mjs` (синтаксис) и просмотр диффа.
