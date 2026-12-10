import { clx } from "@medusajs/ui"
import React from "react"

type PaymentMethodBadgesProps = {
  className?: string
  align?: "center" | "start"
}

const BADGE_CARD_CLASS =
  "w-[44px] h-[28px] bg-white border border-[#E2E2E2] rounded-[2px] flex items-center justify-center shadow-[0_1px_1px_rgba(0,0,0,0.02)]"

const PaymentMethodBadges: React.FC<PaymentMethodBadgesProps> = ({
  className,
  align = "center",
}) => {
  return (
    <div
      className={clx(
        "flex flex-wrap items-center gap-2",
        align === "start" ? "justify-start" : "mt-3.5 justify-center",
        className
      )}
      data-testid="payment-method-badges"
      aria-label="Accepted payment methods: Visa, Mastercard, American Express, Apple Pay, Discover, JCB"
    >
      {/* 1. VISA */}
      <div className={BADGE_CARD_CLASS} title="Visa">
        <svg
          width="32"
          height="12"
          viewBox="0 0 38 14"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Visa"
        >
          <text
            x="19"
            y="11.2"
            textAnchor="middle"
            fill="#1434CB"
            fontFamily="Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif"
            fontWeight="800"
            fontStyle="italic"
            fontSize="12"
            letterSpacing="0.03em"
          >
            VISA
          </text>
        </svg>
      </div>

      {/* 2. Mastercard */}
      <div className={BADGE_CARD_CLASS} title="Mastercard">
        <svg
          width="34"
          height="21"
          viewBox="0 0 38 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Mastercard"
        >
          <circle cx="14.6" cy="10.2" r="6.3" fill="#EB001B" />
          <circle cx="23.4" cy="10.2" r="6.3" fill="#F79E1B" />
          <path
            d="M19 5.65A6.3 6.3 0 0 0 19 14.75A6.3 6.3 0 0 0 19 5.65Z"
            fill="#FF5F00"
          />
          <text
            x="19"
            y="20.4"
            textAnchor="middle"
            fill="#111111"
            fontFamily="Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif"
            fontWeight="600"
            fontSize="4.2"
            letterSpacing="0.01em"
          >
            mastercard
          </text>
        </svg>
      </div>

      {/* 3. American Express */}
      <div className={BADGE_CARD_CLASS} title="American Express">
        <svg
          width="38"
          height="22"
          viewBox="0 0 38 22"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="American Express"
        >
          <rect x="1" y="1" width="36" height="20" rx="1.5" fill="#016FD0" />
          <text
            x="19"
            y="10.1"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif"
            fontWeight="800"
            fontSize="5.2"
            letterSpacing="0.03em"
          >
            AMERICAN
          </text>
          <text
            x="19"
            y="15.9"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif"
            fontWeight="800"
            fontSize="5.2"
            letterSpacing="0.04em"
          >
            EXPRESS
          </text>
        </svg>
      </div>

      {/* 4. Apple Pay */}
      <div className={BADGE_CARD_CLASS} title="Apple Pay">
        <svg
          width="35"
          height="14"
          viewBox="0 0 42 16"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Apple Pay"
        >
          <path
            d="M7.9 4.8C8.35 4.25 8.65 3.5 8.56 2.75C7.9 2.78 7.08 3.19 6.61 3.74C6.2 4.21 5.83 4.99 5.94 5.72C6.68 5.78 7.45 5.34 7.9 4.8ZM8.55 5.88C7.47 5.82 6.55 6.49 6.04 6.49C5.52 6.49 4.74 5.91 3.88 5.93C2.77 5.95 1.74 6.58 1.18 7.57C0.02 9.58 0.88 12.55 2 14.18C2.55 14.98 3.2 15.87 4.06 15.84C4.88 15.81 5.2 15.31 6.19 15.31C7.18 15.31 7.47 15.84 8.33 15.82C9.22 15.81 9.78 15.01 10.32 14.21C10.95 13.29 11.21 12.4 11.23 12.35C11.21 12.33 9.49 11.67 9.47 9.68C9.45 8.02 10.83 7.22 10.89 7.18C10.11 6.04 8.91 5.91 8.55 5.88Z"
            transform="translate(1.5, -1.1) scale(0.8)"
            fill="#111111"
          />
          <text
            x="25.5"
            y="11.5"
            textAnchor="middle"
            fill="#111111"
            fontFamily="Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif"
            fontWeight="600"
            fontSize="9.8"
            letterSpacing="-0.01em"
          >
            Pay
          </text>
        </svg>
      </div>

      {/* 5. Discover */}
      <div className={BADGE_CARD_CLASS} title="Discover">
        <svg
          width="40"
          height="24"
          viewBox="0 0 42 26"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Discover"
        >
          <text
            x="18.3"
            y="14.2"
            textAnchor="end"
            fill="#111111"
            fontFamily="Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif"
            fontWeight="800"
            fontSize="5.4"
            letterSpacing="0.02em"
          >
            DISC
          </text>
          <circle cx="21.1" cy="12.3" r="2.2" fill="#F47216" />
          <text
            x="23.9"
            y="14.2"
            textAnchor="start"
            fill="#111111"
            fontFamily="Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif"
            fontWeight="800"
            fontSize="5.4"
            letterSpacing="0.02em"
          >
            VER
          </text>
          <path
            d="M24.5 25C31.2 24.6 36.8 22.2 41 18.4V25H24.5Z"
            fill="#F47216"
          />
        </svg>
      </div>

      {/* 6. JCB */}
      <div className={BADGE_CARD_CLASS} title="JCB">
        <svg
          width="32"
          height="20"
          viewBox="0 0 36 22"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="JCB"
        >
          <path
            d="M4.4 5.8A3 3 0 0 1 7.4 2.8H12.6V16.2A3 3 0 0 1 9.6 19.2H4.4V5.8Z"
            fill="#0066B2"
          />
          <path
            d="M13.9 5.8A3 3 0 0 1 16.9 2.8H22.1V16.2A3 3 0 0 1 19.1 19.2H13.9V5.8Z"
            fill="#E0072A"
          />
          <path
            d="M23.4 5.8A3 3 0 0 1 26.4 2.8H31.6V16.2A3 3 0 0 1 28.6 19.2H23.4V5.8Z"
            fill="#009944"
          />
          <text
            x="8.5"
            y="13.1"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif"
            fontWeight="800"
            fontSize="6.2"
          >
            J
          </text>
          <text
            x="18"
            y="13.1"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif"
            fontWeight="800"
            fontSize="6.2"
          >
            C
          </text>
          <text
            x="27.5"
            y="13.1"
            textAnchor="middle"
            fill="#FFFFFF"
            fontFamily="Inter, -apple-system, BlinkMacSystemFont, Arial, sans-serif"
            fontWeight="800"
            fontSize="6.2"
          >
            B
          </text>
        </svg>
      </div>
    </div>
  )
}

export default PaymentMethodBadges
