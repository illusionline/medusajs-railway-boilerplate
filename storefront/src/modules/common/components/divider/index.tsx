import { clx } from "@medusajs/ui"

const Divider = ({
  className,
  "data-testid": dataTestId,
}: {
  className?: string
  "data-testid"?: string
}) => (
  <div
    data-testid={dataTestId}
    className={clx("h-px w-full border-b border-gray-200 mt-1", className)}
  />
)

export default Divider
