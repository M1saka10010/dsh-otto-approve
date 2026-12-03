/**
 * Review route selection: which provider/model performs the Otto review, and at
 * which reasoning effort. Upstream auto-review always reviews with the current
 * agent's route; this module is a LOCAL addition (AGENTS.md difference 8).
 *
 * The catalog comes from the live LLM registry, so `/otto model` lists exactly
 * the providers and models this installation can call, and `/otto effort` lists
 * the efforts the selected model advertises.
 *
 * @module dsh-otto-approve/review-route
 */

/** How many model ids one provider row lists before it summarizes the rest. */
const MAX_LISTED_MODELS = 12

/** Accepted config keys, in display order. */
const CONFIG_KEYS = ['provider', 'model', 'reasoningEffort', 'autoReject']

/** The argument grammar every usage message repeats. */
const USAGE = 'model <provider:model> | effort <id> | apply <provider:model> [effort] | auto-reject on|off | reset'

/**
 * Validate the plugin's raw config into a review route.
 * @param raw - the row config from the composed profile, or undefined.
 * @returns the configured route; every field is absent when nothing is pinned.
 * @throws {TypeError} when the config is not an object or names an unknown key.
 * @throws {Error} when a field is malformed or provider and model disagree.
 */
export function validateRouteConfig(raw) {
  if (raw === undefined || raw === null) return {}
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new TypeError('otto-approve: config must be an object with provider, model, and optional reasoningEffort')
  }
  for (const key of Object.keys(raw)) {
    if (!CONFIG_KEYS.includes(key)) {
      throw new TypeError(`otto-approve: unknown config key "${key}" (accepted: ${CONFIG_KEYS.join(', ')})`)
    }
  }
  const provider = raw.provider
  const model = raw.model
  const reasoningEffort = raw.reasoningEffort
  const autoReject = raw.autoReject
  // LOCAL: 差异 12 新增的持久化开关；默认关闭，保持上游的 ask 行为。
  if (autoReject !== undefined && typeof autoReject !== 'boolean') {
    throw new Error('otto-approve: config autoReject must be a boolean')
  }
  if (provider === undefined && model === undefined && reasoningEffort === undefined && autoReject === undefined) return {}
  if ((provider === undefined) !== (model === undefined)) {
    throw new Error('otto-approve: config provider and model must be set together')
  }
  for (const [key, value] of [['provider', provider], ['model', model]]) {
    if (value !== undefined && (typeof value !== 'string' || value.length === 0)) {
      throw new Error(`otto-approve: config ${key} must be a non-empty string`)
    }
  }
  if (reasoningEffort !== undefined && (typeof reasoningEffort !== 'string' || reasoningEffort.length === 0)) {
    throw new Error('otto-approve: config reasoningEffort must be a non-empty string')
  }
  return {
    ...provider === undefined ? {} : { provider, model },
    ...reasoningEffort === undefined ? {} : { reasoningEffort },
    ...autoReject === undefined ? {} : { autoReject },
  }
}

/**
 * Parse one selection argument into a provider and model.
 * Accepts `provider:model` and `provider/model`; the separator that occurs
 * first wins, so the model id may contain either later separator.
 * @param text - the raw argument.
 * @returns the parsed selection.
 * @throws {Error} when either half is missing.
 */
export function parseSelection(text) {
  const trimmed = text.trim()
  const colon = trimmed.indexOf(':')
  const slash = trimmed.indexOf('/')
  const index = colon === -1 ? slash : slash === -1 ? colon : Math.min(colon, slash)
  const separator = index === -1 ? ':' : trimmed[index]
  if (index <= 0 || index === trimmed.length - 1) {
    throw new Error(`otto-approve: expected provider${separator}model, received "${trimmed}"`)
  }
  return { provider: trimmed.slice(0, index), model: trimmed.slice(index + 1) }
}

/**
 * The reviewer's own route: a pinned provider/model pair, an optional reasoning
 * effort, and the session route as the fallback when nothing is pinned. It also
 * carries the auto-reject switch (AGENTS.md difference 12).
 */
