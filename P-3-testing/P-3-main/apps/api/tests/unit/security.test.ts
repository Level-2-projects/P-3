import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createDonorNationalIdIndex,
  decryptDonorField,
  encryptDonorField,
} from "../../src/core/security/donor-data.js";
import {
  createPatientNationalIdIndex,
  decryptPatientField,
  protectPatientData,
  validatePatientDataProtectionConfig,
} from "../../src/core/security/patient-data.js";

describe("donor field encryption", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("round-trips every donor field and never stores plaintext", () => {
    for (const field of ["full_name", "national_id", "phone"] as const) {
      const encrypted = encryptDonorField("Synthetic Value 123", field);
      expect(encrypted).not.toContain("Synthetic");
      expect(decryptDonorField(encrypted, field)).toBe("Synthetic Value 123");
    }
  });

  it("uses a random nonce: same value encrypts differently each time", () => {
    expect(encryptDonorField("same", "phone")).not.toBe(
      encryptDonorField("same", "phone"),
    );
  });

  it("refuses to decrypt a value under a different field (AAD binding)", () => {
    const encrypted = encryptDonorField("01000000000", "phone");
    expect(() => decryptDonorField(encrypted, "national_id")).toThrow();
  });

  it("rejects tampered ciphertext and malformed stored values", () => {
    const encrypted = encryptDonorField("secret-name", "full_name");
    const parts = encrypted.split(":");
    parts[4] = Buffer.from("tampered!!").toString("base64");
    expect(() => decryptDonorField(parts.join(":"), "full_name")).toThrow();
    expect(() => decryptDonorField("not-encrypted", "full_name")).toThrowError(
      /invalid encrypted format/,
    );
    expect(() => decryptDonorField("v1:99:aa:bb:cc", "full_name")).toThrowError(
      /key version 99/,
    );
  });

  it("builds a deterministic HMAC index, insensitive to surrounding spaces", () => {
    const a = createDonorNationalIdIndex(" 12345678901234 ");
    const b = createDonorNationalIdIndex("12345678901234");
    expect(a).toBe(b);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toContain("12345678901234");
    expect(createDonorNationalIdIndex("12345678901235")).not.toBe(a);
  });

  it("fails fast when keys are missing or not 32-byte base64", () => {
    vi.stubEnv("DATA_ENC_KEY", "");
    expect(() => encryptDonorField("x", "phone")).toThrowError(/DATA_ENC_KEY/);
    vi.stubEnv("DATA_ENC_KEY", "aGVsbG8=");
    expect(() => encryptDonorField("x", "phone")).toThrowError(/32-byte/);
    vi.stubEnv("DATA_ENC_KEY_VERSION", "0");
    expect(() => encryptDonorField("x", "phone")).toThrowError(
      /DATA_ENC_KEY_VERSION/,
    );
  });
});

describe("patient data protection", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("protects name/id/address and decrypts them back", () => {
    const protectedData = protectPatientData({
      nationalId: "12345678901234",
      fullName: "Synthetic Patient",
      address: "Synthetic address",
    });
    expect(protectedData.fullNameEnc).not.toContain("Synthetic");
    expect(protectedData.nationalIdIdx).toBe(
      createPatientNationalIdIndex("12345678901234"),
    );
    expect(decryptPatientField(protectedData.fullNameEnc, "full_name", 1)).toBe(
      "Synthetic Patient",
    );
    expect(
      decryptPatientField(protectedData.nationalIdEnc, "national_id", 1),
    ).toBe("12345678901234");
    expect(decryptPatientField(protectedData.addressEnc!, "address", 1)).toBe(
      "Synthetic address",
    );
    expect(protectedData.keyVer).toBe(1);
  });

  it("stores null address when none is given", () => {
    const protectedData = protectPatientData({
      nationalId: "12345678901234",
      fullName: "Synthetic Patient",
    });
    expect(protectedData.addressEnc).toBeNull();
  });

  it("rejects wrong key version and cross-field decryption", () => {
    const protectedData = protectPatientData({
      nationalId: "12345678901234",
      fullName: "Synthetic Patient",
    });
    expect(() =>
      decryptPatientField(protectedData.fullNameEnc, "full_name", 2),
    ).toThrowError(/key version 2/);
    expect(() =>
      decryptPatientField(protectedData.fullNameEnc, "address", 1),
    ).toThrow();
    expect(() => decryptPatientField("junk", "full_name", 1)).toThrowError(
      /invalid encrypted format/,
    );
  });

  it("validatePatientDataProtectionConfig passes with test keys, fails without", () => {
    expect(() => validatePatientDataProtectionConfig()).not.toThrow();
    vi.stubEnv("ID_INDEX_KEY", "not-base64!!");
    expect(() => validatePatientDataProtectionConfig()).toThrowError(
      /ID_INDEX_KEY/,
    );
  });
});
