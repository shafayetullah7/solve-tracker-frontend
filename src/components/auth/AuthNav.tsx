import { LandingAuthActions } from "../landing/LandingAuthActions";

export function AuthNav(props: { mode?: "all" | "primary" | "secondary" }) {
  return <LandingAuthActions placement="header" headerMode={props.mode ?? "all"} />;
}
