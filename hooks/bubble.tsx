// TEST ONLY, not the feature: the pet's bubble, drawn on the drawing thread so it can move and hear the pointer.
// The spot beside the prompt takes no Button, so each row that can be pressed is a full line: a press is told by its row.
import type { ClientModule } from 'claude-code'

export type BubbleProps = {
  /** Which ask this is, sent back with a press. */
  id: string
  /** The session that asked. */
  from: string
  name: string
  color?: string
  /** How long it has waited, as on the board. */
  waited?: string
  /** The question, already cut into lines of the bubble's width. */
  lines: string[]
  options: string[]
  /** Whether a press on an option answers the question. Otherwise the options are plain text. */
  canAnswer: boolean
  width: number
}

type Local = { frame: number; over: number }

// The dot beside the name grows and shrinks, so the eye catches a new bubble.
const FRAMES = ['·', '•', '●', '•']

const Bubble: ClientModule<BubbleProps, Local> = (props, surface) => {
  const { Box, Text } = surface.elements
  const local = surface.state ?? { frame: 2, over: -1 }
  // Rows, top to bottom: the name, the question's lines, one per option, then Later.
  const first = 1 + props.lines.length
  const later = first + props.options.length
  const pressable = (row: number): boolean => row === later || (props.canAnswer && row >= first && row < later)

  if (surface.state === undefined) {
    surface.setState(local)
    surface.every(450, () => {
      const now = surface.state ?? local

      // Still for someone who asked for less motion, and while nobody is looking.
      if (!surface.isMotionReduced && surface.isWindowFocused) {
        surface.setState({ ...now, frame: (now.frame + 1) % FRAMES.length })
      }
    })
  }
  // Set again on every draw, so a press always reads the options on show.
  surface.onPointer(event => {
    const now = surface.state ?? local
    const row = Math.floor(event.y)

    if (event.type === 'leave') {
      surface.setState({ ...now, over: -1 })
    } else if (event.type === 'move' || event.type === 'enter') {
      const over = pressable(row) ? row : -1

      if (over !== now.over) {
        surface.setState({ ...now, over })
      }
    } else if (event.type === 'up' && event.button === 'left' && pressable(row)) {
      surface.post(row === later ? { bubble: 'later', id: props.id } : { bubble: 'pick', id: props.id, from: props.from, label: props.options[row - first] ?? '' })
    }
  })
  const dot = surface.isMotionReduced ? '●' : FRAMES[local.frame]
  const line = (text: string): string => text.padEnd(props.width).slice(0, props.width)

  return (
    <Box flexDirection="column" width={props.width}>
      <Box>
        <Text color={props.color}>{dot} </Text>
        <Text bold>{line(`${props.name} needs your input${props.waited === undefined ? '' : ` · ${props.waited}`}`).slice(0, props.width - 2)}</Text>
      </Box>
      {props.lines.map(text => (
        <Text>{line(text)}</Text>
      ))}
      {props.options.map((label, index) =>
        props.canAnswer ? (
          <Text inverse={local.over === first + index} bold>
            {line(` ▸ ${label}`)}
          </Text>
        ) : (
          // Not pressable, so it must not look it: a plain, dim list of the possible answers.
          <Text dimColor>{line(`   ${label}`)}</Text>
        ),
      )}
      <Text inverse={local.over === later} dimColor>
        {line(' Later')}
      </Text>
    </Box>
  )
}

export default Bubble
