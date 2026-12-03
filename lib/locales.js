/**
 * Locale-owned approval text; reviewer reasons remain verbatim in every
 * language. Copied from the shipped integration's `src/locales.ts`.
 *
 * @module dsh-otto-approve/locales
 */

/** English approval messages. */
export const en = {
  denied: 'Otto approve denied this call.',
  deniedWithReason: reason => `Otto approve denied this call: ${reason}`,
}

/** Chinese approval messages. */
export const zh = {
  denied: 'Otto approve 拒绝了此调用。',
  deniedWithReason: reason => `Otto approve 拒绝了此调用：${reason}`,
}

/** Japanese approval messages. */
export const ja = {
  denied: 'Otto approve がこの呼び出しを拒否しました。',
  deniedWithReason: reason => `Otto approve がこの呼び出しを拒否しました：${reason}`,
}

/** Spanish dictionary. */
export const es = {
  denied: 'Otto approve ha denegado esta llamada.',
  deniedWithReason: reason => `Otto approve ha denegado esta llamada: ${reason}`,
}

/** French dictionary. */
export const fr = {
  denied: 'Otto approve a refusé cet appel.',
  deniedWithReason: reason => `Otto approve a refusé cet appel : ${reason}`,
}

/** German dictionary. */
export const de = {
  denied: 'Otto approve hat diesen Aufruf abgelehnt.',
  deniedWithReason: reason => `Otto approve hat diesen Aufruf abgelehnt: ${reason}`,
}

/** Russian dictionary. */
export const ru = {
  denied: 'Otto approve отклонил этот вызов.',
  deniedWithReason: reason => `Otto approve отклонил этот вызов: ${reason}`,
}

/** Portuguese dictionary. */
export const pt = {
  denied: 'Otto approve negou esta chamada.',
  deniedWithReason: reason => `Otto approve negou esta chamada: ${reason}`,
}

/**
 * Build all display translations without translating the reviewer's raw reason.
 * @param reason - optional reviewer explanation.
 * @returns text for the Client's localized-text resolver.
 */
export function deniedDisplayReason(reason) {
  if (reason === undefined) {
    return {
      en: en.denied, zh: zh.denied, ja: ja.denied, es: es.denied,
      fr: fr.denied, de: de.denied, ru: ru.denied, pt: pt.denied,
    }
  }
  return {
    en: en.deniedWithReason(reason),
    zh: zh.deniedWithReason(reason),
    ja: ja.deniedWithReason(reason),
    es: es.deniedWithReason(reason),
    fr: fr.deniedWithReason(reason),
    de: de.deniedWithReason(reason),
    ru: ru.deniedWithReason(reason),
    pt: pt.deniedWithReason(reason),
  }
}
