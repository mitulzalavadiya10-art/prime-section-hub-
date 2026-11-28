import type { LoaderFunctionArgs } from "react-router";
import { useEffect } from "react";
import { useNavigate } from "react-router";

export const shouldRevalidate = ({ formMethod, actionResult, defaultShouldRevalidate }: any) => {
  if (formMethod && formMethod !== "GET") return true;
  if (actionResult) return true;
  return defaultShouldRevalidate;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  return {};
};

export default function SpeedOptimizerRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    const search = typeof window !== "undefined" && window.location.search ? `&${window.location.search.slice(1)}` : "";
    navigate(`/app/grow?tab=speed${search}`, { replace: true });
  }, [navigate]);

  return (
    <div style={{ padding: "40px", textAlign: "center", fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" }}>
      <p style={{ fontSize: "14px", color: "#666" }}>Opening Speed Optimizer in Grow &amp; Rewards...</p>
    </div>
  );
}
