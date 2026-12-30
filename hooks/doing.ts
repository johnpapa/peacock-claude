import type { Doing } from '../types'

// What a session is doing, in one line that starts with a verb or a clear state. The session works it out from its own
// events, and the board draws it. Nothing here reads the conversation.

const TEXT_MAX = 160
const OPTION_MAX = 60
const OPTIONS_MAX = 8

/** Text from Claude or a tool, made safe to save and to draw on a row: one line, no control characters, not too long. */
export const oneLine = (text: unknown, max = TEXT_MAX): string => {
  const letters = typeof text === 'string' ? [...text.slice(0, max * 8).replace(/[\s\p{C}]+/gu, ' ').trim()] : []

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

const site = (url: unknown): string => {
  const host = /^https?:\/\/(?:[^/?#@]*@)?([^/?#:]+)/i.exec(typeof url === 'string' ? url.trim() : '')?.[1]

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

type Task = { name: string; status: string }
const isTaskStatus = (status: unknown): status is string => status === 'pending' || status === 'in_progress' || status === 'completed'

/** What this session has seen itself do. It is kept in memory only: `now` makes the line that is saved. */
export class Activity {
  // The calls running now, oldest first, by their ids.
  private readonly running = new Map<string, { tool: string; input: unknown }>()
  // What waits for the person's permission, oldest first.
  private asks: { key: string; text: string }[] = []
  private question: Doing['question']
  private tasks = new Map<string, Task>()
  // The steps agents added for themselves, by their ids. Claude Code keeps them in the same list as the session's own.
  private readonly agentTasks = new Map<string, Task & { agent: string }>()
  // Whether a task was seen that this copy never saw made, as after an update of the mod. Then a count would be wrong.
  private isPartial = false
  private isTurn = false
  // The files changed since the person's last message, by path, each with its name.
  private readonly edited = new Map<string, string>()
  // Whether the last call never ran: refused, or a question closed without an answer. The turn then ends as if Claude had
  // answered, so this keeps the line from saying it finished.
  private isRefused = false
  private ended: string | undefined

  start(): void {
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
    if (agent === undefined) {
      this.track(tool, fields(input), fields(result))
    } else {
      this.trackAgent(agent, tool, fields(input), fields(result))
    }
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

  // An agent's list is not the session's, but an agent can also work on one of the session's own steps.
  private trackAgent(agent: string, tool: string, input: Input, result: Input): void {
    const created = fields(result.task).id

    if (tool === 'TaskCreate' && created !== undefined) {
      this.agentTasks.set(String(created), { agent, name: oneLine(input.activeForm) || oneLine(input.subject), status: 'pending' })
    }
    if (tool === 'TaskUpdate' && typeof input.taskId === 'string' && result.success !== false) {
      if (this.tasks.has(input.taskId)) {
        this.track(tool, input, result)
      } else {
        this.changeAgentTask(input.taskId, input)
      }
    }
  }

  // Kept up to date though not shown, so the count is right if the session takes the step over.
  private changeAgentTask(id: string, input: Input): void {
    const was = this.agentTasks.get(id)

    if (input.status === 'deleted') {
      this.agentTasks.delete(id)
    } else if (was !== undefined) {
      this.agentTasks.set(id, { ...was, name: oneLine(input.activeForm) || oneLine(input.subject) || was.name, status: isTaskStatus(input.status) ? input.status : was.status })
    }
  }

  // The session works on an agent's plan: all of that agent's steps are the session's from here on.
  private takeOver(agent: string): void {
    this.startOver()

    for (const [id, task] of this.agentTasks) {
      if (task.agent === agent) {
        this.tasks.set(id, { name: task.name, status: task.status })
        this.agentTasks.delete(id)
      }
    }
  }

  // A new list starts once every step of the last one is done.
  private startOver(): void {
    if ([...this.tasks.values()].every(task => task.status === 'completed')) {
      this.tasks.clear()
      this.isPartial = false
    }
  }

  // Claude's own list of steps, from the calls that change it.
  private track(tool: string, input: Input, result: Input): void {
    if (tool === 'TodoWrite' && Array.isArray(result.newTodos ?? input.todos)) {
      this.isPartial = false
      this.tasks = new Map(((result.newTodos ?? input.todos) as unknown[]).map(fields).filter(todo => isTaskStatus(todo.status)).map((todo, at) => [String(at), { name: oneLine(todo.activeForm) || oneLine(todo.content), status: todo.status as string }]))
    }
    if (tool === 'TaskList' && Array.isArray(result.tasks)) {
      const was = this.tasks
      this.isPartial = false
      this.tasks = new Map(result.tasks.map(fields).filter(task => isTaskStatus(task.status) && !this.agentTasks.has(String(task.id))).map(task => [String(task.id), { name: was.get(String(task.id))?.name || oneLine(task.subject), status: task.status as string }]))
    }
    if (tool === 'TaskCreate' && fields(result.task).id !== undefined) {
      this.startOver()
      this.agentTasks.delete(String(fields(result.task).id))
      this.tasks.set(String(fields(result.task).id), { name: oneLine(input.activeForm) || oneLine(input.subject), status: 'pending' })
    }
    if (tool === 'TaskUpdate' && typeof input.taskId === 'string' && result.success !== false) {
      const { taskId: id, status } = input
      const theirs = this.agentTasks.get(id)

      // The session can take over an agent's step by starting it. Ticking it off or removing it is only tidying up.
      if (theirs !== undefined && status !== 'in_progress') {
        this.changeAgentTask(id, input)

        return
      }
      if (theirs !== undefined) {
        this.takeOver(theirs.agent)
      }

      if (status === 'deleted') {
        this.tasks.delete(id)

        return
      }
      const was = this.tasks.get(id)
      this.isPartial ||= was === undefined
      const next = { name: oneLine(input.activeForm) || oneLine(input.subject) || (was?.name ?? ''), status: isTaskStatus(status) ? status : (was?.status ?? 'pending') }
      // The step started last is the one to show, so it goes to the end.
      if (next.status === 'in_progress') {
        this.tasks.delete(id)
      }
      this.tasks.set(id, next)
    }
  }

  private steps(): { done: number; of: number; name?: string } {
    const all = [...this.tasks.values()]
    const current = all.filter(task => task.status === 'in_progress').at(-1)

    return { done: all.filter(task => task.status === 'completed').length, of: all.length, ...(current === undefined ? {} : { name: current.name }) }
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
    const { done, of, name } = this.steps()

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
    const left = !this.isPartial && done < of ? `${done} of ${of} steps done` : ''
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
