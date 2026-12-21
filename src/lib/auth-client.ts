"use client";

import { adminClient, phoneNumberClient, twoFactorClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

// Same-origin client: no baseURL needed, so preview and production both work.
export const authClient = createAuthClient({
  plugins: [phoneNumberClient(), twoFactorClient(), adminClient()],
});
