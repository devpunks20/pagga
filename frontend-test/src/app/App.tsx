import { Routes, Route, Navigate } from 'react-router-dom'
import { ProtectedRoute } from '@/app/router/ProtectedRoute'
import Layout from '@/components/Layout'
import StartPage from '@/pages/StartPage'
import AuthPage from '@/pages/AuthPage'
import HomePage from '@/pages/HomePage'
import ContractsPage from '@/pages/ContractsPage'
import ContractCreatePage from '@/pages/ContractCreatePage'
import ContractSummaryPage from '@/pages/ContractSummaryPage'
import ContractViewPage from '@/pages/ContractViewPage'
import TemplatesPage from '@/pages/TemplatesPage'
import ProfilePage from '@/pages/ProfilePage'

function App() {
  return (
    <Routes>
      <Route path="/" element={<StartPage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route
        path="/home"
        element={
          <ProtectedRoute>
            <Layout>
              <HomePage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/contracts"
        element={
          <ProtectedRoute>
            <Layout>
              <ContractsPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/contracts/create/:templateId/summary"
        element={
          <ProtectedRoute>
            <Layout>
              <ContractSummaryPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/contracts/create/:templateId"
        element={
          <ProtectedRoute>
            <Layout>
              <ContractCreatePage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/contracts/:id"
        element={
          <ProtectedRoute>
            <Layout>
              <ContractViewPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/templates"
        element={
          <ProtectedRoute>
            <Layout>
              <TemplatesPage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <Layout>
              <ProfilePage />
            </Layout>
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
