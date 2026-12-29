import { useParams } from "react-router-dom";
import { AdminControlCentrePage } from "./AdminControlCentrePage";

/** Dedicated page for one admin tool, for example /admin/reports. */
export function AdminToolRoute() {
  const { tool = "" } = useParams();
  return <AdminControlCentrePage tool={tool} />;
}
