import { createPortal } from 'react-dom'
import BookPlayer from './BookPlayer'
import WritingPractice from './WritingPractice'
import SpeakingTask from '../speaking/SpeakingTask'

/*
 * PRACTICE BANK page player (29 Dec 2026). Opens one bank page full screen with the screen the site
 * already has for it:
 *   Writing Task 1 / Task 2 questions  -> WritingPractice (write, submit, AI check for a star)
 *   Speaking topics and tests          -> SpeakingTask in practice mode (record, then the Band 8 answers)
 *   everything else (Reading, Listening, Grammar, Vocabulary, lessons, Sentence Lab, Shadowing)
 *                                      -> BookPlayer (checked on the server, saved to book_practice)
 */
export default function BankPlayer({ item, studentId, onClose }) {
  let screen
  if (/^t[12]:/.test(item.kind || '')) {
    screen = <WritingPractice url={item.url} title={item.title} kicker={`Practice Bank · ${item.kind.startsWith('t1:') ? 'Task 1' : 'Task 2'}`} onClose={onClose} />
  } else if (/^speaking:/.test(item.url || '')) {
    // 30 Dec: the real-test flow, then the AI marks each part for one star (no longer the teacher preview).
    screen = <SpeakingTask task={{ id: `bank-${item.id}`, html_url: item.url, title: item.title }} studentId={studentId} onClose={onClose} bank={{ source: `practice/speaking/${item.id}` }} />
  } else {
    screen = <BookPlayer item={item} studentId={studentId} onClose={onClose} />
  }
  return createPortal(screen, document.body)
}
