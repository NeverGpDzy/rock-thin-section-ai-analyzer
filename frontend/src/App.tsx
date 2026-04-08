import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthGuard, PublicOnlyRoute } from "@/components/AuthGuards";
import { AppShell } from "@/layouts/AppShell";
import { AgentPage } from "@/pages/AgentPage";
import { ImageDetailPage } from "@/pages/ImageDetailPage";
import { ImagesPage } from "@/pages/ImagesPage";
import { LoginPage } from "@/pages/LoginPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { ProfilePage } from "@/pages/ProfilePage";
import { RegisterPage } from "@/pages/RegisterPage";
import { UsersPage } from "@/pages/UsersPage";

const App = () => (
  <BrowserRouter>
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register"
        element={
          <PublicOnlyRoute>
            <RegisterPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/"
        element={
          <AuthGuard>
            <AppShell />
          </AuthGuard>
        }
      >
        <Route index element={<Navigate to="/images" replace />} />
        <Route path="images" element={<ImagesPage />} />
        <Route path="images/:id" element={<ImageDetailPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="agent" element={<AgentPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  </BrowserRouter>
);

export default App;
