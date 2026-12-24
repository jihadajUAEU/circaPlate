import { Slot } from "radix-ui"
import type {ComponentProps} from "react"

// shadcn/ui Button with CircaPlate's existing semantic CSS variants.
export function Button({asChild=false, variant="outline", className="",...props}:
  ComponentProps<"button"> & {asChild?:boolean;variant?:"outline"|"primary"|"danger"}) {
  const Comp = asChild ? Slot.Root : "button"
  return <Comp data-slot="button" data-variant={variant}
    className={[variant==="outline"?"":"button",variant==="danger"?"danger":"",className].filter(Boolean).join(" ")}
    {...props}/>
}
