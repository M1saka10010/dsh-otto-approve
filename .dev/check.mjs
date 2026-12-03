// Offline smoke test: the plugin modules import only each other, so the whole
// package runs without the dsh installation. Verifies the manifest, the bundle
// patch, the shipped locale keys, the reviewer decision protocol, the review
// route selection, and the `/otto` command.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const read = (relative) => readFile(path.join(root, relative), 'utf8')
const load = (relative) => import(pathToFileURL(path.join(root, relative)).href)

const manifest = JSON.parse(await read('package.json'))
assert.equal(manifest.name, 'dsh-otto-approve')
assert.equal(manifest.type, 'module')
assert.equal(manifest.main, 'lib/index.js')
assert.equal(manifest.exports['./client'], './lib/client.js')
assert.equal(manifest.exports['./icon'], './icon.svg')
assert.ok(manifest.files.includes('.dev/check.mjs'))
assert.ok(manifest.files.includes('NOTICE'))
assert.ok(manifest.files.includes('SECURITY.md'))
assert.equal(manifest.dsh.client.platform, 'web')
assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-api-remotes'))
assert.ok(manifest.dsh.client.inject.includes('@deepseek-ai/dsh-client-locale'))
assert.equal(manifest.dsh?.bundle?.patch, './cordis.patch.yml')
assert.match(manifest.engines.dsh, /^>=0\.2\.2/)

const patch = await read('cordis.patch.yml')
assert.match(patch, /id: otto-approve/)
assert.match(patch, /name: 'dsh-otto-approve'/)

const locales = ['en', 'zh', 'ja', 'es', 'fr', 'de', 'ru', 'pt']
for (const language of locales) {
  const meta = JSON.parse(await read(`locale/${language}.json`)).meta
  assert.equal(meta.title, 'Otto approve', `${language} title`)
  assert.ok(meta.description.length > 20, `${language} description`)
  assert.ok(meta.detail.startsWith('docs/DETAIL'), `${language} detail document`)
  const detail = await read(meta.detail)
  assert.equal(detail.trim().split(/\r?\n/u).length, 1, `${language} detail must contain one image line`)
  assert.match(detail, /^!\[[^\]]*\]\(preview\.svg\)\s*$/u)
}
const preview = await read('docs/preview.svg')
assert.match(preview, /<svg[^>]*width="640"[^>]*height="300"/u)
for (const artwork of [preview, await read('icon.svg')]) {
  assert.doesNotMatch(artwork, /<(?:script|text)\b|\bon[a-z]+\s*=|\bhref\s*=/iu)
}
assert.match(await read('LICENSE'), /Copyright \(c\) 2026 DeepSeek/)
assert.match(await read('NOTICE'), /dsh-experimental-auto-review/)

const plugin = await load('lib/index.js')
assert.equal(plugin.name, 'otto-approve')
assert.deepEqual(plugin.inject, ['approval', 'llm', 'permissionPresets', 'sessions', 'tools', 'workingDirectory'])
assert.equal(typeof plugin.apply, 'function')

const { parseReviewDecision } = plugin
assert.deepEqual(parseReviewDecision('{"risk":"low","decision":"allow"}'), { risk: 'low', decision: 'allow' })
assert.deepEqual(parseReviewDecision('{"risk":"medium","decision":"allow"}'), { risk: 'medium', decision: 'allow' })
assert.deepEqual(parseReviewDecision('{"risk":"high","decision":"deny"}'), { risk: 'high', decision: 'deny' })
assert.deepEqual(
  parseReviewDecision('{"risk":"high","decision":"deny","reason":"secret exfiltration"}'),
  { risk: 'high', decision: 'deny', reason: 'secret exfiltration' },
)
for (const rejected of [
  '{"risk":"low","decision":"deny"}',
  '{"risk":"high","decision":"allow"}',
  '{"risk":"low","decision":"allow","reason":"why"}',
  '{"risk":"medium","decision":"allow","decision":"allow"}',
  '[]',
  '"allow"',
]) {
  assert.throws(() => parseReviewDecision(rejected), /otto-approve/, rejected)
}

const { AUTO_PRESET, RUN_CODE_NAME, BlockAssembler, deepFreeze } = await load('lib/dsh-compat.js')
assert.equal(AUTO_PRESET, 'auto')
assert.equal(RUN_CODE_NAME, 'run_code')
assert.ok(Object.isFrozen(deepFreeze({ nested: { value: 1 } }).nested))
const frozenParent = Object.freeze({ nested: { value: 1 } })
deepFreeze(frozenParent)
assert.ok(Object.isFrozen(frozenParent.nested), 'a frozen parent must not hide mutable children')
const cyclic = { self: null }
cyclic.self = cyclic
assert.doesNotThrow(() => deepFreeze(cyclic))
assert.ok(Object.isFrozen(cyclic))
const abortController = new AbortController()
const combinedSignal = AbortSignal.any([abortController.signal])
deepFreeze({ signal: combinedSignal })
assert.equal(Object.isFrozen(combinedSignal), false, 'AbortSignal must remain mutable')
assert.doesNotThrow(() => combinedSignal.addEventListener('abort', () => {}, { once: true }))
abortController.abort(new Error('freeze regression'))
assert.equal(combinedSignal.aborted, true)
assert.equal(combinedSignal.reason.message, 'freeze regression')

const assembler = new BlockAssembler()
assembler.push({ type: 'reasoning-delta', index: 0, text: 'thinking' })
assembler.push({ type: 'text-delta', index: 1, text: '{"risk":"low",' })
assembler.push({ type: 'text-delta', index: 1, text: '"decision":"allow"}' })
assembler.push({ type: 'finish', reason: { kind: 'stop' } })
assert.deepEqual(assembler.blocks(), [
  { type: 'reasoning', text: 'thinking' },
  { type: 'text', text: '{"risk":"low","decision":"allow"}' },
])
assert.equal(parseReviewDecision(assembler.blocks().at(-1).text).decision, 'allow')
assert.deepEqual(assembler.finish, { kind: 'stop' })
assert.throws(
  () => assembler.push({ type: 'unknown-future-chunk' }),
  /unreachable variant BlockAssembler\.push/,
  'unknown stream chunks must fail closed instead of being ignored',
)

const { deniedDisplayReason } = await load('lib/locales.js')
const display = deniedDisplayReason('irreversible deletion')
assert.equal(Object.keys(display).length, locales.length)
for (const language of locales) assert.match(display[language], /irreversible deletion/)

// ---- review route selection -------------------------------------------------

