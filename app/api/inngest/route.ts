export const maxDuration = 60;
export const runtime = "nodejs";

import { serve } from "inngest/next";
import { inngest } from "@/lib/inngest/client";
import { convertUploadedSource } from "@/lib/inngest/convertUploadedSource";
import { monitorOperationalHealth, processMaterial, purgeOperationalData, recoverStaleMaterialJobs } from "@/lib/inngest/functions";

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [
    convertUploadedSource,
    processMaterial,
    recoverStaleMaterialJobs,
    monitorOperationalHealth,
    purgeOperationalData,
  ],
});
