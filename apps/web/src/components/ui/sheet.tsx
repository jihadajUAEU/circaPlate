"use client"
import {Dialog} from "radix-ui"
import {X} from "lucide-react"
import type {ReactNode} from "react"

// CircaPlate adaptation of shadcn/ui Sheet using logical edges for RTL.
export function Sheet({title,trigger,children,closeLabel,open,onOpenChange}:{
  title:string; trigger:ReactNode; children:ReactNode; closeLabel:string
  open:boolean; onOpenChange:(open:boolean)=>void
}) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="sheet-backdrop"/>
      <Dialog.Content className="options-sheet" aria-describedby={undefined}>
        <div className="bar">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close aria-label={closeLabel}><X size={18}/></Dialog.Close>
        </div>
        {children}
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}
