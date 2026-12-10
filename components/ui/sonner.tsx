"use client"

import { useTheme } from "next-themes"
import { Toaster as Sonner, type ToasterProps } from "sonner"
import { Alert02Icon, CancelCircleIcon, CheckmarkCircle02Icon, InformationCircleIcon, Loading03Icon } from "@hugeicons/core-free-icons"
import { Hi } from "@/components/hugeicon"

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      icons={{
        success: (
          <Hi icon={CheckmarkCircle02Icon} size={16} className="size-4" />
        ),
        info: (
          <Hi icon={InformationCircleIcon} size={16} className="size-4" />
        ),
        warning: (
          <Hi icon={Alert02Icon} size={16} className="size-4" />
        ),
        error: (
          <Hi icon={CancelCircleIcon} size={16} className="size-4" />
        ),
        loading: (
          <Hi icon={Loading03Icon} size={16} className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
