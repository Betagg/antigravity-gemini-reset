import { siteLogo, siteLogoSmile } from "@/lib/branding";

export function SiteLogo() {
  return <span className="site-logo" aria-hidden="true">
    <img src={siteLogo} width={48} height={48} fetchPriority="high" decoding="async" alt="" />
    <img className="site-logo-smile" src={siteLogoSmile} width={48} height={48} decoding="async" fetchPriority="low" alt="" />
  </span>;
}
