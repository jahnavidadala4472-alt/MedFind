import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { Layout, ToastProvider } from './components/ui';
import { LanguageProvider } from './i18n/LanguageContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { HistoryPrivacyPage } from './pages/HistoryPrivacyPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { PharmacyDashboardPage } from './pages/PharmacyDashboardPage';
import { PrescriptionUploadPage } from './pages/PrescriptionUploadPage';
import { ResultsPage } from './pages/ResultsPage';

export function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Layout>
              <Routes>
                <Route path="/" element={<HomePage />} />
                <Route path="/results" element={<ResultsPage />} />
                <Route path="/prescription" element={<PrescriptionUploadPage />} />
                <Route path="/privacy" element={<HistoryPrivacyPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/pharmacy" element={<PharmacyDashboardPage />} />
                <Route path="/admin" element={<AdminDashboardPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Layout>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </LanguageProvider>
  );
}

export default App;
