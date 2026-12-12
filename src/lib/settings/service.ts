import type { PlatformSetting, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { validateOutboundUrl } from "@/lib/url-safety";
import {
  BOOTSTRAP_ENV_KEYS,
  SETTING_BY_KEY,
  SETTING_CATEGORIES,
  SETTING_DEFINITIONS,
  type CategoryMeta,
  type SettingCategory,
  type SettingDefinition,
} from "./registry";
import {
  decryptSecret,
  encryptSecret,
  getEncryptionKeyStatus,
  maskSecret,
  sanitizeErrorText,
  type EncryptionKeyStatus,
} from "./crypto";

type DbClient = Prisma.TransactionClient | typeof prisma;

export type SettingSource = "DATABASE" | "ENV_FALLBACK" | "DEFAULT";

export interface AdminSettingItem {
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
  value: string; // Always "" for secrets
  maskedPreview: string | null;
  hasValue: boolean;
  source: SettingSource;
  updatedAt: string | null;
}

export interface BootstrapEnvStatusItem {
  key: string;
  label: string;
  description: string;
  required: boolean;
  configured: boolean;
}

export interface PublicPlatformSettings {
  platformName: string;
  platformLogoUrl: string;
  appUrl: string;
  supportEmail: string;
  supportWhatsapp: string;
  defaultTimezone: string;
  defaultCurrency: string;
  defaultLocale: string;
  analyticsGaMeasurementId: string;
}

export class SettingsValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "SettingsValidationError";
    this.status = status;
  }
}

const CACHE_TTL_MS = 5_000;
let dbRowsCache: {
  expiresAt: number;
  byKey: Map<string, PlatformSetting>;
} | null = null;

export function clearPlatformSettingsCache() {
  dbRowsCache = null;
}

async function loadDbSettingsMap(forceRefresh = false): Promise<Map<string, PlatformSetting>> {
  const now = Date.now();
  if (!forceRefresh && dbRowsCache && dbRowsCache.expiresAt > now) {
    return dbRowsCache.byKey;
  }

  const rows = await prisma.platformSetting.findMany();
  const byKey = new Map<string, PlatformSetting>(rows.map((r) => [r.key, r]));
  dbRowsCache = {
    expiresAt: now + CACHE_TTL_MS,
    byKey,
  };
  return byKey;
}

/**
 * Ensures every registered centralized setting exists in `platform_settings`
 * with accurate metadata, while preserving all existing customer/admin values.
 */
export async function ensureCentralizedSettingsSeeded(client: DbClient = prisma) {
  const existingRows = await client.platformSetting.findMany();
  const existingByKey = new Map(existingRows.map((r) => [r.key, r]));
  let mutated = false;

  for (const def of SETTING_DEFINITIONS) {
    const existing = existingByKey.get(def.key);
    if (!existing) {
      // For settings that have an envFallback, keep DB empty initially so `.env` works
      // as fallback until an administrator explicitly overrides them in the UI.
      const initialValue = def.envFallback ? "" : def.defaultValue;
      await client.platformSetting.create({
        data: {
          key: def.key,
          value: initialValue,
          category: def.category,
          description: def.description,
          isSecret: def.isSecret,
          isPublic: def.isPublic,
          valueType: def.valueType,
        },
      });
      mutated = true;
      continue;
    }

    const needsMetaSync =
      existing.category !== def.category ||
      existing.isSecret !== def.isSecret ||
      existing.isPublic !== def.isPublic ||
      existing.valueType !== def.valueType ||
      existing.description !== def.description;

    if (needsMetaSync) {
      await client.platformSetting.update({
        where: { id: existing.id },
        data: {
          category: def.category,
          isSecret: def.isSecret,
          isPublic: def.isPublic,
          valueType: def.valueType,
          description: def.description,
        },
      });
      mutated = true;
    }
  }

  if (mutated && client === prisma) {
    clearPlatformSettingsCache();
  }
}

function resolveEnvFallback(def: SettingDefinition): string {
  if (!def.envFallback) return "";
  const raw = process.env[def.envFallback]?.trim() ?? "";
  if (!raw) return "";
  return def.envTransform ? def.envTransform(raw) : raw;
}

