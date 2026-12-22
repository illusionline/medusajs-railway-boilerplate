"use client"

import { setAddresses } from "@lib/data/cart"
import compareAddresses from "@lib/util/compare-addresses"
import { normalizeToStrictE164 } from "@lib/util/phone-countries"
import { CheckCircleSolid } from "@medusajs/icons"
import { HttpTypes } from "@medusajs/types"
import { Text, useToggleState } from "@medusajs/ui"
import Divider from "@modules/common/components/divider"
import Spinner from "@modules/common/icons/spinner"
import {
  useParams,
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation"
import { useActionState, useEffect, useRef } from "react"
import BillingAddress from "../billing_address"
import ErrorMessage from "../error-message"
import ShippingAddress from "../shipping-address"
import { SubmitButton } from "../submit-button"

const Addresses = ({
  cart,
  customer,
}: {
  cart: HttpTypes.StoreCart | null
  customer: HttpTypes.StoreCustomer | null
}) => {
  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const params = useParams()

  const paramCountry = (
    typeof params?.countryCode === "string" ? params.countryCode : ""
  )
    .trim()
    .toLowerCase()
  const pathnameCountry = (pathname?.split("/")[1] || "").trim().toLowerCase()
  const routeCountryCode = /^[a-z]{2}$/.test(paramCountry)
    ? paramCountry
    : /^[a-z]{2}$/.test(pathnameCountry)
    ? pathnameCountry
    : "ae"

  const isOpen = searchParams.get("step") === "address"

  const { state: sameAsBilling, toggle: toggleSameAsBilling } = useToggleState(
    cart?.shipping_address && cart?.billing_address
      ? compareAddresses(cart?.shipping_address, cart?.billing_address)
      : true
  )

  const handleEdit = () => {
    router.push(pathname + "?step=address", { scroll: false })
  }

  const [actionState, formAction] = useActionState(setAddresses, null)
  const handledUpdatedAtRef = useRef<number>(0)

  useEffect(() => {
    if (
      actionState?.ok &&
      actionState.updatedAt &&
      handledUpdatedAtRef.current !== actionState.updatedAt
    ) {
      handledUpdatedAtRef.current = actionState.updatedAt
      const targetCountry = actionState.countryCode || routeCountryCode
      router.push(`/${targetCountry}/checkout?step=delivery`, {
        scroll: false,
      })
    }
  }, [actionState, routeCountryCode, router])

  return (
    <div className="bg-white">
      <div className="flex flex-row items-center justify-between mb-6">
        <h2 className="flex flex-row items-center gap-x-2 font-display text-xl text-[#0A0A0A]">
          Address
          {!isOpen && <CheckCircleSolid />}
        </h2>
        {!isOpen && cart?.shipping_address && (
          <Text>
            <button
              type="button"
              onClick={handleEdit}
              className="text-xs uppercase tracking-[0.18em] text-[#0A0A0A]/70 hover:text-[#0A0A0A] underline underline-offset-4"
              data-testid="edit-address-button"
            >
              EDIT
            </button>
          </Text>
        )}
      </div>
      {isOpen ? (
        <form action={formAction}>
          <input
            type="hidden"
            name="current_country_code"
            value={routeCountryCode}
          />
          <div className="pb-8">
            <ShippingAddress
              customer={customer}
              checked={sameAsBilling}
              onChange={toggleSameAsBilling}
              cart={cart}
            />

            {!sameAsBilling && (
              <div>
                <h2 className="font-display text-xl text-[#0A0A0A] pb-6 pt-8">
                  Billing Address
                </h2>

                <BillingAddress cart={cart} />
              </div>
            )}
            <SubmitButton className="mt-6" data-testid="submit-address-button">
              Continue to delivery
            </SubmitButton>
            <ErrorMessage
              error={actionState?.error ?? null}
              data-testid="address-error-message"
            />
          </div>
        </form>
      ) : (
        <div>
          <div className="text-small-regular">
            {cart && cart.shipping_address ? (
              <div className="grid grid-cols-1 gap-y-4 sm:grid-cols-3 sm:gap-x-6 w-full">
                <div
                  className="flex flex-col min-w-0 break-words"
                  data-testid="shipping-address-summary"
                >
                  <Text className="txt-medium-plus !font-semibold !text-[#0A0A0A] mb-1">
                    Shipping Address
                  </Text>
                  <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
                    {cart.shipping_address.first_name}{" "}
                    {cart.shipping_address.last_name}
                  </Text>
                  <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
                    {[
                      cart.shipping_address.address_1,
                      cart.shipping_address.address_2,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </Text>
                  <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
                    {cart.shipping_address.postal_code},{" "}
                    {cart.shipping_address.city}
                  </Text>
                  <Text className="txt-medium !font-normal text-ui-fg-subtle">
                    {cart.shipping_address.country_code?.toUpperCase()}
                  </Text>
                </div>

                <div
                  className="flex flex-col min-w-0 break-words [&_a]:!no-underline [&_a]:!text-inherit"
                  data-testid="shipping-contact-summary"
                >
                  <Text className="txt-medium-plus !font-semibold !text-[#0A0A0A] mb-1">
                    Contact
                  </Text>
                  <Text className="txt-medium !font-normal text-ui-fg-subtle break-words no-underline">
                    {normalizeToStrictE164(
                      cart.shipping_address.phone,
                      cart.shipping_address.country_code
                    ) || cart.shipping_address.phone}
                  </Text>
                  <Text className="txt-medium !font-normal text-ui-fg-subtle break-all [overflow-wrap:anywhere] no-underline">
                    {cart.email}
                  </Text>
                </div>

                <div
                  className="flex flex-col min-w-0 break-words"
                  data-testid="billing-address-summary"
                >
                  <Text className="txt-medium-plus !font-semibold !text-[#0A0A0A] mb-1">
                    Billing Address
                  </Text>

                  {sameAsBilling ? (
                    <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
                      Billing and delivery address are the same.
                    </Text>
                  ) : (
                    <>
                      <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
                        {cart.billing_address?.first_name}{" "}
                        {cart.billing_address?.last_name}
                      </Text>
                      <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
                        {[
                          cart.billing_address?.address_1,
                          cart.billing_address?.address_2,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </Text>
                      <Text className="txt-medium !font-normal text-ui-fg-subtle break-words">
                        {cart.billing_address?.postal_code},{" "}
                        {cart.billing_address?.city}
                      </Text>
                      <Text className="txt-medium !font-normal text-ui-fg-subtle">
                        {cart.billing_address?.country_code?.toUpperCase()}
                      </Text>
                      {cart.billing_address?.phone && (
                        <Text className="txt-medium !font-normal text-ui-fg-subtle break-words no-underline">
                          {normalizeToStrictE164(
                            cart.billing_address.phone,
                            cart.billing_address.country_code
                          ) || cart.billing_address.phone}
                        </Text>
                      )}
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <Spinner />
              </div>
            )}
          </div>
        </div>
      )}
      <Divider className="mt-8" />
    </div>
  )
}

export default Addresses
