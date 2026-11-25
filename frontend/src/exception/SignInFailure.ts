export class SignInFailure extends Error {
  readonly returnTo: string;

  constructor(returnTo: string) {
    super('Sign-in could not be completed. Try again.');
    this.returnTo = returnTo;
  }
}
