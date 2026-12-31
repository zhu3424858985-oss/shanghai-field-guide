import {handle} from "../../esa/entry.js";
export default (req) => handle(req, fetch);
export const config = { path: "/api/*" };