const { ReviewRoute, parseSelection, validateRouteConfig } = await load('lib/review-route.js')

assert.deepEqual(validateRouteConfig(undefined), {})
assert.deepEqual(validateRouteConfig({}), {})
assert.deepEqual(
  validateRouteConfig({ provider: 'main', model: 'acme/reasoning', reasoningEffort: 'high' }),
  { provider: 'main', model: 'acme/reasoning', reasoningEffort: 'high' },
)
assert.throws(() => validateRouteConfig({ provider: 'main' }), /set together/)
assert.throws(() => validateRouteConfig({ provider: 'main', model: '' }), /non-empty/)
assert.throws(() => validateRouteConfig({ provider: 'main', model: 'x', effort: 'high' }), /unknown config key/)
assert.throws(() => validateRouteConfig('main'), /must be an object/)

assert.deepEqual(parseSelection('main:acme/reasoning'), { provider: 'main', model: 'acme/reasoning' })
assert.deepEqual(parseSelection('alternate/acme/fast'), { provider: 'alternate', model: 'acme/fast' })
assert.throws(() => parseSelection('nope'), /expected provider/)

const fallbackSnapshot = { provider: 'session-provider', model: 'session-model' }
assert.deepEqual(new ReviewRoute().options(fallbackSnapshot), { provider: 'session-provider', model: 'session-model' })
const pinned = new ReviewRoute({ provider: 'main', model: 'acme/reasoning' })
pinned.useEffort('high')
assert.deepEqual(pinned.options(fallbackSnapshot), { provider: 'main', model: 'acme/reasoning', reasoningEffort: 'high' })
pinned.reset()
assert.deepEqual(pinned.options(fallbackSnapshot), { provider: 'session-provider', model: 'session-model' })

// ---- harness fakes ----------------------------------------------------------

function fakeSession(overrides = {}) {
  return {
    id: 'session-check',
    header: { origin: 'user' },
    isOwnSeq: () => true,
    surface: { nodes: overrides.nodes ?? [] },
    snapshotEvents: () => overrides.events ?? [],
    requestHeader: () => ({
      config: { provider: 'main', model: 'acme/reasoning' },
      tools: [{ name: 'read', description: 'Read a file', parameters: { type: 'object' } }],
    }),
    ...overrides.extra,
  }
}

function fakeContext({ preset = 'auto', session = fakeSession(), stream, editorMode = 'ok' } = {}) {
  const listeners = []
  const definitions = []
  const edits = []
  const streamed = []
  const effectCleanups = []
  const ctx = {
    root: { fiber: { state: 2 } },
    fiber: { uid: 1, entry: { id: 'otto-approve' } },
    listeners,
    definitions,
    edits,
    streamed,
    effectCleanups,
    sessions: { list: () => [] },
    approval: { overrideOf: () => 'ask' },
    workingDirectory: { ensure: async () => '/work' },
    get: (service) => {
      if (service !== 'configEditor' || editorMode === 'missing') return undefined
      if (editorMode === 'reject') return { edit: async () => { throw new Error('profile write denied') } }
      return { edit: async (entry, change) => { edits.push({ entry, next: change() }) } }
    },
    llm: {
      listProviders: () => [{ id: 'main' }, { id: 'alternate' }],
      listModels: async (provider) => (provider === 'main'
        ? [{ id: 'acme/reasoning' }, { id: 'acme/basic' }]
        : [{ id: 'acme/fast' }]),
      resolveModelInfo: async (provider, model) => (model === 'acme/basic'
        ? {}
        : { reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } }),
      stream: (options) => {
        streamed.push(options)
        return stream === undefined
          ? (async function* () {
            yield { type: 'text-delta', index: 0, text: '{"risk":"low","decision":"allow"}' }
            yield { type: 'finish', reason: { kind: 'stop' } }
          })()
          : stream(options)
      },
    },
    permissionPresets: {
      current: () => preset,
      set: () => {},
      registerAuto: () => () => Promise.resolve(),
    },
    effect(body) {
      const cleanups = [...body()]
      for (const disposer of cleanups) assert.equal(typeof disposer, 'function')
      effectCleanups.push(cleanups)
      return async () => {
        for (const disposer of [...cleanups].reverse()) await disposer()
      }
    },
    on(event, handler, options) {
      listeners.push({ event, handler, options })
      return () => {}
    },
    inject(deps, callback) {
      assert.deepEqual(deps, ['commands'])
      callback({ commands: { register: (definition) => { definitions.push(definition); return () => {} } } })
      return {}
    },
    agentOf: session,
  }
  return ctx
}

// ---- /otto command ----------------------------------------------------------

const commandCtx = fakeContext()
plugin.apply(commandCtx)
assert.equal(commandCtx.listeners.length, 1)
assert.equal(commandCtx.listeners[0].event, 'tools/pre-execute')
assert.deepEqual(commandCtx.listeners[0].options, { prepend: true })
assert.equal(commandCtx.definitions.length, 1)
const definition = commandCtx.definitions[0]
assert.equal(definition.name, 'otto')
assert.equal(definition.definitionId, 'dsh-otto-approve')

const invocation = (rawInput) => ({
  commandId: 'command-1',
  agent: { session: commandCtx.agentOf },
  rawInput,
  attachments: [],
  signal: new AbortController().signal,
})

const usage = await definition.handler(invocation(''))
assert.equal(usage.kind, 'success')
assert.match(usage.text, /follows the session model \(main:acme\/reasoning\)/)
assert.match(usage.text, /Reasoning effort: the model default/)

const catalog = await definition.handler(invocation('model'))
assert.equal(catalog.kind, 'success')
assert.match(catalog.text, /main: acme\/reasoning, acme\/basic/)
assert.match(catalog.text, /alternate: acme\/fast/)

const unknownProvider = await definition.handler(invocation('model nowhere:x'))
assert.equal(unknownProvider.kind, 'error')
assert.match(unknownProvider.text, /Registered providers: main, alternate/)

const unlisted = await definition.handler(invocation('model main:unlisted-model'))
assert.equal(unlisted.kind, 'success')
assert.match(unlisted.text, /not in this provider catalog/)

const selected = await definition.handler(invocation('model alternate:acme/fast'))
assert.equal(selected.kind, 'success')
assert.match(selected.text, /Otto review model: alternate:acme\/fast/)
assert.equal(commandCtx.edits.length, 2)
assert.deepEqual(commandCtx.edits.at(-1).next, { provider: 'alternate', model: 'acme/fast' })

