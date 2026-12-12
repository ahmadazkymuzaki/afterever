import type { SettingCategory } from "@/lib/settings/registry";

export interface ClientSettingItem {
  key: string;
  category: SettingCategory;
  label: string;
  description: string;
  valueType: string;
  isSecret: boolean;
  isPublic: boolean;
  readOnly: boolean;
  options?: string[];
  min?: number;
  max?: number;
  placeholder?: string;
  value: string;
  maskedPreview: string | null;
  hasValue: boolean;
  source: "DATABASE" | "ENV_FALLBACK" | "DEFAULT";
  updatedAt: string | null;
}

export interface ClientBootstrapEnvItem {
  key: string;
  label: string;
  description: string;
  required: boolean;
  configured: boolean;
}

export interface ClientEncryptionStatus {
  configured: boolean;
  dedicatedKey: boolean;
  valid: boolean;
  source:
    | "TRIPAY_CONFIG_ENCRYPTION_KEY"
    | "PLATFORM_ENCRYPTION_KEY"
    | "MISSING"
    | "INVALID";
  error?: string;
}

export interface ClientProviderStatus {
  tripay: { enabled: boolean; configured: boolean; mode: string };
  whatsapp: { enabled: boolean; configured: boolean; provider: string };
  email: { enabled: boolean; configured: boolean; provider: string };
}

export interface ClientDeliveryLog {
  id: string;
  channel: string;
  eventType: string;
  provider: string;
  recipient: string;
  subject: string | null;
  status: string;
  providerMessageId: string | null;
  errorMessage: string | null;
  createdAt: string;
}

export interface ClientMfaStatus {
  mfaEnabled: boolean;
  mfaVerified: boolean;
  canManageSecrets: boolean;
}

export interface ClientStorageStats {
  totalFiles: number;
  totalBytes: number;
}
