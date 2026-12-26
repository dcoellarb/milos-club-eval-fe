import { Routes, Route } from 'react-router-dom'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { AppLayout } from '@/components/layout/AppLayout'
import { LoginPage } from '@/pages/LoginPage'
import { Dashboard } from '@/pages/Dashboard'
import { RunsList } from '@/pages/RunsList'
import { RunDetail } from '@/pages/RunDetail'
import { ExecutionDetail } from '@/pages/ExecutionDetail'
import { ScenarioLibrary } from '@/pages/ScenarioLibrary'
import { UatSession } from '@/pages/UatSession'
import { Baselines } from '@/pages/Baselines'
import { RegressionsList } from '@/pages/RegressionsList'
import { RegressionDetail } from '@/pages/RegressionDetail'
import { Admin } from '@/pages/Admin'

function App() {
  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<LoginPage />} />

      {/* Protected routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route index element={<Dashboard />} />
          <Route path="runs" element={<RunsList />} />
          <Route path="runs/:runId" element={<RunDetail />} />
          <Route
            path="runs/:runId/executions/:executionId"
            element={<ExecutionDetail />}
          />
          <Route path="scenarios" element={<ScenarioLibrary />} />
          <Route path="uat" element={<UatSession />} />
          <Route path="baselines" element={<Baselines />} />
          <Route path="regressions" element={<RegressionsList />} />
          <Route
            path="regressions/:candidateId"
            element={<RegressionDetail />}
          />
          <Route path="admin" element={<Admin />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
