import type { PropsWithChildren } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuthStore } from "@/store/authStore";

export const AuthGuard = ({ children }: PropsWithChildren) => {
  const token = useAuthStore((state) => state.token);
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children;
};

export const PublicOnlyRoute = ({ children }: PropsWithChildren) => {
  const token = useAuthStore((state) => state.token);

  if (token) {
    return <Navigate to="/images" replace />;
  }

  return children;
};
