import { Suspense, useEffect, useState } from 'react'
import { lazyWithReload } from '../../lib/lazyWithReload'
import LoadingScreen from '../../components/LoadingScreen'
import TeacherRequestsBar from '../../components/teacher/TeacherRequestsBar'
import { useAuth } from '../../context/AuthContext'
import { supabase } from '../../lib/supabaseClient'
import Layout, {
  IconHome,
  IconGroups,
  IconStudents,
  IconWordlist,
  IconGroupChat,
  IconChat,
  IconLeaderboard,
  IconAI,
  IconApprovals,
  IconStaff,
  IconMockExam,
  IconHelp,
  IconHomework,
} from '../../components/Layout'
import TeacherHome from './TeacherHome'
import { useSessionState, writeSession } from '../../lib/sessionState'

const TeacherStudents = lazyWithReload(() => import('./TeacherStudents'))
const PendingApprovals = lazyWithReload(() => import('./PendingApprovals'))
const PrivateChats = lazyWithReload(() => import('../../components/PrivateChats'))
const GroupChats = lazyWithReload(() => import('../../components/GroupChats'))
const TeacherLeaderboards = lazyWithReload(() => import('./TeacherLeaderboards'))
const EntryTests = lazyWithReload(() => import('../../components/teacher/EntryTests'))
const TeacherWordlists = lazyWithReload(() => import('./TeacherWordlists'))
const AiGradingSettings = lazyWithReload(() => import('./AiGradingSettings'))
const TeacherAccounts = lazyWithReload(() => import('./TeacherAccounts'))
const TeacherMockCenter = lazyWithReload(() => import('./TeacherMockCenter'))
const MaterialsLibrary = lazyWithReload(() => import('./MaterialsLibrary'))
const ClientErrors = lazyWithReload(() => import('./ClientErrors'))
const ParentSms = lazyWithReload(() => import('./ParentSms'))
const Payments = lazyWithReload(() => import('./Payments'))
const HowToUseGuide = lazyWithReload(() => import('../../components/HowToUseGuide'))
const CoinsAdmin = lazyWithReload(() => import('./CoinsAdmin'))
const CoursePlans = lazyWithReload(() => import('./CoursePlans'))
const PracticeCourseAdmin = lazyWithReload(() => import('./PracticeCourseAdmin'))
const FoundationResults = lazyWithReload(() => import('./FoundationResults'))
const PracticeBank = lazyWithReload(() => import('./PracticeBank'))
const PracticeRankingBoard = lazyWithReload(() => import('./PracticeRankingBoard'))
const ReviewQueue = lazyWithReload(() => import('./ReviewQueue'))
const ClassScreen = lazyWithReload(() => import('./ClassScreen'))

// Coins & courses nav icon (2026-11-02).
function IconCoins({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M7.6 9.3l2.3 2.1L12 7.6l2.1 3.8 2.3-2.1-.9 5.9h-7z" />
    </svg>
  )
}