const alternateEfforts = await definition.handler(invocation('effort'))
assert.equal(alternateEfforts.kind, 'success')
assert.match(alternateEfforts.text, /Reasoning efforts for alternate:acme\/fast: low, high/)

await definition.handler(invocation('model main:acme/basic'))
const noEfforts = await definition.handler(invocation('effort'))
assert.equal(noEfforts.kind, 'success')
assert.match(noEfforts.text, /advertises no reasoning effort/)

await definition.handler(invocation('model main:acme/reasoning'))
const listedEfforts = await definition.handler(invocation('effort'))
assert.match(listedEfforts.text, /Reasoning efforts for main:acme\/reasoning: low, high/)
assert.equal((await definition.handler(invocation('effort ultra'))).kind, 'error')
const effortSet = await definition.handler(invocation('effort high'))
assert.equal(effortSet.kind, 'success')
assert.deepEqual(commandCtx.edits.at(-1).next, { provider: 'main', model: 'acme/reasoning', reasoningEffort: 'high' })

// Changing models uses the same effort reconciliation as /otto apply.
await definition.handler(invocation('model main:acme/basic'))
assert.deepEqual(commandCtx.edits.at(-1).next, { provider: 'main', model: 'acme/basic' })
await definition.handler(invocation('model main:acme/reasoning'))
await definition.handler(invocation('effort high'))

await definition.handler(invocation('reset'))
assert.deepEqual(commandCtx.edits.at(-1).next, {})
assert.equal((await definition.handler(invocation('nonsense'))).kind, 'error')

// ---- the auto-reject switch (AGENTS.md difference 12) -----------------------
const rejectOn = await definition.handler(invocation('auto-reject on'))
assert.equal(rejectOn.kind, 'success')
assert.match(rejectOn.text, /Auto reject: on/)
assert.deepEqual(commandCtx.edits.at(-1).next, { autoReject: true })
assert.match((await definition.handler(invocation(''))).text, /Auto reject: on \(a denial is final\)/)
const rejectOff = await definition.handler(invocation('auto-reject off'))
assert.equal(rejectOff.kind, 'success')
assert.deepEqual(commandCtx.edits.at(-1).next, { autoReject: false })
assert.equal((await definition.handler(invocation('auto-reject maybe'))).kind, 'error')
// The switch survives unrelated route changes, and `reset` keeps it.
await definition.handler(invocation('auto-reject on'))
await definition.handler(invocation('model alternate:acme/fast'))
assert.deepEqual(commandCtx.edits.at(-1).next, {
  provider: 'alternate',
  model: 'acme/fast',
  autoReject: true,
})
await definition.handler(invocation('reset'))
assert.deepEqual(commandCtx.edits.at(-1).next, { autoReject: true })
// A malformed switch in the composed profile is rejected at load.
assert.throws(() => plugin.apply(fakeContext(), { autoReject: 'yes' }), /autoReject must be a boolean/)

// Persistence failures return an ordinary error and leave the live gate unchanged.
const rejectedEditCtx = fakeContext({ editorMode: 'reject' })
plugin.apply(rejectedEditCtx)
const rejectedEdit = await rejectedEditCtx.definitions[0].handler({
  commandId: 'command-rejected-edit',
  agent: { session: rejectedEditCtx.agentOf },
  rawInput: 'auto-reject on',
  attachments: [],
  signal: new AbortController().signal,
})
assert.equal(rejectedEdit.kind, 'error')
assert.match(rejectedEdit.text, /profile write denied/)
const rejectedEditState = await rejectedEditCtx.definitions[0].handler({
  commandId: 'command-rejected-state',
  agent: { session: rejectedEditCtx.agentOf },
  rawInput: '',
  attachments: [],
  signal: new AbortController().signal,
})
assert.match(rejectedEditState.text, /Auto reject: off/)

// Without a config editor the same command succeeds for this run and says so.
const memoryOnlyCtx = fakeContext({ editorMode: 'missing' })
plugin.apply(memoryOnlyCtx)
const memoryOnly = await memoryOnlyCtx.definitions[0].handler({
  commandId: 'command-memory-only',
  agent: { session: memoryOnlyCtx.agentOf },
  rawInput: 'auto-reject on',
  attachments: [],
  signal: new AbortController().signal,
})
assert.equal(memoryOnly.kind, 'success')
assert.match(memoryOnly.text, /This run only/)
const memoryOnlyJson = await memoryOnlyCtx.definitions[0].handler({
  commandId: 'command-memory-only-json',
  agent: { session: memoryOnlyCtx.agentOf },
  rawInput: 'json',
  attachments: [],
  signal: new AbortController().signal,
})
assert.equal(JSON.parse(memoryOnlyJson.text).autoReject, true)

// Writes are serialized per plugin instance, and a queued aborted command does
// not perform a deferred profile write after the preceding command settles.
const serialCtx = fakeContext()
let releaseFirstWrite
const firstWrite = new Promise(resolve => { releaseFirstWrite = resolve })
let serialWrites = 0
serialCtx.get = service => service === 'configEditor'
  ? {
      edit: async (entry, change) => {
        serialWrites += 1
        serialCtx.edits.push({ entry, next: change() })
        if (serialWrites === 1) await firstWrite
      },
    }
  : undefined
plugin.apply(serialCtx)
const serialInvoke = (rawInput, signal = new AbortController().signal) => serialCtx.definitions[0].handler({
  commandId: 'command-serial',
  agent: { session: serialCtx.agentOf },
  rawInput,
  attachments: [],
  signal,
})
const firstSerial = serialInvoke('auto-reject on')
await new Promise(resolve => setTimeout(resolve, 0))
const queuedController = new AbortController()
const queuedCancelled = serialInvoke('auto-reject off', queuedController.signal)
const queuedValid = serialInvoke('auto-reject off')
queuedController.abort(new Error('cancel queued write'))
await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(serialWrites, 1)
releaseFirstWrite()
assert.equal((await firstSerial).kind, 'success')
assert.equal((await queuedCancelled).kind, 'error')
assert.equal((await queuedValid).kind, 'success')
assert.equal(serialWrites, 2)
assert.match((await serialInvoke('')).text, /Auto reject: off/)

// Extra arguments are rejected instead of silently mutating configuration.
for (const rawInput of ['reset ignored', 'json ignored', 'apply main:acme/reasoning high ignored']) {
  assert.equal((await definition.handler(invocation(rawInput))).kind, 'error', rawInput)
}
assert.deepEqual(parseSelection('main/acme/model:tag'), { provider: 'main', model: 'acme/model:tag' })

