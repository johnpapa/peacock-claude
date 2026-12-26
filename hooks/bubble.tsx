// TEST ONLY, not the feature: the parts of the pet's bubble that move or hear the pointer, drawn on the drawing thread.
// The spot beside the prompt takes no Button. So each line that can be pressed is a region of its own, one row high:
// whatever the pointer does inside it is about that line, with no counting of rows, which the app wraps as it likes.
import type { ClientModule } from 'claude-code'

export type BubbleProps =
  /** The dot before the name: it fades in and out a few times when the bubble arrives, then rests. */
  | { part: 'dot'; id: string; color?: string }
  /** One answer, or Later. A press posts it to the hooks. */
  | { part: 'pick' | 'later'; id: string; label: string }

type Local = { step: number; isOver: boolean }

// How many times the dot fades before it rests, and how long each half of a fade lasts.
const FADES = 3
const FADE_MS = 900

const Bubble: ClientModule<BubbleProps, Local> = (props, surface) => {
  const { Text } = surface.elements
  const local = surface.state ?? { step: 0, isOver: false }

  if (props.part === 'dot') {
    if (surface.state === undefined) {
      surface.setState(local)
      const stop = surface.every(FADE_MS, () => {
        const now = surface.state ?? local

        if (now.step >= FADES * 2) {
          stop()
        } else if (!surface.isMotionReduced) {
          surface.setState({ ...now, step: now.step + 1 })
        }
      })
    }

    // Still for someone who asked for less motion.
    return (
      <Text color={props.color} dimColor={!surface.isMotionReduced && local.step % 2 === 1}>
        ●
      </Text>
    )
  }
  // Set again on every draw, so a press always sends the answer on show.
  surface.onPointer(event => {
    const now = surface.state ?? local

    if (event.type === 'enter' || event.type === 'move') {
      if (!now.isOver) {
        surface.setState({ ...now, isOver: true })
      }
    } else if (event.type === 'leave') {
      surface.setState({ ...now, isOver: false })
    } else if (event.type === 'up' && event.button === 'left') {
      surface.post(props.part === 'later' ? { bubble: 'later', id: props.id } : { bubble: 'pick', id: props.id, label: props.label })
    }
  })

  return props.part === 'later' ? (
    <Text inverse={local.isOver} dimColor>
      {props.label}
    </Text>
  ) : (
    <Text inverse={local.isOver} bold>
      {`> ${props.label}`}
    </Text>
  )
}

export default Bubble
