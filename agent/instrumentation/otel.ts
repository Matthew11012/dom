import { otel } from "eve/instrumentation/otel";

// Record message text in Agent Runs, which eve hides for private chats by default.
// Revisit before Dom reads email, calendar or health data.
export default otel({
  tracePolicy: () => ({ emit: true, recordInputs: true, recordOutputs: true }),
});