// ---- the graphical picker bridge -------------------------------------------

const pickerCtx = fakeContext()
plugin.apply(pickerCtx)
const picker = pickerCtx.definitions[0]
const pick = (rawInput) => picker.handler({
  commandId: 'command-3',
  agent: { session: pickerCtx.agentOf },
  rawInput,
  attachments: [],
  signal: new AbortController().signal,
})

const initial = await pick('json')
assert.equal(initial.kind, 'success')
const snapshot = JSON.parse(initial.text)
assert.deepEqual(snapshot.route, { provider: null, model: null, reasoningEffort: null })
assert.deepEqual(snapshot.sessionRoute, { provider: 'main', model: 'acme/reasoning' })
assert.equal(snapshot.autoReject, false)
assert.deepEqual(snapshot.providers.map(row => row.id), ['main', 'alternate'])
assert.deepEqual(snapshot.providers[0].models.map(model => model.id), ['acme/reasoning', 'acme/basic'])
assert.deepEqual(snapshot.providers[0].models[0].efforts, ['low', 'high'])
assert.deepEqual(snapshot.providers[0].models[1].efforts, [])

// Catalog refreshes observe updated adapter capabilities instead of a process-global cache.
let dynamicEfforts = ['low']
const dynamicCtx = fakeContext()
dynamicCtx.llm.resolveModelInfo = async () => ({
  reasoning: { efforts: dynamicEfforts.map(id => ({ id })) },
})
plugin.apply(dynamicCtx)
const dynamicPick = rawInput => dynamicCtx.definitions[0].handler({
  commandId: 'command-dynamic',
  agent: { session: dynamicCtx.agentOf },
  rawInput,
  attachments: [],
  signal: new AbortController().signal,
})
const dynamicRead = async () => JSON.parse((await dynamicPick('json')).text).providers[0].models[0].efforts
assert.deepEqual(await dynamicRead(), ['low'])
dynamicEfforts = ['high']
assert.deepEqual(await dynamicRead(), ['high'])

const applied = await pick('apply main:acme/reasoning high')
assert.equal(applied.kind, 'success')
assert.match(applied.text, /effort: high/)
assert.deepEqual(pickerCtx.edits.at(-1).next, { provider: 'main', model: 'acme/reasoning', reasoningEffort: 'high' })
assert.deepEqual(JSON.parse((await pick('json')).text).route, {
  provider: 'main',
  model: 'acme/reasoning',
  reasoningEffort: 'high',
})

const cleared = await pick('apply alternate:acme/fast')
assert.equal(cleared.kind, 'success')
assert.match(cleared.text, /effort: the model default/)
assert.deepEqual(pickerCtx.edits.at(-1).next, { provider: 'alternate', model: 'acme/fast' })

assert.equal((await pick('apply alternate:acme/fast ultra')).kind, 'error')
assert.match((await pick('apply nowhwere:x')).text, /Unknown provider/)
assert.match((await pick('apply')).text, /Usage: \/otto apply/)

