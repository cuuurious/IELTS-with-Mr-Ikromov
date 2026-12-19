import NativeListening from './NativeListening'
import NativeReading from './NativeReading'

// The site's own screen for a moved page (2026-12-19): picks the right screen for the content.
export default function NativePage(props) {
  if (props.content?.kind === 'reading') return <NativeReading {...props} />
  return <NativeListening {...props} />
}
