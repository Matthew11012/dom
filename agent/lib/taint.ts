import { defineState } from "eve/context";

/** True once this chat holds email, which may carry someone else's instructions. */
export const readEmail = defineState("dom.read-email", () => false);
