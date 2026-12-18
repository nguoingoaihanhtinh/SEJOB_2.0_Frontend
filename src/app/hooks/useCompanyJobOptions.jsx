import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import api from "@/modules/AxiosInstance";

const MAX_JOBS = 200;

/**
 * The signed-in employer's jobs as Select options ({ value: id, label: title }), newest API order.
 * Loaded directly (not through the jobs slice) so it does not overwrite the dashboard's paged job list.
 */
export default function useCompanyJobOptions() {
  const companyId = useSelector((state) => state.auth.user?.company?.id);
  const [options, setOptions] = useState([]);

  useEffect(() => {
    if (!companyId) return;
    let cancelled = false;
    api
      .get(`/api/jobs/company/${companyId}`, { params: { page: 1, limit: MAX_JOBS } })
      .then((res) => {
        if (cancelled) return;
        setOptions((res.data?.data || []).map((job) => ({ value: job.id, label: job.title || `#${job.id}` })));
      })
      .catch(() => !cancelled && setOptions([]));
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  return options;
}
