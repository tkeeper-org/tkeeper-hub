export const MODULE_LABELS: Readonly<Record<string, string>> = {
  core: 'Core',
  mandate: 'Mandates',
  'authority-x509': 'X.509 Certificates',
  'authority-ssh': 'OpenSSH Certificates',
  'authority-jwt': 'JSON Web Tokens',
  'auth-dev': 'Dev Auth',
  'dry-run': 'Dry Run'
};

export const MODULE_GROUPS: Readonly<Record<string, { label: string; variants: Readonly<Record<string, string>> }>> = {
  'agentic-payments': {
    label: 'Agentic Payments',
    variants: { 'agentic-payments:ap2': 'AP2', 'agentic-payments:mc-vi': 'MC-VI' }
  },
  'digital-assets': {
    label: 'Digital Assets',
    variants: {
      'digital-assets:bitcoin': 'BTC',
      'digital-assets:evm': 'EVM',
      'digital-assets:solana': 'SOL',
      'digital-assets:tron': 'TRX',
      'digital-assets:xrp': 'XRP'
    }
  },
  recovery: {
    label: 'Share Recovery',
    variants: { 'recovery:ecc': 'ECC', 'recovery:pqc': 'PQC' }
  },
  seal: {
    label: 'Seal Providers',
    variants: { 'seal-aws': 'AWS', 'seal-gcloud': 'Google Cloud' }
  }
};
