import type { ReactNode } from "react";
import { CHROME_WEB_STORE_URL, EDGE_ADDONS_URL } from "@/lib/site";

function StoreLink({
  href,
  label,
  className,
  icon,
}: {
  href: string;
  label: string;
  className: string;
  icon: ReactNode;
}) {
  return (
    <a
      href={href}
      className={className}
      target="_blank"
      rel="noopener noreferrer"
    >
      {icon}
      {label}
    </a>
  );
}

const chromeIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" />
    <circle cx="12" cy="12" r="3.6" />
    <path d="M12 8.4h8.6M8.9 13.8 4.6 6.4M15.1 13.8l-4.3 7.4" />
  </svg>
);

const edgeIcon = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M20.52 3.48A11.76 11.76 0 0 0 12.05 0C7.1 0 2.73 2.69 1.05 6.66a12 12 0 0 0 8.2 16.52 11.8 11.8 0 0 0 11.27-19.7zM12 21.5a9.5 9.5 0 0 1-8.9-6.2l4.6-2.7a4.7 4.7 0 0 0 4.3 2.5 4.6 4.6 0 0 0 4.4-3.3l4.7 2.7A9.5 9.5 0 0 1 12 21.5z" />
  </svg>
);

export function StoreButtons({
  layout = "row",
}: {
  layout?: "row" | "stack";
}) {
  return (
    <div className={layout === "stack" ? "stores stores-stack" : "stores"}>
      <StoreLink
        href={CHROME_WEB_STORE_URL}
        label="Add to Chrome"
        className="store-btn store-primary"
        icon={chromeIcon}
      />
      <StoreLink
        href={EDGE_ADDONS_URL}
        label="Add to Edge"
        className="store-btn store-secondary"
        icon={edgeIcon}
      />
    </div>
  );
}