export class ReviewRoute {
  /** @type {string | undefined} */
  #provider
  /** @type {string | undefined} */
  #model
  /** @type {string | undefined} */
  #reasoningEffort
  /** @type {boolean | undefined} */
  #autoReject

  /**
   * @param config - the validated plugin config.
   */
  constructor(config = {}) {
    this.#provider = config.provider
    this.#model = config.model
    this.#reasoningEffort = config.reasoningEffort
    this.#autoReject = config.autoReject
  }

  /**
   * The pinned route, with every unset field absent.
   * @returns a detached copy.
   */
  current() {
    return {
      ...this.#provider === undefined ? {} : { provider: this.#provider, model: this.#model },
      ...this.#reasoningEffort === undefined ? {} : { reasoningEffort: this.#reasoningEffort },
      ...this.#autoReject === undefined ? {} : { autoReject: this.#autoReject },
    }
  }

  /**
   * Replace every field with a candidate after its profile write succeeds.
   * @param config - the candidate route configuration.
   */
  // LOCAL: 差异 8 的命令按 candidate 提交，写配置失败时 live route 不变。
  replace(config) {
    this.#provider = config.provider
    this.#model = config.model
    this.#reasoningEffort = config.reasoningEffort
    this.#autoReject = config.autoReject
  }

  /**
   * Whether a reviewer denial is final instead of asking the user.
   * @returns true only when the switch is on.
   */
  autoReject() {
    return this.#autoReject === true
  }

  /**
   * Turn the auto-reject switch on or off.
   * @param autoReject - the new state.
   */
  useAutoReject(autoReject) {
    this.#autoReject = autoReject
  }

  /**
   * Pin one provider and model.
   * @param provider - registered provider route.
   * @param model - provider-owned model id.
   */
  useModel(provider, model) {
    this.#provider = provider
    this.#model = model
  }

  /**
   * Pin the reasoning effort for the next review.
   * @param reasoningEffort - adapter-owned effort id.
   */
  useEffort(reasoningEffort) {
    this.#reasoningEffort = reasoningEffort
  }

  /** Drop every pin so reviews follow the session route again. */
  reset() {
    this.#provider = undefined
    this.#model = undefined
    this.#reasoningEffort = undefined
  }

  /**
   * Build the reviewer request's route fields.
   * @param snapshot - the frozen reviewer input, which carries the session route.
   * @returns provider, model, and the optional reasoning effort.
   */
  options(snapshot) {
    const provider = this.#provider ?? snapshot.provider
    const model = this.#model ?? snapshot.model
    return {
      provider,
      model,
      ...this.#reasoningEffort === undefined ? {} : { reasoningEffort: this.#reasoningEffort },
    }
  }
}

/**
 * List every registered provider with the models it advertises.
 * @param llm - the LLM registry service.
 * @returns one row per provider in registration order.
 */
export async function listCatalog(llm) {
  const rows = []
  for (const provider of llm.listProviders()) {
    try {
      const models = await llm.listModels(provider.id)
      rows.push({ provider: provider.id, models: models.map(model => model.id) })
    } catch (error) {
      rows.push({ provider: provider.id, models: [], error: error instanceof Error ? error.message : String(error) })
    }
  }
  return rows
}

/**
 * List the reasoning efforts one exact route advertises.
 * @param llm - the LLM registry service.
 * @param provider - registered provider route.
 * @param model - exact model id.
 * @param signal - caller cancellation.
 * @returns the effort ids in adapter order; empty when the route declares none.
 */
export async function listEfforts(llm, provider, model, signal) {
  const info = await llm.resolveModelInfo(provider, model, signal)
  return info.reasoning === undefined ? [] : info.reasoning.efforts.map(effort => effort.id)
}

/** How many models one provider may contribute to the client catalog. */
const MAX_CLIENT_MODELS = 40

/**
 * Build the machine-readable catalog the graphical picker consumes: every
 * registered provider, its models, and each model's advertised efforts.
 * @param llm - the LLM registry service.
 * @param signal - caller cancellation.
 * @returns provider rows in registration order.
 */