// The browser half: a lazy factory that registers one bundle-page section.
const definitions = []
globalThis.window = { __ModuleLoader__: { load: definition => { definitions.push(definition) } } }
await load('lib/client.js')
assert.equal(definitions.length, 1)
assert.equal(definitions[0].id, 'dsh-otto-approve')
const clientSource = await read('lib/client.js')
const styleBlock = clientSource.match(/const STYLE = `([\s\S]*?)`/u)?.[1]
assert.ok(styleBlock)
assert.doesNotMatch(styleBlock, /#[\da-f]{3,8}\b|rgba?\(|\b(?:CanvasText|Canvas|GrayText|crimson)\b|--dsw-static-/iu)
const effects = []
const fakeReact = {
  createElement: (type, props, ...children) => ({ type, props, children }),
  Fragment: { fragment: true },
  useCallback: callback => callback,
  useEffect: effect => { effects.push(effect) },
  useRef: () => ({ current: null }),
  useState: value => [value, () => {}],
}
// The menu portals to `document.body`, exactly as the composer's model menu does.
const fakeReactDom = {
  createPortal: (node, container) => ({ portal: node, container }),
}
const browser = definitions[0].factory((specifier) => {
  if (specifier === 'react') return fakeReact
  if (specifier === 'react-dom') return fakeReactDom
  throw new Error(`unexpected browser dependency ${specifier}`)
})
assert.deepEqual(browser.inject, ['slots', 'locale', 'remote', 'remote.commands', 'remote.session'])

const dictionaryRegistrations = []
const clientLocale = {
  register(namespace, dictionaries) {
    dictionaryRegistrations.push({ namespace, dictionaries })
    return () => {}
  },
}
const clientEffect = body => body()

const bridgeCalls = []
const pageCatalog = {
  version: 1,
  route: null,
  sessionRoute: { provider: 'main', model: 'acme/reasoning', reasoningEffort: null },
  providers: [{ id: 'main', name: 'main', models: [{ id: 'acme/reasoning', efforts: ['high'] }] }],
}
const browserCtx = {
  effect: clientEffect,
  locale: clientLocale,
  remote: {
    session: {
      list: async () => ({
        ok: true,
        value: {
          items: [
            {
              sessionId: 'session-subagent',
              parentSessionId: 'session-7',
              origin: 'subagent',
              projections: { values: { title: 'Subagent' } },
            },
            {
              sessionId: 'session-7',
              projections: { values: { title: 'Demo session' } },
            },
          ],
        },
      }),
    },
    commands: {
      execute: async (sessionId, line) => {
        bridgeCalls.push([sessionId, line])
        return {
          ok: true,
          value: {
            result: {
              kind: 'success',
              text: line === '/otto json' ? JSON.stringify(pageCatalog) : 'Command applied\nThis run only: the profile does not compose a configuration editor.',
            },
          },
        }
      },
    },
  },
  slots: {
    inject(slot, callback) {
      assert.equal(slot, 'plugins.bundle.config')
      return callback()
    },
    register(definition, component) {
      registered.push({ definition, component })
      return () => {}
    },
  },
}
const registered = []
browser.apply(browserCtx)
assert.equal(registered.length, 1)
assert.equal(registered[0].definition.name, 'plugins.bundle.config')
assert.equal(registered[0].definition.key, 'dsh-otto-approve')
assert.equal(registered[0].definition.locale, 'ottoApprove')
assert.equal(typeof registered[0].component, 'function')
const dictionaryRegistration = dictionaryRegistrations.at(-1)
assert.equal(dictionaryRegistration.namespace, 'ottoApprove')
const dictionaries = dictionaryRegistration.dictionaries
assert.deepEqual(Object.keys(dictionaries).sort(), ['de', 'en', 'es', 'fr', 'ja', 'pt', 'ru', 'zh'])
const englishKeys = Object.keys(dictionaries.en).sort()
for (const [language, dictionary] of Object.entries(dictionaries)) {
  assert.deepEqual(Object.keys(dictionary).sort(), englishKeys, `${language} dictionary keys`)
  for (const [key, text] of Object.entries(dictionary)) {
    assert.equal(typeof text, 'string', `${language}.${key}`)
    assert.ok(text.length > 0, `${language}.${key}`)
    assert.doesNotMatch(text, /[\u200b\ufeff]/u, `${language}.${key} contains invisible characters`)
  }
  assert.match(dictionary.hidden, /\{count\}/u, `${language}.hidden placeholder`)
  assert.match(dictionary.refreshAfterWriteFailed, /\{error\}/u, `${language}.refreshAfterWriteFailed placeholder`)
}
const t = (key, values = {}) => Object.entries(values).reduce(
  (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
  dictionaries.en[key] ?? key,
)

const section = registered[0].component
assert.equal(section({ view: 'summary' }), null)
const page = section({ view: 'page', t })
assert.equal(typeof page.type, 'function')
const tree = page.type(page.props)
assert.match(JSON.stringify(tree), /Review model|审查模型/)
// Model and effort are independent; Auto reject is the third chip.
const findNodes = (node, predicate, found = []) => {
  if (node === null || typeof node !== 'object') return found
  if (predicate(node)) found.push(node)
  for (const child of node.children ?? []) findNodes(child, predicate, found)
  return found
}
const chips = findNodes(tree, node => node.props?.className === 'otto-approve-trigger')
assert.equal(chips.length, 3)
// The fake slot supplies the English dictionary through its translator.
assert.ok(
  (chips[0].props.title === 'Review model' && chips[1].props.title === 'Reasoning depth' && chips[2].props.title === 'Auto reject')
  || (chips[0].props.title === '审查模型' && chips[1].props.title === '思考深度' && chips[2].props.title === '自动拒绝'),
)
assert.equal(findNodes(tree, node => node.props?.className === 'otto-approve-menu').length, 0)
effects[0]()
await new Promise(resolve => setTimeout(resolve, 0))
// The page addresses the first ordinary Session and reads through /otto json.
assert.deepEqual(bridgeCalls, [['session-7', '/otto json']])

// ---- retry: a failed read leaves a hint whose click replays it --------------
const flakyCalls = []
const flakyCtx = {
  effect: clientEffect,
  locale: clientLocale,
  remote: {
    session: {
      list: async () => ({
        ok: true,
        value: {
          items: [{ sessionId: 'session-8', projections: { values: { title: 'Flaky' } } }],
        },
      }),
    },
    commands: {
      execute: async (sessionId, line) => {
        flakyCalls.push(line)
        if (flakyCalls.length === 1) return { ok: false, error: { message: 'boom' } }
        return {
          ok: true,
          value: {
            result: {
              kind: 'success',
              text: line === '/otto json' ? JSON.stringify(pageCatalog) : 'Command applied\nThis run only: the profile does not compose a configuration editor.',
            },
          },
        }
      },
    },
  },
  slots: {
    inject: (slot, callback) => callback(),
    register: (definition, component) => { registered.push({ definition, component }); return () => {} },
  },
}
// A minimal hook runtime: state persists, renders are explicit, effects flush on demand.
const sameDeps = (previous, next) => previous !== undefined
  && next !== undefined
  && previous.length === next.length
  && previous.every((value, index) => Object.is(value, next[index]))
const hooks = { states: [], refs: [], callbacks: [], effects: [], queue: [], index: 0 }
hooks.react = {
  createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  Fragment: { fragment: true },
  useCallback: (callback, deps) => {
    const slot = hooks.index++
    const previous = hooks.callbacks[slot]
    if (previous !== undefined && sameDeps(previous.deps, deps)) return previous.callback
    hooks.callbacks[slot] = { callback, deps }
    return callback
  },
  useEffect: (effect, deps) => {
    const slot = hooks.index++
    const previous = hooks.effects[slot]
    if (previous !== undefined && sameDeps(previous.deps, deps)) return
    hooks.effects[slot] = { deps, cleanup: previous?.cleanup }
    hooks.queue.push({ slot, effect })
  },
  useRef: (initial) => {
    const slot = hooks.index++
    hooks.refs[slot] = hooks.refs[slot] ?? { current: initial ?? null }
    return hooks.refs[slot]
  },
  useState: (initial) => {
    const slot = hooks.index++
    if (hooks.states[slot] === undefined) hooks.states[slot] = initial
    return [hooks.states[slot], next => { hooks.states[slot] = next }]
  },
}
hooks.render = component => { hooks.index = 0; hooks.queue = []; return component() }
hooks.flush = async () => {
  const effects = hooks.queue
  hooks.queue = []
  for (const { slot, effect } of effects) {
    const current = hooks.effects[slot]
    if (typeof current.cleanup === 'function') current.cleanup()
    current.cleanup = effect()
  }
  await new Promise(resolve => setTimeout(resolve, 20))
}
hooks.unmount = async () => {
  hooks.queue = []
  for (const current of hooks.effects) {
    if (typeof current?.cleanup === 'function') current.cleanup()
    if (current !== undefined) current.cleanup = undefined
  }
  await new Promise(resolve => setTimeout(resolve, 0))
}
hooks.reset = () => {
  hooks.states = []
  hooks.refs = []
  hooks.callbacks = []
  hooks.effects = []
  hooks.queue = []
  hooks.index = 0
}

const flaky = definitions[0].factory((specifier) => {
  if (specifier === 'react') return hooks.react
  if (specifier === 'react-dom') return { createPortal: node => node }
  throw new Error(`unexpected browser dependency ${specifier}`)
})
flaky.apply(flakyCtx)
const flakyElement = registered.at(-1).component({ view: 'page', t })
const flakyPicker = () => flakyElement.type(flakyElement.props)
const firstPaint = hooks.render(flakyPicker)
assert.equal(findNodes(firstPaint, node => node.props?.className === 'otto-approve-inline-error').length, 0)
await hooks.flush()
const failedPaint = hooks.render(flakyPicker)
const hints = findNodes(failedPaint, node => node.props?.className === 'otto-approve-inline-error')
assert.equal(hints.length, 1)
assert.equal(hints[0].props.role, 'alert')
assert.match(JSON.stringify(hints[0]), /boom/)
assert.match(JSON.stringify(hints[0]), /Retry/)
const unavailableChips = findNodes(failedPaint, node => node.props?.className === 'otto-approve-trigger')
assert.equal(unavailableChips.length, 3)
assert.ok(unavailableChips.every(node => node.props.disabled === true))
let retryGroupFocus = 0
failedPaint.props.ref.current = { focus: () => { retryGroupFocus += 1 } }
assert.equal(failedPaint.props.role, 'group')
assert.equal(failedPaint.props['aria-label'], 'Otto review settings')
findNodes(hints[0], node => node.props?.className === 'otto-approve-retry')[0].props.onClick()
assert.equal(retryGroupFocus, 1)
await hooks.flush()
const recovered = hooks.render(flakyPicker)
assert.equal(findNodes(recovered, node => node.props?.className === 'otto-approve-inline-error').length, 0)
assert.deepEqual(flakyCalls, ['/otto json', '/otto json'])

// The third chip is a switch, and it writes through the same bridge.
globalThis.addEventListener = () => {}
globalThis.removeEventListener = () => {}
globalThis.document = {
  addEventListener: () => {},
  removeEventListener: () => {},
  getElementById: () => null,
  body: {},
}
const withChips = hooks.render(flakyPicker)
const chipNodes = findNodes(withChips, node => node.props?.className === 'otto-approve-trigger')
assert.equal(chipNodes.length, 3)
chipNodes[2].props.onClick()
const opened = hooks.render(flakyPicker)
const menus = findNodes(opened, node => node.props?.className === 'otto-approve-menu')
assert.equal(menus.length, 1)
assert.match(JSON.stringify(opened), /Flaky/)
assert.doesNotMatch(JSON.stringify(opened), /session-8/)
const labelOf = node => node.children
  .filter(child => child?.props?.className === 'copy')
  .map(child => child.children.join(''))
  .join('')
const switchRows = findNodes(menus[0], node => node.props?.className === 'otto-approve-item')
const switchLabels = switchRows.map(labelOf)
const radioRows = findNodes(menus[0], node => node.props?.role === 'menuitemradio')
assert.equal(radioRows.length, 2)
assert.ok(radioRows.every(node => typeof node.props['aria-checked'] === 'boolean'))
const semanticMenu = findNodes(menus[0], node => node.props?.role === 'menu')[0]
assert.equal(semanticMenu.props['aria-labelledby'], chipNodes[2].props.id)
assert.equal(findNodes(semanticMenu, node => node.props?.className === 'otto-approve-retry').length, 0)
// The two switch rows come first; the shared footer contributes Refresh.
assert.equal(switchLabels.length, 3)
assert.ok(
  (switchLabels[0] === 'On' && switchLabels[1] === 'Off')
  || (switchLabels[0] === '开' && switchLabels[1] === '关'),
)
assert.match(switchLabels[2], /^(Refresh|刷新)$/u)
const onRow = switchRows.find(node => /^(On|开)$/u.test(labelOf(node)))
assert.notEqual(onRow, undefined)
onRow.props.onClick()
await hooks.flush()
assert.deepEqual(flakyCalls.slice(-2), ['/otto auto-reject on', '/otto json'])
const afterWrite = hooks.render(flakyPicker)
const writeNotices = findNodes(afterWrite, node => node.props?.className === 'otto-approve-notice')
assert.equal(writeNotices.length, 1)
assert.match(JSON.stringify(writeNotices[0]), /This run only/)

// Tab and focus departure dismiss the portal without losing the trigger focus.
const tabChips = findNodes(afterWrite, node => node.props?.className === 'otto-approve-trigger')
let restoredFocus = 0
tabChips[0].props.ref.current = { focus: () => { restoredFocus += 1 } }
tabChips[0].props.onClick()
const tabMenu = findNodes(hooks.render(flakyPicker), node => node.props?.className === 'otto-approve-menu')[0]
let tabPrevented = false
tabMenu.props.onKeyDown({ key: 'Tab', preventDefault: () => { tabPrevented = true } })
assert.equal(tabPrevented, false, 'Tab must retain native sequential navigation')
assert.equal(restoredFocus, 1)
const afterTab = hooks.render(flakyPicker)
assert.equal(findNodes(afterTab, node => node.props?.className === 'otto-approve-menu').length, 0)
findNodes(afterTab, node => node.props?.className === 'otto-approve-trigger')[0].props.onClick()
const focusMenu = findNodes(hooks.render(flakyPicker), node => node.props?.className === 'otto-approve-menu')[0]
focusMenu.props.onBlur({ relatedTarget: {} })
assert.equal(findNodes(hooks.render(flakyPicker), node => node.props?.className === 'otto-approve-menu').length, 0)

// A successful write followed by a failed refresh retries only the read. The
// same hook runtime also verifies cleanup aborts an active Remote operation.
await hooks.unmount()
hooks.reset()
const retryCalls = []
let sessionReads = 0
let failNextRefresh = false
let releaseMountedRead
let mountedReadSignal
const retryCtx = {
  effect: clientEffect,
  locale: clientLocale,
  remote: {
    session: {
      list: async () => {
        sessionReads += 1
        return {
          ok: true,
          value: {
            items: [{ sessionId: 'session-9', projections: { values: { title: 'Retry target' } } }],
          },
        }
      },
    },
    commands: {
      execute: async (sessionId, line, attachments, signal) => {
        retryCalls.push(line)
        if (releaseMountedRead !== undefined) {
          return await new Promise(resolve => {
            mountedReadSignal = signal
            releaseMountedRead(() => resolve({
              ok: true,
              value: { result: { kind: 'success', text: JSON.stringify(pageCatalog) } },
            }))
          })
        }
        if (line === '/otto auto-reject on') {
          failNextRefresh = true
          return { ok: true, value: { result: { kind: 'success', text: 'Enabled (not in this provider catalog; the route may still resolve)\nThis run only: test profile has no editor.' } } }
        }
        if (failNextRefresh) {
          failNextRefresh = false
          return { ok: false, error: { message: 'refresh after write failed' } }
        }
        return { ok: true, value: { result: { kind: 'success', text: JSON.stringify(pageCatalog) } } }
      },
    },
  },
  slots: {
    inject: (slot, callback) => callback(),
    register: (definition, component) => { registered.push({ definition, component }); return () => {} },
  },
}
flaky.apply(retryCtx)
const retryElement = registered.at(-1).component({ view: 'page', t })
const retryPicker = () => retryElement.type(retryElement.props)
hooks.render(retryPicker)
await hooks.flush()
const retryChips = findNodes(hooks.render(retryPicker), node => node.props?.className === 'otto-approve-trigger')
retryChips[2].props.onClick()
const retryMenu = findNodes(hooks.render(retryPicker), node => node.props?.className === 'otto-approve-menu')[0]
const retryOn = findNodes(retryMenu, node => node.props?.className === 'otto-approve-item')
  .find(node => /^(On|开)$/u.test(labelOf(node)))
retryOn.props.onClick()
await hooks.flush()
const refreshFailed = hooks.render(retryPicker)
assert.match(JSON.stringify(refreshFailed), /refresh after write failed/)
assert.match(JSON.stringify(refreshFailed), /This run only/)
assert.match(JSON.stringify(refreshFailed), /not in this provider catalog/)
assert.deepEqual(retryCalls, ['/otto json', '/otto auto-reject on', '/otto json'])
const refreshRetry = findNodes(refreshFailed, node => node.props?.className === 'otto-approve-retry')[0]
let retryTriggerFocus = 0
findNodes(refreshFailed, node => node.props?.className === 'otto-approve-trigger')[0].props.ref.current = {
  focus: () => { retryTriggerFocus += 1 },
}
refreshRetry.props.onClick()
assert.equal(retryTriggerFocus, 1)
await hooks.flush()
assert.deepEqual(retryCalls, ['/otto json', '/otto auto-reject on', '/otto json', '/otto json'])
assert.equal(sessionReads, 1, 'read-only retry must retain the original Session')
assert.equal(findNodes(hooks.render(retryPicker), node => node.props?.className === 'otto-approve-inline-error').length, 0)

// Start one more read, then unmount before it resolves.
let resolveMountedRead
releaseMountedRead = resolve => { resolveMountedRead = resolve }
const mountedChips = findNodes(hooks.render(retryPicker), node => node.props?.className === 'otto-approve-trigger')
mountedChips[0].props.onClick()
const mountedMenu = findNodes(hooks.render(retryPicker), node => node.props?.className === 'otto-approve-menu')[0]
const mountedRefresh = findNodes(mountedMenu, node => node.props?.className === 'otto-approve-item')
  .find(node => /^(Refresh|刷新)$/u.test(labelOf(node)))
mountedRefresh.props.onClick()
await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(typeof resolveMountedRead, 'function')
const pendingPaint = hooks.render(retryPicker)
assert.equal(pendingPaint.props['aria-busy'], true)
const pendingChips = findNodes(pendingPaint, node => node.props?.className === 'otto-approve-trigger')
assert.ok(pendingChips.every(node => node.props.disabled === false && node.props['aria-disabled'] === 'true'))
assert.match(JSON.stringify(findNodes(pendingPaint, node => node.props?.role === 'status')), /Reading the model catalog/)
const statesBeforeUnmount = JSON.stringify(hooks.states)
await hooks.unmount()
assert.equal(mountedReadSignal.aborted, true)
resolveMountedRead()
await new Promise(resolve => setTimeout(resolve, 0))
assert.equal(JSON.stringify(hooks.states), statesBeforeUnmount)

// ---- the gate reviews with the selected route -------------------------------

const events = [
  { seq: 0, type: 'step/start', data: { turn: 1, step: 1 } },
  {
    seq: 1,
    type: 'user/message',
    data: { source: { kind: 'user' }, content: [{ type: 'text', text: 'read a.txt' }] },
  },
  {
    seq: 2,
    type: 'assistant/message',
    data: {
      turn: 1,
      step: 1,
      message: { content: [{ type: 'tool-call', id: 'call-1', name: 'read', arguments: '{"path":"a.txt"}' }] },
    },
  },
  { seq: 3, type: 'tool/call', data: { turn: 1, step: 1, callId: 'call-1', name: 'read', arguments: '{"path":"a.txt"}' } },
]
const gateSession = fakeSession({ events, nodes: [1, 2] })
const gateCtx = fakeContext({ preset: 'auto', session: gateSession })
plugin.apply(gateCtx)
const gateDefinition = gateCtx.definitions[0]
const gateInvocation = (rawInput) => ({
  commandId: 'command-2',
  agent: { session: gateSession },
  rawInput,
  attachments: [],
  signal: new AbortController().signal,
})

const pending = {
  agent: { session: gateSession },
  name: 'read',
  arguments: { path: 'a.txt' },
  parent: undefined,
  rootCallId: 'call-1',
  signal: new AbortController().signal,
}
const allow = async () => ({ kind: 'allow' })

assert.deepEqual(await gateCtx.listeners[0].handler(pending, allow), { kind: 'allow' })
const firstReview = gateCtx.streamed.at(-1)
assert.equal(firstReview.provider, 'main')
assert.equal(firstReview.model, 'acme/reasoning')
assert.equal(firstReview.reasoningEffort, undefined)
assert.equal(firstReview.sessionId, 'session-check')
assert.equal(firstReview.temperature, 0)

await gateDefinition.handler(gateInvocation('model alternate:acme/fast'))
await gateDefinition.handler(gateInvocation('effort high'))
await gateCtx.listeners[0].handler(pending, allow)
const routedReview = gateCtx.streamed.at(-1)
assert.equal(routedReview.provider, 'alternate')
assert.equal(routedReview.model, 'acme/fast')
assert.equal(routedReview.reasoningEffort, 'high')
assert.ok(Object.isFrozen(routedReview))

// A denied review under the `ask` policy routes the call to the user.
const denyCtx = fakeContext({
  preset: 'auto',
  session: gateSession,
  stream: () => (async function* () {
    yield { type: 'text-delta', index: 0, text: '{"risk":"high","decision":"deny","reason":"exfiltration"}' }
    yield { type: 'finish', reason: { kind: 'stop' } }
  })(),
})
plugin.apply(denyCtx)
const asked = await denyCtx.listeners[0].handler(pending, allow)
assert.equal(asked.kind, 'ask')
assert.match(asked.reason, /exfiltration/)
assert.equal(asked.displayReason.zh, 'Otto approve 拒绝了此调用：exfiltration')

// The auto-reject switch makes that same denial final instead of asking.
const denyStream = () => (async function* () {
  yield { type: 'text-delta', index: 0, text: '{"risk":"high","decision":"deny","reason":"exfiltration"}' }
  yield { type: 'finish', reason: { kind: 'stop' } }
})()
const autoRejectCtx = fakeContext({ preset: 'auto', session: gateSession, stream: denyStream })
plugin.apply(autoRejectCtx, { autoReject: true })
const rejected = await autoRejectCtx.listeners[0].handler(pending, allow)
assert.equal(rejected.kind, 'deny')
assert.equal(rejected.info.code, 'OTTO_APPROVE_DENIED')
assert.equal(rejected.info.reason, 'exfiltration')
assert.match(rejected.reason, /rejected tool "read"/)

// An explicit false keeps the upstream behaviour: the user is asked.
const askCtx = fakeContext({ preset: 'auto', session: gateSession, stream: denyStream })
plugin.apply(askCtx, { autoReject: false })
assert.equal((await askCtx.listeners[0].handler(pending, allow)).kind, 'ask')

// A call outside the Auto preset is forwarded untouched.
const forwarded = fakeContext({ preset: 'workspace-write' })
plugin.apply(forwarded)
assert.deepEqual(await forwarded.listeners[0].handler(pending, allow), { kind: 'allow' })
assert.equal(forwarded.streamed.length, 0)

// run_code is the outer transport, never a reviewed call.
assert.deepEqual(
  await forwarded.listeners[0].handler({ ...pending, name: 'run_code' }, allow),
  { kind: 'allow' },
)

// ---- a crashed reviewer is retried with backoff ------------------------------
const retryGate = (stream) => {
  const ctx = fakeContext({ preset: 'auto', session: gateSession, stream })
  plugin.apply(ctx)
  return ctx
}
const allowance = async function* () {
  yield { type: 'text-delta', index: 0, text: '{"risk":"low","decision":"allow"}' }
  yield { type: 'finish', reason: { kind: 'stop' } }
}

// Two crashes are absorbed: the third attempt decides.
let attempts = 0
const flakyGate = retryGate(() => {
  attempts += 1
  if (attempts <= 2) throw new Error('provider exploded')
  return allowance()
})
assert.deepEqual(await flakyGate.listeners[0].handler(pending, allow), { kind: 'allow' })
assert.equal(attempts, 3)

// A protocol violation is retried too, then decides.
let protocol = 0
const protocolGate = retryGate(function* () {
  protocol += 1
  const body = protocol === 1 ? 'not json' : '{"risk":"low","decision":"allow"}'
  yield { type: 'text-delta', index: 0, text: body }
  yield { type: 'finish', reason: { kind: 'stop' } }
})
assert.deepEqual(await protocolGate.listeners[0].handler(pending, allow), { kind: 'allow' })
assert.equal(protocol, 2)

// Unknown stream chunks are protocol failures even when later text says allow.
let unknownChunks = 0
const unknownChunkGate = retryGate(function* () {
  unknownChunks += 1
  yield { type: 'unknown-future-chunk' }
  yield { type: 'text-delta', index: 0, text: '{"risk":"low","decision":"allow"}' }
  yield { type: 'finish', reason: { kind: 'stop' } }
})
const unknownChunkResult = await unknownChunkGate.listeners[0].handler(pending, allow)
assert.equal(unknownChunkResult.kind, 'deny')
assert.equal(unknownChunkResult.info.code, 'OTTO_APPROVE_FAILED')
assert.match(unknownChunkResult.reason, /unreachable variant BlockAssembler\.push/)
assert.equal(unknownChunks, 4)

// A reviewer that never recovers fails closed after the cap, and says so.
let hopeless = 0
const deadGate = retryGate(() => {
  hopeless += 1
  throw new Error('provider exploded')
})
const dead = await deadGate.listeners[0].handler(pending, allow)
assert.equal(dead.kind, 'deny')
assert.equal(dead.info.code, 'OTTO_APPROVE_FAILED')
assert.match(dead.reason, /provider exploded \(after 4 attempts\)/)
assert.equal(hopeless, 4)

// Cancellation is not a retry: the aborted signal stops the loop immediately.
let aborted = 0
const cancelledGate = retryGate(() => {
  aborted += 1
  throw new Error('provider exploded')
})
const cancelledSignal = new AbortController()
cancelledSignal.abort(new Error('caller cancelled'))
const cancelled = await cancelledGate.listeners[0].handler(
  { ...pending, signal: cancelledSignal.signal },
  allow,
)
assert.equal(cancelled.kind, 'deny')
assert.match(cancelled.reason, /provider exploded/)
assert.doesNotMatch(cancelled.reason, /after \d+ attempts/)
assert.equal(aborted, 1)

// Cancellation after the request started must still propagate through the
// deeply frozen request options, on both the caller and lifecycle signals.
function cancellationGate() {
  let announce
  const started = new Promise(resolve => { announce = resolve })
  let calls = 0
  const ctx = fakeContext({
    preset: 'auto',
    session: gateSession,
    stream: options => {
      calls += 1
      announce()
      return (async function* () {
        await new Promise((resolve, reject) => {
          if (options.signal.aborted) {
            reject(options.signal.reason)
            return
          }
          options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true })
        })
      })()
    },
  })
  plugin.apply(ctx)
  return { ctx, started, calls: () => calls }
}

