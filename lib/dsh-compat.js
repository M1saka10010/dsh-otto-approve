/**
 * Stand-ins for the shipped `@deepseek-ai/*` helpers the original integration
 * imported. A profile-installed plugin cannot resolve those packages from its
 * own directory, so each helper is reproduced here with its shipped semantics.
 *
 * @module dsh-otto-approve/compat
 */

/**
 * Canonical identity of the experimental per-call review preset
 * (`@deepseek-ai/dsh-permission-presets`).
 */
export const AUTO_PRESET = 'auto'

/** Reserved model-facing program transport name (`@deepseek-ai/dsh-tools`). */
export const RUN_CODE_NAME = 'run_code'

/**
 * `FiberState.ACTIVE` from cordis 4.1: PENDING 0, LOADING 1, ACTIVE 2,
 * FAILED 3, DISPOSED 4, UNLOADING 5.
 */
export const FIBER_STATE_ACTIVE = 2

/**
 * Deep-freeze an object graph in place while leaving live AbortSignal objects mutable.
 * @param value - value to freeze.
 * @returns the same value after every reachable enumerable child is frozen.
 */
// LOCAL: 上游 @deepseek-ai/dsh-util-values 0.2.2-rc.5 `src/index.ts:190-224`；
// 仅移除 TypeScript 类型与覆盖率注释，控制流和遍历顺序保持一致。
export function deepFreeze(value) {
  const seen = new WeakSet()
  const pending = [{ kind: 'visit', node: value }]
  while (pending.length > 0) {
    const task = pending.pop()
    if (task === undefined) continue
    if (task.kind === 'property') {
      pending.push({ kind: 'visit', node: task.source[task.key] })
      continue
    }
    const node = task.node
    if (node === null || typeof node !== 'object') continue
    if (node instanceof AbortSignal) continue
    if (seen.has(node)) continue
    seen.add(node)
    Object.freeze(node)
    const keys = Object.keys(node)
    for (let index = keys.length - 1; index >= 0; index--) {
      const key = keys[index]
      if (key === undefined) continue
      pending.push({ kind: 'property', source: node, key })
    }
  }
  return value
}

/**
 * Copy of `BlockAssembler` from `@deepseek-ai/dsh-llm` 0.2.2-rc.5
 * (`src/assembler.ts`), reduced to the parts the reviewer uses: feed chunks,
 * then read the assembled blocks and the terminal finish reason. Unknown chunk
 * types fail closed with the upstream `assertNever` error semantics.
 */
export class BlockAssembler {
  /** @type {Map<number, { blockType: string, text: string, toolCallId?: string, toolCallName?: string, toolCallArguments: string, block?: object }>} */
  #partials = new Map()
  /** @type {number[]} */
  #order = []
  /** @type {{ kind: string, failure?: { code: string, message: string } } | undefined} */
  #finish

  /**
   * Feed one chunk into the assembly state.
   * @param chunk - the next raw chunk, in stream order.
   */
  push(chunk) {
    switch (chunk.type) {
      case 'block-start': {
        if (!this.#partials.has(chunk.index)) {
          this.#order.push(chunk.index)
          this.#partials.set(chunk.index, { blockType: chunk.blockType, text: '', toolCallArguments: '' })
        }
        return
      }
      case 'text-delta':
      case 'reasoning-delta': {
        const partial = this.#ensure(chunk.index, chunk.type === 'text-delta' ? 'text' : 'reasoning')
        if (partial.block) return
        partial.text += chunk.text
        return
      }
      case 'tool-call-delta': {
        const partial = this.#ensure(chunk.index, 'tool-call')
        if (partial.block) return
        partial.toolCallId = chunk.id
        if (chunk.name) partial.toolCallName = chunk.name
        partial.toolCallArguments += chunk.argumentsDelta
        return
      }
      case 'block-end': {
        const partial = this.#ensure(chunk.index, chunk.block.type)
        if (partial.block) return
        partial.block = chunk.block
        return
      }
      case 'usage': return
      case 'finish': {
        this.#finish = chunk.reason
        return
      }
      default: {
        // LOCAL: 上游在此调用 dsh-util-values 的 `assertNever`；逐字复刻其错误格式。
        const rendered = JSON.stringify(chunk) ?? String(chunk)
        throw new Error(`unreachable variant BlockAssembler.push: ${rendered}`)
      }
    }
  }

  #ensure(index, blockType) {
    let partial = this.#partials.get(index)
    if (partial === undefined) {
      partial = { blockType, text: '', toolCallArguments: '' }
      this.#partials.set(index, partial)
      this.#order.push(index)
    }
    return partial
  }

  #assemble(index) {
    const partial = this.#partials.get(index)
    if (partial === undefined) throw new Error(`otto-approve: no partial block for index ${index}`)
    if (partial.block) return partial.block
    switch (partial.blockType) {
      case 'text': return { type: 'text', text: partial.text }
      case 'reasoning': return { type: 'reasoning', text: partial.text }
      case 'tool-call': return {
        type: 'tool-call',
        id: partial.toolCallId ?? `call-${index}`,
        name: partial.toolCallName ?? '',
        arguments: partial.toolCallArguments,
      }
      default: throw new Error(`otto-approve: cannot assemble incomplete block of type "${partial.blockType}"`)
    }
  }

  /**
   * Assemble all blocks seen so far, in stream order.
   * @returns one block per seen index.
   */
  blocks() {
    return this.#order.map(index => this.#assemble(index))
  }

  /**
   * Terminal finish reason; `{ kind: 'stop' }` when the stream ended without one.
   * @returns the recorded finish reason.
   */
  get finish() {
    return this.#finish ?? { kind: 'stop' }
  }
}
