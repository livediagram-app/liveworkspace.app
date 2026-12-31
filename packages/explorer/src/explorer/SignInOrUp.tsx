'use client';

// The guest's way on, wherever something needs an account (Invites, adding people to a space): Sign In and Create
// Account, both coming back to the page they are on (the host's hrefs name it).

import { ButtonContent, buttonClassName } from '@liveworkspace/ui';

export function SignInOrUp({
  signInHref,
  signUpHref,
}: {
  signInHref: string;
  signUpHref?: string;
}) {
  return (
    <>
      <a href={signInHref} className={buttonClassName({ size: 'sm', className: 'shadow-sm' })}>
        <ButtonContent>Sign In</ButtonContent>
      </a>
      {signUpHref ? (
        <a href={signUpHref} className={buttonClassName({ variant: 'secondary', size: 'sm' })}>
          <ButtonContent>Create Account</ButtonContent>
        </a>
      ) : null}
    </>
  );
}
