# RU AI Gateways: устройство и API

`@local/dsh-ru-ai-gateways` — плагин DSH, объединяющий [PlusVibeAPI](https://plusvibeapi.ru/docs) и пять OpenAI-совместимых шлюзов: [KodikRouter](https://kodikrouter.ru/docs), [AITunnel](https://aitunnel.ru/docs), [ProxyAPI](https://proxyapi.ru/docs), [Polza.ai](https://polza.ai/docs), [RouterAI](https://routerai.ru/docs).

## Идентификаторы, которые нельзя менять

При переименовании плагина сохранены внутренние id, от которых зависят существующие профили:

| Что | Значение |
| --- | --- |
| Маршрут моделей | `plusvibeapi`, `kodikrouter`, `aitunnel`, `proxyapi`, `polza`, `routerai` |
| Имена ключей | `PLUSVIBEAPI_API_KEY`, `KODIKROUTER_API_KEY`, `AITUNNEL_API_KEY`, `PROXYAPI_API_KEY`, `POLZA_API_KEY`, `ROUTERAI_API_KEY` |
| Веб-провайдеры | `plusvibe` (поиск и загрузка) |
| Инструменты | `plusvibe_*` |

Изменилось только имя пакета, id bundle (`ru-ai-gateways`), пользовательские названия и расположение основной панели.

## Ключи

У каждого шлюза свой ключ и своя запись в хранилище учётных данных DSH:

| Шлюз | Имя ключа | Маршрут в `llm-pi-ai` |
| --- | --- | --- |
| PlusVibeAPI | `PLUSVIBEAPI_API_KEY` | `plusvibeapi` |
| KodikRouter | `KODIKROUTER_API_KEY` | `kodikrouter` |
| AITunnel | `AITUNNEL_API_KEY` | `aitunnel` |
| ProxyAPI | `PROXYAPI_API_KEY` | `proxyapi` |
| Polza.ai | `POLZA_API_KEY` | `polza` |
| RouterAI | `ROUTERAI_API_KEY` | `routerai` |

Ключ задаётся в панели **RU AI Gateways**, в Настройках или через мастер. Без сервиса учётных данных используется переменная окружения с тем же именем. Ключи не записываются в патч профиля.

## Возможности шлюзов

| Шлюз | Каталог моделей | Баланс | Цены | Поиск и загрузка |
| --- | --- | --- | --- | --- |
| PlusVibeAPI | `GET /v1/models` + `/v1/pricing` | `GET /v1/balance` | RUB за 1M токенов, с каналами | Да |
| KodikRouter | `GET /v1/models` | — | USD за 1M токенов | — |
| AITunnel | публичный каталог `/public/aitunnel/models/chat` | `GET /v1/aitunnel/balance` | RUB за 1M токенов | — |
| ProxyAPI | `GET /v1/models` | `GET https://api.proxyapi.ru/proxyapi/balance` | API не отдаёт цены | — |
| Polza.ai | `GET /v1/models` | `GET /v2/balance`, при 404 — `/v1/balance` | RUB за 1M токенов (провайдер по умолчанию) | — |
| RouterAI | `GET /v1/models` | — | RUB за 1M токенов (пересчёт из цены за токен) | — |

`—` означает, что API не документирован или не подключён. Оценочные значения панель не подставляет. Для баланса ProxyAPI ключу нужно право **«Запрос баланса»**.

## Мастер настройки

Первый показ управляется полем `onboarding_completed` в конфигурации плагина. Пока оно не `true`, панель после загрузки открывает мастер. Завершение мастера (включая «Пропустить») записывает флаг через `configEditor` и перезагружает состояние панели; ключи и модели сохраняются отдельными действиями.

Шаги:

1. Приветствие и список шести шлюзов.
2. Чекбоксы выбора шлюзов; без выбора «Далее» недоступно.
3. Ввод ключей и проверка каждого через каталог моделей. Проверка не сохраняет ключ.
4. Балансы проверенных шлюзов; если API не поддерживает баланс, показывается пояснение.
5. До двух популярных chat-моделей на шлюз. Предложения приходят из каталога и цен; можно снять выбор.
6. Итог: сохранение ключей и моделей или закрытие мастера.

Кнопки внизу: «Назад», «Пропустить», «Далее», «Готово»; отдельная кнопка «Настроить позже» закрывает мастер без сохранения ключей. Ручной запуск — кнопка «Мастер настройки» в шапке панели.

## Панель

Основная панель — ключевая панель в главном меню (`sidebar.panellist` + `main`). Прежний раздел **Настройки → RU AI Gateways** сохранён с legacy-id `plusvibe` и открывает тот же компонент. Это сохраняет старые ссылки и хоткеи на настройки.

В панели: выбор шлюза, статус ключа, замена и удаление, баланс где поддерживается, каталог моделей с ценами и фильтром, отметки «Уже в DSH» и «устарела», добавление моделей. Кнопка «Обновить» сбрасывает кэш каталогов на 10 минут.

Кнопка «Добавить» у chat-модели создаёт или дополняет маршрут шлюза в строке `llm-pi-ai` через `configEditor`. Если маршрута нет, создаётся самостоятельный OpenAI-совместимый провайдер с `displayName`, `apiKeyEnv`, `api: openai-completions`, `baseURL`, контекстом и лимитом вывода. Если есть — добавляется только новая модель; соседние провайдеры сохраняются. Повторное добавление не перезаписывает запись.

У PlusVibeAPI каналы берутся из `/v1/pricing`; в маршрут попадает `addressAs` канала. У остальных шлюзов канала нет, используется id модели.

## Веб-поиск и загрузка (PlusVibeAPI)

Плагин регистрирует веб-провайдеры с id `plusvibe`:

- поиск — `POST /v1/search` в режиме `turbo`;
- загрузка страницы — `POST /v1/extract` для одного URL, Markdown возвращается как текст.

Провайдеры платные: поиск — за запрос, извлечение — за страницу, по ценам из `/v1/pricing`.

## Инструменты модели

Работают только с PlusVibeAPI:

| Инструмент | Что делает | Эндпоинт |
| --- | --- | --- |
| `plusvibe_balance` | Баланс предоплаты в рублях | `GET /v1/balance` |
| `plusvibe_usage` | История операций: токены, стоимость, фильтры по датам | `GET /v1/generations` |
| `plusvibe_models` | Каталог моделей с контекстом и ценами | `GET /v1/models` |
| `plusvibe_pricing` | Цены моделей и веб-инструментов | `GET /v1/pricing` |
| `plusvibe_search` | Веб-поиск: `turbo`/`base`/`pro`/`summary` | `POST /v1/search` |
| `plusvibe_extract` | Markdown с 1–10 страниц | `POST /v1/extract` |
| `plusvibe_image` | Синхронная генерация изображения | `POST /v1/images/generations` |

## API панели

Маршруты поднимаются под `/ru-ai-gateways-api`; старый префикс `/plusvibe-api` работает как алиас. Все маршруты требуют штатной авторизации веб-сервера DSH. Шлюз выбирается параметром `?provider=` или полем `provider` в теле; по умолчанию — `plusvibeapi`.

- `GET /overview?provider=kodikrouter` — ключ, выбранный шлюз, список шлюзов, баланс (где есть), модели и их наличие в DSH; `?refresh=1` сбрасывает кэш. Для PlusVibeAPI также возвращаются операции, цены и каналы. Поле `onboarding` — `{ completed, hasAnyKey, needed }`.
- `GET /onboarding` — короткий статус мастера.
- `POST /onboarding/verify` `{ "provider": "plusvibeapi", "value": "…" }` — проверить ключ каталогом моделей; возвращает `provider`, `modelCount`, `chatModelCount`, `suggestions`, `balance`/`balanceError`, но не сохраняет ключ.
- `POST /onboarding/complete` `{ "keys": [{ "provider": "plusvibeapi", "value": "…" }], "models": [{ "provider": "plusvibeapi", "model": "…", "channel": "…" }] }` — сохранить ключи, добавить модели и записать `onboarding_completed: true`. Ошибки отдельных моделей возвращаются в `modelErrors`.
- `POST /models` — добавить модель вручную (та же логика, что у кнопки «Добавить»).
- `POST /key` / `DELETE /key?provider=polza` — запись и удаление ключа через хранилище DSH.
- `POST /search` `{ "query": "…", "mode": "turbo" }` — проверочный поиск (только PlusVibeAPI).

## Кэш и ошибки

Каталоги моделей и цены кэшируются на 10 минут на процесс; баланс, операции и ключ — без кэша. Ошибки шлюза возвращаются с меткой шлюза и подсказкой, где искать ключ: `RU AI Gateways → <название>`. Ошибки DSH-конфигурации (нет `configEditor`, нет записи `llm-pi-ai`) возвращаются как 503/400 с пояснением, операции с ключами при этом не откатываются.

## Тесты

```sh
node --test test/plugin.test.mjs test/client-smoke.test.mjs
```

Офлайн-тесты не требуют ключей. Live-проверки PlusVibeAPI включаются переменной `PLUSVIBEAPI_LIVE_KEY`.
