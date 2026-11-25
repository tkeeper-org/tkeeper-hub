export const AUDIT_DESTINATION_PROVIDERS: Record<string, { name: string; description: string; icon: string }> = {
  FILE: { name: 'Local audit files', description: 'Signed records stored on this peer.', icon: 'file' },
  SOCKET: {
    name: 'Remote audit collector',
    description: 'Signed records forwarded to an external collector.',
    icon: 'server'
  }
};
