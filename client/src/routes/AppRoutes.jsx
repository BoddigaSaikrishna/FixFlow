
import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from '../context/useAuth.js'
import AdminUsersPage from '../pages/AdminUsersPage.jsx'
import LoginPage from '../pages/LoginPage.jsx'
import RegisterPage from '../pages/RegisterPage.jsx'
import IssueDetailsPage from '../pages/IssueDetailsPage.jsx'
import IssueEditorPage from '../pages/IssueEditorPage.jsx'
import IssuesPage from '../pages/IssuesPage.jsx'
import AnalyticsPage from '../pages/AnalyticsPage.jsx'
import MyTasksPage from '../pages/MyTasksPage.jsx'
import TeamPage from '../pages/TeamPage.jsx'
import SettingsPage from '../pages/SettingsPage.jsx'
import App from '../App.jsx'
import ProtectedRoute from './ProtectedRoute.jsx'

function AppRoutes() {
  const { user } = useAuth()

  return (
    <Routes>
      <Route
        path="/login"
        element={user ? <Navigate replace to="/" /> : <LoginPage />}
      />

      <Route
        path="/register"
        element={user ? <Navigate replace to="/" /> : <RegisterPage />}
      />

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <App />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/users"
        element={
          <ProtectedRoute allowedRoles={['Admin']}>
            <AdminUsersPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/issues"
        element={
          <ProtectedRoute>
            <IssuesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/my-tasks"
        element={
          <ProtectedRoute>
            <MyTasksPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/team"
        element={
          <ProtectedRoute>
            <TeamPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/settings"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/issues/new"
        element={
          <ProtectedRoute>
            <IssueEditorPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/issues/:issueId/edit"
        element={
          <ProtectedRoute>
            <IssueEditorPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/issues/:issueId"
        element={
          <ProtectedRoute>
            <IssueDetailsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/analytics"
        element={
          <ProtectedRoute>
            <AnalyticsPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="*"
        element={<Navigate replace to={user ? '/' : '/login'} />}
      />
    </Routes>
  )
}

export default AppRoutes