export default function TeacherDashboard() {
  const { profile } = useAuth()

  // Remembered across a refresh (see lib/sessionState.js).
  const [tab, setTab] = useSessionState(`ielts:${profile?.id}:teacher:tab`, 'home')
  // Screens taken off the menu on 30 Dec: a tab remembered from before opens Home instead.
  // (Review stays reachable from the requests bar, for speaking mock requests.)
  useEffect(() => {
    if (['plans', 'wordlists', 'materials'].includes(tab)) setTab('home')
  }, [tab, setTab])
  const [pendingCount, setPendingCount] = useState(0)
  const [mockCenterOpen, setMockCenterOpen] = useSessionState(`ielts:${profile?.id}:teacher:mockCenterOpen`, false)

  const [notificationChat, setNotificationChat] = useState(null)
  const [notificationGroup, setNotificationGroup] = useState(null)

  useEffect(() => {
    const refresh = () =>
      supabase
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'pending')
        .then(({ count }) => {
          setPendingCount(count || 0)
        })

    refresh()

    const channel = supabase
      .channel('profiles-pending')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'profiles',
        },
        refresh
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  useEffect(() => {
    const handleNotificationNavigation = async (event) => {
      const notification = event.detail?.notification

      const link =
        event.detail?.link ||
        notification?.link ||
        ''

      if (!link) return

      /*
       * PRIVATE CHAT
       *
       * private-chat:STUDENT_ID:MESSAGE_ID
       */
      if (link.startsWith('private-chat:')) {
        const parts = link.split(':')

        const studentId = parts[1]
        const messageId = parts[2]

        if (!studentId) return

        const { data: student, error } =
          await supabase
            .from('profiles')
            .select(
              'id, full_name, username'
            )
            .eq('id', studentId)
            .single()

        if (error || !student) {
          console.error(
            'Could not find private-chat student:',
            studentId,
            error
          )
          return
        }

        setNotificationChat({
          studentId: student.id,
          studentName: student.full_name,
          messageId: messageId || null,
        })

        setNotificationGroup(null)
        setTab('chat')

        return
      }

      /*
       * GROUP CHAT
       *
       * group-chat:GROUP_ID:MESSAGE_ID
       */
      if (link.startsWith('group-chat:')) {
        const parts = link.split(':')

        const groupId = parts[1]
        const messageId = parts[2]

        if (!groupId) return

        const { data: group, error } =
          await supabase
            .from('groups')
            .select('id, name')
            .eq('id', groupId)
            .single()

        if (error || !group) {
          console.error(
            'Could not find notification group:',
            groupId,
            error
          )
          return
        }

        setNotificationGroup({
          groupId: group.id,
          groupName: group.name,
          messageId: messageId || null,
        })

        setNotificationChat(null)
        setTab('group-chat')

        return
      }

      /*
       * Existing generic app links.
       */
      if (link === '/app') {
        setTab('groups')
      }

      // Telegram / bell: "Entry test: <name> — band 5.5" (migration_124).
      if (link === 'entry-tests') {
        setTab('entry-tests')
      }
    }

    window.addEventListener(
      'notification-navigate',
      handleNotificationNavigation
    )

    // A push notification may have arrived (and dispatched this event)
    // before this listener existed — main.jsx stashes it here for
    // exactly that case, so pick it up now instead of losing it.
    if (window.__pendingNav) {
      const pendingLink = window.__pendingNav
      window.__pendingNav = null
      handleNotificationNavigation({ detail: { link: pendingLink } })
    }

    return () => {
      window.removeEventListener(
        'notification-navigate',
        handleNotificationNavigation
      )
    }
  }, [])

  /*
   * "Chat with student" button on a student's profile (Students tab)
   * jumps to the Chat tab with that student already selected — same
   * mechanism a push-notification deep link uses above, just
   * triggered by a click instead of an incoming notification.
   */
  const handleStartChat = (student) => {
    if (!student?.id) return

    setNotificationChat({
      studentId: student.id,
      studentName: student.full_name,
      messageId: null,
    })

    setNotificationGroup(null)
    setTab('chat')
  }

  // Grouped for the sidebar (see Layout.jsx) instead of one flat row of
  // pill tabs — the old shape stopped scaling once there were 8-9 of
  // these, and it's only going to grow (Mock Exams, Speaking/Writing
  // examiner views, etc.).
  // Menu (2026-11-05): Home · Groups · Practice Bank · Mock Center ·
  // Messages · More. The rest of Classroom and Admin share "More".
  const sections = [
    {
      title: 'Teaching',
      items: [
        // Overview of every group (2026-10-06) — the teacher's Home.
        { key: 'home', label: 'Home', icon: IconHome, hideTitle: true },
        // 30 Dec 2026: Groups & Homework and Foundation are one page now.
        { key: 'groups', label: 'Groups', icon: IconGroups, subtitle: 'Your groups on the 36-lesson road. Open one for this lesson, homework, points, decks and students.' },
        { key: 'pcourse', label: 'Intensive IELTS', icon: IconHomework, subtitle: 'The 1-month course: enrol students, see their progress, upload the 20 lessons and set days off.' },
        { key: 'bank', label: 'Practice Bank', icon: IconHomework, subtitle: 'Your interactive Reading, Listening and Writing pages by book: preview them and give them as homework.' },
        // 30 Dec (Jasur): Review, Course Plans, Word Lists and Materials Library are off the menu.
        // Their screens stay in the code, so nothing that links to them breaks.
        { key: 'class', label: 'Class screen', icon: IconGroups, subtitle: 'For the board in class: the Speaking spinner and each lesson’s class deck.' },
      ],
    },
    {
      title: 'Communication',
      items: [
        { key: 'group-chat', label: 'Group chats', icon: IconGroupChat, subtitle: 'Talk to each class.' },
        { key: 'chat', label: 'Private chats', icon: IconChat, subtitle: 'One-to-one messages with students.' },
        // Texts parents when homework is missed (2026-10-19).
        { key: 'parent-sms', label: 'Parent SMS', icon: IconChat, subtitle: 'Text parents when homework is missed, or any time you choose.' },
      ],
    },
    {
      title: 'More',
      items: [
        { key: 'students', label: 'Students', icon: IconStudents, subtitle: 'Student accounts, groups and targets.' },
        // Monthly payments (2 Jan 2027, migration_260).
        { key: 'payments', label: 'Payments', icon: IconCoins, subtitle: 'Tick who has paid for the month. Reminders and the pause follow your ticks.' },
        // New people's level test on /entry, no account (2026-11-11).
        { key: 'entry-tests', label: 'Entry tests', icon: IconStudents, subtitle: 'The level test new people take on /entry without an account: today’s code, results and who to call.' },
        { key: 'leaderboards', label: 'Leaderboards', icon: IconLeaderboard, subtitle: 'Ranked by homework handed in, then by completion rate.' },
        { key: 'coins', label: 'IkroCoins and rewards', icon: IconCoins, subtitle: 'The rewards shop, video courses students unlock with IkroCoins, and what IkroCoins are worth.' },
        { key: 'ai-grading', label: 'AI grading', icon: IconAI },
        {
          key: 'approvals',
          label: 'Approvals',
          badge: pendingCount,
          icon: IconApprovals,
        },
        // Only Jasur Ikromov's account (profile.is_admin) can see this —
        // see TeacherAccounts.jsx and the create-staff-account /
        // delete-staff-account edge functions, which both re-check this
        // independently of the UI hiding it here. Widened 2026-09-24
        // from "teacher accounts" to "staff accounts" (teacher +
        // speaking_examiner + writing_examiner all live here now).
        ...(profile.is_admin
          ? [
              { key: 'staff-accounts', label: 'Staff accounts', icon: IconStaff },
              // Errors students hit on their devices (lib/errorReporter.js).
              { key: 'errors', label: 'Errors', icon: IconAlert },
            ]
          : []),
      ],
    },
    {
      title: 'Reference',
      items: [
        // Same walkthrough students see in their own dashboard (see
        // src/components/HowToUseGuide.jsx) — kept here too so a teacher
        // can preview exactly what a new student sees, and grab the PDF
        // to distribute, without needing a student login.
        { key: 'howto', label: 'How to use (student guide)', icon: IconHelp },
      ],
    },
  ]

  // From Home straight into one group's homework screen: Groups &
  // Homework restores the open group from sessionStorage when it mounts
  // (see GroupWorkspace's useSessionState keys), so set those first.
  const openGroup = (groupId) => {
    writeSession(`ielts:${profile.id}:groups:activeGroup`, groupId)
    writeSession(`ielts:${profile.id}:groups:screen`, 'detail')
    // The merged Groups page opens this group on its Homework tab.
    { const q = new URLSearchParams(window.location.search); q.set('fgroup', groupId); q.set('ftab', 'homework'); window.history.replaceState(window.history.state, '', `${window.location.pathname}?${q}`) }
    handleTabChange('groups')
  }

  const handleTabChange = (nextTab) => {
    // Mock Center is its own full-screen portal (see TeacherMockCenter.jsx)
    // — nothing about groups, leaderboards or homework belongs in it, per
    // Jasur's own words, so it never becomes a regular sidebar tab.
    if (nextTab === 'mock-center') {
      setMockCenterOpen(true)
      return
    }

    setTab(nextTab)

    if (nextTab !== 'chat') {
      setNotificationChat(null)
    }

    if (nextTab !== 'group-chat') {
      setNotificationGroup(null)
    }
  }

  if (mockCenterOpen) {
    return (
      <Suspense fallback={<LoadingScreen label="Opening Mock Center…" />}>
        <TeacherMockCenter
          onExit={() => setMockCenterOpen(false)}
          initialSection={typeof mockCenterOpen === 'string' ? mockCenterOpen : undefined}
        />
      </Suspense>
    )
  }

  return (
    <Layout
      sections={sections}
      activeTab={tab}
      onTabChange={handleTabChange}
      spotlight={{
        key: 'mock-center',
        label: 'Mock Center',
        description: 'Student mock results, all in one place',
        icon: IconMockExam,
      }}
    >
      {/* 30 Dec: requests stay on top of every page until handled. */}
      {tab !== 'chat' && tab !== 'group-chat' && (
        <TeacherRequestsBar pendingCount={pendingCount} onNavigate={handleTabChange} onOpenMockCenter={(section) => setMockCenterOpen(typeof section === 'string' ? section : true)} />
      )}
      {/* Every tab except Groups & Homework is its own small download,
          fetched the first time it's opened (2026-09-30 speed-up). */}
      <Suspense fallback={<TabLoading />}>
      {tab === 'home' && (
        <TeacherHome
          profile={profile}
          pendingCount={pendingCount}
          onNavigate={handleTabChange}
          onOpenGroup={openGroup}
          onOpenMockCenter={(section) => setMockCenterOpen(typeof section === 'string' ? section : true)}
        />
      )}

      {(tab === 'groups' || tab === 'fcourse') && <FoundationResults teacherId={profile.id} />}

      {tab === 'students' && (
        <TeacherStudents onStartChat={handleStartChat} />
      )}

      {tab === 'wordlists' && (
        <TeacherWordlists
          teacherId={profile.id}
        />
      )}

      {tab === 'materials' && <MaterialsLibrary />}

      {tab === 'leaderboards' && (
        <TeacherLeaderboards />
      )}

      {tab === 'ai-grading' && (
        <AiGradingSettings
          teacherId={profile.id}
        />
      )}

      {tab === 'approvals' && (
        <PendingApprovals />
      )}

      {tab === 'group-chat' && (
        <GroupChats
          selfId={profile.id}
          selfRole="teacher"
          initialGroupId={
            notificationGroup?.groupId
          }
          initialGroupName={
            notificationGroup?.groupName
          }
          initialMessageId={
            notificationGroup?.messageId
          }
        />
      )}

      {tab === 'chat' && (
        <PrivateChats
          selfId={profile.id}
          selfRole="teacher"
          initialPeerId={
            notificationChat?.studentId
          }
          initialPeerName={
            notificationChat?.studentName
          }
          initialMessageId={
            notificationChat?.messageId
          }
        />
      )}

      {tab === 'staff-accounts' && profile.is_admin && (
        <TeacherAccounts
          currentTeacherId={profile.id}
        />
      )}

      {tab === 'errors' && profile.is_admin && <ClientErrors />}

      {tab === 'parent-sms' && <ParentSms />}
      {tab === 'payments' && <Payments />}

      {tab === 'coins' && <CoinsAdmin />}

      {tab === 'plans' && <CoursePlans />}
      {tab === 'pcourse' && <PracticeCourseAdmin />}

      {tab === 'bank' && (
        <>
          <details className="mb-5 rounded-[20px] border border-line bg-panel p-4">
            <summary className="cursor-pointer text-sm font-extrabold text-paper">Practice ranking: who practises the most</summary>
            <div className="mt-4"><PracticeRankingBoard /></div>
          </details>
          <PracticeBank />
        </>
      )}
      {tab === 'review' && <ReviewQueue />}
      {tab === 'class' && <ClassScreen />}
      {tab === 'entry-tests' && <EntryTests />}

      {tab === 'howto' && <HowToUseGuide />}
      </Suspense>
    </Layout>
  )
}

function TabLoading() {
  return <div className="py-16 text-center text-sm text-mist">Loading…</div>
}

function IconAlert({ className }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  )
}

function IconFolder({ className }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 7.5A2 2 0 0 1 5 5.5h4l2 2.5h8a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-10Z" />
      <path d="M3 10.5h18" />
    </svg>
  )
}
