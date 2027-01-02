import type { Doing } from '../types'

// What a session is doing, in one line that starts with a verb or a clear state. The session works it out from its own
// events, and the board draws it. Nothing here reads the conversation.

const TEXT_MAX = 160
const OPTION_MAX = 60
const OPTIONS_MAX = 8

// What stands in for a login that was in a text.
const HIDDEN = '•••'

// The host of a web address, from what stands between "https://" and the first "/", "?" or "#" and from the rest. A login can
// come before the host, and its password can hold any character, so the host is what follows the last @. Undefined where it
// can't be told from a part of the login.
const hostOf = (start: string, rest: string): string | undefined => {
  const host = /^([\p{L}\p{M}\p{N}._-]+|\[[\da-f:.]+\])(?::\d*)?$/iu.exec(start.slice(start.lastIndexOf('@') + 1))?.[1]

  // With an @ further on, as in "ada:p@ss/word@site.com", the login may not have ended yet. A plain host is trusted.
  return rest.includes('@') && !/^[^@:]+\.[^@:]+$/.test(start) ? undefined : host
}

// An address in a text, of any kind that has "://". The marks that end a sentence or close a bracket aren't part of it.
const ADDRESS = /([a-z][a-z\d+.-]{0,15}:\/\/)(\S+)/gi
const ENDING = /[)\]}>"'`.,;:!?…]{0,9}$/
// "ada:password@site.com" with no "://". What follows the @ has to look like a host, or it is a version, as in "npm:react@18.2.0".
const BARE = /(?<![^\s"'`(/])(?!mailto:)[^\s:@/"'`(]{1,64}:\S{1,200}@(?=localhost\b|(?:[\p{L}\d-]{1,63}\.){1,8}\p{L}{2,}|\d+\.\d+\.\d+\.\d+)/giu
// A name and password given to a command or a person: "-u ada:password", "sign in as ada:password".
const PAIR = /((?:\s|^)(?:-u|--user|(?:log|sign)[a-z]* ?in (?:\S{1,60} ){0,3}as|credentials?)[ =]["'`]?)(?!\d+:\d+(?:\s|$))[^\s:"'`]+:[^\s"'`]+/gi
// What follows a word such as "password". It is always hidden after "=", after ":" with no space, and after "password: ". Else it
// is hidden where it is quoted or can't be a plain word or a file, so that "Fix the password reset" stays as it is.
const LOGIN_WORDS = 'password|passwd|passphrase|passcode|pwd'
const LABEL = `(?:${LOGIN_WORDS}|secret|token|credentials?|(?:api|access|secret|private)[ _-]?key)`
const QUOTED = '"[^"]+"|\'[^\']+\'|`[^`]+`'
const SET = new RegExp(`((?:${LABEL}["'\`]?(?: ?= ?|:)|(?:${LOGIN_WORDS})["'\`]? ?: |pass=))(?!${HIDDEN})(?:${QUOTED}|["'\`]*[^\\s"'\`]\\S*)`, 'gi')
const SAID = new RegExp(`(${LABEL}["'\`]?(?: ?:)? (?:(?:is|was|of):? )?)(?:${QUOTED}|(?![\\w./-]{1,200}\\.[a-z]{1,4}(?:[\\s,.;:)]|$))(?=\\S{0,200}(?:\\d|[!@#$%^&*]\\S))[^\\s"'\`]\\S{5,})`, 'gi')

/** A text without the passwords in it, as far as they can be told from other words: Claude can write one into anything it says. */
export const hideLogins = (text: string): string =>
  text
    .replace(ADDRESS, (_, scheme: string, all: string) => {
      const ending = ENDING.exec(all)?.[0] ?? ''
      const [, start = '', rest = ''] = /^([^/\\?#]*)(.*)$/s.exec(all.slice(0, all.length - ending.length)) ?? []
      const host = hostOf(start, rest)

      return host === undefined && /[@:]/.test(start + rest) ? `${scheme}${HIDDEN}${ending}` : `${scheme}${host === undefined ? start : start.slice(start.lastIndexOf('@') + 1)}${rest}${ending}`
    })
    .replace(BARE, `${HIDDEN}@`)
    .replace(PAIR, `$1${HIDDEN}`)
    .replace(SET, `$1${HIDDEN}`)
    .replace(SAID, `$1${HIDDEN}`)

/** Text from Claude or a tool, made safe to save and to draw on a row: one line, no control characters, no login, not too long. */
export const oneLine = (text: unknown, max = TEXT_MAX): string => {
  const letters = typeof text === 'string' ? [...hideLogins(text.slice(0, max * 8).replace(/[\s\p{C}]+/gu, ' ').trim())] : []

  return letters.length > max ? `${letters.slice(0, max - 1).join('').trimEnd()}…` : letters.join('')
}

type Input = Record<string, unknown>
const fields = (input: unknown): Input => (typeof input === 'object' && input !== null ? (input as Input) : {})

// What Claude wrote about a call, read on from "a command: ". An all-capitals first word, such as SQL, keeps its capitals.
const about = (text: unknown): string => {
  const words = oneLine(text, 100)

  return words === '' ? '' : `: ${/^\p{Lu}\p{Ll}/u.test(words) ? words[0]!.toLowerCase() + words.slice(1) : words}`
}

// A file by its name alone: the folders say little on a row, and can hold a name the person keeps private.
const file = (path: unknown): string => oneLine(typeof path === 'string' ? path.split(/[\\/]/).filter(part => part !== '').at(-1) : '', 60) || 'a file'

// A web address by its site alone, and by nothing where the site isn't clear.
const site = (url: unknown): string => {
  const [, start = '', rest = ''] = /^https?:\/\/([^/\\?#]*)(.*)$/is.exec(typeof url === 'string' ? url.trim() : '') ?? []
  const host = hostOf(start, rest)

  return host === undefined ? '' : ` on ${oneLine(host, 60)}`
}

/**
 * A tool call as the two halves of a sentence: "Running" or "run", then "a command: check the types". Undefined for a tool
 * whose name would tell the person nothing. A command is told by Claude's description of it and never by its own text,
 * which can hold a password or a key.
 */
export function phrase(tool: string, input: unknown): { doing: string; does: string; what: string } | undefined {
  const { description, file_path: path, notebook_path: notebook, url, skill } = fields(input)

  switch (tool) {
    case 'Bash':
    case 'PowerShell':
      return { doing: 'Running', does: 'run', what: `a command${about(description)}` }
    case 'Read':
      return { doing: 'Reading', does: 'read', what: file(path) }
    case 'Edit':
    case 'MultiEdit':
    case 'NotebookEdit':
      return { doing: 'Editing', does: 'edit', what: file(path ?? notebook) }
    case 'Write':
      return { doing: 'Writing', does: 'write', what: file(path) }
    case 'Grep':
    case 'Glob':
      return { doing: 'Searching', does: 'search', what: "the project's files" }
    case 'WebSearch':
      return { doing: 'Searching', does: 'search', what: 'the web' }
    case 'WebFetch':
      return { doing: 'Reading', does: 'read', what: `a page${site(url)}` }
    case 'Agent':
    case 'Task':
      return { doing: 'Waiting on', does: 'start', what: `an agent${about(description)}` }
    case 'Skill':
      return { doing: 'Using', does: 'use', what: typeof skill === 'string' && oneLine(skill) !== '' ? `the ${oneLine(skill, 60)} skill` : 'a skill' }
    case 'ExitPlanMode':
      return { doing: 'Waiting on', does: 'go ahead with', what: 'its plan' }
  }
  // An MCP tool is named by its server: mcp__claude_ai_Google_Drive__search_files is Google Drive.
  const server = /^mcp__(?:claude_ai_)?(.+?)__/.exec(tool)?.[1]

  return server === undefined ? undefined : { doing: 'Using', does: 'use', what: oneLine(server.replace(/[_-]+/g, ' '), 60) }
}

/** The question a dialog is asking and its possible answers. A dialog with several shows the first, and how many follow. */
export function questionIn(id: string, input: unknown): Doing['question'] {
  const { questions } = fields(input)
  const [first, ...rest] = Array.isArray(questions) ? questions.map(fields) : []
  const text = oneLine(first?.question)

  if (first === undefined || text === '') {
    return undefined
  }
  const options = (Array.isArray(first.options) ? first.options : []).slice(0, OPTIONS_MAX).map(option => oneLine(fields(option).label, OPTION_MAX)).filter(label => label !== '')

  return { id, text, options, ...(first.multiSelect === true ? { multi: true as const } : {}), ...(rest.length === 0 ? {} : { more: rest.length }) }
}

// `agent` is the agent that added the step, and `isAgents` says that agent is also the one that started it.
// `isOld` marks a step of an earlier list, all done. It is kept because Claude Code still lists it.
type Task = { name: string; status: string; agent?: string; isAgents?: boolean; isOld?: boolean }
const isTaskStatus = (status: unknown): status is string => status === 'pending' || status === 'in_progress' || status === 'completed'

/** What this session has seen itself do. It is kept in memory only: `now` makes the line that is saved. */
export class Activity {
  // The calls running now, oldest first, by their ids.
  private readonly running = new Map<string, { tool: string; input: unknown }>()
  // What waits for the person's permission, oldest first.
  private asks: { key: string; text: string }[] = []
  private question: Doing['question']
  private tasks = new Map<string, Task>()
  // The agents whose steps the session carries out. The steps of any other agent are known but not the session's:
  // Claude Code keeps them all in one list.
  private readonly plans = new Set<string>()
  // Whether a task was seen that this copy never saw made, as after an update of the mod. Then a count would be wrong.
  private isPartial = false
  // The steps the session made or changed since the person's last message, by id. Any other is left from an earlier job, which the
  // person may have stopped: Claude keeps it on its list, so it still counts, but it isn't what the session does now.
  private readonly touched = new Set<string>()
  private isTurn = false
  // The files changed since the person's last message, by path, each with its name.
  private readonly edited = new Map<string, string>()
  // Whether the last call never ran: refused, or a question closed without an answer. The turn then ends as if Claude had
  // answered, so this keeps the line from saying it finished.
  private isRefused = false
  private ended: string | undefined

  /** A turn begins. `isSameJob` is for one that no message began, such as when work in the background ended. */
  start(isSameJob = false): void {
    if (!isSameJob || this.ended === 'aborted') {
      this.touched.clear()
    }
    this.running.clear()
    this.edited.clear()
    this.isRefused = false
    this.asks = []
    this.question = undefined
    this.isTurn = true
    this.ended = undefined
  }

  end(reason: string): void {
    this.settled()
    this.isTurn = false
    this.ended = reason
  }

  call(id: string, tool: string, input: unknown): void {
    if (tool === 'AskUserQuestion') {
      this.question = questionIn(id, input)
    }
    this.isRefused = false
    this.running.set(id, { tool, input })
  }

  /** The person is asked to allow a call. */
  ask(tool: string, input: unknown): void {
    if (tool === 'AskUserQuestion') {
      return
    }
    const said = phrase(tool, input)
    this.asks.push({ key: keyOf(tool, input), text: said === undefined ? `Asks to use ${oneLine(tool, 60)}` : `Asks to ${said.does} ${said.what}` })
  }

  /** A call ended, whether or not it worked. `agent` is the id of the agent that made it, if one did. */
  done(id: string, tool: string, input: unknown, result?: unknown, agent?: string): void {
    this.running.delete(id)

    if (this.question?.id === id) {
      this.question = undefined
    }
    const asked = this.asks.findIndex(one => one.key === keyOf(tool, input))

    if (asked >= 0) {
      this.asks.splice(asked, 1)
    }
    const { file_path: path, notebook_path: notebook } = fields(input)
    const changed = path ?? notebook

    if (EDITS.has(tool) && typeof changed === 'string' && fields(result).success !== false) {
      this.edited.set(changed, file(changed))
    }
    this.track(tool, fields(input), fields(result), agent)
  }

  /** No call is running any more, whatever became of each. */
  settled(): void {
    this.isRefused ||= this.running.size > 0
    this.running.clear()
    this.answered()
  }

  /** The person answered: nothing waits any more. */
  answered(): void {
    this.asks = []
    this.question = undefined
  }

  // The steps that count as the session's: its own, and those of an agent whose plan it carries out.
  private own(): [string, Task][] {
    return [...this.tasks].filter(([, task]) => task.isOld !== true && (task.agent === undefined || this.plans.has(task.agent)))
  }

  // Sets these steps aside if all are done, and says whether they were.
  private retire(steps: [string, Task][]): boolean {
    const isDone = steps.every(([, task]) => task.status === 'completed')

    if (isDone) {
      steps.forEach(([id, task]) => this.tasks.set(id, { ...task, isOld: true }))
    }

    return isDone
  }

  // A new list starts once every step of the last one is done.
  private startOver(): void {
    if (this.retire(this.own())) {
      this.plans.clear()
      this.isPartial = false
    }
  }

  // Claude's own list of steps, from the calls that change it. An agent's calls can change it too.
  private track(tool: string, input: Input, result: Input, agent?: string): void {
    if (agent === undefined && tool === 'TodoWrite' && Array.isArray(result.newTodos ?? input.todos)) {
      this.isPartial = false
      this.tasks = new Map(((result.newTodos ?? input.todos) as unknown[]).map(fields).filter(todo => isTaskStatus(todo.status)).map((todo, at) => [`todo ${at}`, { name: oneLine(todo.activeForm) || oneLine(todo.content), status: todo.status as string }]))
      this.tasks.forEach((_task, id) => this.touched.add(id))
    }
    if (agent === undefined && tool === 'TaskList' && Array.isArray(result.tasks)) {
      const was = this.tasks
      this.isPartial = false
      this.tasks = new Map(result.tasks.map(fields).filter(task => isTaskStatus(task.status)).map(task => [String(task.id), { ...was.get(String(task.id)), ...(task.status === 'completed' ? {} : { isOld: false }), name: was.get(String(task.id))?.name || oneLine(task.subject), status: task.status as string }]))
    }
    if (tool === 'TaskCreate' && fields(result.task).id !== undefined) {
      if (agent === undefined || this.plans.has(agent)) {
        this.startOver()
      } else {
        this.retire([...this.tasks].filter(([, task]) => task.agent === agent))
      }
      this.tasks.set(String(fields(result.task).id), { name: oneLine(input.activeForm) || oneLine(input.subject), status: 'pending', ...(agent === undefined ? {} : { agent }) })
      this.touch(String(fields(result.task).id), agent)
    }
    if (tool === 'TaskUpdate' && typeof input.taskId === 'string' && result.success !== false) {
      const { taskId: id, status } = input

      if (status === 'deleted') {
        this.tasks.delete(id)
        this.touched.delete(id)

        return
      }
      const was = this.tasks.get(id)

      // A step this copy never saw made is taken for the session's own only when the session works on it.
      if (was === undefined && agent !== undefined) {
        return
      }
      this.isPartial ||= was === undefined

      // By starting a step an agent planned, the session takes on that agent's whole plan.
      if (agent === undefined && status === 'in_progress' && was?.agent !== undefined && !this.plans.has(was.agent)) {
        this.startOver()
        this.plans.add(was.agent)
      }
      const step = { ...was, name: oneLine(input.activeForm) || oneLine(input.subject) || (was?.name ?? ''), status: isTaskStatus(status) ? status : (was?.status ?? 'pending') }
      step.isOld = step.isOld === true && step.status === 'completed'

      // The step started last is the one to show, so it goes to the end.
      if (status === 'in_progress') {
        step.isAgents = agent !== undefined && agent === was?.agent && (was.status !== 'in_progress' || was.isAgents === true)
        this.tasks.delete(id)
      }
      this.tasks.set(id, step)
      this.touch(id, agent)
    }
  }

  // Only the session's own calls count: an agent of a job the person stopped can still be moving its steps.
  private touch(id: string, agent?: string): void {
    if (agent === undefined) {
      this.touched.add(id)
    }
  }

  private steps(): { done: number; of: number; isTouched: boolean; name?: string } {
    const own = this.own()
    const all = own.map(([, task]) => task)
    const touched = own.filter(([id]) => this.touched.has(id)).map(([, task]) => task)
    const current = touched.filter(task => task.status === 'in_progress' && task.isAgents !== true).at(-1)

    return { done: all.filter(task => task.status === 'completed').length, of: all.length, isTouched: touched.length > 0, ...(current === undefined ? {} : { name: current.name }) }
  }

  // What became of the last message, for a session that is idle.
  private outcome(): string {
    if (this.ended === undefined || this.isRefused) {
      return 'Ready for your next message'
    }
    const [first, second, ...rest] = [...this.edited.values()]
    const files = second === undefined ? first : rest.length === 0 ? `${first} and ${second}` : `${first} and ${rest.length + 1} more files`

    return files === undefined ? 'Finished, ready for your next message' : `Finished: edited ${files}`
  }

  /** The line for this moment. There always is one, so a row never leaves the person guessing whether it works. */
  now(status: { status: string; waitingFor?: string }, agents: readonly { description: string; status: string }[] = []): Doing {
    const say = (text: string): Doing => ({ text: oneLine(text) })

    if (status.status === 'waiting') {
      if (this.question !== undefined) {
        return { ...say(`Asks: ${this.question.text}`), question: this.question }
      }
      const [first, ...rest] = this.asks

      return first === undefined ? say('Waiting for your answer') : say(rest.length === 0 ? first.text : `${first.text}, and ${rest.length} more`)
    }
    const { done, of, isTouched, name } = this.steps()

    if (status.status === 'busy') {
      if (name !== undefined && this.isTurn) {
        return say(this.isPartial ? name || 'Working on a step' : `Step ${Math.min(done + 1, of)} of ${of}${name === '' ? '' : `: ${name}`}`)
      }
      // The call started last says most about now.
      const last = [...this.running.values()].map(call => phrase(call.tool, call.input)).filter(said => said !== undefined).at(-1)

      if (last !== undefined) {
        return say(`${last.doing} ${last.what}`)
      }
      const working = agents.filter(agent => agent.status === 'running' || agent.status === 'waiting')

      if (!this.isTurn && working.length > 0) {
        return say(working.length === 1 ? `Waiting on an agent${about(working[0]!.description)}` : `Waiting on ${working.length} agents`)
      }

      return this.isTurn && this.running.size === 0 ? say('Thinking') : say('Working on your last message')
    }
    // One that stopped early says so, before anything it did.
    const left = !this.isPartial && isTouched && done < of ? `${done} of ${of} steps done` : ''
    const why = this.ended === 'aborted' ? 'You stopped it' : this.ended === 'error' ? 'Stopped by an error' : this.ended === 'refusal' ? 'Claude declined to go on' : ''

    return why === '' && left === '' ? say(this.outcome()) : say(why === '' ? `Stopped with ${left}` : left === '' ? why : `${why}, with ${left}`)
  }
}

// The tools that change a file.
const EDITS = new Set(['Edit', 'MultiEdit', 'NotebookEdit', 'Write'])

const keyOf = (tool: string, input: unknown): string => `${tool} ${JSON.stringify(input)}`

/** What another session saved, checked: it can come from a damaged file or a newer version. */
export function readDoing(saved: unknown): Doing | undefined {
  const { text, question } = fields(saved)
  const line = oneLine(text)

  if (line === '') {
    return undefined
  }
  const { id, text: asked, options, multi, more } = fields(question)

  return typeof id !== 'string' || oneLine(asked) === '' || !Array.isArray(options)
    ? { text: line }
    : {
        text: line,
        question: {
          id,
          text: oneLine(asked),
          options: options.slice(0, OPTIONS_MAX).map(option => oneLine(option, OPTION_MAX)).filter(option => option !== ''),
          ...(multi === true ? { multi: true as const } : {}),
          ...(typeof more === 'number' && Number.isInteger(more) && more > 0 ? { more } : {}),
        },
      }
}
