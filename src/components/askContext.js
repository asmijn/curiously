import { createContext, useContext } from "react";

export const AskContext = createContext({ openAsk: () => {} });

export function useAsk() {
  return useContext(AskContext);
}
