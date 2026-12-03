// LOCAL: browser half of the review-route picker (AGENTS.md difference 10).
// A profile plugin cannot expose its own generated Remote namespace, so the
// picker renders the catalog through `/otto json` and writes through
// `/otto apply` and `/otto effort` over the command bridge, addressed to one
// existing Session.
//
// Model and reasoning depth are two independent chips, matching the composer's
// own model seat (ui-model-selection): a 28px chip with a caption chevron,
// opening a provider-grouped menu with a trailing check. They live on this
// bundle's page under Plugins, keyed by the package name.
window.__ModuleLoader__.load({
  id: 'dsh-otto-approve',
  factory(require) {
    const React = require('react')
    const { createPortal } = require('react-dom')

    const { useCallback, useEffect, useRef, useState } = React
    const h = React.createElement

    const NS = 'ottoApprove'
    const en = {
      model: 'Review model',
      settings: 'Otto review settings',
      effort: 'Reasoning depth',
      autoReject: 'Auto reject',
      on: 'On',
      off: 'Off',
      autoRejectNote: 'On turns every reviewer denial into a final rejection instead of asking you.',
      follow: 'Follow the session model',
      effortDefault: 'Model default',
      noEfforts: 'This model advertises no reasoning depth.',
      refresh: 'Refresh',
      retry: 'Retry',
      loading: 'Reading the model catalog…',
      noSession: 'Open any session first: the picker writes through that session’s command channel.',
      sessionFailed: 'The session list request failed',
      updated: 'Change applied.',
      applying: 'Applying change…',
      memoryOnly: 'This run only: the profile has no configuration editor, so this change was not saved.',
      refreshAfterWriteFailed: 'The change was applied, but the display could not be refreshed: {error}. Retry only rereads the catalog.',
      writeTo: 'Writes land in',
      hint: 'Each change runs /otto in that session; its result says whether the change was saved.',
      failed: 'The catalog request failed',
      none: 'No models are configured for this profile.',
      hidden: 'Additional models hidden by the display limit: {count}.',
    }
    const zh = {
      model: '审查模型',
      settings: 'Otto 审查设置',
      effort: '思考深度',
      autoReject: '自动拒绝',
      on: '开',
      off: '关',
      autoRejectNote: '打开后，审查给出的拒绝直接生效，不再询问你。',
      follow: '跟随会话模型',
      effortDefault: '模型默认',
      noEfforts: '当前模型没有声明思考深度。',
      refresh: '刷新',
      retry: '重试',
      loading: '正在读取模型目录…',
      noSession: '请先打开任意一个会话：下拉经该会话的命令通道写入。',
      sessionFailed: '读取会话列表失败',
      updated: '修改已生效。',
      applying: '正在应用修改…',
      memoryOnly: '仅本次运行有效：profile 没有配置编辑器，此修改不会保存。',
      refreshAfterWriteFailed: '修改已生效，但界面刷新失败：{error}。重试只会重新读取目录。',
      writeTo: '写入会话',
      hint: '每次修改都会在该会话里执行 /otto；结果会说明是否已保存到 profile。',
      failed: '读取模型目录失败',
      none: '当前 profile 没有配置任何模型。',
      hidden: '受显示上限影响而隐藏的模型：{count} 个。',
    }
    const ja = {
      model: 'レビューモデル',
      settings: 'Otto レビュー設定',
      effort: '推論深度',
      autoReject: '自動拒否',
      on: 'オン',
      off: 'オフ',
      autoRejectNote: 'オンにすると、レビュー結果の拒否が確認なしで即時に確定します。',
      follow: 'セッションモデルに従う',
      effortDefault: 'モデルのデフォルト',
      noEfforts: 'このモデルには推論深度が設定されていません。',
      refresh: '更新',
      retry: '再試行',
      loading: 'モデル一覧を読み込み中…',
      noSession: '先にセッションを開いてください。この設定はそのセッションのコマンドチャネル経由で書き込まれます。',
      sessionFailed: 'セッション一覧の読み込みに失敗しました',
      updated: '変更を適用しました。',
      applying: '変更を適用中…',
      memoryOnly: '今回の実行でのみ有効：profile に設定エディターがないため、この変更は保存されません。',
      refreshAfterWriteFailed: '変更は適用されましたが、表示を更新できませんでした：{error}。再試行ではモデル一覧の再読み込みのみを行います。',
      writeTo: '書き込み先セッション',
      hint: '変更のたびにそのセッションで /otto を実行します。結果に profile への保存可否が表示されます。',
      failed: 'モデル一覧の読み込みに失敗しました',
      none: 'この profile にはモデルが設定されていません。',
      hidden: '表示上限により非表示になっているモデル：{count} 件。',
    }
    const es = {
      model: 'Modelo de revisión',
      settings: 'Configuración de revisión de Otto',
      effort: 'Profundidad de razonamiento',
      autoReject: 'Rechazo automático',
      on: 'Activado',
      off: 'Desactivado',
      autoRejectNote: 'Al activarlo, cada rechazo del revisor será definitivo sin pedir confirmación.',
      follow: 'Seguir el modelo de la sesión',
      effortDefault: 'Predeterminado del modelo',
      noEfforts: 'Este modelo no declara profundidad de razonamiento.',
      refresh: 'Actualizar',
      retry: 'Reintentar',
      loading: 'Leyendo el catálogo de modelos…',
      noSession: 'Abre primero una sesión: el selector escribe a través de su canal de comandos.',
      sessionFailed: 'No se pudo leer la lista de sesiones',
      updated: 'Cambio aplicado.',
      applying: 'Aplicando cambio…',
      memoryOnly: 'Solo para esta ejecución: el perfil no tiene editor de configuración, por lo que este cambio no se guardará.',
      refreshAfterWriteFailed: 'El cambio se aplicó, pero no se pudo actualizar la vista: {error}. Reintentar solo vuelve a leer el catálogo.',
      writeTo: 'Se escribe en',
      hint: 'Cada cambio ejecuta /otto en esa sesión; el resultado indica si se guardó en el perfil.',
      failed: 'Error al leer el catálogo',
      none: 'No hay modelos configurados para este perfil.',
      hidden: 'Modelos adicionales ocultos por el límite de visualización: {count}.',
    }
    const fr = {
      model: 'Modèle de contrôle',
      settings: 'Paramètres de contrôle d’Otto',
      effort: 'Profondeur de raisonnement',
      autoReject: 'Rejet automatique',
      on: 'Activé',
      off: 'Désactivé',
      autoRejectNote: 'Lorsque cette option est activée, chaque rejet du réviseur devient définitif sans confirmation.',
      follow: 'Suivre le modèle de la session',
      effortDefault: 'Valeur par défaut du modèle',
      noEfforts: 'Ce modèle ne déclare aucune profondeur de raisonnement.',
      refresh: 'Actualiser',
      retry: 'Réessayer',
      loading: 'Lecture du catalogue de modèles…',
      noSession: 'Ouvrez d’abord une session : le sélecteur écrit via son canal de commandes.',
      sessionFailed: 'Échec de la lecture de la liste des sessions',
      updated: 'Modification appliquée.',
      applying: 'Application de la modification…',
      memoryOnly: 'Pour cette exécution uniquement : le profil n’a pas d’éditeur de configuration, cette modification ne sera donc pas enregistrée.',
      refreshAfterWriteFailed: 'La modification a été appliquée, mais l’affichage n’a pas pu être actualisé : {error}. Réessayer relit uniquement le catalogue.',
      writeTo: 'Session d’écriture',
      hint: 'Chaque modification exécute /otto dans cette session ; le résultat indique si elle a été enregistrée dans le profil.',
      failed: 'Échec de la lecture du catalogue',
      none: 'Aucun modèle n’est configuré pour ce profil.',
      hidden: 'Modèles supplémentaires masqués par la limite d’affichage : {count}.',
    }
    const de = {
      model: 'Prüfmodell',
      settings: 'Otto-Prüfeinstellungen',
      effort: 'Denktiefe',
      autoReject: 'Automatisch ablehnen',
      on: 'Ein',
      off: 'Aus',
      autoRejectNote: 'Wenn aktiviert, wird jede Ablehnung des Prüfmodells ohne Rückfrage endgültig.',
      follow: 'Sitzungsmodell übernehmen',
      effortDefault: 'Modellstandard',
      noEfforts: 'Dieses Modell deklariert keine Denktiefe.',
      refresh: 'Aktualisieren',
      retry: 'Erneut versuchen',
      loading: 'Modellkatalog wird gelesen…',
      noSession: 'Öffne zuerst eine Sitzung: Die Auswahl schreibt über deren Befehlskanal.',
      sessionFailed: 'Sitzungsliste konnte nicht gelesen werden',
      updated: 'Änderung übernommen.',
      applying: 'Änderung wird übernommen…',
      memoryOnly: 'Nur für diesen Lauf: Das Profil hat keinen Konfigurationseditor, daher wird diese Änderung nicht gespeichert.',
      refreshAfterWriteFailed: 'Die Änderung wurde übernommen, aber die Anzeige konnte nicht aktualisiert werden: {error}. Erneut versuchen liest nur den Katalog erneut.',
      writeTo: 'Schreibziel',
      hint: 'Jede Änderung führt /otto in dieser Sitzung aus; das Ergebnis zeigt, ob sie im Profil gespeichert wurde.',
      failed: 'Modellkatalog konnte nicht gelesen werden',
      none: 'Für dieses Profil sind keine Modelle konfiguriert.',
      hidden: 'Weitere wegen des Anzeigelimits ausgeblendete Modelle: {count}.',
    }
    const ru = {
      model: 'Модель проверки',
      settings: 'Настройки проверки Otto',
      effort: 'Глубина рассуждения',
      autoReject: 'Автоматический отказ',
      on: 'Вкл',
      off: 'Выкл',
      autoRejectNote: 'Если включено, каждый отказ проверяющей модели становится окончательным без подтверждения.',
      follow: 'Использовать модель сессии',
      effortDefault: 'По умолчанию для модели',
      noEfforts: 'Эта модель не объявляет глубину рассуждения.',
      refresh: 'Обновить',
      retry: 'Повторить',
      loading: 'Чтение каталога моделей…',
      noSession: 'Сначала откройте сессию: запись выполняется через её канал команд.',
      sessionFailed: 'Не удалось прочитать список сессий',
      updated: 'Изменение применено.',
      applying: 'Применение изменения…',
      memoryOnly: 'Только для этого запуска: в профиле нет редактора конфигурации, поэтому изменение не будет сохранено.',
      refreshAfterWriteFailed: 'Изменение применено, но не удалось обновить отображение: {error}. Повторная попытка только заново прочитает каталог.',
      writeTo: 'Сессия для записи',
      hint: 'Каждое изменение выполняет /otto в этой сессии; результат показывает, сохранено ли оно в профиле.',
      failed: 'Не удалось прочитать каталог',
      none: 'Для этого профиля не настроены модели.',
      hidden: 'Не показано из-за ограничения отображения: {count}.',
    }
    const pt = {
      model: 'Modelo de revisão',
      settings: 'Configurações de revisão do Otto',
      effort: 'Profundidade de raciocínio',
      autoReject: 'Rejeição automática',
      on: 'Ativado',
      off: 'Desativado',
      autoRejectNote: 'Quando ativada, cada rejeição do revisor torna-se final sem pedir confirmação.',
      follow: 'Seguir o modelo da sessão',
      effortDefault: 'Predefinição do modelo',
      noEfforts: 'Este modelo não declara profundidade de raciocínio.',
      refresh: 'Atualizar',
      retry: 'Tentar novamente',
      loading: 'Lendo o catálogo de modelos…',
      noSession: 'Abra uma sessão primeiro: o seletor grava pelo canal de comandos dessa sessão.',
      sessionFailed: 'Não foi possível ler a lista de sessões',
      updated: 'Alteração aplicada.',
      applying: 'Aplicando alteração…',
      memoryOnly: 'Somente nesta execução: o perfil não tem editor de configuração, portanto esta alteração não será salva.',
      refreshAfterWriteFailed: 'A alteração foi aplicada, mas a exibição não pôde ser atualizada: {error}. Tentar novamente apenas lê o catálogo.',
      writeTo: 'Sessão de gravação',
      hint: 'Cada alteração executa /otto nessa sessão; o resultado informa se foi salva no perfil.',
      failed: 'Não foi possível ler o catálogo',
      none: 'Nenhum modelo configurado para este perfil.',
      hidden: 'Modelos adicionais ocultos pelo limite de exibição: {count}.',
    }

    /** Translate the current slot render; the slot subscribes to locale changes. */
    function copyOf(t) {
      const parameterized = new Set(['hidden', 'refreshAfterWriteFailed'])
      const copy = Object.fromEntries(Object.keys(en).filter(key => !parameterized.has(key)).map(key => [key, t(key)]))
      copy.hidden = count => t('hidden', { count })
      copy.refreshAfterWriteFailed = error => t('refreshAfterWriteFailed', { error })
      return copy
    }

    // Theme tokens stay authoritative in light, dark, and third-party themes.
    const STYLE = `
.otto-approve { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; min-width: 0; font-size: 13px; color: var(--dsw-alias-label-primary); }
.otto-approve-field { display: flex; align-items: center; gap: 6px; min-width: 0; }
.otto-approve-label { flex: 0 0 auto; color: var(--dsw-alias-label-tertiary); font-size: 12px; line-height: 18px; }
.otto-approve-trigger { display: flex; align-items: center; gap: 4px; box-sizing: border-box; max-width: 320px; height: 28px; padding: 0 4px 0 8px; border: none; border-radius: var(--dsw-radius-sm, 6px); outline: none; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 13px; line-height: 20px; cursor: pointer; }
@media (hover: hover) { .otto-approve-trigger:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); } }
.otto-approve-trigger:focus-visible { box-shadow: 0 0 0 var(--dsw-focus-ring-width, 2px) var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); }
.otto-approve-trigger:disabled { color: var(--dsw-alias-label-dimmed); cursor: default; }
.otto-approve-value { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.otto-approve-value[data-muted] { color: var(--dsw-alias-label-caption); }
.otto-approve-chevron { flex: 0 0 auto; color: var(--dsw-alias-label-caption); transition: transform 120ms ease; }
.otto-approve-chevron[data-open] { transform: rotate(180deg); }
.otto-approve-menu { box-sizing: border-box; position: fixed; z-index: 1100; display: flex; flex-direction: column; width: fit-content; height: fit-content; min-width: min(240px, calc(100vw - 24px)); max-width: min(420px, calc(100vw - 24px)); max-height: min(360px, calc(100dvh - 24px)); overflow: hidden; padding: 4px; border: 0; border-radius: var(--dsw-radius-lg, 10px); background: var(--dsw-specific-menu); backdrop-filter: var(--dsw-menu-backdrop-filter); box-shadow: var(--dsw-elevation-prominent); color: var(--dsw-alias-label-primary); }
.otto-approve-scroll { min-height: 0; overflow-x: hidden; overflow-y: auto; }
.otto-approve-group { padding: 6px 8px 2px; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 16px; }
.otto-approve-item { box-sizing: border-box; display: flex; align-items: center; gap: 6px; width: 100%; min-height: 34px; padding: 5px 7px; border: none; border-radius: var(--dsw-radius-md, 8px); outline: none; background: transparent; color: inherit; font: inherit; font-size: 13px; line-height: 18px; text-align: left; cursor: pointer; }
@media (hover: hover) { .otto-approve-item:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); } }
.otto-approve-item:focus-visible { background: var(--dsw-alias-interactive-bg-hover); }
.otto-approve-item:disabled { color: var(--dsw-alias-label-dimmed); cursor: default; }
.otto-approve-item .copy { flex: 1 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.otto-approve-check { display: grid; place-items: center; flex: 0 0 14px; color: var(--dsw-alias-label-primary); opacity: 0; }
.otto-approve-item[data-selected] .otto-approve-check { opacity: 1; }
.otto-approve-sep { height: 1px; margin: 4px 6px; background: var(--dsw-alias-border-l1); }
.otto-approve-status, .otto-approve-foot { padding: 6px 8px; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 16px; }
.otto-approve-catalog-error { padding: 6px 8px; color: var(--dsw-alias-state-error-primary); font-size: 11px; line-height: 16px; white-space: normal; overflow-wrap: anywhere; }
.otto-approve-error { display: flex; align-items: flex-start; justify-content: space-between; gap: 6px; margin-bottom: 3px; padding: 6px 7px; border-radius: var(--dsw-radius-md, 8px); background: var(--dsw-alias-bg-module-platform); color: var(--dsw-alias-state-warn-label); font-size: 11px; line-height: 16px; }
.otto-approve-error-text { min-width: 0; overflow-wrap: anywhere; }
.otto-approve-retry { flex: 0 0 auto; min-height: 24px; padding: 2px 4px; border: none; border-radius: var(--dsw-radius-sm, 6px); background: transparent; color: inherit; font: inherit; font-weight: 600; cursor: pointer; }
.otto-approve-inline-error { display: flex; flex: 1 1 100%; align-items: flex-start; gap: 6px; max-width: 560px; color: var(--dsw-alias-state-error-primary); font-size: 12px; line-height: 18px; }
.otto-approve-target { flex: 1 1 100%; max-width: 560px; overflow: hidden; color: var(--dsw-alias-label-tertiary); font-size: 11px; line-height: 16px; text-overflow: ellipsis; white-space: nowrap; }
.otto-approve-notice { flex: 1 1 100%; max-width: 560px; color: var(--dsw-alias-label-secondary); font-size: 12px; line-height: 18px; white-space: pre-wrap; overflow-wrap: anywhere; }
.otto-approve-notice-summary, .otto-approve-notice-detail { display: block; }
.otto-approve-notice-detail { margin-top: 2px; color: var(--dsw-alias-label-tertiary); }
`

    /**
     * Format a failure as display text.
     * @param failure - anything thrown by the bridge.
     * @returns a single human-readable line.
     */
    function messageOf(failure) {
      if (failure instanceof Error) return failure.message
      return String(failure)
    }

    /**
     * Read Session rows out of the `session/list` reply.
     * @param value - the unwrapped result.
     * @returns rows in activity order, possibly empty.
     */
    function rowsOf(value) {
      if (Array.isArray(value)) return value
      if (value === null || typeof value !== 'object') return []
      const bucket = value.rows ?? value.items ?? value.sessions ?? value.list
      if (Array.isArray(bucket)) return bucket
      if (bucket !== null && typeof bucket === 'object') {
        return Object.entries(bucket).map(([id, row]) => (
          row !== null && typeof row === 'object'
            ? { sessionId: row.sessionId ?? id, ...row }
            : { sessionId: id }
        ))
      }
      return []
    }

    /**
     * Find the most recently active ordinary Session to carry the bridge.
     * @param ctx - the client plugin context.
     * @param signal - cancels the Remote list request.
     * @param t - active slot translator.
     * @returns the Session id and title, or undefined when none is listed.
     */
    async function findSession(ctx, signal, t) {
      const response = await ctx.remote.session.list({}, signal)
      if (response.ok === false) throw new Error(response.error?.message ?? t('sessionFailed'))
      for (const row of rowsOf(response.value)) {
        if (row === null || typeof row !== 'object') continue
        if (row.parentSessionId !== undefined && row.parentSessionId !== null) continue
        if (row.origin === 'subagent') continue
        const sessionId = row.sessionId ?? row.id
        if (typeof sessionId !== 'string' || sessionId === '') continue
        const projectedTitle = row.projections?.values?.title
        const legacyTitle = row.title
        const title = typeof projectedTitle === 'string' && projectedTitle !== ''
          ? projectedTitle
          : typeof legacyTitle === 'string' && legacyTitle !== '' ? legacyTitle : sessionId.slice(0, 8)
        return { sessionId, title }
      }
      return undefined
    }

    /**
     * Find the catalog entry backing one route.
     * @param snapshot - the `/otto json` document.
     * @param route - the effective route.
     * @returns the entry's efforts, possibly empty.
     */
    function findEfforts(snapshot, route) {
      if (route === null || route.model === null || route.model === undefined) return []
      for (const provider of snapshot.providers ?? []) {
        if (provider.id !== route.provider) continue
        for (const model of provider.models ?? []) {
          if (model.id === route.model) return Array.isArray(model.efforts) ? model.efforts : []
        }
      }
      return []
    }

    /**
     * Effort ids advertised for one exact route.
     * @param snapshot - the `/otto json` document.
     * @param provider - provider id.
     * @param model - model id.
     * @returns effort ids, possibly empty.
     */
    function effortIds(snapshot, provider, model) {
      return findEfforts(snapshot, { provider, model }).map(effort => effort.id ?? effort)
    }

    /** Chevron glyph, matching the composer's 12px caption chevron. */
    function chevron(open) {
      return h('svg', {
        className: 'otto-approve-chevron',
        width: 12,
        height: 12,
        viewBox: '0 0 12 12',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.4,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'data-open': open ? '' : undefined,
        'aria-hidden': 'true',
      }, h('path', { d: 'M2.5 4.5 6 8l3.5-3.5' }))
    }

    /** Trailing selection check, matching the composer's menu treatment. */
    function check() {
      return h('svg', {
        className: 'otto-approve-check',
        width: 14,
        height: 14,
        viewBox: '0 0 14 14',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.6,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
      }, h('path', { d: 'M3 7.6 5.7 10.2 11 4.6' }))
    }

    /**
     * Build the picker component bound to this plugin's client context.
     * @param ctx - the client plugin context.
     * @returns the React component registered into the bundle page.
     */
    function createSection(ctx) {
      /**
       * Run one `/otto` line in the target Session and unwrap its text.
       * @param sessionId - the bridge's target Session.
       * @param line - the command line.
       * @param signal - cancels the Remote command request.
       * @param t - active slot translator for transport failures.
       * @returns the command's success text.
       */
      async function executeOn(sessionId, line, signal, t) {
        const response = await ctx.remote.commands.execute(sessionId, line, [], signal)
        if (response.ok === false) throw new Error(response.error?.message ?? t('failed'))
        const settled = response.value
        if (settled === undefined) throw new Error(t('failed'))
        if (settled.result.kind !== 'success') throw new Error(settled.result.text)
        return settled.result.text ?? ''
      }

      /**
       * Render the review-route picker.
       * @param props - the page owner's view selector; only `page` carries UI.
       * @returns the three chips and their menus, or null for the summary view.
       */
      return function OttoReviewSection(props) {
        if (props.view !== 'page') return null
        return h(OttoReviewPicker, { t: props.t })
      }

      /**
       * Three independent chips: the review model, its reasoning depth, and the
       * auto-reject switch.
       * @returns the picker.
       */
      function OttoReviewPicker({ t }) {
        const copy = copyOf(t)
        // Target and snapshot are one state value: a response commits both or neither.
        const [connection, setConnection] = useState({ target: null, snapshot: null })
        const target = connection.target
        const snapshot = connection.snapshot
        const [busy, setBusy] = useState(false)
        const [pending, setPending] = useState(null)
        const [error, setError] = useState(null)
        const [notice, setNotice] = useState(null)
        // Which chip is open; the chips share one menu and one portal.
        const [pane, setPane] = useState(null)
        const [anchor, setAnchor] = useState(null)
        const modelTrigger = useRef(null)
        const effortTrigger = useRef(null)
        const rejectTrigger = useRef(null)
        const rootRef = useRef(null)
        const menuRef = useRef(null)
        const generation = useRef(0)
        const operation = useRef(null)
        const disposed = useRef(false)
        // The action to replay when the failure strip's Retry is used.
        const lastAttempt = useRef(null)

        function isCurrent(id) {
          return !disposed.current && generation.current === id
        }

        function beginOperation(kind) {
          operation.current?.abort(new Error('otto-approve operation superseded'))
          const controller = new AbortController()
          const id = ++generation.current
          operation.current = controller
          setBusy(true)
          setPending(kind)
          setError(null)
          return { id, signal: controller.signal }
        }

        function finishOperation(ticket) {
          if (!isCurrent(ticket.id)) return
          operation.current = null
          setBusy(false)
          setPending(null)
        }

        function triggerOf(name) {
          return name === 'effort' ? effortTrigger : name === 'reject' ? rejectTrigger : modelTrigger
        }

        function closeMenu(restoreFocus = true) {
          const current = pane
          setPane(null)
          if (restoreFocus && current !== null) triggerOf(current).current?.focus?.()
        }

        // A known target makes this a read-only retry after a successful write.
        const load = useCallback(async (knownTarget = null) => {
          const ticket = beginOperation('read')
          lastAttempt.current = () => load(knownTarget)
          if (knownTarget === null) setNotice(null)
          try {
            const found = knownTarget ?? await findSession(ctx, ticket.signal, t)
            if (!isCurrent(ticket.id)) return
            if (found === undefined) {
              setConnection({ target: null, snapshot: null })
              setError(t('noSession'))
              return
            }
            const nextSnapshot = JSON.parse(await executeOn(found.sessionId, '/otto json', ticket.signal, t))
            if (!isCurrent(ticket.id)) return
            setConnection({ target: found, snapshot: nextSnapshot })
          } catch (failure) {
            if (isCurrent(ticket.id) && !ticket.signal.aborted) setError(messageOf(failure))
          } finally {
            finishOperation(ticket)
          }
        }, [t])

        const run = useCallback(async (line) => {
          if (target === null) {
            setError(t('noSession'))
            return
          }
          const ticket = beginOperation('write')
          lastAttempt.current = () => run(line)
          setNotice(null)
          let applied = false
          try {
            const text = await executeOn(target.sessionId, line, ticket.signal, t)
            if (!isCurrent(ticket.id)) return
            applied = true
            const memoryOnly = /(?:^|\n)This run only:/u.test(text)
            const detail = text.split(/\r?\n/u)
              .filter(line => !line.startsWith('This run only:'))
              .join('\n')
              .trim()
            setNotice({
              summary: memoryOnly ? `${t('updated')} ${t('memoryOnly')}` : t('updated'),
              // Keep catalog/route warnings and future Host detail visible even
              // when the concise persistence result is localized.
              detail,
            })
            // The write has settled. A failed refresh must never replay it.
            lastAttempt.current = () => load(target)
            const nextSnapshot = JSON.parse(await executeOn(target.sessionId, '/otto json', ticket.signal, t))
            if (!isCurrent(ticket.id)) return
            setConnection({ target, snapshot: nextSnapshot })
          } catch (failure) {
            if (isCurrent(ticket.id) && !ticket.signal.aborted) {
              const message = messageOf(failure)
              setError(applied ? t('refreshAfterWriteFailed', { error: message }) : message)
            }
          } finally {
            finishOperation(ticket)
          }
        }, [target, load, t])

        useEffect(() => {
          disposed.current = false
          void load()
          return () => {
            disposed.current = true
            generation.current += 1
            operation.current?.abort(new Error('otto-approve picker disposed'))
            operation.current = null
          }
        }, [load])

        useEffect(() => {
          if (pane === null) return undefined
          const measure = () => {
            const node = triggerOf(pane).current
            if (node !== null) setAnchor(node.getBoundingClientRect())
          }
          measure()
          const root = menuRef.current
          const items = root?.querySelectorAll?.('button.otto-approve-item:not(:disabled)') ?? []
          const selected = [...items].find(node => node.getAttribute('aria-checked') === 'true')
          const initial = selected ?? items[0]
          if (initial !== undefined) {
            for (const node of items) node.tabIndex = -1
            initial.tabIndex = 0
            initial.focus()
          }
          globalThis.addEventListener('resize', measure)
          globalThis.addEventListener('scroll', measure, true)
          const dismiss = (event) => {
            for (const trigger of [modelTrigger, effortTrigger, rejectTrigger]) {
              const node = trigger.current
              if (node !== null && event.target instanceof Node && node.contains(event.target)) return
            }
            const menu = menuRef.current
            if (menu !== null && event.target instanceof Node && menu.contains(event.target)) return
            closeMenu(false)
          }
          const escape = (event) => {
            if (event.key !== 'Escape') return
            event.preventDefault()
            event.stopPropagation()
            closeMenu()
          }
          globalThis.document.addEventListener('mousedown', dismiss, true)
          globalThis.document.addEventListener('keydown', escape, true)
          return () => {
            globalThis.removeEventListener('resize', measure)
            globalThis.removeEventListener('scroll', measure, true)
            globalThis.document.removeEventListener('mousedown', dismiss, true)
            globalThis.document.removeEventListener('keydown', escape, true)
          }
        }, [pane])

        const pinned = snapshot?.route ?? null
        const effective = pinned?.model == null ? snapshot?.sessionRoute ?? null : pinned
        const efforts = findEfforts(snapshot, effective)
        const modelValue = pinned?.model == null ? copy.follow : String(pinned.model).split('/').pop()
        const effortValue = pinned?.reasoningEffort ?? copy.effortDefault
        const rejectOn = snapshot?.autoReject === true

        /**
         * Replay the action that failed; a first-load failure re-reads instead.
         * @returns nothing.
         */
        function retry() {
          if (busy) return
          const attempt = lastAttempt.current
          closeMenu()
          // Retry unmounts its own alert. Move focus before clearing it; a
          // missing target disables every chip, so use the persistent group.
          if (target !== null) modelTrigger.current?.focus?.()
          else rootRef.current?.focus?.()
          setError(null)
          if (attempt === null) void load()
          else void attempt()
        }

        function focusItem(items, next) {
          if (next === undefined) return
          for (const node of items) node.tabIndex = -1
          next.tabIndex = 0
          next.focus()
        }

        function navigateMenu(event) {
          if (event.key === 'Tab') {
            // Restore a stable sequential-focus origin, then let the browser
            // perform the native forward/backward move out of the menu.
            closeMenu()
            return
          }
          if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
          const items = [...(menuRef.current?.querySelectorAll?.('button.otto-approve-item:not(:disabled)') ?? [])]
          if (items.length === 0) return
          const active = globalThis.document.activeElement
          const index = items.indexOf(active)
          let next
          if (event.key === 'Home') next = items[0]
          else if (event.key === 'End') next = items.at(-1)
          else if (event.key === 'ArrowUp') next = items[index < 0 ? items.length - 1 : (index - 1 + items.length) % items.length]
          else next = items[index < 0 ? 0 : (index + 1) % items.length]
          event.preventDefault()
          focusItem(items, next)
        }

        function trigger(ref, key, value, muted) {
          const label = key === 'model' ? copy.model : key === 'effort' ? copy.effort : copy.autoReject
          return h('button', {
            id: `otto-approve-trigger-${key}`,
            ref,
            type: 'button',
            className: 'otto-approve-trigger',
            disabled: target === null,
            'aria-disabled': busy ? 'true' : undefined,
            'aria-busy': busy,
            'aria-haspopup': 'menu',
            'aria-expanded': pane === key,
            'aria-controls': 'otto-approve-menu-list',
            'aria-label': `${label}: ${value}`,
            title: label,
            onClick: () => {
              if (busy || target === null) return
              if (pane === key) closeMenu()
              else setPane(key)
            },
          },
            h('span', { className: 'otto-approve-value', 'data-muted': muted ? '' : undefined }, value),
            chevron(pane === key),
          )
        }

        function item(key, options) {
          const selectable = options.selectable !== false
          const selected = options.selected === true
          return h('button', {
            key,
            type: 'button',
            className: 'otto-approve-item',
            disabled: busy || target === null || options.disabled === true,
            role: selectable ? 'menuitemradio' : 'menuitem',
            'aria-checked': selectable ? selected : undefined,
            tabIndex: selected ? 0 : -1,
            'data-selected': selected ? '' : undefined,
            title: options.title,
            onFocus: (event) => {
              const items = menuRef.current?.querySelectorAll?.('button.otto-approve-item:not(:disabled)') ?? []
              focusItem([...items], event.currentTarget)
            },
            onClick: options.onClick === undefined ? undefined : (event) => {
              options.onClick(event)
              if (options.close !== false) closeMenu()
            },
          },
            h('span', { className: 'copy' }, options.label),
            selectable ? check() : null,
          )
        }

        function errorView(inMenu) {
          return h('div', {
            className: inMenu ? 'otto-approve-error' : 'otto-approve-inline-error',
            role: 'alert',
          },
            h('span', { className: 'otto-approve-error-text' }, error),
            h('button', {
              type: 'button',
              className: 'otto-approve-retry',
              disabled: busy,
              onClick: retry,
            }, copy.retry),
          )
        }

        function noticeView(inMenu) {
          return h(inMenu ? 'div' : 'span', {
            className: inMenu ? 'otto-approve-status' : 'otto-approve-notice',
            role: 'status',
          },
            h('span', { className: 'otto-approve-notice-summary' }, notice.summary),
            notice.detail === '' ? null : h('span', {
              className: 'otto-approve-notice-detail',
            }, notice.detail),
          )
        }

        function menuFocusOut(event) {
          const next = event.relatedTarget
          if (next) {
            if (menuRef.current?.contains?.(next)) return
            for (const trigger of [modelTrigger, effortTrigger, rejectTrigger]) {
              if (trigger.current?.contains?.(next)) return
            }
          }
          closeMenu(false)
        }

        function menu() {
          if (pane === null || globalThis.document === undefined) return null
          const rows = []
          if (pane === 'model') {
            rows.push(item('follow', {
              label: copy.follow,
              selected: pinned === null || pinned.model === null,
              onClick: () => { void run('/otto reset') },
            }))
            if (snapshot !== null) {
              if ((snapshot.providers ?? []).length === 0) {
                rows.push(h('div', { key: 'none', className: 'otto-approve-status', role: 'presentation' }, copy.none))
              }
              for (const provider of snapshot.providers ?? []) {
                rows.push(h('div', {
                  key: `group:${provider.id}`,
                  className: 'otto-approve-group',
                  role: 'presentation',
                }, provider.name ?? provider.id))
                if (provider.error) {
                  rows.push(h('div', {
                    key: `provider-error:${provider.id}`,
                    className: 'otto-approve-catalog-error',
                    role: 'presentation',
                  }, `${provider.name ?? provider.id}: ${provider.error}`))
                }
                for (const model of provider.models ?? []) {
                  if (model.error) {
                    rows.push(h('div', {
                      key: `model-error:${provider.id}/${model.id}`,
                      className: 'otto-approve-catalog-error',
                      role: 'presentation',
                    }, `${model.name ?? model.id}: ${model.error}`))
                    continue
                  }
                  // The two chips stay independent: a model switch carries the
                  // pinned depth only when the new model advertises it, and
                  // `apply` without an effort clears it otherwise.
                  const carried = pinned?.reasoningEffort ?? null
                  const keep = carried !== null && effortIds(snapshot, provider.id, model.id).includes(carried)
                    ? ` ${carried}`
                    : ''
                  rows.push(item(`model:${provider.id}/${model.id}`, {
                    label: model.name ?? model.id,
                    selected: pinned?.model != null && pinned.provider === provider.id && pinned.model === model.id,
                    onClick: () => { void run(`/otto apply ${provider.id}:${model.id}${keep}`) },
                  }))
                }
                if (Number.isFinite(provider.hidden) && provider.hidden > 0) {
                  rows.push(h('div', {
                    key: `hidden:${provider.id}`,
                    className: 'otto-approve-status', role: 'presentation',
                  }, copy.hidden(provider.hidden)))
                }
              }
            }
          } else if (pane === 'reject') {
            rows.push(item('reject:on', {
              label: copy.on,
              selected: rejectOn,
              onClick: () => { void run('/otto auto-reject on') },
            }))
            rows.push(item('reject:off', {
              label: copy.off,
              selected: !rejectOn,
              onClick: () => { void run('/otto auto-reject off') },
            }))
            rows.push(h('div', { key: 'reject-note', className: 'otto-approve-status', role: 'presentation' }, copy.autoRejectNote))
          } else if (snapshot !== null) {
            rows.push(item('effort:default', {
              label: copy.effortDefault,
              selected: pinned === null || pinned.reasoningEffort === null,
              onClick: () => { void run('/otto effort reset') },
            }))
            for (const effort of efforts) {
              const id = effort.id ?? effort
              rows.push(item(`effort:${id}`, {
                label: effort.name ?? id,
                selected: pinned?.reasoningEffort === id,
                onClick: () => { void run(`/otto effort ${id}`) },
              }))
            }
            if (efforts.length === 0) {
              rows.push(h('div', { key: 'no-efforts', className: 'otto-approve-status', role: 'presentation' }, copy.noEfforts))
            }
          }
          rows.push(h('div', { key: 'sep', className: 'otto-approve-sep', role: 'separator' }))
          rows.push(item('refresh', { label: copy.refresh, selectable: false, onClick: () => { void load() } }))
          const viewportWidth = globalThis.innerWidth ?? 800
          const viewportHeight = globalThis.innerHeight ?? 600
          const placement = {
            top: 12,
            left: 12,
            maxHeight: Math.max(0, Math.min(360, viewportHeight - 24)),
          }
          if (anchor !== null) {
            const gap = 6
            const inset = 12
            placement.left = Math.max(inset, Math.min(anchor.left, viewportWidth - 432))
            const below = Math.max(0, viewportHeight - anchor.bottom - gap - inset)
            const above = Math.max(0, anchor.top - gap - inset)
            const openAbove = below < 320 && above > below
            placement.maxHeight = Math.max(0, Math.min(360, Math.floor(openAbove ? above : below)))
            if (openAbove) {
              delete placement.top
              placement.bottom = viewportHeight - anchor.top + gap
            } else {
              placement.top = anchor.bottom + gap
            }
          }
          return createPortal(h('div', {
            id: 'otto-approve-menu',
            ref: menuRef,
            className: 'otto-approve-menu',
            onKeyDown: navigateMenu,
            onBlur: menuFocusOut,
            style: placement,
          },
            error === null ? null : errorView(true),
            busy ? h('div', { className: 'otto-approve-status', role: 'status' },
              pending === 'write' ? copy.applying : copy.loading)
              : notice === null ? null : noticeView(true),
            h('div', {
              id: 'otto-approve-menu-list',
              className: 'otto-approve-scroll',
              role: 'menu',
              'aria-labelledby': `otto-approve-trigger-${pane}`,
            }, ...rows),
            target === null ? null : h('div', {
              className: 'otto-approve-foot',
              style: { whiteSpace: 'pre-wrap' },
            }, `${copy.writeTo}: ${target.title}\n${copy.hint}`),
          ), globalThis.document.body)
        }

        return h('div', {
          ref: rootRef,
          className: 'otto-approve',
          role: 'group',
          'aria-label': copy.settings,
          'aria-busy': busy,
          tabIndex: -1,
        },
          // Component-owned CSS disappears with the slot; no global head node leaks.
          h('style', null, STYLE),
          h('div', { className: 'otto-approve-field' },
            h('span', { className: 'otto-approve-label' }, copy.model),
            trigger(modelTrigger, 'model', modelValue, pinned?.model == null),
          ),
          h('div', { className: 'otto-approve-field' },
            h('span', { className: 'otto-approve-label' }, copy.effort),
            trigger(effortTrigger, 'effort', effortValue, pinned?.reasoningEffort == null),
          ),
          h('div', { className: 'otto-approve-field' },
            h('span', { className: 'otto-approve-label' }, copy.autoReject),
            trigger(rejectTrigger, 'reject', rejectOn ? copy.on : copy.off, !rejectOn),
          ),
          target === null ? null : h('div', {
            className: 'otto-approve-target',
            title: copy.hint,
          }, `${copy.writeTo}: ${target.title}`),
          busy ? h('span', { className: 'otto-approve-notice', role: 'status' },
            pending === 'write' ? copy.applying : copy.loading)
            : notice === null || pane !== null ? null : noticeView(false),
          error === null || pane !== null ? null : errorView(false),
          menu(),
        )
      }
    }

    return {
      // `remote.session` locates the Session the command bridge writes
      // through; cordis refuses an uninjected service read even when the
      // caller would tolerate undefined.
      inject: ['slots', 'locale', 'remote', 'remote.commands', 'remote.session'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en, ja, es, fr, de, ru, pt }), 'otto-approve: dictionaries')
        const Section = createSection(ctx)
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          id: 'otto-approve',
          locale: NS,
          // Keyed slots are looked up by `key`, which the page matches against
          // the bundle's npm package name.
          key: 'dsh-otto-approve',
        }, Section))
      },
    }
  },
})
