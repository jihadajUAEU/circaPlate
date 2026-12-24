"use client"
// shadcn/ui New York slider adapted for a single, labelled measurement.
import { Slider as SliderPrimitive } from "radix-ui"
import type {ComponentProps} from "react"

export function Slider({label,empty,...props}:ComponentProps<typeof SliderPrimitive.Root> & {label:string;empty:boolean}) {
  return <SliderPrimitive.Root data-slot="slider" className="scale" data-empty={empty} {...props}>
    <SliderPrimitive.Track className="scale-track">
      <SliderPrimitive.Range className="scale-range" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb className="scale-thumb" aria-label={label} aria-valuetext={empty ? "—" : undefined}/>
  </SliderPrimitive.Root>
}
