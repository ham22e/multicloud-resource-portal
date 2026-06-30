export type LoginRequest = {
  username: string;
  password: string;
};

export type RegisterRequest = {
  username: string;
  password: string;
  password_confirm: string;
  display_name: string;
  email: string;
  affiliation?: string;
};

export type LoginResponse = {
  token: string;
  expires_at: string; // ISO
  accounts?: string[];
  display_name?: string;
  role?: "user" | "admin" | "superadmin";
  user?: {
    username: string;
    displayName?: string;
  };
  auth_mode?: "mock" | "mysql" | "local";
};

export type RegisterResponse = {
  success: boolean;
  message?: string;
  username?: string;
  display_name?: string;
  token?: string;
  expires_at?: string;
  accounts?: string[];
  auth_mode?: "mock" | "mysql" | "local";
  user?: {
    username: string;
    displayName?: string;
  };
};
