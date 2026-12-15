window.__ModuleLoader__.load({
  id: '@local/dsh-ru-ai-gateways',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useCallback, useMemo } = React;
    const NS = 'ru-ai-gateways';
    const LEGACY_SETTINGS_ID = 'plusvibe';
    const API = '/ru-ai-gateways-api';

    const ru = {
      nav: 'RU AI Gateways',
      menuLabel: 'ИИ-шлюзы',
      subtitle: 'Шесть API-шлюзов в одной панели: ключи, баланс, каталог, цены и маршруты DSH.',
      providerPick: 'API-шлюз',
      refresh: 'Обновить',
      refreshing: 'Обновление…',
      statusOn: 'Ключ подключён',
      statusOff: 'Нужен ключ',
      statusChecking: 'Проверка…',
      keyTitle: 'API-ключ',
      keyHint: 'Ключ хранится в хранилище учётных данных DSH под именем {ref}. Он используется для модели {route} и инструментов этого шлюза.',
      keyPlaceholder: 'sk-…',
      keyPlaceholderReplace: 'Новый ключ…',
      keySave: 'Сохранить',
      keyReplace: 'Заменить ключ',
      keyRemove: 'Удалить ключ',
      keySaving: 'Сохранение…',
      keySaved: 'Ключ сохранён.',
      keyRemoved: 'Ключ удалён.',
      keySource: 'Источник: {source}',
      sourceStored: 'хранилище DSH',
      sourceEnvironment: 'переменная окружения',
      sourceUnknown: 'неизвестно',
      keyReadOnly: 'Сервис учётных данных недоступен — ключ нельзя изменить из интерфейса.',
      missingKey: 'Добавьте API-ключ {label}, чтобы увидеть модели и цены.',
      balanceTitle: 'Баланс',
      balanceCaption: 'Предоплаченный баланс {label}',
      balanceUnavailable: 'Этот шлюз не отдаёт баланс по API — откройте его личный кабинет.',
      balanceTotal: 'Всего: {value}',
      balanceReserved: 'В резерве: {value}',
      balanceSpent: 'Потрачено: {value}',
      balanceBudget: 'Бюджет: {value}',
      balanceAllowance: 'Допуск: {value}',
      usageTitle: 'Последние операции',
      usageTotal: 'Всего записей: {total}',
      usageEmpty: 'Операций пока нет.',
      usageDate: 'Дата',
      usageModel: 'Модель',
      usageTokens: 'Токены',
      usageCost: 'Стоимость',
      usageError: 'Не удалось загрузить операции',
      modelsTitle: 'Модели и цены',
      modelsCount: 'Доступно моделей: {total}',
      modelsFilter: 'Фильтр по названию или id…',
      modelsEmpty: 'Ничего не найдено.',
      modelsShown: 'Показано {shown} из {total}',
      modelsError: 'Не удалось загрузить модели',
      modelContext: 'Контекст',
      modelInput: 'Вход / 1M',
      modelOutput: 'Выход / 1M',
      modelsHint: 'Цены — за 1M токенов в валюте модели. «Добавить» создаёт или дополняет маршрут DSH.',
      pricingError: 'Не удалось загрузить каналы',
      dshStale: 'Записи в маршруте DSH больше не найдены у {label}: {names}. Удалите их из конфигурации DSH.',
      dshColumn: 'DSH',
      modelAdd: 'Добавить',
      modelAddClose: 'Скрыть',
      channelsTitle: 'Каналы модели {name}',
      channelDefault: 'по умолчанию',
      channelDefaultName: 'основной',
      channelDirect: 'напрямую',
      channelPrices: 'Вход {input} / 1M · выход {output} / 1M',
      channelAdd: 'Добавить',
      channelAdding: 'Добавление…',
      channelAlready: 'Уже в DSH',
      channelNoData: 'Для этой модели нет данных о каналах.',
      channelsHint: '«Добавить» создаёт или дополняет маршрут этого шлюза в DSH; перезапуск не нужен.',
      dshReadOnly: 'Редактор конфигурации DSH недоступен — добавлять модели нельзя.',
      modelAdded: 'Добавлено в DSH: {name}. Модель доступна в выборе без перезапуска.',
      modelAlready: 'Уже есть в DSH: {name}.',
      searchTitle: 'Проверка веб-поиска',
      searchHint: 'Платный запрос к /v1/search; turbo — самый дешёвый режим.',
      searchPlaceholder: 'Что найти?',
      searchRun: 'Найти',
      searchRunning: 'Поиск…',
      searchCost: 'Стоимость запроса: {cost}',
      searchAnswer: 'Ответ',
      searchSources: 'Источники',
      searchNoResults: 'Ничего не найдено.',
      searchError: 'Ошибка поиска',
      errorLoad: 'Не удалось загрузить данные API-шлюза',
      retry: 'Повторить',
      footer: 'Веб-поиск и загрузка страниц доступны как провайдеры «PlusVibeAPI» в настройках веб-инструментов. Документация:',
      onboardingButton: 'Мастер настройки',
      wizardTitle: 'Мастер настройки',
      wizardStep: 'Шаг {step} из {total}',
      wizardClose: 'Закрыть',
      wizardWelcomeTitle: 'Добро пожаловать в RU AI Gateways',
      wizardWelcomeText: 'Панель подключает к DSH шесть API-шлюзов. Ключи хранятся в защищённом хранилище учётных данных DSH — не в конфигурации и не в логах.',
      wizardAvailable: 'Доступные шлюзы',
      wizardWelcomeHint: 'Мастер поможет добавить ключи, проверит каталоги, покажет балансы и предложит популярные chat-модели. Всё можно изменить позже вручную.',
      wizardStart: 'Начать',
      wizardChooseTitle: 'Какие шлюзы настроить?',
      wizardChooseText: 'Отметьте один или несколько шлюзов. Минимум один, иначе нажмите «Настроить позже».',
      wizardChooseEmpty: 'Выберите хотя бы один шлюз или настройте их позже.',
      wizardLater: 'Настроить позже',
      wizardKeysTitle: 'Введите API-ключи',
      wizardKeysText: 'Каждый ключ проверяется запросом каталога моделей до сохранения. Для шлюзов без каталога проверка не пройдёт — ключ можно сохранить позже вручную.',
      wizardVerify: 'Проверить ключ',
      wizardVerifying: 'Проверка…',
      wizardVerified: 'Ключ принят: моделей в каталоге — {count}.',
      wizardKeyRequired: 'Введите ключ для проверки.',
      wizardVerifyFailed: 'Ключ не принят',
      wizardBalanceTitle: 'Балансы шлюзов',
      wizardBalanceText: 'Показаны данные, доступные через API. Для шлюзов без balance-endpoint баланс не поддерживается.',
      wizardNoBalance: 'Баланс не поддерживается этим шлюзом.',
      wizardBalanceMissing: 'Баланс не получен.',
      wizardBalanceError: 'Ошибка баланса',
      wizardModelsTitle: 'Популярные chat-модели',
      wizardModelsText: 'Отметьте до двух моделей на шлюз. Их можно добавить в маршрут DSH сразу или пропустить и выбрать позже.',
      wizardModelsEmpty: 'Для выбранных шлюзов нет доступных chat-моделей.',
      wizardModel: 'Модель',
      wizardChannel: 'Канал',
      wizardSummaryTitle: 'Готово к сохранению',
      wizardSummaryText: 'Ключей к сохранению: {keys}. Моделей к добавлению: {models}.',
      wizardNoKeys: 'Ключи не будут сохранены. Мастер можно открыть снова кнопкой «Мастер настройки».',
      wizardFinish: 'Готово',
      wizardSaving: 'Сохранение…',
      wizardSaveFailed: 'Не удалось завершить настройку',
      wizardSaved: 'Настройка завершена. Мастер больше не откроется автоматически.',
      wizardSavedSummary: 'Сохранено ключей: {keys}. Добавлено моделей: {models}.',
      wizardModelErrors: 'Не удалось добавить модели: {list}',
      wizardBack: 'Назад',
      wizardNext: 'Далее',
      wizardSkip: 'Пропустить',
      wizardSkipDone: 'Мастер закрыт без сохранения ключей. Его можно открыть снова кнопкой «Мастер настройки».',
      wizardDone: 'Готово',
    };

    const en = {
      nav: 'RU AI Gateways',
      menuLabel: 'AI gateways',
      subtitle: 'Six API gateways in one panel: keys, balances, catalogs, prices and DSH routes.',
      providerPick: 'API gateway',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      statusOn: 'Key connected',
      statusOff: 'Key required',
      statusChecking: 'Checking…',
      keyTitle: 'API key',
      keyHint: 'The key is stored in the DSH credential store under {ref}. It is used by the {route} model route and this gateway\'s tools.',
      keyPlaceholder: 'sk-…',
      keyPlaceholderReplace: 'New key…',
      keySave: 'Save',
      keyReplace: 'Replace key',
      keyRemove: 'Remove key',
      keySaving: 'Saving…',
      keySaved: 'Key saved.',
      keyRemoved: 'Key removed.',
      keySource: 'Source: {source}',
      sourceStored: 'DSH credential store',
      sourceEnvironment: 'environment variable',
      sourceUnknown: 'unknown',
      keyReadOnly: 'The credential service is unavailable — the key cannot be changed here.',
      missingKey: 'Add a {label} API key to see models and prices.',
      balanceTitle: 'Balance',
      balanceCaption: '{label} prepaid balance',
      balanceUnavailable: 'This gateway does not expose a balance API — check its dashboard.',
      balanceTotal: 'Total: {value}',
      balanceReserved: 'Reserved: {value}',
      balanceSpent: 'Spent: {value}',
      balanceBudget: 'Budget: {value}',
      balanceAllowance: 'Allowance: {value}',
      usageTitle: 'Recent operations',
      usageTotal: 'Records total: {total}',
      usageEmpty: 'No operations yet.',
      usageDate: 'Date',
      usageModel: 'Model',
      usageTokens: 'Tokens',
      usageCost: 'Cost',
      usageError: 'Could not load operations',
      modelsTitle: 'Models and prices',
      modelsCount: 'Models available: {total}',
      modelsFilter: 'Filter by name or id…',
      modelsEmpty: 'Nothing found.',
      modelsShown: 'Showing {shown} of {total}',
      modelsError: 'Could not load models',
      modelContext: 'Context',
      modelInput: 'Input / 1M',
      modelOutput: 'Output / 1M',
      modelsHint: 'Prices are per 1M tokens in the model currency. Add creates or extends the DSH route.',
      pricingError: 'Could not load channels',
      dshStale: 'DSH route entries no longer found at {label}: {names}. Remove them from the DSH config.',
      dshColumn: 'DSH',
      modelAdd: 'Add',
      modelAddClose: 'Hide',
      channelsTitle: 'Channels of {name}',
      channelDefault: 'default',
      channelDefaultName: 'main',
      channelDirect: 'direct',
      channelPrices: 'Input {input} / 1M · output {output} / 1M',
      channelAdd: 'Add',
      channelAdding: 'Adding…',
      channelAlready: 'Already in DSH',
      channelNoData: 'No channel data for this model.',
      channelsHint: 'Add creates or extends this gateway\'s DSH route; no restart is needed.',
      dshReadOnly: 'The DSH config editor is unavailable — models cannot be added.',
      modelAdded: 'Added to DSH: {name}. Selectable without a restart.',
      modelAlready: 'Already in DSH: {name}.',
      searchTitle: 'Web search test',
      searchHint: 'A paid /v1/search request; turbo is the cheapest mode.',
      searchPlaceholder: 'What to find?',
      searchRun: 'Search',
      searchRunning: 'Searching…',
      searchCost: 'Request cost: {cost}',
      searchAnswer: 'Answer',
      searchSources: 'Sources',
      searchNoResults: 'Nothing found.',
      searchError: 'Search failed',
      errorLoad: 'Could not load API gateway data',
      retry: 'Retry',
      footer: 'Web search and page fetching are also available as “PlusVibeAPI” providers in the web tools settings. Docs:',
      onboardingButton: 'Setup wizard',
      wizardTitle: 'Setup wizard',
      wizardStep: 'Step {step} of {total}',
      wizardClose: 'Close',
      wizardWelcomeTitle: 'Welcome to RU AI Gateways',
      wizardWelcomeText: 'The panel connects six API gateways to DSH. Keys live in the DSH credential store — never in the config or logs.',
      wizardAvailable: 'Available gateways',
      wizardWelcomeHint: 'This wizard adds keys, verifies catalogs, shows balances and offers popular chat models. Everything can be changed manually later.',
      wizardStart: 'Start',
      wizardChooseTitle: 'Which gateways should be set up?',
      wizardChooseText: 'Pick one or more gateways. At least one, or choose “Set up later”.',
      wizardChooseEmpty: 'Pick at least one gateway or set them up later.',
      wizardLater: 'Set up later',
      wizardKeysTitle: 'Enter API keys',
      wizardKeysText: 'Each key is checked against the models catalog before it is saved. A missing catalog will fail verification — save that key manually later.',
      wizardVerify: 'Verify key',
      wizardVerifying: 'Verifying…',
      wizardVerified: 'Key accepted: {count} models in the catalog.',
      wizardKeyRequired: 'Enter a key to verify.',
      wizardVerifyFailed: 'Key rejected',
      wizardBalanceTitle: 'Gateway balances',
      wizardBalanceText: 'Values come from each gateway API. Gateways without a balance endpoint do not support balances.',
      wizardNoBalance: 'This gateway does not support a balance.',
      wizardBalanceMissing: 'Balance was not returned.',
      wizardBalanceError: 'Balance error',
      wizardModelsTitle: 'Popular chat models',
      wizardModelsText: 'Pick up to two models per gateway. Add them to the DSH route now or skip and choose later.',
      wizardModelsEmpty: 'No chat models are available for the selected gateways.',
      wizardModel: 'Model',
      wizardChannel: 'Channel',
      wizardSummaryTitle: 'Ready to save',
      wizardSummaryText: 'Keys to save: {keys}. Models to add: {models}.',
      wizardNoKeys: 'No keys will be saved. Open the wizard again with the “Setup wizard” button.',
      wizardFinish: 'Done',
      wizardSaving: 'Saving…',
      wizardSaveFailed: 'Could not finish setup',
      wizardSaved: 'Setup complete. The wizard will not open automatically again.',
      wizardSavedSummary: 'Keys saved: {keys}. Models added: {models}.',
      wizardModelErrors: 'Could not add models: {list}',
      wizardBack: 'Back',
      wizardNext: 'Next',
      wizardSkip: 'Skip',
      wizardSkipDone: 'The wizard was closed without saving keys. Open it again with the Setup wizard button.',
      wizardDone: 'Done',
    };

    const S = {
      mainRoot: { height: '100%', minHeight: 0, overflowY: 'auto', overflowX: 'hidden', boxSizing: 'border-box', padding: '20px clamp(16px, 4vw, 32px) 0', scrollbarGutter: 'stable' },
      page: { maxWidth: 840, margin: '0 auto', padding: '4px 0 36px', display: 'flex', flexDirection: 'column', gap: 14, color: 'var(--dsw-alias-label-primary)', fontSize: 13, lineHeight: 1.5 },
      header: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' },
      h1: { margin: 0, fontSize: 20, fontWeight: 600, letterSpacing: '-0.01em' },
      sub: { margin: '4px 0 0', color: 'var(--dsw-alias-label-secondary)' },
      card: {
        background: 'var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1))',
        border: '1px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l1))',
        borderRadius: 'var(--dsw-radius-lg, 12px)',
        padding: '16px 18px',
        display: 'flex', flexDirection: 'column', gap: 10,
      },
      cardHead: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' },
      h2: { margin: 0, fontSize: 14, fontWeight: 600 },
      hint: { margin: 0, color: 'var(--dsw-alias-label-secondary)', fontSize: 12.5 },
      muted: { color: 'var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary))', fontSize: 12 },
      err: { margin: 0, color: 'var(--dsw-alias-state-error-primary)', fontSize: 12.5, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
      ok: { margin: 0, color: 'var(--dsw-alias-state-success-primary)', fontSize: 12.5 },
      input: {
        boxSizing: 'border-box', flex: 1, minWidth: 200,
        background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)',
        border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 8,
        padding: '7px 10px', fontSize: 13, outline: 'none', fontFamily: 'inherit',
      },
      btn: {
        appearance: 'none', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 13, fontWeight: 600,
        cursor: 'pointer', whiteSpace: 'nowrap', fontFamily: 'inherit',
        background: 'var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary))',
        color: 'var(--dsw-alias-label-primary-foreground, #fff)',
      },
      btnGhost: {
        appearance: 'none', borderRadius: 8, padding: '6px 12px', fontSize: 12.5, fontWeight: 500, cursor: 'pointer',
        whiteSpace: 'nowrap', fontFamily: 'inherit', background: 'transparent',
        color: 'var(--dsw-alias-label-primary)', border: '1px solid var(--dsw-alias-border-l2)',
      },
      btnDanger: {
        appearance: 'none', borderRadius: 8, padding: '6px 12px', fontSize: 12.5, fontWeight: 500, cursor: 'pointer',
        whiteSpace: 'nowrap', fontFamily: 'inherit', background: 'transparent',
        color: 'var(--dsw-alias-state-error-primary)', border: '1px solid var(--dsw-alias-border-l2)',
      },
      row: { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
      channelRow: { display: 'flex', gap: 10, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', padding: '8px 10px', border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8 },
      pill: (on) => ({
        display: 'inline-flex', alignItems: 'center', gap: 6, padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap',
        background: on ? 'var(--dsw-alias-state-success-tertiary)' : 'var(--dsw-alias-state-warn-tertiary)',
        color: on ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-state-warn-primary)',
      }),
      tab: (active) => ({
        appearance: 'none', borderRadius: 999, padding: '5px 12px', fontSize: 12.5, cursor: 'pointer', fontFamily: 'inherit',
        fontWeight: active ? 600 : 500, whiteSpace: 'nowrap',
        border: '1px solid var(--dsw-alias-border-l2)',
        background: active ? 'var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary))' : 'transparent',
        color: active ? 'var(--dsw-alias-label-primary-foreground, #fff)' : 'var(--dsw-alias-label-primary)',
      }),
      tableWrap: { overflowX: 'auto' },
      table: { width: '100%', borderCollapse: 'collapse', fontSize: 12.5 },
      th: { textAlign: 'left', fontWeight: 500, color: 'var(--dsw-alias-label-secondary)', padding: '4px 8px 6px 0', borderBottom: '1px solid var(--dsw-alias-border-l1)', whiteSpace: 'nowrap' },
      thNum: { textAlign: 'right', fontWeight: 500, color: 'var(--dsw-alias-label-secondary)', padding: '4px 0 6px 8px', borderBottom: '1px solid var(--dsw-alias-border-l1)', whiteSpace: 'nowrap' },
      td: { padding: '6px 8px 6px 0', borderBottom: '1px solid var(--dsw-alias-border-l1)', verticalAlign: 'top' },
      tdNum: { padding: '6px 0 6px 8px', borderBottom: '1px solid var(--dsw-alias-border-l1)', textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' },
      link: { color: 'var(--dsw-alias-link)', textDecoration: 'none', overflowWrap: 'anywhere' },
      code: { fontSize: 12, padding: '2px 6px', borderRadius: 6, background: 'var(--dsw-alias-bg-layer-2, var(--dsw-alias-bg-base))' },
    };

    const isNum = (v) => typeof v === 'number' && isFinite(v);
    const fmtNum = (v, digits) => (isNum(v) ? v.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: digits }) : '—');
    const fmtRub = (v, digits) => (isNum(v) ? fmtNum(v, digits ?? 2) + ' ₽' : '—');
    const fmtTokens = (v) => (isNum(v) ? Math.round(v).toLocaleString('ru-RU') : '—');
    const fmtContext = (v) => {
      if (!isNum(v) || v <= 0) return '—';
      if (v >= 1e6) return (Math.round((v / 1e6) * 10) / 10).toLocaleString('ru-RU') + 'M';
      return Math.round(v / 1000) + 'K';
    };
    const CURRENCY = { RUB: '₽', USD: '$', EUR: '€' };
    const fmtMoney = (v, currency) => (isNum(v) ? fmtNum(v, 2) + ' ' + (CURRENCY[currency] || currency || '₽') : '—');
    const fmtDate = (v) => {
      if (v === null || v === undefined || v === '') return '—';
      const d = new Date(v);
      if (Number.isNaN(d.getTime())) return String(v);
      return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    };

    const suggestionKey = (provider, suggestion) => provider + '|' + suggestion.model + '|' + suggestion.channel;

    function balanceText(t, balance, currency) {
      if (!balance) return t('wizardBalanceMissing');
      const amount = isNum(balance.amount) ? balance.amount : (isNum(balance.balance_rub) ? balance.balance_rub : balance.balance);
      const parts = [fmtMoney(amount, balance.currency || currency)];
      if (isNum(balance.budget)) parts.push(t('balanceBudget', { value: fmtMoney(balance.budget, balance.currency || currency) }));
      if (isNum(balance.allowance)) parts.push(t('balanceAllowance', { value: fmtMoney(balance.allowance, balance.currency || currency) }));
      if (isNum(balance.reserved)) parts.push(t('balanceReserved', { value: fmtMoney(balance.reserved, balance.currency || currency) }));
      return parts.join(' · ');
    }

    function OnboardingWizard(props) {
      const { t, gateways, onClose, onSkip, onFinished } = props;
      const [step, setStep] = useState(0);
      const [selected, setSelected] = useState(() => gateways.map((gateway) => gateway.id));
      const [keys, setKeys] = useState({});
      const [checks, setChecks] = useState({});
      const [choices, setChoices] = useState({});
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState(null);

      useEffect(() => {
        if (step !== 4) return;
        setChoices((previous) => {
          if (Object.keys(previous).length > 0) return previous;
          const next = {};
          for (const id of selected) {
            const first = checks[id]?.data?.suggestions?.[0];
            if (first) next[suggestionKey(id, first)] = true;
          }
          return next;
        });
      }, [step]);

      const toggleSelected = (id) => {
        setSelected((previous) => previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id]);
      };
      const changeKey = (id, value) => {
        setKeys((previous) => ({ ...previous, [id]: value }));
        setChecks((previous) => {
          if (!previous[id]) return previous;
          const next = { ...previous };
          delete next[id];
          return next;
        });
      };
      const skip = async () => {
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
          await onSkip();
        } catch (failure) {
          setError(String(failure?.message || failure));
        } finally {
          setBusy(false);
        }
      };
      const verify = async (id) => {
        const value = String(keys[id] || '').trim();
        if (value === '') {
          setChecks((previous) => ({ ...previous, [id]: { status: 'error', error: t('wizardKeyRequired') } }));
          return;
        }
        setChecks((previous) => ({ ...previous, [id]: { status: 'loading' } }));
        try {
          const res = await fetch(API + '/onboarding/verify', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ provider: id, value }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data?.ok) throw new Error(data?.error || ('HTTP ' + res.status));
          setChecks((previous) => ({ ...previous, [id]: { status: 'ok', data } }));
        } catch (failure) {
          setChecks((previous) => ({ ...previous, [id]: { status: 'error', error: String(failure?.message || failure) } }));
        }
      };

      const allVerified = selected.length > 0 && selected.every((id) => checks[id]?.status === 'ok');
      const suggestions = selected.flatMap((id) => (checks[id]?.data?.suggestions || []).map((suggestion) => ({
        ...suggestion, provider: id, choiceKey: suggestionKey(id, suggestion),
      })));
      const chosenCount = Object.values(choices).filter(Boolean).length;
      const verifiedKeys = selected.filter((id) => checks[id]?.status === 'ok');
      const canNext = step === 0
        || (step === 1 && selected.length > 0)
        || (step === 2 && allVerified)
        || step === 3
        || step === 4;

      async function finish() {
        if (busy) return;
        setBusy(true);
        setError(null);
        try {
          const body = {
            keys: verifiedKeys.map((id) => ({ provider: id, value: String(keys[id] || '').trim() })),
            models: suggestions.filter((suggestion) => choices[suggestion.choiceKey]).map((suggestion) => ({
              provider: suggestion.provider, model: suggestion.model, channel: suggestion.channel,
            })),
          };
          const res = await fetch(API + '/onboarding/complete', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(body),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data?.ok) throw new Error(data?.error || ('HTTP ' + res.status));
          onFinished(data);
        } catch (failure) {
          setError(String(failure?.message || failure));
        } finally {
          setBusy(false);
        }
      }

      const titles = [
        t('wizardWelcomeTitle'),
        t('wizardChooseTitle'),
        t('wizardKeysTitle'),
        t('wizardBalanceTitle'),
        t('wizardModelsTitle'),
        t('wizardSummaryTitle'),
      ];
      let body = [];
      if (step === 0) {
        body = [
          h('p', { style: S.hint }, t('wizardWelcomeText')),
          h('div', { style: { ...S.muted, fontWeight: 600 } }, t('wizardAvailable')),
          h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8 } },
            gateways.map((gateway) => h('div', { key: gateway.id, style: { ...S.channelRow, padding: '9px 11px' } },
              h('div', null,
                h('div', { style: { fontWeight: 600 } }, gateway.label),
                h('div', { style: S.muted }, gateway.keyRef || gateway.route || gateway.id),
              ),
            )),
          ),
          h('p', { style: S.hint }, t('wizardWelcomeHint')),
        ];
      } else if (step === 1) {
        body = [
          h('p', { style: S.hint }, t('wizardChooseText')),
          ...gateways.map((gateway) => h('label', { key: gateway.id, style: { ...S.channelRow, cursor: 'pointer' } },
            h('input', {
              type: 'checkbox', checked: selected.includes(gateway.id),
              onChange: () => toggleSelected(gateway.id),
            }),
            h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, flex: 1 } },
              h('div', { style: { fontWeight: 600 } }, gateway.label),
              h('div', { style: S.muted }, (gateway.route || gateway.id) + ' · ' + (gateway.keyRef || gateway.id)),
            ),
          )),
          selected.length === 0 ? h('p', { style: { ...S.hint, color: 'var(--dsw-alias-state-warn-primary)' } }, t('wizardChooseEmpty')) : null,
          h('div', null, h('button', { type: 'button', style: S.btnGhost, disabled: busy, onClick: skip }, t('wizardLater'))),
        ];
      } else if (step === 2) {
        body = [
          h('p', { style: S.hint }, t('wizardKeysText')),
          ...selected.map((id) => {
            const gateway = gateways.find((item) => item.id === id) || { id, label: id };
            const check = checks[id] || {};
            return h('div', { key: id, style: { ...S.card, padding: '12px 14px' } },
              h('div', { style: S.cardHead },
                h('div', null,
                  h('div', { style: { fontWeight: 600 } }, gateway.label),
                  h('div', { style: S.muted }, gateway.keyRef || gateway.id),
                ),
                check.status === 'ok' ? h('span', { style: S.ok }, '✓') : null,
              ),
              h('div', { style: S.row },
                h('input', {
                  style: S.input, type: 'password', autoComplete: 'off', spellCheck: false,
                  placeholder: t('keyPlaceholder'), value: keys[id] || '', disabled: busy || check.status === 'loading',
                  onChange: (event) => changeKey(id, event.target.value),
                  onKeyDown: (event) => { if (event.key === 'Enter') verify(id); },
                }),
                h('button', {
                  type: 'button', style: { ...S.btnGhost, opacity: busy || check.status === 'loading' ? 0.6 : 1 },
                  disabled: busy || check.status === 'loading', onClick: () => verify(id),
                }, check.status === 'loading' ? t('wizardVerifying') : t('wizardVerify')),
              ),
              check.status === 'ok'
                ? h('p', { style: S.ok }, t('wizardVerified', { count: check.data.chatModelCount ?? check.data.modelCount ?? 0 }))
                : null,
              check.status === 'error'
                ? h('p', { style: S.err }, t('wizardVerifyFailed') + ': ' + check.error)
                : null,
            );
          }),
        ];
      } else if (step === 3) {
        body = [
          h('p', { style: S.hint }, t('wizardBalanceText')),
          ...selected.map((id) => {
            const gateway = gateways.find((item) => item.id === id) || { id, label: id, currency: 'RUB' };
            const data = checks[id]?.data;
            let text = t('wizardBalanceMissing');
            let style = S.hint;
            if (data) {
              if (!data.balanceSupported) text = t('wizardNoBalance');
              else if (data.balanceError) { text = t('wizardBalanceError') + ': ' + data.balanceError; style = S.err; }
              else text = balanceText(t, data.balance, gateway.currency);
            }
            return h('div', { key: id, style: { ...S.card, padding: '12px 14px' } },
              h('div', { style: S.cardHead }, h('div', { style: { fontWeight: 600 } }, gateway.label), h('div', { style: { ...style, textAlign: 'right' } }, text)),
            );
          }),
        ];
      } else if (step === 4) {
        body = [
          h('p', { style: S.hint }, t('wizardModelsText')),
          suggestions.length === 0 ? h('p', { style: S.hint }, t('wizardModelsEmpty')) : null,
          ...selected.map((id) => {
            const gateway = gateways.find((item) => item.id === id) || { id, label: id };
            const items = suggestions.filter((suggestion) => suggestion.provider === id);
            if (items.length === 0) return null;
            return h('div', { key: id, style: { ...S.card, padding: '12px 14px' } },
              h('div', { style: { fontWeight: 600 } }, gateway.label),
              ...items.map((suggestion) => h('label', { key: suggestion.choiceKey, style: { ...S.channelRow, cursor: 'pointer' } },
                h('input', {
                  type: 'checkbox', checked: !!choices[suggestion.choiceKey],
                  onChange: (event) => setChoices((previous) => ({ ...previous, [suggestion.choiceKey]: event.target.checked })),
                }),
                h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, flex: 1 } },
                  h('div', { style: { fontWeight: 500 } }, suggestion.name || suggestion.model),
                  h('div', { style: S.muted }, suggestion.model + (suggestion.channel !== suggestion.model ? ' → ' + suggestion.channel : '')),
                ),
              )),
            );
          }),
        ];
      } else {
        body = [
          h('p', { style: S.hint }, t('wizardSummaryText', { keys: verifiedKeys.length, models: chosenCount })),
          verifiedKeys.length === 0 ? h('p', { style: S.warn || S.hint }, t('wizardNoKeys')) : null,
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
            verifiedKeys.map((id) => {
              const gateway = gateways.find((item) => item.id === id) || { id, label: id };
              return h('div', { key: id, style: S.muted }, '✓ ' + gateway.label + ' · ' + (gateway.keyRef || id));
            }),
          ),
        ];
      }

      return h('div', { style: S.page },
        h('div', { style: S.header },
          h('div', null,
            h('h1', { style: S.h1 }, t('wizardTitle')),
            h('p', { style: S.sub }, t('wizardStep', { step: step + 1, total: 6 })),
          ),
          h('button', { type: 'button', style: S.btnGhost, disabled: busy, onClick: onClose }, t('wizardClose')),
        ),
        h('section', { style: S.card },
          h('h2', { style: S.h2 }, titles[step]),
          ...body,
        ),
        error ? h('div', { style: S.card }, h('p', { style: S.err }, t('wizardSaveFailed') + ': ' + error)) : null,
        h('div', { style: { ...S.row, justifyContent: 'space-between' } },
          h('div', { style: S.row },
            step > 0 ? h('button', { type: 'button', style: S.btnGhost, disabled: busy, onClick: () => setStep((value) => value - 1) }, t('wizardBack')) : null,
          ),
          h('div', { style: S.row },
            step < 5 ? h('button', { type: 'button', style: S.btnGhost, disabled: busy, onClick: skip }, t('wizardSkip')) : null,
            step < 5
              ? h('button', {
                  type: 'button', style: { ...S.btn, opacity: canNext && !busy ? 1 : 0.5 },
                  disabled: !canNext || busy, onClick: () => setStep((value) => value + 1),
                }, t('wizardNext'))
              : h('button', {
                  type: 'button', style: { ...S.btn, opacity: busy ? 0.5 : 1 },
                  disabled: busy, onClick: finish,
                }, busy ? t('wizardSaving') : t('wizardFinish')),
          ),
        ),
      );
    }

    function Panel(props) {
      const t = props.t;
      const [state, setState] = useState({ phase: 'loading', data: null, error: null });
      const [keyInput, setKeyInput] = useState('');
      const [busy, setBusy] = useState(false);
      const [notice, setNotice] = useState(null);
      const [filter, setFilter] = useState('');
      const [expanded, setExpanded] = useState(null);
      const [adding, setAdding] = useState(null);
      const [modelNotice, setModelNotice] = useState(null);
      const [query, setQuery] = useState('');
      const [mode, setMode] = useState('turbo');
      const [search, setSearch] = useState({ phase: 'idle' });
      const [providerId, setProviderId] = useState('plusvibeapi');
      const [providerOptions, setProviderOptions] = useState([]);
      const [wizardOpen, setWizardOpen] = useState(false);
      const [banner, setBanner] = useState(null);
      const providerRef = React.useRef(providerId);
      const autoWizardRef = React.useRef(false);
      providerRef.current = providerId;

      const load = useCallback(async (force) => {
        const requested = providerId;
        setState((s) => ({ ...s, phase: 'loading' }));
        try {
          const query = '?provider=' + encodeURIComponent(requested) + (force === true ? '&refresh=1' : '');
          const res = await fetch(API + '/overview' + query, { cache: 'no-store', credentials: 'same-origin' });
          const data = await res.json().catch(() => null);
          if (providerRef.current !== requested) return;
          if (!res.ok || !data || data.error) throw new Error(data?.error || 'HTTP ' + res.status);
          if (Array.isArray(data.providers)) setProviderOptions(data.providers);
          setState({ phase: 'ready', data, error: null });
        } catch (error) {
          if (providerRef.current !== requested) return;
          setState((s) => ({ ...s, phase: 'error', error: String(error?.message || error) }));
        }
      }, [providerId]);

      useEffect(() => { load(); }, [load]);

      useEffect(() => {
        if (autoWizardRef.current) return;
        if (state.phase !== 'ready' || !state.data) return;
        autoWizardRef.current = true;
        if (state.data.onboarding?.needed) setWizardOpen(true);
      }, [state.phase, state.data]);

      const finishWizard = useCallback((result) => {
        setWizardOpen(false);
        const keys = Array.isArray(result?.savedKeys) ? result.savedKeys.length : 0;
        const added = Array.isArray(result?.addedModels) ? result.addedModels.length : 0;
        const errors = Array.isArray(result?.modelErrors) ? result.modelErrors : [];
        let text = t('wizardSaved') + ' ' + t('wizardSavedSummary', { keys, models: added });
        if (errors.length > 0) {
          text += ' ' + t('wizardModelErrors', { list: errors.map((item) => item.model + ': ' + item.error).join('; ') });
        }
        setBanner({ kind: errors.length > 0 ? 'err' : 'ok', text });
        setTimeout(() => { load(); }, 800);
      }, [load, t]);

      const skipWizard = useCallback(async () => {
        const res = await fetch(API + '/onboarding/complete', {
          method: 'POST', credentials: 'same-origin',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ skip: true }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) throw new Error(data?.error || ('HTTP ' + res.status));
        setWizardOpen(false);
        setBanner({ kind: 'ok', text: t('wizardSkipDone') });
        setTimeout(() => { load(); }, 800);
      }, [load, t]);

      function switchProvider(id) {
        if (id === providerId) return;
        providerRef.current = id;
        setProviderId(id);
        setState({ phase: 'loading', data: null, error: null });
        setKeyInput('');
        setNotice(null);
        setFilter('');
        setExpanded(null);
        setModelNotice(null);
        setQuery('');
        setSearch({ phase: 'idle' });
      }

      async function saveKey() {
        const value = keyInput.trim();
        if (value === '' || busy) return;
        setBusy(true);
        setNotice(null);
        try {
          const res = await fetch(API + '/key', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ value, provider: providerId }),
          });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data?.ok) throw new Error(data?.error || 'HTTP ' + res.status);
          setKeyInput('');
          setNotice({ kind: 'ok', text: t('keySaved') });
          await load();
        } catch (error) {
          setNotice({ kind: 'err', text: String(error?.message || error) });
        } finally {
          setBusy(false);
        }
      }

      async function removeKey() {
        if (busy) return;
        setBusy(true);
        setNotice(null);
        try {
          const res = await fetch(API + '/key?provider=' + encodeURIComponent(providerId), { method: 'DELETE', credentials: 'same-origin' });
          const data = await res.json().catch(() => null);
          if (!res.ok || !data?.ok) throw new Error(data?.error || 'HTTP ' + res.status);
          setNotice({ kind: 'ok', text: t('keyRemoved') });
          setSearch({ phase: 'idle' });
          await load();
        } catch (error) {
          setNotice({ kind: 'err', text: String(error?.message || error) });
        } finally {
          setBusy(false);
        }
      }

      async function runSearch() {
        const q = query.trim();
        if (q === '' || search.phase === 'loading') return;
        setSearch({ phase: 'loading' });
        try {
          const res = await fetch(API + '/search', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ query: q, mode }),
          });
          const data = await res.json().catch(() => null);
          if (!data) throw new Error('HTTP ' + res.status);
          if (!data.ok) { setSearch({ phase: 'error', error: data.error || 'Error' }); return; }
          setSearch({ phase: 'done', data: data.data, mode: data.mode });
        } catch (error) {
          setSearch({ phase: 'error', error: String(error?.message || error) });
        }
      }

      async function addModel(model, variant) {
        if (adding) return;
        setAdding(variant.model);
        setModelNotice(null);
        try {
          const res = await fetch(API + '/models', {
            method: 'POST', credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ model: model.id, channel: variant.model, provider: providerId }),
          });
          const body = await res.json().catch(() => null);
          if (!res.ok || !body?.ok) throw new Error(body?.error || 'HTTP ' + res.status);
          setModelNotice({ kind: 'ok', text: t(body.already ? 'modelAlready' : 'modelAdded', { name: body.model?.name || variant.model }) });
          await load();
        } catch (error) {
          setModelNotice({ kind: 'err', text: String(error?.message || error) });
        } finally {
          setAdding(null);
        }
      }

      const data = state.data;
      const gateways = Array.isArray(data?.providers) ? data.providers : providerOptions;
      const gateway = gateways.find((p) => p.id === providerId) || data?.provider || {
        id: providerId,
        label: providerId === 'plusvibeapi' ? 'PlusVibeAPI' : providerId,
        route: providerId,
        currency: 'RUB',
        docs: '',
        capabilities: { balance: providerId === 'plusvibeapi', usage: providerId === 'plusvibeapi', search: providerId === 'plusvibeapi' },
      };
      const caps = gateway.capabilities || {};
      const gatewayCurrency = gateway.currency || 'RUB';
      const key = data?.key;
      const configured = !!key?.configured;
      const loading = state.phase === 'loading';

      const models = useMemo(() => (Array.isArray(data?.models) ? data.models : []), [data]);
      const filteredModels = useMemo(() => {
        const needle = filter.trim().toLowerCase();
        if (needle === '') return models;
        return models.filter((m) => String(m.id).toLowerCase().includes(needle) || String(m.name).toLowerCase().includes(needle));
      }, [models, filter]);
      const shownModels = filteredModels.slice(0, filter.trim() === '' ? 12 : 40);
      const dsh = data?.dsh || { canEdit: false, models: [] };
      const dshIds = useMemo(() => new Set((Array.isArray(dsh.models) ? dsh.models : []).map((m) => m.id)), [data]);
      const staleDsh = (Array.isArray(dsh.models) ? dsh.models : []).filter((m) => m.stale);
      const pricingByModel = useMemo(() => {
        const map = new Map();
        for (const entry of Array.isArray(data?.pricing) ? data.pricing : []) {
          if (entry && typeof entry.model === 'string') map.set(entry.model, Array.isArray(entry.variants) ? entry.variants : []);
        }
        return map;
      }, [data]);
      const channelLabel = (v) => {
        if (v.direct) return t('channelDirect');
        if (typeof v.provider_alias === 'string' && v.provider_alias !== '') return v.provider_alias;
        const idx = String(v.model).lastIndexOf(':');
        return idx >= 0 ? String(v.model).slice(idx + 1) : t('channelDefaultName');
      };

      const sourceLabel = (source) => {
        if (source === 'stored' || source === 'store' || source === 'credentials') return t('sourceStored');
        if (source === 'environment' || source === 'env') return t('sourceEnvironment');
        return source ? String(source) : t('sourceUnknown');
      };

      const pill = state.phase === 'loading' && data === null
        ? h('span', { style: S.pill(true) }, t('statusChecking'))
        : h('span', { style: S.pill(configured) }, configured ? t('statusOn') : t('statusOff'));
      const bal = data?.balance;
      const balAmount = isNum(bal?.amount) ? bal.amount : (isNum(bal?.balance_rub) ? bal.balance_rub : bal?.balance);
      const balCurrency = bal?.currency || gatewayCurrency;
      const balanceDetails = [];
      if (isNum(bal?.total)) balanceDetails.push(t('balanceTotal', { value: fmtMoney(bal.total, balCurrency) }));
      if (isNum(bal?.reserved)) balanceDetails.push(t('balanceReserved', { value: fmtMoney(bal.reserved, balCurrency) }));
      if (isNum(bal?.spent)) balanceDetails.push(t('balanceSpent', { value: fmtMoney(bal.spent, balCurrency) }));
      if (isNum(bal?.budget)) balanceDetails.push(t('balanceBudget', { value: fmtMoney(bal.budget, balCurrency) }));
      if (isNum(bal?.allowance)) balanceDetails.push(t('balanceAllowance', { value: fmtMoney(bal.allowance, balCurrency) }));

      if (wizardOpen) {
        return h(OnboardingWizard, {
          t,
          gateways,
          onClose: () => setWizardOpen(false),
          onSkip: skipWizard,
          onFinished: finishWizard,
        });
      }

      return h('div', { style: S.page },
        h('div', { style: S.header },
          h('div', null,
            h('h1', { style: S.h1 }, t('nav')),
            h('p', { style: S.sub }, t('subtitle')),
          ),
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
            pill,
            h('button', {
              type: 'button',
              style: { ...S.btnGhost, opacity: data === null ? 0.5 : 1 },
              disabled: data === null,
              onClick: () => { setWizardOpen(true); setBanner(null); },
            }, t('onboardingButton')),
            h('button', { type: 'button', style: { ...S.btnGhost, opacity: loading ? 0.6 : 1 }, disabled: loading, onClick: () => load(true) }, loading ? t('refreshing') : t('refresh')),
          ),
        ),

        banner ? h('div', { style: S.card }, h('p', { role: 'status', style: banner.kind === 'err' ? S.err : S.ok }, banner.text)) : null,

        gateways.length > 1
          ? h('div', { style: S.row, role: 'tablist', 'aria-label': t('providerPick') },
              gateways.map((p) => h('button', {
                key: p.id, type: 'button', role: 'tab', 'aria-selected': p.id === providerId,
                style: S.tab(p.id === providerId), onClick: () => switchProvider(p.id),
              }, p.label)),
            )
          : null,

        state.phase === 'error'
          ? h('div', { style: S.card },
              h('p', { style: S.err }, t('errorLoad') + ': ' + state.error),
              h('div', { style: S.row }, h('button', { type: 'button', style: S.btnGhost, onClick: () => load() }, t('retry'))),
            )
          : null,

        h('section', { style: S.card },
          h('div', { style: S.cardHead },
            h('h2', { style: S.h2 }, t('keyTitle')),
            key?.masked ? h('code', { style: S.code }, key.masked) : null,
          ),
          h('p', { style: S.hint }, t('keyHint', { ref: key?.ref || gateway.keyRef || '…', route: gateway.route || providerId })),
          configured
            ? h('div', { style: S.row },
                h('span', { style: S.muted }, t('keySource', { source: sourceLabel(key.source) })),
                key.canEdit === false ? h('span', { style: S.muted }, t('keyReadOnly')) : null,
              )
            : null,
          key && key.canEdit === false
            ? null
            : h('div', { style: S.row },
                h('input', {
                  style: S.input, type: 'password', autoComplete: 'off', spellCheck: false,
                  placeholder: configured ? t('keyPlaceholderReplace') : t('keyPlaceholder'),
                  value: keyInput, disabled: busy,
                  onChange: (event) => setKeyInput(event.target.value),
                  onKeyDown: (event) => { if (event.key === 'Enter') saveKey(); },
                }),
                h('button', { type: 'button', style: { ...S.btn, opacity: busy || keyInput.trim() === '' ? 0.5 : 1 }, disabled: busy || keyInput.trim() === '', onClick: saveKey }, busy ? t('keySaving') : configured ? t('keyReplace') : t('keySave')),
                configured
                  ? h('button', { type: 'button', style: { ...S.btnDanger, opacity: busy ? 0.5 : 1 }, disabled: busy, onClick: removeKey }, t('keyRemove'))
                  : null,
              ),
          notice ? h('p', { style: notice.kind === 'ok' ? S.ok : S.err }, notice.text) : null,
        ),

        data !== null && !configured
          ? h('div', { style: S.card }, h('p', { style: S.hint }, t('missingKey', { label: gateway.label })))
          : null,

        configured && caps.balance && bal
          ? h('section', { style: S.card },
              h('h2', { style: S.h2 }, t('balanceTitle')),
              h('div', { style: { fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' } }, fmtMoney(balAmount, balCurrency)),
              h('p', { style: S.hint }, t('balanceCaption', { label: gateway.label })),
              balanceDetails.length > 0 ? h('p', { style: S.muted }, balanceDetails.join(' · ')) : null,
            )
          : null,
        configured && data?.balanceError
          ? h('div', { style: S.card }, h('p', { style: S.err }, data.balanceError))
          : null,
        configured && !caps.balance && data !== null
          ? h('div', { style: S.card },
              h('p', { style: S.hint }, t('balanceUnavailable')),
              gateway.docs ? h('a', { href: gateway.docs, target: '_blank', rel: 'noreferrer noopener', style: S.link }, gateway.docs) : null,
            )
          : null,

        configured && caps.usage
          ? h('section', { style: S.card },
              h('div', { style: S.cardHead },
                h('h2', { style: S.h2 }, t('usageTitle')),
                data?.usage ? h('span', { style: S.muted }, t('usageTotal', { total: data.usage.total })) : null,
              ),
              data?.usageError ? h('p', { style: S.err }, t('usageError') + ': ' + data.usageError) : null,
              data?.usage && data.usage.data.length === 0 ? h('p', { style: S.hint }, t('usageEmpty')) : null,
              data?.usage && data.usage.data.length > 0
                ? h('div', { style: S.tableWrap },
                    h('table', { style: S.table },
                      h('thead', null, h('tr', null,
                        h('th', { style: S.th }, t('usageDate')),
                        h('th', { style: S.th }, t('usageModel')),
                        h('th', { style: S.thNum }, t('usageTokens')),
                        h('th', { style: S.thNum }, t('usageCost')),
                      )),
                      h('tbody', null, data.usage.data.map((r) => h('tr', { key: r.id },
                        h('td', { style: { ...S.td, whiteSpace: 'nowrap' } }, fmtDate(r.created_at)),
                        h('td', { style: { ...S.td, overflowWrap: 'anywhere' } }, r.model),
                        h('td', { style: S.tdNum }, fmtTokens(r.total_tokens)),
                        h('td', { style: S.tdNum }, fmtRub(r.cost_rub, 4)),
                      ))),
                    ),
                  )
                : null,
            )
          : null,

        configured
          ? h('section', { style: S.card },
              h('div', { style: S.cardHead },
                h('h2', { style: S.h2 }, t('modelsTitle')),
                models.length > 0 ? h('span', { style: S.muted }, t('modelsCount', { total: models.length })) : null,
              ),
              data?.modelsError ? h('p', { style: S.err }, t('modelsError') + ': ' + data.modelsError) : null,
              data?.pricingError ? h('p', { style: S.err }, t('pricingError') + ': ' + data.pricingError) : null,
              staleDsh.length > 0 ? h('p', { style: S.err }, t('dshStale', { label: gateway.label, names: staleDsh.map((m) => m.id).join(', ') })) : null,
              models.length > 0
                ? h('div', { style: S.row },
                    h('input', {
                      style: S.input, type: 'search', placeholder: t('modelsFilter'), value: filter,
                      onChange: (event) => setFilter(event.target.value),
                    }),
                    h('span', { style: S.muted }, t('modelsShown', { shown: shownModels.length, total: filteredModels.length })),
                  )
                : null,
              modelNotice ? h('p', { role: 'status', style: modelNotice.kind === 'ok' ? S.ok : S.err }, modelNotice.text) : null,
              models.length > 0 && shownModels.length === 0 ? h('p', { style: S.hint }, t('modelsEmpty')) : null,
              shownModels.length > 0
                ? h('div', { style: S.tableWrap },
                    h('table', { style: S.table },
                      h('thead', null, h('tr', null,
                        h('th', { style: S.th }, t('usageModel')),
                        h('th', { style: S.thNum }, t('modelContext')),
                        h('th', { style: S.thNum }, t('modelInput')),
                        h('th', { style: S.thNum }, t('modelOutput')),
                        h('th', { style: S.thNum }, t('dshColumn')),
                      )),
                      h('tbody', null, shownModels.map((m) => {
                        const isOpen = expanded === m.id;
                        const priced = pricingByModel.get(m.id) || [];
                        const variants = priced.length > 0
                          ? priced
                          : (gateway.id === 'plusvibeapi' ? [] : [{
                              model: m.id, provider_alias: null, is_default: true, direct: true,
                              input_rub: m.input_per_1m, output_rub: m.output_per_1m, currency: m.currency || gatewayCurrency,
                            }]);
                        return h(React.Fragment, { key: m.id },
                          h('tr', null,
                            h('td', { style: S.td },
                              h('div', { style: { fontWeight: 500 } }, m.name),
                              m.name !== m.id ? h('div', { style: S.muted }, m.id) : null,
                            ),
                            h('td', { style: S.tdNum }, fmtContext(m.context)),
                            h('td', { style: S.tdNum }, fmtMoney(m.input_per_1m, m.currency || gatewayCurrency)),
                            h('td', { style: S.tdNum }, fmtMoney(m.output_per_1m, m.currency || gatewayCurrency)),
                            h('td', { style: S.tdNum },
                              m.type === 'chat'
                                ? h('button', {
                                    type: 'button', 'aria-expanded': isOpen,
                                    style: { ...S.btnGhost, padding: '4px 10px', fontSize: 12 },
                                    onClick: () => { setExpanded(isOpen ? null : m.id); setModelNotice(null); },
                                  }, isOpen ? t('modelAddClose') : t('modelAdd'))
                                : h('span', { style: S.muted }, '—'),
                            ),
                          ),
                          isOpen
                            ? h('tr', null,
                                h('td', { colSpan: 5, style: { ...S.td, paddingTop: 10, paddingBottom: 12 } },
                                  h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                                    h('div', { style: S.muted }, t('channelsTitle', { name: m.name })),
                                    variants.length === 0 ? h('p', { style: S.hint }, t('channelNoData')) : null,
                                    variants.map((v) => {
                                      const added = dshIds.has(v.model);
                                      const busyNow = adding === v.model;
                                      return h('div', { key: v.model, style: S.channelRow },
                                        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 2, minWidth: 200, flex: 1 } },
                                          h('div', null,
                                            h('span', { style: { fontWeight: 600 } }, channelLabel(v)),
                                            v.is_default ? h('span', { style: S.muted }, ' · ' + t('channelDefault')) : null,
                                          ),
                                          h('div', { style: S.muted }, t('channelPrices', {
                                            input: fmtMoney(v.input_rub, v.currency || gatewayCurrency),
                                            output: fmtMoney(v.output_rub, v.currency || gatewayCurrency),
                                          })),
                                        ),
                                        added
                                          ? h('span', { style: S.ok }, t('channelAlready'))
                                          : h('button', {
                                              type: 'button',
                                              disabled: !dsh.canEdit || !!adding,
                                              style: { ...S.btn, padding: '5px 12px', fontSize: 12.5, opacity: !dsh.canEdit || !!adding ? 0.5 : 1 },
                                              onClick: () => addModel(m, v),
                                            }, busyNow ? t('channelAdding') : t('channelAdd')),
                                      );
                                    }),
                                    dsh.canEdit ? null : h('p', { style: S.hint }, t('dshReadOnly') + (dsh.reason ? ' ' + dsh.reason : '')),
                                    h('p', { style: S.hint }, t('channelsHint')),
                                  ),
                                ),
                              )
                            : null,
                        );
                      })),
                    ),
                  )
                : null,
              models.length > 0 ? h('p', { style: S.hint }, t('modelsHint')) : null,
            )
          : null,

        configured && caps.search
          ? h('section', { style: S.card },
              h('h2', { style: S.h2 }, t('searchTitle')),
              h('p', { style: S.hint }, t('searchHint')),
              h('div', { style: S.row },
                h('input', {
                  style: S.input, type: 'search', placeholder: t('searchPlaceholder'), value: query,
                  onChange: (event) => setQuery(event.target.value),
                  onKeyDown: (event) => { if (event.key === 'Enter') runSearch(); },
                }),
                h('select', {
                  style: { ...S.input, flex: '0 0 auto', minWidth: 110, width: 'auto' }, value: mode,
                  onChange: (event) => setMode(event.target.value),
                }, ['turbo', 'base', 'pro', 'summary'].map((m) => h('option', { key: m, value: m }, m))),
                h('button', { type: 'button', style: { ...S.btn, opacity: query.trim() === '' || search.phase === 'loading' ? 0.5 : 1 }, disabled: query.trim() === '' || search.phase === 'loading', onClick: runSearch }, search.phase === 'loading' ? t('searchRunning') : t('searchRun')),
              ),
              search.phase === 'error' ? h('p', { style: S.err }, t('searchError') + ': ' + search.error) : null,
              search.phase === 'done'
                ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
                    isNum(search.data?.cost_rub) ? h('p', { style: S.muted }, t('searchCost', { cost: fmtRub(search.data.cost_rub, 4) })) : null,
                    typeof search.data?.answer === 'string' && search.data.answer !== ''
                      ? h('div', null,
                          h('div', { style: { ...S.muted, marginBottom: 4 } }, t('searchAnswer')),
                          h('div', { style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }, search.data.answer),
                        )
                      : null,
                    search.data?.results && search.data.results.length > 0
                      ? h('div', null,
                          h('div', { style: { ...S.muted, marginBottom: 4 } }, t('searchSources')),
                          h('ol', { style: { margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6 } },
                            search.data.results.map((r, i) => h('li', { key: i },
                              h('a', { href: r.url, target: '_blank', rel: 'noreferrer noopener', style: S.link }, r.title || r.url),
                              r.snippet ? h('div', { style: S.muted }, r.snippet) : null,
                            )),
                          ),
                        )
                      : null,
                    search.data?.results && search.data.results.length === 0 && !search.data?.answer
                      ? h('p', { style: S.hint }, t('searchNoResults'))
                      : null,
                  )
                : null,
            )
          : null,

        h('p', { style: S.hint }, t('footer'), ' ',
          gateway.docs
            ? h('a', { href: gateway.docs, target: '_blank', rel: 'noreferrer noopener', style: S.link }, gateway.docs)
            : 'plusvibeapi.ru/docs',
        ),
      );
    }

    // The host renders a plugin's `main` entry as a direct child of a clipped
    // flex column. Entry pages own their scroll container, so the panel needs
    // this wrapper or everything below the first screen is cut off.
    function MainView(props = {}) {
      return h('div', { style: S.mainRoot }, h(Panel, { t: props.t }));
    }

    function NavIcon(props) {
      const size = props?.size ?? 16;
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true, style: { display: 'block' } },
        h('rect', { x: 2, y: 2, width: 20, height: 20, rx: 6, fill: 'var(--dsw-alias-brand-primary, #4f7cff)' }),
        h('path', { d: 'M13.2 5.5 7.5 13h4l-.7 5.5L16.5 11h-4l.7-5.5Z', fill: '#fff' }),
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { ru, en }), 'ru-ai-gateways: dictionaries');
        const t = ctx.locale.bind(NS);

        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon',
          id: LEGACY_SETTINGS_ID,
          order: 45,
        }, NavIcon));

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: LEGACY_SETTINGS_ID,
          order: 45,
          label: () => t('nav'),
          locale: NS,
          inject: () => ({ t }),
        }, (owner = {}) => h(Panel, { t: owner.t || t })));

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: NS,
          key: NS,
          order: 50,
          label: () => t('menuLabel'),
          locale: NS,
          inject: () => ({ t }),
        }, (owner = {}) => h('span', {
          style: { display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 },
        }, h(NavIcon, { size: 16 }), h('span', null, owner.t ? owner.t('menuLabel') : t('menuLabel')))));

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          id: NS,
          key: NS,
          order: 50,
          label: () => t('menuLabel'),
          locale: NS,
          inject: () => ({ t }),
        }, (owner = {}) => h(MainView, { t: owner.t || t })));
      },
    };
  },
});