function resolveSingleFromRow(
  def: SettingDefinition,
  row: PlatformSetting | undefined
): { value: string; source: SettingSource; maskedPreview: string | null } {
  if (def.isSecret) {
    if (row?.encryptedValue) {
      try {
        const plain = decryptSecret(row.encryptedValue);
        return {
          value: plain,
          source: "DATABASE",
          maskedPreview: row.maskedPreview || maskSecret(plain),
        };
      } catch {
        // Fallback safely without exposing broken ciphertext
      }
    }
    const envVal = resolveEnvFallback(def);
    if (envVal) {
      return {
        value: envVal,
        source: "ENV_FALLBACK",
        maskedPreview: maskSecret(envVal),
      };
    }
    return {
      value: def.defaultValue,
      source: "DEFAULT",
      maskedPreview: null,
    };
  }

  const dbVal = row?.value?.trim() ?? "";
  if (dbVal !== "") {
    return {
      value: row!.value,
      source: "DATABASE",
      maskedPreview: null,
    };
  }

  const envVal = resolveEnvFallback(def);
  if (envVal !== "") {
    return {
      value: envVal,
      source: "ENV_FALLBACK",
      maskedPreview: null,
    };
  }

  return {
    value: def.defaultValue,
    source: "DEFAULT",
    maskedPreview: null,
  };
}

/**
 * Resolves a single setting value with precedence: Database > .env Fallback > Default.
 */
export async function getSettingValue(key: string): Promise<string> {
  const def = SETTING_BY_KEY.get(key);
  const byKey = await loadDbSettingsMap();
  const row = byKey.get(key);
  if (!def) {
    return row?.value ?? "";
  }
  return resolveSingleFromRow(def, row).value;
}

export async function getSettingBoolean(key: string): Promise<boolean> {
  const val = (await getSettingValue(key)).trim().toLowerCase();
  return val === "true" || val === "1" || val === "yes";
}

export async function getSettingNumber(key: string, fallback = 0): Promise<number> {
  const raw = await getSettingValue(key);
  const num = Number(raw);
  return Number.isFinite(num) ? num : fallback;
}

/**
 * Server-side internal snapshot of all resolved settings (includes decrypted secrets).
 * NEVER return this object directly to any client or API response.
 */
export async function getAllResolvedSettings(): Promise<Record<string, string>> {
  const byKey = await loadDbSettingsMap();
  const out: Record<string, string> = {};
  for (const def of SETTING_DEFINITIONS) {
    out[def.key] = resolveSingleFromRow(def, byKey.get(def.key)).value;
  }
  return out;
}

/**
 * Safe public platform settings for SSR pages and `/api/public/platform-config`.
 * Only returns settings explicitly marked `isPublic: true` and never any secret.
 */
export async function getPublicPlatformSettings(): Promise<PublicPlatformSettings> {
  const byKey = await loadDbSettingsMap();
  const getPub = (key: string) => {
    const def = SETTING_BY_KEY.get(key);
    if (!def || !def.isPublic || def.isSecret) return "";
    return resolveSingleFromRow(def, byKey.get(key)).value;
  };

  return {
    platformName: getPub("platform_name") || "EverAfter",
    platformLogoUrl: getPub("platform_logo_url") || "",
    appUrl: (getPub("app_url") || "http://localhost:3000").replace(/\/+$/, ""),
    supportEmail: getPub("support_email") || "halo@everafter.id",
    supportWhatsapp: getPub("support_whatsapp") || "6281200000000",
    defaultTimezone: getPub("default_timezone") || "Asia/Jakarta",
    defaultCurrency: getPub("default_currency") || "IDR",
    defaultLocale: getPub("default_locale") || "id-ID",
    analyticsGaMeasurementId: getPub("analytics_ga_measurement_id") || "",
  };
}

export function getBootstrapEnvStatus(): BootstrapEnvStatusItem[] {
  const encStatus = getEncryptionKeyStatus();
  return BOOTSTRAP_ENV_KEYS.map((item) => {
    const raw = process.env[item.key]?.trim() ?? "";
    const isPlaceholder =
      item.key === "SESSION_SECRET" &&
      raw === "replace-with-64-char-random-secret-key";
    const configured =
      item.key === "TRIPAY_CONFIG_ENCRYPTION_KEY"
        ? encStatus.valid && encStatus.dedicatedKey
        : Boolean(raw) && !isPlaceholder;
    return {
      key: item.key,
      label: item.label,
      description: item.description,
      required: item.required,
      configured,
    };
  });
}

/**
 * Masked & metadata-enriched settings list for Super Admin UI (`/admin/settings`).
 * Secret fields NEVER include plaintext or encrypted ciphertext.
 */
