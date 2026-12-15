# PlusVibeAPI и другие шлюзы для DeepSeek Harness

Плагин `@local/dsh-plusvibeapi` даёт DSH интеграцию с [PlusVibeAPI](https://plusvibeapi.ru/docs) и пятью OpenAI-совместимыми шлюзами: [KodikRouter](https://kodikrouter.ru/docs), [AITunnel](https://aitunnel.ru/docs), [ProxyAPI](https://proxyapi.ru/docs), [Polza.ai](https://polza.ai/docs) и [RouterAI](https://routerai.ru/docs).

## Ключи

У каждого шлюза свой ключ и своя запись в хранилище учётных данных DSH:

| Шлюз | Имя ключа | Маршрут моделей в `llm-pi-ai` |
| --- | --- | --- |
| PlusVibeAPI | `PLUSVIBEAPI_API_KEY` | `plusvibeapi` |
| KodikRouter | `KODIKROUTER_API_KEY` | `kodikrouter` |
| AITunnel | `AITUNNEL_API_KEY` | `aitunnel` |
| ProxyAPI | `PROXYAPI_API_KEY` | `proxyapi` |
| Polza.ai | `POLZA_API_KEY` | `polza` |
| RouterAI | `ROUTERAI_API_KEY` | `routerai` |

Ключ задаётся в разделе **Настройки → PlusVibeAPI** на вкладке нужного шлюза. Без сервиса учётных данных используется переменная окружения с тем же именем. Ключи не записываются в патч профиля.

## Возможности шлюзов

| Шлюз | Каталог моделей | Баланс | Цены моделей | Поиск и извлечение |
| --- | --- | --- | --- | --- |
| PlusVibeAPI | `GET /v1/models` + `/v1/pricing` | `GET /v1/balance` | RUB за 1M токенов, с каналами | Да |
| KodikRouter | `GET /v1/models` | — | USD за 1M токенов | — |
| AITunnel | публичный каталог `/public/aitunnel/models/chat` | `GET /v1/aitunnel/balance` | RUB за 1M токенов | — |
| ProxyAPI | `GET /v1/models` | `GET https://api.proxyapi.ru/proxyapi/balance` | API не отдаёт цены | — |
| Polza.ai | `GET /v1/models` | `GET /v2/balance`, при 404 — `/v1/balance` | RUB за 1M токенов (данные основного провайдера) | — |
| RouterAI | `GET /v1/models` | — | RUB за 1M токенов (пересчёт из цены за токен) | — |

`—` означает, что соответствующий API не документирован или не подключён в плагине; панель не подставляет оценочные значения. У ProxyAPI для запроса баланса у ключа должно быть право **«Запрос баланса»**.

## Инструменты для модели

Инструменты работают только с PlusVibeAPI:

| Инструмент | Что делает | Эндпоинт |
| --- | --- | --- |
| `plusvibe_balance` | Баланс предоплаты в рублях | `GET /v1/balance` |
| `plusvibe_usage` | История операций: токены, стоимость, фильтры по датам | `GET /v1/generations` |
| `plusvibe_models` | Каталог моделей с контекстом и ценами за 1M токенов | `GET /v1/models` |
| `plusvibe_pricing` | Цены моделей и веб-инструментов (режимы поиска, извлечение) | `GET /v1/pricing` |
| `plusvibe_search` | Веб-поиск: `turbo`/`base`/`pro` — выдача, `summary` — ответ ИИ с источниками | `POST /v1/search` |
| `plusvibe_extract` | Чистый Markdown с 1–10 страниц | `POST /v1/extract` |
| `plusvibe_image` | Синхронная генерация изображения | `POST /v1/images/generations` |

## Веб-провайдеры

Плагин регистрирует провайдеры с id `plusvibe`:

- **поиск** — `POST /v1/search` в режиме `turbo` (самый дешёвый), результаты превращаются в источники DSH;
- **загрузка страницы** — `POST /v1/extract` для одного URL, Markdown возвращается как текст.

Выберите их в настройках веб-инструментов DSH (или укажите `searchProvider: plusvibe` / `fetchProvider: plusvibe` в строке `web` патча профиля). Провайдеры платные: поиск — за запрос, извлечение — за страницу, по тарифам из `/v1/pricing`.

## Панель настроек

**Настройки → PlusVibeAPI**: вкладки шлюзов, статус ключа и его замена/удаление, баланс (где поддерживается), каталог моделей с ценами и, для PlusVibeAPI, последние операции и проверочный веб-поиск.

Кнопка «Добавить» у chat-модели добавляет её в маршрут выбранного шлюза (`plusvibeapi`, `kodikrouter`, `aitunnel`, `proxyapi`, `polza` или `routerai`) строки `llm-pi-ai` через редактор конфигурации DSH. Если маршрута ещё нет, он создаётся как самостоятельный OpenAI-совместимый провайдер: `displayName`, `apiKeyEnv` с именем ключа шлюза, `api: openai-completions`, `baseURL` шлюза и выбранная модель с контекстом и лимитом вывода. Если маршрут уже есть, к нему добавляется только новая модель; остальные провайдеры и настройки маршрута сохраняются. Повторное добавление не переписывает конфигурацию, уже добавленные модели помечаются «Уже в DSH». Если редактор конфигурации недоступен, панель объясняет причину и блокирует кнопки.

У моделей PlusVibeAPI кнопка «Добавить» раскрывает каналы из `/v1/pricing` с ценами за 1M токенов; в маршрут попадает адрес канала (`addressAs`), имя «модель · канал» (для канала по умолчанию — имя модели), контекст и лимит вывода из `/v1/models`. У остальных шлюзов каналов нет, поэтому используется id модели.

Каталоги моделей кэшируются на 10 минут на процесс, чтобы панель не дёргала API на каждую загрузку и проверку добавления; кнопка «Обновить» принудительно обновляет кэш. Если запись маршрута больше не встречается в актуальном каталоге, панель помечает её устаревшей.

## API для панели

Плагин поднимает маршруты под `/plusvibe-api` (требуют штатной авторизации веб-сервера DSH). Шлюз выбирается параметром `?provider=` или полем `provider` в теле; по умолчанию — `plusvibeapi`.

- `GET /plusvibe-api/overview?provider=kodikrouter` — ключ, шлюз, список шлюзов, баланс (где есть), модели, их наличие в DSH; `?refresh=1` — принудительное обновление кэша. Для PlusVibeAPI также возвращаются последние операции, цены и каналы.
- `POST /plusvibe-api/models` `{ "provider": "kodikrouter", "model": "…", "channel": "…" }` — добавить модель в маршрут шлюза. Для PlusVibeAPI `channel` — обязательный адрес канала; для остальных он должен совпадать с id модели.
- `POST /plusvibe-api/key` `{ "provider": "polza", "value": "…" }` / `DELETE /plusvibe-api/key?provider=polza` — запись и удаление ключа через сервис учётных данных.
- `POST /plusvibe-api/search` `{ "query": "…", "mode": "turbo" }` — проверочный поиск (только PlusVibeAPI).
