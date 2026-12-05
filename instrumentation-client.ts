import { initBotId } from "botid/client/core";

initBotId({
  protect: [{ path: "/api/library", method: "GET" }],
});
