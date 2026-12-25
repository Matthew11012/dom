import { DefaultSandbox, defineSandbox } from "eve/sandbox";

export const environment = DefaultSandbox.environment();

// No internet from the shell, so text in an email can't use it to send data out.
// The local just-bash sandbox can't enforce this and rejects the option.
export default defineSandbox(() =>
  environment.open(process.env.EVE_DEV ? undefined : { networkPolicy: "deny-all" }),
);
