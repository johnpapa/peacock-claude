import type { EngineInterface } from 'claude-code'
import type { Doing } from '../types'
import { oneLine, readDoing } from './doing'

// Answering one session's question from another. The session that asks saves the question on its line (see doing.ts),
// marked `canAnswer` while it listens. Another session saves the answer picked under `answer:<session id>`, and the one
// that asked takes it, checks it and deletes it. Only a question Claude asked with its question tool: never a permission
// prompt, and never text someone typed, since an answer is always one of the options as asked.

type Question = NonNullable<Doing['question']>
type Answer = { id: string; label: string }

/** How often a session that asks looks for an answer. */
export const ANSWER_MS = 1_000
/** The longest an option is saved: what `questionIn` in doing.ts cuts each one to. */
const OPTION_MAX = 60

export const answerKey = (sessionId: string): string => `answer:${sessionId}`

/** Whether one press can answer it: the session that asks is listening, and it is one question with one pick. */
export const canAnswer = (question: Question | undefined): question is Question => question !== undefined && question.canAnswer === true && question.multi !== true && question.more === undefined && question.options.length > 0

/**
 * Whether the dialog Claude opened is one a single press can answer: one question, one pick, its options as a list.
 * Returns the question's own text and labels, as asked, or undefined.
 */
export function single(input: unknown): { question: string; labels: string[] } | undefined {
  const questions = (input as { questions?: unknown } | null)?.questions
  const first = Array.isArray(questions) && questions.length === 1 ? (questions[0] as { question?: unknown; options?: unknown; multiSelect?: unknown; kind?: unknown } | null) : undefined

  if (first === undefined || first === null || typeof first.question !== 'string' || first.multiSelect === true || (first.kind !== undefined && first.kind !== 'choice') || !Array.isArray(first.options)) {
    return undefined
  }
  const labels = first.options.map(option => (option as { label?: unknown } | null)?.label).filter((label): label is string => typeof label === 'string')

  return labels.length === 0 ? undefined : { question: first.question, labels }
}

/**
 * The option an answer names, as it was asked. The answer holds the label as saved, cleaned and cut short, so it is
 * matched the same way. Nothing unless it is for this call and matches exactly one option.
 */
export function pick(saved: unknown, id: string, labels: readonly string[]): string | undefined {
  const given = saved as Partial<Answer> | null | undefined

  if (typeof given !== 'object' || given === null || given.id !== id || typeof given.label !== 'string' || given.label === '') {
    return undefined
  }
  const matches = labels.filter(label => oneLine(label, OPTION_MAX) === given.label)

  return matches.length === 1 ? matches[0] : undefined
}

/**
 * Save an answer for the session that asked. Only while its question is still the one that was on show, and only one of
 * its options. Says whether it was saved.
 */
export async function answer($: EngineInterface, sessionId: string, question: Question, label: string): Promise<boolean> {
  const row = (await $.store.get(`session:${sessionId}`)) as { doing?: unknown } | undefined
  const open = readDoing(row?.doing)?.question

  if (!canAnswer(question) || !canAnswer(open) || open.id !== question.id || !open.options.includes(label) || (await $.store.get('details')) !== true) {
    return false
  }
  await $.store.set(answerKey(sessionId), { id: question.id, label } satisfies Answer)

  return true
}

/**
 * Wait for another session's answer to this call. Resolves with the option as asked. `stop` ends the wait and deletes
 * whatever was saved, so nothing is left for a later question.
 */
export function listen($: EngineInterface, sessionId: string, id: string, labels: readonly string[]): { answered: Promise<string>; stop: () => Promise<void> } {
  let timer: { cancel: () => void } | undefined
  const answered = new Promise<string>(resolve => {
    timer = $.clock.every(ANSWER_MS, () => {
      void (async () => {
        // Turned off while it waited: nothing is taken, and the dialog stays as it is.
        const label = (await $.store.get('details')) === true ? pick(await $.store.get(answerKey(sessionId)), id, labels) : undefined

        if (label !== undefined) {
          resolve(label)
        }
      })().catch(() => undefined)
    })
  })

  return {
    answered,
    stop: async () => {
      timer?.cancel()
      await $.store.delete(answerKey(sessionId)).catch(() => undefined)
    },
  }
}
