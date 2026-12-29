import { otel } from "eve/instrumentation/otel";

// Matthew chose to record message text in Agent Runs, which eve hides for private chats by default.
// That stores his texts, the email Dom reads and his Garmin health data on Vercel.
export default otel({
  tracePolicy: () => ({ emit: true, recordInputs: true, recordOutputs: true }),
});
