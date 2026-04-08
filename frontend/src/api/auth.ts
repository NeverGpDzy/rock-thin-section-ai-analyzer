import { env } from "@/config/env";
import * as mock from "@/mocks/server";
import type {
  AdminUpdateUserPayload,
  AuthToken,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
  UserListItem,
  UserListResponse,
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

export const listUsers = async (page: number, pageSize: number) => {
  if (env.useMock) {
    return mock.mockListUsers(page, pageSize);
  }

  return request<UserListResponse>({
    method: "GET",
    url: "/users",
    params: {
      page,
      page_size: pageSize,
    },
  });
};

export const adminUpdateUser = async (
  userId: number,
  payload: AdminUpdateUserPayload,
) => {
  if (env.useMock) {
    return mock.mockAdminUpdateUser(userId, payload);
  }

  return request<UserListItem>({
    method: "PUT",
    url: `/users/${userId}`,
    data: payload,
  });
};
