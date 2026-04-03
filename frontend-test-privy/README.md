# Privy Authentication Test App

Тестовое React приложение для проверки интеграции Privy авторизации с Pagga backend.

## Установка

```bash
npm install
```

## Разработка

```bash
npm run dev
```

## Сборка

```bash
npm run build
```

## Переменные окружения

Создайте файл `.env` на основе `.env.example`:

```env
VITE_PRIVY_APP_ID=your_privy_app_id_here
VITE_API_BASE_URL=/api/v1
```

## Docker

Для сборки через Docker Compose передайте `PRIVY_APP_ID` (из `.envs/.env` или корневого `.env`):

```bash
docker compose --env-file .envs/.env -f docker-compose.yml up -d --build
```

Приложение будет доступно по адресу: `https://stage.pagga.io/tests/privy-auth`
