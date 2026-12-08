export const API_ERROR_CODES = {
  INVALID_JSON: "API_INVALID_JSON",
  VALIDATION_ERROR: "API_VALIDATION_ERROR",
  HTTP_ERROR: "API_HTTP_ERROR",
  INTERNAL_SERVER_ERROR: "API_INTERNAL_SERVER_ERROR",
  NOT_FOUND: "API_NOT_FOUND",
  PROFILE_NOT_FOUND: "PROFILE_NOT_FOUND",
  PROFILE_SLUG_CONFLICT: "PROFILE_SLUG_CONFLICT",
  MEDIA_STORAGE_UNAVAILABLE: "MEDIA_STORAGE_UNAVAILABLE",
  MEDIA_FILE_INVALID: "MEDIA_FILE_INVALID",
  MEDIA_UPLOAD_FAILED: "MEDIA_UPLOAD_FAILED",
  UNAUTHENTICATED: "AUTH_UNAUTHENTICATED",
  FORBIDDEN: "AUTH_FORBIDDEN",
  DATABASE_UNAVAILABLE: "HEALTH_DATABASE_UNAVAILABLE",
  INVALID_USER_RECORD: "AUTH_INVALID_USER_RECORD",
  INSTITUTION_NOT_FOUND: "AUTH_INSTITUTION_NOT_FOUND",
  INSTITUTION_PROVIDER_UNAVAILABLE: "INSTITUTION_PROVIDER_UNAVAILABLE",
  ACCOUNT_CONFLICT: "AUTH_ACCOUNT_CONFLICT",
  INVALID_VERIFICATION_TOKEN: "AUTH_INVALID_OR_EXPIRED_VERIFICATION_TOKEN",
  INVALID_CREDENTIALS: "AUTH_INVALID_CREDENTIALS",
  EMAIL_VERIFICATION_REQUIRED: "AUTH_EMAIL_VERIFICATION_REQUIRED",
  ACCOUNT_UNAVAILABLE: "AUTH_ACCOUNT_UNAVAILABLE",
  EMAIL_DELIVERY_UNAVAILABLE: "AUTH_EMAIL_DELIVERY_UNAVAILABLE",
  EMAIL_DELIVERY_FAILED: "AUTH_EMAIL_DELIVERY_FAILED",
} as const;

export type ApiErrorCode =
  (typeof API_ERROR_CODES)[keyof typeof API_ERROR_CODES];

export const API_SUCCESS_CODES = {
  API_INFO: "API_INFO",
  HEALTH_OK: "HEALTH_OK",
  HEALTH_READY: "HEALTH_READY",
  AUTH_REGISTRATION_PENDING_VERIFICATION:
    "AUTH_REGISTRATION_PENDING_VERIFICATION",
  AUTH_EMAIL_VERIFIED: "AUTH_EMAIL_VERIFIED",
  AUTH_VERIFICATION_RESEND_ACCEPTED: "AUTH_VERIFICATION_RESEND_ACCEPTED",
  AUTH_LOGIN_SUCCEEDED: "AUTH_LOGIN_SUCCEEDED",
  AUTH_LOGOUT_SUCCEEDED: "AUTH_LOGOUT_SUCCEEDED",
  AUTH_CURRENT_USER: "AUTH_CURRENT_USER",
  INSTITUTION_SEARCH_RESULTS: "INSTITUTION_SEARCH_RESULTS",
  PROFILE_CURRENT: "PROFILE_CURRENT",
  PROFILE_OWNER_ALIAS: "PROFILE_OWNER_ALIAS",
  PROFILE_PUBLIC: "PROFILE_PUBLIC",
  PROFILE_UPDATED: "PROFILE_UPDATED",
  PROFILE_MEDIA_UPLOADED: "PROFILE_MEDIA_UPLOADED",
} as const;

export type ApiSuccessCode =
  (typeof API_SUCCESS_CODES)[keyof typeof API_SUCCESS_CODES];

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    message: string;
    requestId: string;
    details?: unknown;
  };
}

export type InstitutionLevel = "university" | "college" | "school";

export interface InstitutionSummary {
  id: number;
  name: string;
  slug: string;
  acronym: string | null;
  aliases: string[];
  city: string | null;
  state: string | null;
  country: string;
  countryCode: string | null;
  website: string | null;
  domains: string[];
  institutionType: string | null;
  level: string | null;
  foundedYear: number | null;
  status: "active" | "inactive";
}

export const PROFILE_THEME_PRESETS = [
  "sage",
  "ocean",
  "sunset",
  "lavender",
  "midnight",
] as const;

export type ProfileThemePreset = (typeof PROFILE_THEME_PRESETS)[number];

export interface ProfileThemeColors {
  canvas: string;
  surface: string;
  ink: string;
  secondary: string;
  accent: string;
  border: string;
}

export interface ProfileTheme {
  preset: ProfileThemePreset;
  customColors: ProfileThemeColors | null;
}

export interface PublicProfile {
  slug: string;
  name: string;
  bio: string;
  department: string;
  yearOfStudy: number | null;
  institutionName: string | null;
  avatarUrl: string | null;
  profilePhotoUrl: string | null;
  bannerImageUrl: string | null;
  theme: ProfileTheme;
}

export type VerificationStatus =
  | "unverified"
  | "pending"
  | "verified"
  | "rejected"
  | "expired"
  | "alumni";

export type CommunityVisibility = "public" | "restricted" | "private";

export type CommunityRole = "owner" | "moderator" | "member";

export interface HealthResponse {
  code: typeof API_SUCCESS_CODES.HEALTH_OK;
  status: "ok";
  service: "univeil-api";
}
