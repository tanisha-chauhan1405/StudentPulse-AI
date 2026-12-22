import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import Layout from './components/Layout.jsx';
import LoadingSpinner from './components/LoadingSpinner.jsx';
import AuthPage from './pages/AuthPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import SkillGapPage from './pages/SkillGapPage.jsx';
import InterviewsPage from './pages/InterviewsPage.jsx';
import StudyHubPage from './pages/StudyHubPage.jsx';
import ActionPlanPage from './pages/ActionPlanPage.jsx';
import ExamsPage from './pages/ExamsPage.jsx';
import ResumeAnalyzerPage from './pages/ResumeAnalyzerPage.jsx';
import CodeReviewPage from './pages/CodeReviewPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner label="Starting Pathfinder..." />
      </div>
    );
  }
  return user ? children : <Navigate to="/auth" replace />;
}

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/auth" element={user ? <Navigate to="/" replace /> : <AuthPage />} />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="skill-gaps" element={<SkillGapPage />} />
        <Route path="interviews" element={<InterviewsPage />} />
        <Route path="study" element={<StudyHubPage />} />
        <Route path="exams" element={<ExamsPage />} />
        <Route path="resume" element={<ResumeAnalyzerPage />} />
        <Route path="code-review" element={<CodeReviewPage />} />
        <Route path="action-plan" element={<ActionPlanPage />} />
        <Route path="profile" element={<ProfilePage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
