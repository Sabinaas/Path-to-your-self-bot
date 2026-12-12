# Сборка бота @MarixmapBot для Railway (сервис marixmap-runtime).
# Railway собирает этот файл из папки bot/runtime (Root Directory = /bot/runtime).
FROM oven/bun:1-slim
WORKDIR /app
COPY index.mjs package.json ./
ENV NODE_ENV=production
EXPOSE 3000
# База SQLite живёт на томе Railway, смонтированном в /data (том marixmap-data).
CMD ["bun", "index.mjs"]
