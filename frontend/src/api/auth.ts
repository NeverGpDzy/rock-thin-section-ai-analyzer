import { env } from "@/config/env";
import * as mock from "@/mocks/server";
import type {
  AuthToken,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
  UserProfile,
} from "@/types/user";
import { request } from "@/api/client";

export const registerUser = async (payload: RegisterPayload) => {
  if (env.useMock) {
    return mock.mockRegister(payload);
  }

  return request<UserProfile>({
    method: "POST",
    url: "/auth/register",
    data: payload,
  });
};

export const loginUser = async (payload: LoginPayload) => {
  if (env.useMock) {
    return mock.mockLogin(payload);
  }

  return request<AuthToken>({
    method: "POST",
    url: "/auth/login",
    data: payload,
  });
};

export const getCurrentUser = async () => {
  if (env.useMock) {
    return mock.mockGetCurrentUser();
  }

  return request<UserProfile>({
    method: "GET",
    url: "/users/me",
  });
};

export const updateCurrentUser = async (payload: UpdateProfilePayload) => {
  if (env.useMock) {
    return mock.mockUpdateCurrentUser(payload);
  }

  return request<UserProfile>({
    method: "PUT",
    url: "/users/me",
    data: payload,
  });
};
