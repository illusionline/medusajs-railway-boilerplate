import { Heading, Text } from "@medusajs/ui"

import { isNgenius, isStripeLike, paymentInfoMap } from "@lib/constants"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

type PaymentDetailsProps = {
  order: HttpTypes.StoreOrder
}

const PaymentDetails = ({ order }: PaymentDetailsProps) => {
  const payment = order.payment_collections?.[0]?.payments?.[0]
  const ngeniusSummary = payment?.data?.paymentSummary as
    | { scheme?: string; maskedPan?: string; origin?: string }
    | undefined

  const formattedAmount = payment
    ? convertToLocale({
        amount: payment.amount,
        currency_code: order.currency_code,
      })
    : ""

  return (
    <div>
      <Heading
        level="h2"
        className="flex flex-row font-display text-3xl font-light text-[#0A0A0A] my-6"
      >
        Payment
      </Heading>
      <div>
        {payment && (
          <div className="grid grid-cols-1 gap-y-4 sm:grid-cols-3 sm:gap-x-6 w-full">
            <div className="flex flex-col min-w-0">
              <Text className="text-xs uppercase tracking-[0.16em] text-[#0A0A0A]/55 mb-1">
                Payment Method
              </Text>
              <Text
                className="text-sm text-[#0A0A0A]"
                data-testid="payment-method"
              >
                {paymentInfoMap[payment.provider_id]?.title ||
                  payment.provider_id}
              </Text>
            </div>
            <div className="flex flex-col sm:col-span-2 min-w-0">
              <Text className="text-xs uppercase tracking-[0.16em] text-[#0A0A0A]/55 mb-1">
                Settlement Details
              </Text>
              <Text
                data-testid="payment-amount"
                className="text-sm text-[#0A0A0A]"
              >
                {isNgenius(payment.provider_id) && ngeniusSummary?.maskedPan
                  ? `${
                      ngeniusSummary.scheme ? `${ngeniusSummary.scheme} ` : ""
                    }${ngeniusSummary.maskedPan} · ${formattedAmount}`
                  : isStripeLike(payment.provider_id) &&
                    payment.data?.card_last4
                  ? `**** **** **** ${payment.data.card_last4} · ${formattedAmount}`
                  : formattedAmount}
              </Text>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default PaymentDetails