export async function catalogSnapshot(llm, signal) {
  const rows = []
  for (const provider of llm.listProviders()) {
    let models = []
    let error
    try {
      models = (await llm.listModels(provider.id)).map(model => model.id)
    } catch (error_) {
      error = error_ instanceof Error ? error_.message : String(error_)
    }
    const listed = models.slice(0, MAX_CLIENT_MODELS)
    rows.push({
      id: provider.id,
      name: provider.name,
      ...error === undefined ? {} : { error },
      ...models.length > listed.length ? { hidden: models.length - listed.length } : {},
      models: await Promise.all(listed.map(async (id) => {
        try {
          return { id, efforts: await listEfforts(llm, provider.id, id, signal) }
        } catch (error_) {
          return { id, efforts: [], error: error_ instanceof Error ? error_.message : String(error_) }
        }
      })),
    })
  }
  return rows
}

/**
 * Render the current selection for `/otto`.
 * @param route - the pinned route.
 * @param fallback - the session route, when the header supplied one.
 * @returns one user-facing block.
 */
export function formatRoute(route, fallback) {
  const pinned = route.current()
  const lines = []
  if (pinned.provider === undefined) {
    lines.push(`Otto review model: follows the session model (${fallback === undefined
      ? 'unknown'
      : `${fallback.provider}:${fallback.model}`})`)
  } else {
    lines.push(`Otto review model: ${pinned.provider}:${pinned.model}`)
  }
  lines.push(pinned.reasoningEffort === undefined
    ? 'Reasoning effort: the model default'
    : `Reasoning effort: ${pinned.reasoningEffort}`)
  lines.push(`Auto reject: ${pinned.autoReject === true ? 'on (a denial is final)' : 'off (a denial asks you)'}`)
  lines.push(`Usage: /otto ${USAGE}`)
  return lines.join('\n')
}

/**
 * Render the provider catalog with the pinned route marked.
 * @param rows - catalog rows from {@link listCatalog}.
 * @param route - the pinned route.
 * @returns one user-facing block.
 */
export function formatCatalog(rows, route) {
  if (rows.length === 0) return 'No provider is registered with a model catalog.'
  const pinned = route.current()
  const lines = ['Available providers and models:']
  for (const row of rows) {
    if (row.error !== undefined) {
      lines.push(`${row.provider}: catalog unavailable (${row.error})`)
      continue
    }
    const listed = row.models.slice(0, MAX_LISTED_MODELS)
    const hidden = row.models.length - listed.length
    const cells = listed.map(id => (pinned.provider === row.provider && pinned.model === id ? `${id} *` : id))
    lines.push(`${row.provider}: ${cells.length === 0 ? '(no models advertised)' : cells.join(', ')}${hidden > 0
      ? `, +${hidden} more`
      : ''}`)
  }
  lines.push('Select with /otto model <provider:model>; * marks the current review model.')
  return lines.join('\n')
}

/**
 * Render one route's reasoning efforts.
 * @param provider - registered provider route.
 * @param model - exact model id.
 * @param efforts - the advertised effort ids.
 * @param current - the pinned effort, when set.
 * @returns one user-facing block.
 */
export function formatEfforts(provider, model, efforts, current) {
  if (efforts.length === 0) return `Provider "${provider}" model "${model}" advertises no reasoning effort.`
  const cells = efforts.map(id => (id === current ? `${id} *` : id))
  return `Reasoning efforts for ${provider}:${model}: ${cells.join(', ')}\nSelect with /otto effort <id>.`
}

/**
 * Register the `/otto` command that lists and changes the review route.
 * @param ctx - the plugin context.
 * @param options - the live route, the persistence writer, and the session fallback reader.
 * @returns nothing; registration is owned by the calling fiber's effect scope.
 */
