import { AnimatePresence, MotionConfig } from 'framer-motion';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { DemoModeProvider } from './context/DemoModeContext';
import { ToastProvider } from './context/ToastContext';
import { WorkspaceProvider } from './context/WorkspaceContext';
import { BatchTestPage } from './pages/BatchTestPage';
import { BiasCheckPage } from './pages/BiasCheckPage';
import { ClassResultsPage } from './pages/ClassResultsPage';
import { DashboardPage } from './pages/DashboardPage';
import { EvaluatePage } from './pages/EvaluatePage';
import { ProjectReportPage } from './pages/ProjectReportPage';
import { RecordsPdfPage } from './pages/RecordsPdfPage';
import { ResponsibleAIPage } from './pages/ResponsibleAIPage';
import { RubricBuilderPage } from './pages/RubricBuilderPage';
import { SubjectDetailPage } from './pages/SubjectDetailPage';
import { SubjectsPage } from './pages/SubjectsPage';

function AnimatedRoutes() {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <Routes location={location} key={location.pathname}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/subjects" element={<SubjectsPage />} />
        <Route path="/subjects/:id" element={<SubjectDetailPage />} />
        <Route path="/rubrics" element={<RubricBuilderPage />} />
        <Route path="/evaluate" element={<EvaluatePage />} />
        <Route path="/batch" element={<BatchTestPage />} />
        <Route path="/class-results" element={<ClassResultsPage />} />
        <Route path="/records-pdf" element={<RecordsPdfPage />} />
        <Route path="/bias" element={<BiasCheckPage />} />
        <Route path="/responsible-ai" element={<ResponsibleAIPage />} />
        <Route path="/report" element={<ProjectReportPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <DemoModeProvider>
        <ToastProvider>
          <WorkspaceProvider>
            <BrowserRouter>
              <AppShell>
                <AnimatedRoutes />
              </AppShell>
            </BrowserRouter>
          </WorkspaceProvider>
        </ToastProvider>
      </DemoModeProvider>
    </MotionConfig>
  );
}
