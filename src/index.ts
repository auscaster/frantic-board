import { generateDefaultConfig, verifyInstallation } from './installer';
import { sendProofEmail } from './mailer';

async function main() {
  console.log('Initializing NitroMTA installation for Frantic Bounty #145...');
  verifyInstallation();
  const config = generateDefaultConfig();
  
  console.log('Sending proof email to proof@nitromta.com...');
  await sendProofEmail(config);
  console.log('Bounty task completed successfully! Closes #574.');
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Execution failed:', err);
    process.exit(1);
  });
}