export function registerReviewCommand(ctx, options) {
  // LOCAL: 差异 8 的命令按插件实例串行，candidate 不会基于陈旧 live route 构造。
  let queue = Promise.resolve()
  ctx.inject(['commands'], (child) => {
    child.commands.register({
      definitionId: 'dsh-otto-approve',
      name: 'otto',
      description: 'Choose the Otto review model and its reasoning effort',
      input: { hint: USAGE },
      handler: invocation => {
        const run = queue.then(() => handleCommand(ctx, invocation, options))
        queue = run.then(() => undefined, () => undefined)
        return run
      },
    })
  })
}

/**
 * Dispatch one `/otto` invocation.
 * @param ctx - the plugin context.
 * @param invocation - the command invocation.
 * @param options - the live route, persistence writer, and fallback reader.
 * @returns a success or error result for the dispatching client.
 */
async function handleCommand(ctx, invocation, options) {
  const { route, persist, fallbackOf } = options
  const words = invocation.rawInput.trim().split(/\s+/u).filter(word => word !== '')
  const [head, ...rest] = words
  try {
    if (invocation.signal.aborted) return failure('Otto command was aborted before execution.')
    switch (head) {
      case undefined:
        return success(formatRoute(route, fallbackOf(invocation)))
      case 'model':
        if (rest.length > 1) return failure('Usage: /otto model [<provider:model>]')
        return await (rest.length === 0
          ? listModels(ctx, route)
          : setModel(ctx, invocation, route, persist, rest[0]))
      case 'effort': {
        if (rest.length > 1) return failure('Usage: /otto effort [<id>|reset]')
        if (rest.length === 0) return await listEffortsFor(ctx, invocation, route, fallbackOf)
        if (rest[0] === 'reset') {
          const candidate = { ...route.current() }
          delete candidate.reasoningEffort
          return persisted(await commitCandidate(route, candidate, persist), 'Reasoning effort: the model default')
        }
        return await setEffort(ctx, invocation, route, persist, fallbackOf, rest[0])
      }
      case 'reset': {
        if (rest.length !== 0) return failure('Usage: /otto reset')
        const candidate = { ...route.current() }
        delete candidate.provider
        delete candidate.model
        delete candidate.reasoningEffort
        return persisted(
          await commitCandidate(route, candidate, persist),
          'Otto review now follows the session model and its default effort.',
        )
      }
      case 'apply':
        return await applyRoute(ctx, invocation, route, persist, rest)
      // LOCAL: 差异 12，自动拒绝开关：审查拒绝后不再询问用户。
      case 'auto-reject':
        if (rest.length !== 1) return failure('Usage: /otto auto-reject on|off')
        return await setAutoReject(route, persist, rest[0])
      case 'json':
        if (rest.length !== 0) return failure('Usage: /otto json')
        return success(JSON.stringify(await routeSnapshot(ctx, invocation, route, fallbackOf)))
      default:
        return failure(`Unknown argument "${head}". Usage: /otto ${USAGE}`)
    }
  } catch (error) {
    return failure(error instanceof Error ? error.message : String(error))
  }
}

/**
 * List the provider catalog.
 * @param ctx - the plugin context.
 * @param route - the live route.
 * @returns the rendered catalog.
 */
async function listModels(ctx, route) {
  return success(formatCatalog(await listCatalog(ctx.llm), route))
}

/**
 * Read the state the graphical picker renders, as one JSON line.
 * @param ctx - the plugin context.
 * @param invocation - the command invocation.
 * @param route - the live route.
 * @param fallbackOf - the session route reader.
 * @returns the snapshot every picker surface reads.
 */
async function routeSnapshot(ctx, invocation, route, fallbackOf) {
  const pinned = route.current()
  const fallback = fallbackOf(invocation)
  return {
    version: 1,
    route: {
      provider: pinned.provider ?? null,
      model: pinned.model ?? null,
      reasoningEffort: pinned.reasoningEffort ?? null,
    },
    autoReject: pinned.autoReject === true,
    sessionRoute: fallback === undefined ? null : { provider: fallback.provider, model: fallback.model },
    providers: await catalogSnapshot(ctx.llm, invocation.signal),
  }
}

