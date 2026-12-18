import ResetPasswordForm from "@modules/account/components/reset-password-form"
import { Metadata } from "next"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Reset your ILLUSION client account password.",
  robots: {
    index: false,
    follow: false,
  },
}

type Props = {
  searchParams: Promise<{
    token?: string
    email?: string
  }>
}

export default async function ResetPasswordPage(props: Props) {
  const searchParams = await props.searchParams
  const token =
    typeof searchParams?.token === "string" ? searchParams.token : undefined
  const email =
    typeof searchParams?.email === "string" ? searchParams.email : undefined

  return (
    <div className="bg-white text-[#0A0A0A] py-16 md:py-24 px-4">
      <div className="content-container">
        <ResetPasswordForm token={token} email={email} />
      </div>
    </div>
  )
}