export async function getAdminSettingsView(category?: SettingCategory): Promise<{
  settings: AdminSettingItem[];
  categories: CategoryMeta[];
  bootstrapEnvStatus: BootstrapEnvStatusItem[];
  encryptionStatus: EncryptionKeyStatus;
}> {
  await ensureCentralizedSettingsSeeded();
  const byKey = await loadDbSettingsMap(true);

  const defs = category
    ? SETTING_DEFINITIONS.filter((d) => d.category === category)
    : SETTING_DEFINITIONS;

  const settings: AdminSettingItem[] = defs.map((def) => {
    const row = byKey.get(def.key);
    const resolved = resolveSingleFromRow(def, row);

    if (def.isSecret) {
      return {
        key: def.key,
        category: def.category,
        label: def.label,
        description: def.description,
        valueType: def.valueType,
        isSecret: true,
        isPublic: false,
        readOnly: Boolean(def.readOnly),
        placeholder: def.placeholder,
        value: "", // NEVER leak secret value to admin UI
        maskedPreview: resolved.maskedPreview,
        hasValue: Boolean(resolved.value),
        source: resolved.source,
        updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
      };
    }

    return {
      key: def.key,
      category: def.category,
      label: def.label,
      description: def.description,
      valueType: def.valueType,
      isSecret: false,
      isPublic: def.isPublic,
      readOnly: Boolean(def.readOnly),
      options: def.options,
      min: def.min,
      max: def.max,
      placeholder: def.placeholder,
      value: resolved.value,
      maskedPreview: null,
      hasValue: Boolean(resolved.value),
      source: resolved.source,
      updatedAt: row?.updatedAt ? row.updatedAt.toISOString() : null,
    };
  });

  return {
    settings,
    categories: SETTING_CATEGORIES,
    bootstrapEnvStatus: getBootstrapEnvStatus(),
    encryptionStatus: getEncryptionKeyStatus(),
  };
}

function validateSettingInput(def: SettingDefinition, rawValue: string): string {
  const val = rawValue.trim();

  if (def.readOnly) {
    if (val !== def.defaultValue) {
      throw new SettingsValidationError(
        `Konfigurasi "${def.label}" bersifat read-only (${def.defaultValue}).`
      );
    }
    return def.defaultValue;
  }

  if (def.isSecret) {
    return val;
  }

  if (val === "") {
    return "";
  }

  switch (def.valueType) {
    case "BOOLEAN": {
      const normalized = val.toLowerCase();
      if (normalized !== "true" && normalized !== "false") {
        throw new SettingsValidationError(
          `"${def.label}" harus bernilai true atau false.`
        );
      }
      return normalized;
    }
    case "ENUM": {
      if (def.options && !def.options.includes(val)) {
        throw new SettingsValidationError(
          `"${def.label}" harus salah satu dari: ${def.options.join(", ")}.`
        );
      }
      return val;
    }
    case "NUMBER": {
      const num = Number(val);
      if (!Number.isFinite(num) || !Number.isInteger(num)) {
        throw new SettingsValidationError(`"${def.label}" harus berupa bilangan bulat.`);
      }
      if (def.min !== undefined && num < def.min) {
        throw new SettingsValidationError(`"${def.label}" minimal bernilai ${def.min}.`);
      }
      if (def.max !== undefined && num > def.max) {
        throw new SettingsValidationError(`"${def.label}" maksimal bernilai ${def.max}.`);
      }
      return String(num);
    }
    case "URL": {
      try {
        const parsed = new URL(val);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          throw new Error("Invalid protocol");
        }
      } catch {
        throw new SettingsValidationError(
          `"${def.label}" harus berupa URL http/https yang valid.`
        );
      }
      if (
        def.key === "email_api_base_url" ||
        def.key === "whatsapp_api_base_url" ||
        def.key === "webhook_outgoing_url"
      ) {
        const ssrfCheck = validateOutboundUrl(val, {
          allowHttp: false,
          allowLocalhost: false,
        });
        if (!ssrfCheck.ok) {
          throw new SettingsValidationError(
            `"${def.label}": ${ssrfCheck.reason}`
          );
        }
      }
      return val.replace(/\/+$/, "");
    }
    case "EMAIL": {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        throw new SettingsValidationError(
          `"${def.label}" harus berupa alamat email yang valid.`
        );
      }
      return val;
    }
    case "TEXTAREA":
    case "STRING":
    default: {
      if (def.key === "smtp_host" && val) {
        const hostCheck = validateOutboundUrl(`https://${val}`, {
          allowHttp: false,
          allowLocalhost: false,
        });
        if (!hostCheck.ok) {
          throw new SettingsValidationError(`"${def.label}": ${hostCheck.reason}`);
        }
      }
      return val;
    }
  }
}