/**
 * Persist one detached candidate before publishing it to the live gate.
 * @param route - the live route.
 * @param candidate - the complete candidate row config.
 * @param persist - the candidate config writer.
 * @returns whether the profile write happened.
 */
async function commitCandidate(route, candidate, persist) {
  // LOCAL: 差异 8 先写 candidate；editor 缺失也算成功返回 false，抛错则不提交。
  const saved = await persist({ ...candidate })
  route.replace(candidate)
  return saved
}

/**
 * Turn the auto-reject switch on or off and persist it.
 * @param route - the live route.
 * @param persist - the candidate config writer.
 * @param value - `on` or `off`.
 * @returns the applied switch, with persistence state.
 */
async function setAutoReject(route, persist, value) {
  if (value !== 'on' && value !== 'off') {
    return failure('Usage: /otto auto-reject on|off')
  }
  const candidate = { ...route.current(), autoReject: value === 'on' }
  const saved = await commitCandidate(route, candidate, persist)
  return persisted(saved, value === 'on'
    ? 'Auto reject: on. A reviewer denial is final and no longer asks you.'
    : 'Auto reject: off. A reviewer denial asks you again.')
}

/**
 * Validate one exact route against the live registry.
 * @param ctx - the plugin context.
 * @param provider - candidate provider route.
 * @param model - candidate model id.
 * @returns a failure result, or the advisory note to append.
 */
async function checkSelection(ctx, provider, model) {
  if (!ctx.llm.listProviders().some(candidate => candidate.id === provider)) {
    const known = ctx.llm.listProviders().map(candidate => candidate.id)
    return {
      failure: failure(`Unknown provider "${provider}". Registered providers: ${known.length === 0 ? 'none' : known.join(', ')}`),
    }
  }
  try {
    const models = await ctx.llm.listModels(provider)
    if (models.length > 0 && !models.some(candidate => candidate.id === model)) {
      return { note: ' (not in this provider catalog; the route may still resolve)' }
    }
  } catch (error) {
    // The catalog is advisory; a failed listing must not block an exact route.
    void error
  }
  return { note: '' }
}

/**
 * Build one model candidate and coordinate its reasoning-effort pin.
 * @param ctx - the plugin context.
 * @param invocation - the command invocation.
 * @param route - the live route.
 * @param provider - candidate provider route.
 * @param model - candidate model id.
 * @param effort - explicit `/otto apply` effort, `default`, or undefined.
 * @param preserveCurrent - whether `/otto model` should retain a supported pin.
 * @returns the candidate, an optional cleared effort, or a failure result.
 */
async function coordinateModelEffort(ctx, invocation, route, provider, model, effort, preserveCurrent) {
  const candidate = { ...route.current(), provider, model }
  if (preserveCurrent && candidate.reasoningEffort === undefined) return { candidate }
  if (!preserveCurrent && (effort === undefined || effort === 'default')) {
    delete candidate.reasoningEffort
    return { candidate }
  }
  const desired = preserveCurrent ? candidate.reasoningEffort : effort
  const efforts = await listEfforts(ctx.llm, provider, model, invocation.signal)
  if (!efforts.includes(desired)) {
    if (preserveCurrent) {
      delete candidate.reasoningEffort
      return { candidate, clearedEffort: desired }
    }
    if (efforts.length === 0) {
      return { failure: failure(`Provider "${provider}" model "${model}" advertises no reasoning effort.`) }
    }
    return { failure: failure(`Unknown effort "${desired}". Available: ${efforts.join(', ')}`) }
  }
  candidate.reasoningEffort = desired
  return { candidate }
}

/**
 * Apply one model and optional effort in a single profile write, for the
 * graphical picker.
 * @param ctx - the plugin context.
 * @param invocation - the command invocation.
 * @param route - the live route.
 * @param persist - the candidate config writer.
 * @param parts - `<provider:model> [effort|default]` tokens.
 * @returns the applied route, with persistence state.
 */
