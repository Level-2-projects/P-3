import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";

const CIPHER = "aes-256-gcm";
const IV_LENGTH = 12;

type PatientField = "full_name" | "national_id" | "address";

export type ProtectedPatientData = {
  fullNameEnc: string;
  nationalIdEnc: string;
  nationalIdIdx: string;
  addressEnc: string | null;
  keyVer: number;
};

function readKey(name: "DATA_ENC_KEY" | "ID_INDEX_KEY"): Buffer {
  const encoded = process.env[name];
  if (!encoded) {
    throw new Error(`${name} is required`);
  }

  const key = Buffer.from(encoded, "base64");
  if (key.length !== 32 || key.toString("base64") !== encoded) {
    throw new Error(`${name} must be a base64-encoded 32-byte key`);
  }

  return key;
}

function readKeyVersion(): number {
  const rawVersion = process.env.DATA_ENC_KEY_VERSION ?? "1";
  const keyVersion = Number(rawVersion);
  if (!Number.isSafeInteger(keyVersion) || keyVersion < 1) {
    throw new Error("DATA_ENC_KEY_VERSION must be a positive integer");
  }

  return keyVersion;
}

function getKeys() {
  return {
    encryptionKey: readKey("DATA_ENC_KEY"),
    indexKey: readKey("ID_INDEX_KEY"),
    keyVersion: readKeyVersion(),
  };
}

function fieldAad(field: PatientField, keyVersion: number): Buffer {
  return Buffer.from(`bloodnet:patients:${field}:key:${keyVersion}`, "utf8");
}

function encryptField(
  value: string,
  field: PatientField,
  key: Buffer,
  keyVersion: number,
): string {
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(CIPHER, key, iv);
  cipher.setAAD(fieldAad(field, keyVersion));

  const ciphertext = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    "v1",
    iv.toString("base64"),
    authTag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(":");
}

export function validatePatientDataProtectionConfig(): void {
  getKeys();
}

export function createPatientNationalIdIndex(nationalId: string): string {
  const normalizedNationalId = nationalId.trim().normalize("NFKC");
  return createHmac("sha256", readKey("ID_INDEX_KEY"))
    .update(normalizedNationalId, "utf8")
    .digest("hex");
}

export function protectPatientData(input: {
  nationalId: string;
  fullName: string;
  address?: string;
}): ProtectedPatientData {
  const { encryptionKey, indexKey, keyVersion } = getKeys();
  const normalizedNationalId = input.nationalId.trim().normalize("NFKC");

  return {
    fullNameEnc: encryptField(
      input.fullName,
      "full_name",
      encryptionKey,
      keyVersion,
    ),
    nationalIdEnc: encryptField(
      normalizedNationalId,
      "national_id",
      encryptionKey,
      keyVersion,
    ),
    nationalIdIdx: createHmac("sha256", indexKey)
      .update(normalizedNationalId, "utf8")
      .digest("hex"),
    addressEnc:
      input.address === undefined
        ? null
        : encryptField(input.address, "address", encryptionKey, keyVersion),
    keyVer: keyVersion,
  };
}

export function decryptPatientField(
  value: string,
  field: PatientField,
  keyVersion: number,
): string {
  const { encryptionKey, keyVersion: activeKeyVersion } = getKeys();
  if (keyVersion !== activeKeyVersion) {
    throw new Error(`No DATA_ENC_KEY configured for key version ${keyVersion}`);
  }

  const [formatVersion, ivText, authTagText, ciphertextText, extra] =
    value.split(":");
  if (
    formatVersion !== "v1" ||
    !ivText ||
    !authTagText ||
    ciphertextText === undefined ||
    extra !== undefined
  ) {
    throw new Error("Stored patient data has an invalid encrypted format");
  }

  const iv = Buffer.from(ivText, "base64");
  const authTag = Buffer.from(authTagText, "base64");
  const ciphertext = Buffer.from(ciphertextText, "base64");
  if (iv.length !== IV_LENGTH || authTag.length !== 16) {
    throw new Error("Stored patient data has invalid encryption parameters");
  }

  const decipher = createDecipheriv(CIPHER, encryptionKey, iv);
  decipher.setAAD(fieldAad(field, keyVersion));
  decipher.setAuthTag(authTag);

  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");
}
