export type AuthRole = 'owner' | 'garage' | 'admin';

export interface AuthTokens {
  access_token: string;
  expires_in: number;
  expires_at?: number;
  refresh_expires_in?: number;
  refresh_token?: string;
  token_type: string;
  id_token?: string;
  scope?: string;
  session_state?: string;
}

export interface AuthUser {
  id: string;
  _id?: string;
  email: string;
  name: string;
  fullName?: string;
  phone?: string;
  role: AuthRole;
  roles: string[];
  status?: 'active' | 'pending' | 'suspended';
  workshopName?: string;
  businessRegNumber?: string;
  accreditationNumber?: string;
  rejectionReason?: string;
  verifiedAt?: string;
  displayName?: string;
  profileImage?: string;
  preferredLanguage?: string;
  timezone?: string;
  city?: string;
  country?: string;
  createdAt?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
  role?: AuthRole;
  selectedRole?: AuthRole;
  rememberDevice?: boolean;
}

export interface RegisterCredentials {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  role?: 'owner' | 'garage';
  workshopName?: string;
  businessRegNumber?: string;
  city?: string;
}

export interface ProfileUpdatePayload {
  fullName?: string;
  phone?: string;
  displayName?: string;
  profileImage?: string;
  preferredLanguage?: string;
  timezone?: string;
  city?: string;
  country?: string;
}

export interface AuthContextType {
  user: AuthUser | null;
  token: string | null;
  tokens: AuthTokens | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  isLoading: boolean;
  error: string | null;
  sessionNotice: string | null;
  pendingVerificationMessage: string | null;
  login: (credentials: LoginCredentials) => Promise<boolean>;
  register: (credentials: RegisterCredentials) => Promise<{
    success: boolean;
    message: string;
    pendingVerification?: boolean;
  }>;
  updateProfile: (updates: ProfileUpdatePayload) => Promise<AuthUser>;
  uploadProfileImage: (formData: FormData) => Promise<AuthUser>;
  logout: () => Promise<void>;
  clearError: () => void;
  clearSessionNotice: () => void;
  clearPendingVerification: () => void;
  verifyTokenWithBackend: () => Promise<{ success: boolean; data?: any; error?: string }>;
}
