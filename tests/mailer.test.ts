import { generateDefaultConfig, verifyInstallation } from '../src/installer';
import { sendProofEmail } from '../src/mailer';
import * as nodemailer from 'nodemailer';

describe('NitroMTA Proof Sender Tests', () => {
  test('should generate correct default configuration', () => {
    const config = generateDefaultConfig();
    expect(config.host).toBe('smtp.nitromta.com');
    expect(config.port).toBe(587);
    expect(config.senderEmail).toBeDefined();
  });

  test('should verify installation successfully', () => {
    const result = verifyInstallation();
    expect(result).toBe(true);
  });

  test('should send email using mocked transporter', async () => {
    const config = generateDefaultConfig();
    const mockTransporter = {
      sendMail: jest.fn().mockResolvedValue({ messageId: 'test-message-id-145' })
    } as unknown as nodemailer.Transporter;

    const result = await sendProofEmail(config, mockTransporter);
    expect(result).toBe(true);
    expect(mockTransporter.sendMail).toHaveBeenCalledTimes(1);
  });
});
