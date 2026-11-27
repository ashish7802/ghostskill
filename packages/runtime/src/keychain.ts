import crypto from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export class KeychainStore {
  private vaultPath: string;
  private masterKey: Buffer;

  constructor(vaultDir = path.join(os.homedir(), ".ghostskill")) {
    this.vaultPath = path.join(vaultDir, "vault.enc");
    const machineSeed = `${os.hostname()}:${os.userInfo().username}:ghostskill-vault-v1`;
    this.masterKey = crypto.createHash("sha256").update(machineSeed).digest();
  }

  private async readVault(): Promise<Record<string, Record<string, string>>> {
    try {
      const raw = await fs.readFile(this.vaultPath, "utf8");
      const payload = JSON.parse(raw) as { iv: string; tag: string; data: string };
      const decipher = crypto.createDecipheriv(
        "aes-256-gcm",
        this.masterKey,
        Buffer.from(payload.iv, "hex"),
      );
      decipher.setAuthTag(Buffer.from(payload.tag, "hex"));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(payload.data, "hex")),
        decipher.final(),
      ]).toString("utf8");
      return JSON.parse(decrypted) as Record<string, Record<string, string>>;
    } catch {
      return {};
    }
  }

  private async writeVault(data: Record<string, Record<string, string>>): Promise<void> {
    await fs.mkdir(path.dirname(this.vaultPath), { recursive: true });
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.masterKey, iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    await fs.writeFile(
      this.vaultPath,
      JSON.stringify({
        iv: iv.toString("hex"),
        tag: tag.toString("hex"),
        data: encrypted.toString("hex"),
      }),
      { encoding: "utf8", mode: 0o600 },
    );
  }

  async setSecret(namespace: string, key: string, value: string): Promise<void> {
    const vault = await this.readVault();
    if (!vault[namespace]) {
      vault[namespace] = {};
    }
    vault[namespace][key.toLowerCase()] = value;
    await this.writeVault(vault);
  }

  async getSecret(namespace: string, key: string): Promise<string | undefined> {
    const envKey = `GHOSTSKILL_${namespace.replace(/[^a-zA-Z0-9]/g, "_").toUpperCase()}_${key
      .replace(/[^a-zA-Z0-9]/g, "_")
      .toUpperCase()}`;
    if (process.env[envKey]) {
      return process.env[envKey];
    }
    const vault = await this.readVault();
    return vault[namespace]?.[key.toLowerCase()];
  }

  async listNamespaces(): Promise<string[]> {
    const vault = await this.readVault();
    return Object.keys(vault);
  }
}
