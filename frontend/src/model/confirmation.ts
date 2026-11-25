export interface ConfirmationOptions {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}
export interface ConfirmationRequest {
  options: ConfirmationOptions;
  resolve: (accepted: boolean) => void;
}
