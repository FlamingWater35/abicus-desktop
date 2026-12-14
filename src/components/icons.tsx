import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function base({ size = 14, ...props }: IconProps): SVGProps<SVGSVGElement> {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.9,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    focusable: false,
    ...props,
  };
}

/** Abicus mark: a rounded keypad. */
export function AppIcon({ size = 14, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
      focusable={false}
      {...props}
    >
      <rect x="3.2" y="2.4" width="17.6" height="19.2" rx="3.4" fill="currentColor" opacity="0.16" />
      <rect x="3.2" y="2.4" width="17.6" height="19.2" rx="3.4" stroke="currentColor" strokeWidth="1.6" />
      <rect x="6.4" y="5.4" width="11.2" height="4" rx="1.1" fill="currentColor" opacity="0.55" />
      <circle cx="8.4" cy="13.2" r="1.15" fill="currentColor" />
      <circle cx="12" cy="13.2" r="1.15" fill="currentColor" />
      <circle cx="15.6" cy="13.2" r="1.15" fill="currentColor" />
      <circle cx="8.4" cy="17.4" r="1.15" fill="currentColor" />
      <circle cx="12" cy="17.4" r="1.15" fill="currentColor" />
      <circle cx="15.6" cy="17.4" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function PinIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M9 3h6l-1 5 3.5 3.2a1 1 0 0 1-.7 1.8H7.2a1 1 0 0 1-.7-1.8L10 8 9 3Z" />
      <path d="M12 13v8" />
    </svg>
  );
}

export function ModeIcon({ expand, ...props }: IconProps & { expand: boolean }) {
  return (
    <svg {...base(props)}>
      {expand ? (
        <>
          <path d="M4 9V4h5" />
          <path d="M20 15v5h-5" />
          <path d="M4 4l6 6" />
          <path d="M20 20l-6-6" />
        </>
      ) : (
        <>
          <path d="M4 4h6v6H4z" />
          <path d="M14 4h6v6h-6z" />
          <path d="M4 14h6v6H4z" />
          <path d="M14 14h6v6h-6z" />
        </>
      )}
    </svg>
  );
}

export function CopyIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <rect x="9" y="9" width="11" height="11" rx="2.2" />
      <path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6.5A2.5 2.5 0 0 0 4 5.5v6A2.5 2.5 0 0 0 6.5 14" />
    </svg>
  );
}

export function GearIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 2.8v2.1M12 19.1v2.1M4.9 4.9l1.5 1.5M17.6 17.6l1.5 1.5M2.8 12h2.1M19.1 12h2.1M4.9 19.1l1.5-1.5M17.6 6.4l1.5-1.5" />
    </svg>
  );
}

export function MinimizeIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M5 12h14" />
    </svg>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <svg {...base(props)}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function GripIcon({ size = 12, ...props }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 12 12" fill="currentColor" aria-hidden focusable={false} {...props}>
      <circle cx="9.4" cy="2.6" r="1" />
      <circle cx="9.4" cy="6" r="1" />
      <circle cx="9.4" cy="9.4" r="1" />
      <circle cx="6" cy="6" r="1" />
      <circle cx="6" cy="9.4" r="1" />
      <circle cx="2.6" cy="9.4" r="1" />
    </svg>
  );
}
