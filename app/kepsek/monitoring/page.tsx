import { PrincipalMonitoring } from "@/components/kepsek/principal-monitoring";
import { getPrincipalMonitoringData } from "@/lib/principal-monitoring";

export default async function PrincipalMonitoringPage() {
  const data = await getPrincipalMonitoringData();
  return <PrincipalMonitoring initialData={data} />;
}