export async function updatePlatformSettings(
  items: Array<{ key: string; value?: string; clearSecret?: boolean }>,
  actorUserId: string
): Promise<{
  updatedKeys: string[];
  updatedSecretKeys: string[];
  preservedSecretKeys: string[];
}> {
  await ensureCentralizedSettingsSeeded();
  const updatedKeys: string[] = [];
  const updatedSecretKeys: string[] = [];
  const preservedSecretKeys: string[] = [];

  for (const item of items) {
    const def = SETTING_BY_KEY.get(item.key);
    if (!def) {
      throw new SettingsValidationError(
        `Kunci pengaturan "${item.key}" tidak terdaftar di sistem.`
      );
    }

    if (def.readOnly) {
      // Ignore silent resubmit of unchanged read-only field, reject attempt to change
      if (item.value !== undefined && item.value.trim() !== def.defaultValue) {
        throw new SettingsValidationError(
          `Konfigurasi "${def.label}" terkunci ke "${def.defaultValue}".`
        );
      }
      continue;
    }

    if (def.isSecret) {
      if (item.clearSecret) {
        await prisma.platformSetting.upsert({
          where: { key: def.key },
          update: {
            value: "",
            encryptedValue: null,
            maskedPreview: null,
            isSecret: true,
            isPublic: false,
            valueType: def.valueType,
            category: def.category,
            description: def.description,
            updatedById: actorUserId,
          },
          create: {
            key: def.key,
            value: "",
            encryptedValue: null,
            maskedPreview: null,
            isSecret: true,
            isPublic: false,
            valueType: def.valueType,
            category: def.category,
            description: def.description,
            updatedById: actorUserId,
          },
        });
        updatedKeys.push(def.key);
        updatedSecretKeys.push(def.key);
        continue;
      }

      const incoming = (item.value ?? "").trim();
      if (!incoming) {
        // Empty input preserves existing secret!
        preservedSecretKeys.push(def.key);
        continue;
      }

      const encrypted = encryptSecret(incoming);
      const masked = maskSecret(incoming);
      await prisma.platformSetting.upsert({
        where: { key: def.key },
        update: {
          value: "",
          encryptedValue: encrypted,
          maskedPreview: masked,
          isSecret: true,
          isPublic: false,
          valueType: def.valueType,
          category: def.category,
          description: def.description,
          updatedById: actorUserId,
        },
        create: {
          key: def.key,
          value: "",
          encryptedValue: encrypted,
          maskedPreview: masked,
          isSecret: true,
          isPublic: false,
          valueType: def.valueType,
          category: def.category,
          description: def.description,
          updatedById: actorUserId,
        },
      });
      updatedKeys.push(def.key);
      updatedSecretKeys.push(def.key);
      continue;
    }

    const validatedValue = validateSettingInput(def, item.value ?? "");
    await prisma.platformSetting.upsert({
      where: { key: def.key },
      update: {
        value: validatedValue,
        category: def.category,
        description: def.description,
        isSecret: false,
        isPublic: def.isPublic,
        valueType: def.valueType,
        updatedById: actorUserId,
      },
      create: {
        key: def.key,
        value: validatedValue,
        category: def.category,
        description: def.description,
        isSecret: false,
        isPublic: def.isPublic,
        valueType: def.valueType,
        updatedById: actorUserId,
      },
    });
    updatedKeys.push(def.key);
  }

  clearPlatformSettingsCache();
  return { updatedKeys, updatedSecretKeys, preservedSecretKeys };
}

export async function recordDeliveryLog(params: {
  channel: "EMAIL" | "WHATSAPP" | "TRIPAY";
  eventType: string;
  provider: string;
  recipient: string;
  subject?: string | null;
  status: "QUEUED" | "SENT" | "FAILED" | "SKIPPED" | "CONNECTED" | "DISCONNECTED";
  providerMessageId?: string | null;
  errorMessage?: unknown;
  secretsToRedact?: Array<string | null | undefined>;
  metadata?: Record<string, unknown>;
  workspaceId?: string | null;
  userId?: string | null;
}) {
  const sanitizedErr = params.errorMessage
    ? sanitizeErrorText(params.errorMessage, params.secretsToRedact)
    : null;

  return prisma.messageDeliveryLog.create({
    data: {
      channel: params.channel,
      eventType: params.eventType,
      provider: params.provider,
      recipient: params.recipient.slice(0, 160),
      subject: params.subject ? params.subject.slice(0, 200) : null,
      status: params.status,
      providerMessageId: params.providerMessageId ?? null,
      errorMessage: sanitizedErr,
      metadataJson: params.metadata ? JSON.stringify(params.metadata) : null,
      workspaceId: params.workspaceId ?? null,
      userId: params.userId ?? null,
    },
  });
}
