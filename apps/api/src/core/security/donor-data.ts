import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";

const CIPHER = "aes-256-gcm";
const IV_LENGTH = 12;

type DonorField = "full_name" | "national_id" | "phone";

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

function keyVersion(): number {
  const value = Number(process.env.DATA_ENC_KEY_VERSION ?? "1");
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error("DATA_ENC_KEY_VERSION must be a positive integer");
  }
  return value;
}

function aad(field: DonorField, version: number): Buffer {
  return Buffer.from(`bloodnet:donors:${field}:key:${version}`, "utf8");
}

export function createDonorNationalIdIndex(nationalId: string): string {
  return createHmac("sha256", readKey("ID_INDEX_KEY"))
    .update(nationalId.trim().normalize("NFKC"), "utf8")
    .digest("hex");
}

export function encryptDonorField(value: string, field: DonorField): string {
  return encrypt(value, field, keyVersion());
}

function encrypt(value: string, field: DonorField, version: number): string {
  const nonce = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(CIPHER, readKey("DATA_ENC_KEY"), nonce);
  cipher.setAAD(aad(field, version));
  const ciphertext = Buffer.concat([
    cipher.update(value, "utf8"),
    cipher.final(),
  ]);
  return [
    "v1",
    String(version),
    nonce.toString("base64"),
    cipher.getAuthTag().toString("base64"),
    ciphertext.toString("base64"),
  ].join(":");
}

export function decryptDonorField(
  value: string,
  field: DonorField,
): string {
  const [formatVersion, keyVersionText, nonceText, authTagText, ciphertextText, extra] =
    value.split(":");
  const version = Number(keyVersionText);
  if (
    formatVersion !== "v1" ||
    !Number.isSafeInteger(version) ||
    version < 1 ||
    !nonceText ||
    !authTagText ||
    ciphertextText === undefined ||
    extra !== undefined
  ) {
    throw new Error("Stored donor data has an invalid encrypted format");
  }
  if (version !== keyVersion()) {
    throw new Error(`No DATA_ENC_KEY configured for key version ${version}`);
  }

  const nonce = Buffer.from(nonceText, "base64");
  const authTag = Buffer.from(authTagText, "base64");
  if (nonce.length !== IV_LENGTH || authTag.length !== 16) {
    throw new Error("Stored donor data has invalid encryption parameters");
  }

  const decipher = createDecipheriv(CIPHER, readKey("DATA_ENC_KEY"), nonce);
  decipher.setAAD(aad(field, version));
  decipher.setAuthTag(authTag);
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextText, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