const callerGate = cancellationGate()
const callerController = new AbortController()
const callerRun = callerGate.ctx.listeners[0].handler(
  { ...pending, signal: callerController.signal },
  allow,
)
await callerGate.started
const callerOptions = callerGate.ctx.streamed[0]
assert.equal(Object.isFrozen(callerOptions), true)
assert.equal(Object.isFrozen(callerOptions.signal), false)
assert.doesNotThrow(() => callerOptions.signal.addEventListener('abort', () => {}, { once: true }))
callerController.abort(new Error('caller cancelled after start'))
const callerOutcome = await callerRun
assert.equal(callerOutcome.kind, 'deny')
assert.equal(callerOutcome.info.code, 'OTTO_APPROVE_FAILED')
assert.match(callerOutcome.reason, /caller cancelled after start/)
assert.equal(callerGate.calls(), 1)

const lifecycleGate = cancellationGate()
const lifecycleRun = lifecycleGate.ctx.listeners[0].handler(pending, allow)
await lifecycleGate.started
const lifecycleCleanup = lifecycleGate.ctx.effectCleanups[0].at(-1)
await lifecycleCleanup()
const lifecycleOutcome = await lifecycleRun
assert.deepEqual(lifecycleOutcome, { kind: 'cancel' })
assert.equal(lifecycleGate.calls(), 1)

console.log('dsh-otto-approve: checks passed')