async function applyRoute(ctx, invocation, route, persist, parts) {
  if (parts.length < 1 || parts.length > 2) {
    return failure('Usage: /otto apply <provider:model> [effort|default]')
  }
  const [selection, effort] = parts
  const { provider, model } = parseSelection(selection)
  const checked = await checkSelection(ctx, provider, model)
  if (checked.failure !== undefined) return checked.failure
  const coordinated = await coordinateModelEffort(ctx, invocation, route, provider, model, effort, false)
  if (coordinated.failure !== undefined) return coordinated.failure
  const saved = await commitCandidate(route, coordinated.candidate, persist)
  const selectedEffort = coordinated.candidate.reasoningEffort
  return persisted(
    saved,
    `Otto review model: ${provider}:${model} · effort: ${selectedEffort === undefined ? 'the model default' : selectedEffort}${checked.note}`,
  )
}

/**
 * Pin one provider and model.
 * @param ctx - the plugin context.
 * @param invocation - the command invocation carrying the session.
 * @param route - the live route.
 * @param persist - the candidate config writer.
 * @param value - the raw selection argument.
 * @returns the pinned route, with persistence state.
 */
async function setModel(ctx, invocation, route, persist, value) {
  const { provider, model } = parseSelection(value)
  const checked = await checkSelection(ctx, provider, model)
  if (checked.failure !== undefined) return checked.failure
  const coordinated = await coordinateModelEffort(ctx, invocation, route, provider, model, undefined, true)
  const saved = await commitCandidate(route, coordinated.candidate, persist)
  const effortNote = coordinated.clearedEffort === undefined
    ? ''
    : ` · previous effort "${coordinated.clearedEffort}" was cleared because the new model does not advertise it`
  return persisted(saved, `Otto review model: ${provider}:${model}${checked.note}${effortNote}`)
}

/**
 * List the efforts of the effective review route.
 * @param ctx - the plugin context.
 * @param invocation - the command invocation.
 * @param route - the live route.
 * @param fallbackOf - the session route reader.
 * @returns the rendered effort list.
 */
async function listEffortsFor(ctx, invocation, route, fallbackOf) {
  const effective = route.current().provider === undefined ? fallbackOf(invocation) : route.current()
  if (effective === undefined) return failure('No session route is available; select a model with /otto model <provider:model>.')
  const efforts = await listEfforts(ctx.llm, effective.provider, effective.model, invocation.signal)
  return success(formatEfforts(effective.provider, effective.model, efforts, route.current().reasoningEffort))
}

/**
 * Pin one reasoning effort after checking it against the route's advertisement.
 * @param ctx - the plugin context.
 * @param invocation - the command invocation.
 * @param route - the live route.
 * @param persist - the candidate config writer.
 * @param fallbackOf - the session route reader.
 * @param value - the effort id.
 * @returns the pinned effort, with persistence state.
 */
async function setEffort(ctx, invocation, route, persist, fallbackOf, value) {
  const effective = route.current().provider === undefined ? fallbackOf(invocation) : route.current()
  if (effective === undefined) return failure('No session route is available; select a model with /otto model <provider:model>.')
  const efforts = await listEfforts(ctx.llm, effective.provider, effective.model, invocation.signal)
  if (efforts.length === 0) {
    return failure(`Provider "${effective.provider}" model "${effective.model}" advertises no reasoning effort.`)
  }
  if (!efforts.includes(value)) {
    return failure(`Unknown effort "${value}". Available: ${efforts.join(', ')}`)
  }
  const candidate = { ...route.current(), reasoningEffort: value }
  return persisted(await commitCandidate(route, candidate, persist), `Reasoning effort: ${value}`)
}

/**
 * Wrap one message with the persistence outcome.
 * @param saved - whether the profile write succeeded.
 * @param text - the applied value.
 * @returns the user-facing result.
 */
function persisted(saved, text) {
  return success(saved ? text : `${text}\nThis run only: the profile does not compose a configuration editor.`)
}

/**
 * Build one success result.
 * @param text - the message body.
 * @returns the command result.
 */
function success(text) {
  return { kind: 'success', text }
}

/**
 * Build one error result.
 * @param text - the message body.
 * @returns the command result.
 */
function failure(text) {
  return { kind: 'error', text }
}
