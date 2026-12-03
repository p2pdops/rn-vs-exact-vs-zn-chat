// One screen, as the RN app. safeArea "none": the header and composer pad themselves with insets(), so the bars
// take their grey behind the status and navigation bars (RN's useSafeAreaInsets does the same).
import { defineRoutes } from "@zeronative/core"
import { ChatScreen } from "./ChatScreen"

export const routes = defineRoutes({
  chat: { path: "/", screen: ChatScreen, safeArea: "none", keyboard: "resize" },
})

declare module "@zeronative/core" {
  interface Register {
    routes: typeof routes
  }
}
