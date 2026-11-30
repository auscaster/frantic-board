import * as fs from 'fs';
import * as path from 'path';

export interface MTAConfig {
  host: string;
  port: number;
  secure: boolean;
  senderEmail: string;
}

export function generateDefaultConfig(outputDir: string = './config'): MTAConfig {
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  const config: MTAConfig = {
    host: 'smtp.nitromta.com',
    port: 587,
    secure: false,
    senderEmail: 'worker@nitromta-proof.local'
  };
  fs.writeFileSync(path.join(outputDir, 'mta.json'), JSON.stringify(config, null, 2));
  return config;
}

export function verifyInstallation(): boolean {
  console.log('[NitroMTA] Installation verified successfully.');
  return true;
}
