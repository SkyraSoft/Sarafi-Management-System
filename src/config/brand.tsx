import type { SVGProps } from "react"

export interface BrandConfig {
  productName: string
  businessName: string
  shortCode: string
}

export const BRAND_CONFIG: BrandConfig = {
  productName:
    import.meta.env.VITE_BRAND_NAME || "Sarafi Management System",
  businessName:
    import.meta.env.VITE_BUSINESS_NAME || "Demo Exchange House",
  shortCode: "DEH",
}

export function BrandLogo({ className = "h-7 w-7 text-primary", ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      {...props}
    >
      <rect width="32" height="32" rx="7" fill="currentColor" />
      <path
        d="M9 12.5H21.5M21.5 12.5L18 9M21.5 12.5L18 16"
        stroke="#FFFFFF"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M23 19.5H10.5M10.5 19.5L14 16M10.5 19.5L14 23"
        stroke="#99F6E4"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
