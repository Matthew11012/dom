import { defineDynamic, defineInstructions } from "eve/instructions";
import { homeDate } from "#lib/time.js";

// The model has no clock, and prices and opening hours depend on the date.
export default defineDynamic(() =>
  defineInstructions({ content: `Today is ${homeDate()} in Brisbane (year-month-day).` }),
);
