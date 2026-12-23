import { getRequestExecutionContext } from "vinext/shims/request-context";
export const requestScope = (): object | null => getRequestExecutionContext();
