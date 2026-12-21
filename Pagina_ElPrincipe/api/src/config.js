import dotenv from "dotenv";
import { googleOAuthConfig } from "./google-oauth.js";

dotenv.config({ path: new URL("../../.env", import.meta.url) });
googleOAuthConfig();
// PRUEBA DE CONEXION A REPO