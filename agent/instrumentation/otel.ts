import { otel } from "eve/instrumentation/otel";

// Dom reads private email, so message content is recorded only in local development.
export default otel({
  tracePolicy: ({ environment }) => ({
    emit: true,
    recordInputs: environment === "development",
    recordOutputs: environment === "development",
  }),
});
