"use client"

import {
  PasswordActionState,
  requestPasswordReset,
  resetCustomerPassword,
} from "@lib/data/customer"
import ErrorMessage from "@modules/checkout/components/error-message"
import { SubmitButton } from "@modules/checkout/components/submit-button"
import Input from "@modules/common/components/input"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useActionState } from "react"

type ResetPasswordFormProps = {
  token?: string
  email?: string
}

const initialState: PasswordActionState = {
  success: false,
  error: null,
}

export default function ResetPasswordForm({
  token,
  email,
}: ResetPasswordFormProps) {
  const hasToken = Boolean(token && token.trim())

  const [requestState, requestAction] = useActionState(
    requestPasswordReset,
    initialState
  )
  const [resetState, resetAction] = useActionState(
    resetCustomerPassword,
    initialState
  )

  if (hasToken) {
    return (
      <div
        className="w-full max-w-md mx-auto flex flex-col items-center"
        data-testid="reset-password-confirm-page"
      >
        <span className="text-[10px] uppercase tracking-[0.22em] text-[#767676] mb-2">
          ILLUSION CLIENT ACCOUNT
        </span>
        <h1 className="text-xl uppercase tracking-[0.12em] font-medium text-[#0A0A0A] mb-3 text-center">
          Set New Password
        </h1>
        <p className="text-center text-xs leading-relaxed text-[#555555] mb-8 max-w-sm">
          {email
            ? `Create a new password for ${email}.`
            : "Enter and confirm a new password for your ILLUSION client account."}
        </p>

        {resetState?.success ? (
          <div className="w-full border border-[#E5E5E5] bg-[#FAFAFA] p-6 text-center space-y-5">
            <p className="text-xs leading-relaxed text-[#111111]">
              Your password has been updated. You may now sign in with your new
              credentials.
            </p>
            <LocalizedClientLink
              href="/account"
              className="inline-flex w-full items-center justify-center bg-[#000000] text-white h-11 px-6 text-[11px] uppercase tracking-[0.18em] font-medium hover:bg-black/85 transition-colors"
            >
              Sign In
            </LocalizedClientLink>
          </div>
        ) : (
          <form className="w-full" action={resetAction}>
            <input type="hidden" name="token" value={token || ""} />
            <input type="hidden" name="email" value={email || ""} />
            <div className="flex flex-col w-full gap-y-3">
              <Input
                label="New Password (min. 8 characters)"
                name="password"
                type="password"
                autoComplete="new-password"
                required
                data-testid="new-password-input"
              />
              <Input
                label="Confirm New Password"
                name="confirm_password"
                type="password"
                autoComplete="new-password"
                required
                data-testid="confirm-password-input"
              />
            </div>

            <ErrorMessage
              error={resetState?.error}
              data-testid="reset-password-error-message"
            />

            <SubmitButton
              data-testid="update-password-button"
              className="w-full mt-6 bg-[#000000] text-white rounded-none h-11 text-[11px] uppercase tracking-[0.18em]"
            >
              Update Password
            </SubmitButton>

            <div className="mt-6 text-center">
              <LocalizedClientLink
                href="/reset-password"
                className="text-xs text-[#767676] underline underline-offset-4 hover:text-[#0A0A0A] transition-colors"
              >
                Request a fresh reset link
              </LocalizedClientLink>
            </div>
          </form>
        )}
      </div>
    )
  }

  return (
    <div
      className="w-full max-w-md mx-auto flex flex-col items-center"
      data-testid="reset-password-request-page"
    >
      <span className="text-[10px] uppercase tracking-[0.22em] text-[#767676] mb-2">
        ILLUSION CLIENT ACCOUNT
      </span>
      <h1 className="text-xl uppercase tracking-[0.12em] font-medium text-[#0A0A0A] mb-3 text-center">
        Reset Your Password
      </h1>
      <p className="text-center text-xs leading-relaxed text-[#555555] mb-8 max-w-sm">
        Enter the email address associated with your ILLUSION account and we
        will send you a secure link to reset your password.
      </p>

      {requestState?.success ? (
        <div className="w-full border border-[#E5E5E5] bg-[#FAFAFA] p-6 text-center space-y-4">
          <p className="text-xs leading-relaxed text-[#111111]">
            If an account exists for that email address, a password reset link
            has been sent. Please check your inbox and spam folder.
          </p>
          <LocalizedClientLink
            href="/account"
            className="inline-block text-[11px] uppercase tracking-[0.16em] text-[#0A0A0A] underline underline-offset-4 hover:opacity-70 transition-opacity"
          >
            Return to Sign In
          </LocalizedClientLink>
        </div>
      ) : (
        <form className="w-full" action={requestAction}>
          <div className="flex flex-col w-full gap-y-3">
            <Input
              label="Email"
              name="email"
              type="email"
              defaultValue={email || ""}
              title="Enter a valid email address."
              autoComplete="email"
              required
              data-testid="reset-email-input"
            />
          </div>

          <ErrorMessage
            error={requestState?.error}
            data-testid="request-reset-error-message"
          />

          <SubmitButton
            data-testid="send-reset-link-button"
            className="w-full mt-6 bg-[#000000] text-white rounded-none h-11 text-[11px] uppercase tracking-[0.18em]"
          >
            Send Reset Link
          </SubmitButton>

          <div className="mt-6 text-center">
            <LocalizedClientLink
              href="/account"
              className="text-xs text-[#767676] underline underline-offset-4 hover:text-[#0A0A0A] transition-colors"
            >
              Back to Sign In
            </LocalizedClientLink>
          </div>
        </form>
      )}
    </div>
  )
}
