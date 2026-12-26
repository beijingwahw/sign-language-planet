import { lazy, Suspense } from 'react'
import { LoaderCircle } from 'lucide-react'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import AppLayout from './components/AppLayout'
import { AccessibilityProvider } from './context/AccessibilityContext'
import { LearningProvider } from './context/LearningContext'
import Dashboard from './pages/Dashboard'
import LessonDetail from './pages/LessonDetail'
import LessonsPage from './pages/LessonsPage'
import ProgressPage from './pages/ProgressPage'
import ReviewPage from './pages/ReviewPage'

const PracticePage = lazy(() => import('./pages/PracticePage'))

function LessonDetailRoute() {
  const { lessonId } = useParams()
  return <LessonDetail key={lessonId} />
}

export default function App() {
  return (
    <AccessibilityProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <LearningProvider>
          <Routes>
            <Route element={<AppLayout />}>
              <Route index element={<Dashboard />} />
              <Route path="lessons" element={<LessonsPage />} />
              <Route path="lesson/:lessonId" element={<LessonDetailRoute />} />
              <Route path="practice" element={<Suspense fallback={<div className="empty-state" role="status"><LoaderCircle className="spin" size={28} /><p>正在进入 AI 练习室…</p></div>}><PracticePage /></Suspense>} />
              <Route path="progress" element={<ProgressPage />} />
              <Route path="review" element={<ReviewPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </LearningProvider>
      </BrowserRouter>
    </AccessibilityProvider>
  )
}
