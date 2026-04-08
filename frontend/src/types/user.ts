export interface UserProfile {
  id: number;
  username: string;
  nickname: string;
  role: string;
  email: string;
  is_active?: boolean;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface RegisterPayload {
  username: string;
  password: string;
  nickname: string;
  email: string;
}

export interface UpdateProfilePayload {
  nickname?: string;
  email?: string;
  password?: string;
}

export interface AuthToken {
  access_token: string;
  token_type: string;
}
