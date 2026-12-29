import NativeListening from './NativeListening'
import NativeGrammar from './NativeGrammar'
import NativeReading from './NativeReading'
import NativeVocab from './NativeVocab'

// The site's own screen for a moved page (2026-12-19): picks the right screen for the content.
export default function NativePage(props) {
  if (props.content?.kind === 'reading') return <NativeReading {...props} />
  if (props.content?.kind === 'grammar') return <NativeGrammar {...props} />
  if (props.content?.kind === 'vocabulary') return <NativeVocab {...props} />
  return <NativeListening {...props} />
}
